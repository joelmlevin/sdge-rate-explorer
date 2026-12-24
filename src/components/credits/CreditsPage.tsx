/**
 * Credits page - whether more export credit is likely to help, from two figures printed on
 * a bill. It does not forecast: it says how much credit is in hand and leaves the visitor
 * to judge whether the charges still to come are larger. What is typed here is not stored,
 * sent, or put in the address.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { addMonths, format, startOfMonth } from 'date-fns';
import { useContractYear, useRateStore } from '../../store/useRateStore';
import { bestHours, type BestHours } from '../../utils/bestHours';
import { formatHour } from '../../utils/dateUtils';
import { toCents } from '../../utils/rateUtils';
import { DAY_KINDS, getYearSchedule } from '../../utils/schedule';
import { readUrlState, writeUrlState } from '../../utils/urlState';
import Footer from '../shared/Footer';
import PageLink from '../shared/PageLink';

const MAX_DOLLARS = 20000;
/** Hours that pay less than this are not worth listing, $/kWh */
const HIGH_PRICE = 0.2;

/** Dollars, undefined if blank, null if it is not a plain amount */
function parseDollars(text: string): number | undefined | null {
  const plain = text.replace(/[$,\s]/g, '');
  if (plain === '') return undefined;
  if (!/^(\d+\.?\d*|\.\d+)$/.test(plain) || Number(plain) > MAX_DOLLARS) return null;
  return Number(plain);
}

const dollars = (value: number) => `$${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
const cents = (value: number) => `${toCents(value).toFixed(0)}¢`;

/** Credit in hand means more may not help; none means that it does. Undefined is not entered. */
type Side = 'enough' | 'helps' | undefined;

function headline(generation: Side, delivery: Side): string {
  if (generation === 'enough' && delivery === 'enough') return 'You may already have all the credit you can use.';
  if (generation === 'helps' && delivery === 'helps') return 'Both kinds of credit still help you.';
  if (generation === 'helps') return delivery ? 'Generation credit still helps. You may have enough delivery credit.' : 'Generation credit still helps.';
  if (delivery === 'helps') return generation ? 'Delivery credit still helps. You may have enough generation credit.' : 'Delivery credit still helps.';
  return `You may have enough ${generation ? 'generation' : 'delivery'} credit.`;
}

const inputClass = 'h-11 pc:h-8 px-2 border bg-white text-base rounded-none';

export default function CreditsPage() {
  const { allRates, error } = useRateStore();
  const contractYear = useContractYear();
  const [today] = useState(() => new Date());
  const [monthsToTrueUp, setMonthsToTrueUp] = useState<number | null>(null);
  const [generationText, setGenerationText] = useState('');
  const [deliveryText, setDeliveryText] = useState('');
  const [owesDelivery, setOwesDelivery] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  // The contract year can be changed from this page too
  useEffect(() => writeUrlState({ ...readUrlState(), contractYear }), [contractYear]);

  const months = Array.from({ length: 13 }, (_, i) => addMonths(startOfMonth(today), i));
  const trueUp = monthsToTrueUp === null ? 'your next true-up' : format(months[monthsToTrueUp], 'MMMM yyyy');

  const yearAhead = useMemo(() => {
    const schedules = [0, 1].map((i) => getYearSchedule(allRates, today.getFullYear() + i));
    return Array.from({ length: 13 }, (_, i) => {
      const date = addMonths(startOfMonth(today), i);
      const schedule = schedules[date.getFullYear() - today.getFullYear()];
      return DAY_KINDS.map((dayKind) => schedule && bestHours(schedule, date.getFullYear(), date.getMonth() + 1, dayKind));
    });
  }, [allRates, today]);
  const periods = yearAhead.slice(0, (monthsToTrueUp ?? 12) + 1).flat()
    .filter((period): period is BestHours => !!period && period.generation + period.delivery >= HIGH_PRICE);

  const generationCredit = parseDollars(generationText);
  const deliveryAmount = parseDollars(deliveryText);
  const generation: Side = generationCredit == null ? undefined : generationCredit > 0 ? 'enough' : 'helps';
  const delivery: Side = deliveryAmount == null ? undefined : deliveryAmount > 0 && !owesDelivery ? 'enough' : 'helps';

  const amount = (label: string, help: ReactNode, text: string, setText: (text: string) => void, toggle?: ReactNode) => {
    const invalid = parseDollars(text) === null;
    return (
      <div className="py-3 border-t border-black">
        <label className="block">
          <span className="font-bold">{label}</span>
          <span className="block text-xs sm:text-sm text-gray-600">{help}</span>
          {!toggle && amountInput(label, text, setText, invalid)}
        </label>
        {toggle && <div className="flex">{toggle}{amountInput(label, text, setText, invalid)}</div>}
        {invalid && <p className="text-sm text-red-700">Enter a dollar amount up to {dollars(MAX_DOLLARS)}.</p>}
      </div>
    );
  };
  const amountInput = (label: string, text: string, setText: (text: string) => void, invalid: boolean) => (
    <input type="text" inputMode="decimal" autoComplete="off" placeholder="$" value={text}
           onChange={(e) => setText(e.target.value)} aria-label={label} aria-invalid={invalid}
           className={`mt-1 w-28 tabular-nums ${inputClass} ${invalid ? 'border-red-700' : 'border-black'}`} />
  );

  const enoughUntil = (credit: number, kind: string) => (
    <>
      You have {dollars(credit)} of {kind} credit. More only helps if you expect over {dollars(credit)} of
      {' '}{kind} charges by {trueUp}.
    </>
  );

  const cell = 'border border-black px-2 py-1';
  const price = (value: number, side: Side) => (
    <td className={`${cell} text-right ${side === 'enough' ? 'text-gray-500 line-through' : ''}`}>{cents(value)}</td>
  );

  return (
    <div className="flex-1 flex flex-col bg-white text-black">
      <main className="w-full max-w-2xl px-4 pb-4 text-sm sm:text-base">
        <PageLink page="prices" className="inline-flex items-center min-h-11 pc:min-h-9">← Back to prices</PageLink>
        <h2 ref={heading} tabIndex={-1} className="text-lg sm:text-2xl leading-tight font-bold outline-none">
          How much export credit can you use?
        </h2>
        <p className="mt-1 mb-3">
          Generation credit only pays generation charges, and delivery credit only pays delivery charges.
          Two numbers from your latest bill show which kind still helps you.
        </p>

        {error && (
          <p role="alert" className="mb-3 border border-black bg-red-50 p-2 text-red-900">
            {error}. Still using the previously loaded contract year.
          </p>
        )}

        {amount('Generation credit left',
          'The credit balance on the generation page of your bill. Enter 0 if there is none.',
          generationText, setGenerationText)}
        {amount('Delivery balance',
          '“YTD Remaining Delivery Export Credits”, or “YTD Delivery Balance” if you owe.',
          deliveryText, setDeliveryText,
          <div className="mt-1 mr-2 flex" role="group" aria-label="Is the delivery balance credit or owed?">
            {[false, true].map((owes) => (
              <button key={String(owes)} type="button" onClick={() => setOwesDelivery(owes)} aria-pressed={owesDelivery === owes}
                      className={`h-11 pc:h-8 px-3 -ml-px first:ml-0 border border-black text-sm cursor-pointer ${owesDelivery === owes ? 'bg-[#2563EB] text-white' : 'bg-white'}`}>
                {owes ? 'I owe' : 'Credit left'}
              </button>
            ))}
          </div>)}
        <div className="py-3 border-y border-black">
          <label>
            <span className="block font-bold">Next true-up</span>
            <span className="block text-xs sm:text-sm text-gray-600">The end of your 12-month billing year, shown on your bill.</span>
            <select value={monthsToTrueUp ?? ''} onChange={(e) => setMonthsToTrueUp(e.target.value === '' ? null : Number(e.target.value))}
                    className={`mt-1 border-black cursor-pointer ${inputClass}`}>
              <option value="">Choose</option>
              {months.map((month, i) => <option key={i} value={i}>{format(month, 'MMMM yyyy')}</option>)}
            </select>
          </label>
        </div>

        <div aria-live="polite">
          {(generation || delivery) && (
            <div className="mt-4">
              <p className="text-base sm:text-lg font-bold">{headline(generation, delivery)}</p>
              <ul className="mt-1 space-y-1">
                {generation && (
                  <li>
                    <b>Generation:</b>{' '}
                    {generation === 'enough' ? enoughUntil(generationCredit!, 'generation') : 'You have no credit left over, so new credit can pay your next charges.'}
                  </li>
                )}
                {delivery && (
                  <li>
                    <b>Delivery:</b>{' '}
                    {delivery === 'enough' ? <>{enoughUntil(deliveryAmount!, 'delivery')} SDG&E says the rest carries over.</>
                      : owesDelivery && deliveryAmount! > 0 ? `You owe ${dollars(deliveryAmount!)}, which new credit can pay.`
                        : 'You have no credit left over, so new credit can pay your next charges.'}
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <h3 className="mt-4 font-bold">Best prices {monthsToTrueUp === null ? 'in the next 12 months' : `through ${trueUp}`}</h3>
        {periods.length === 0 ? <p>No hours pay {cents(HIGH_PRICE)} or more by then.</p> : (
          <table className="mt-1 w-full border-collapse tabular-nums">
            <thead>
              <tr>
                <th scope="col" className={`${cell} text-left font-normal`}>Per kWh</th>
                <th scope="col" className={`${cell} text-right font-normal`}>Generation</th>
                <th scope="col" className={`${cell} text-right font-normal`}>Delivery</th>
              </tr>
            </thead>
            <tbody>
              {periods.map((period) => (
                <tr key={`${period.year}-${period.month}-${period.dayKind}`}>
                  <th scope="row" className={`${cell} text-left font-normal`}>
                    {format(new Date(period.year, period.month - 1), 'MMM')} {period.dayKind === 'weekday' ? 'weekdays' : 'weekends'},
                    {' '}<span className="whitespace-nowrap">{formatHour(period.startHour)} to {formatHour(period.endHour % 24)}</span>
                  </th>
                  {price(period.generation, generation)}
                  {price(period.delivery, delivery)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {periods.length > 0 && (generation === 'enough' || delivery === 'enough') && (
          <p className="mt-1">Crossed-out prices pay credit you may not be able to use.</p>
        )}

        <p className="mt-3 text-xs sm:text-sm text-gray-600">
          This is a rough guide from one bill, so check again as your balance changes. It leaves out battery wear and
          the cost of buying energy back later. San Diego Community Power's{' '}
          <a href="https://sdcommunitypower.org/wp-content/uploads/2025/11/Net-Billing-Tariff-9.25.25.pdf"
             target="_blank" rel="noopener noreferrer" className="text-[#0000ee] underline">policy</a>{' '}
          sets credit beyond the year's charges to zero at the true-up. Other providers' rules may differ.
        </p>
      </main>
      <Footer />
    </div>
  );
}
