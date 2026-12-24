/**
 * Credits page - how much more export credit can be used before the true-up, and whether
 * exporting extra battery energy is likely to pay. What is typed here stays in this
 * component: it is not stored, sent, or put in the address.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { addMonths, format, startOfMonth } from 'date-fns';
import { useRateStore } from '../../store/useRateStore';
import { formatHour } from '../../utils/dateUtils';
import { toCents } from '../../utils/rateUtils';
import { getYearSchedule, type YearSchedule } from '../../utils/schedule';
import { readUrlState, writeUrlState } from '../../utils/urlState';
import {
  assessBestHours, assessSide, decide, listedPrice, pricePeriods, sideRule, PROVIDERS, SIDES,
  type PricePeriod, type Provider, type Side, type SideInput, type SideResult, type SideRule, type Verdict,
} from '../../utils/usableCredit';
import Footer from '../shared/Footer';
import PageLink from '../shared/PageLink';

const DEFAULT_WEAR_CENTS = 8;
const MAX_DOLLARS = 20000;
const MAX_WEAR_CENTS = 200;
/** Periods that pay less than this are only listed if nothing before the true-up pays more */
const HIGH_PRICE = 0.2;

const PROVIDER_NAMES: Record<Provider, string> = {
  sdge: 'SDG&E',
  sdcp: 'San Diego Community Power',
  cea: 'Clean Energy Alliance',
};
const SIDE_NAMES: Record<Side, string> = { generation: 'Generation', delivery: 'Delivery' };

const LEFTOVER: Record<SideRule['leftover'], string> = {
  carries: 'carries over',
  lost: 'set to zero',
  unconfirmed: 'not confirmed',
  unknown: 'not known',
};

type Field = keyof SideInput;

function fields(provider: Provider, trueUp: string | null): { field: Field; label: string; help: ReactNode }[] {
  const isCca = provider !== 'sdge';
  const page = `${PROVIDER_NAMES[provider]} page of your bill`;
  return [
    {
      field: 'creditLeft',
      label: 'Credit left over now',
      help: isCca
        ? <>Generation: the credit balance on the {page}. Delivery: “YTD Remaining Delivery Export Credits”.</>
        : <>“YTD Remaining Generation Export Credits” and “YTD Remaining Delivery Export Credits”.</>,
    },
    {
      field: 'uncovered',
      label: 'Charges not covered so far',
      help: isCca
        ? <>Generation: what you have paid for generation since your last true-up. Delivery: “YTD Delivery Balance”, if you owe one.</>
        : <>“YTD Generation Balance” and “YTD Delivery Balance”, if you owe one.</>,
    },
    {
      field: 'chargesToCome',
      label: 'Import charges still to come',
      help: (
        <>
          Your estimate until your {trueUp ?? 'next'} true-up. Last year's bills for the same months are a good guide. Add the “Estimated Annual
          True-Up Adjustment”, if your bill shows a charge{isCca ? ', under delivery' : ', split between the two'}.
        </>
      ),
    },
    {
      field: 'creditToCome',
      label: 'Credit still to come anyway',
      help: 'What your solar will earn by then without extra battery exports. If this is blank, the room below is only an upper limit.',
    },
  ];
}

/** Blank is undefined; anything else that is not a plain amount up to the limit is an error */
function parseAmount(text: string, max: number): { value?: number; invalid: boolean } {
  const cleaned = text.replace(/[$¢,\s]/g, '');
  if (cleaned === '') return { invalid: false };
  const value = /^(\d+\.?\d*|\.\d+)$/.test(cleaned) ? Number(cleaned) : NaN;
  return value <= max ? { value, invalid: false } : { invalid: true };
}

function dollars(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

function cents(rate: number): string {
  const text = Math.abs(toCents(rate)).toFixed(0);
  return `${rate < 0 && text !== '0' ? '−' : ''}${text}¢`;
}

function centsRange(low: number, high: number): string {
  const [from, to] = [cents(low), cents(high)];
  return from === to ? from : `${from} to ${to}`;
}

function roomText({ status, roomLow, roomHigh }: SideResult): string {
  if (status === 'missing') return '?';
  if (status === 'covered') return roomHigh > -0.5 ? 'none' : `none (${dollars(-roomHigh)} over)`;
  if (roomLow === -Infinity) return `up to ${dollars(roomHigh)}`;
  const from = dollars(Math.max(0, roomLow));
  const to = dollars(roomHigh);
  return from === to ? to : `${from} to ${to}`;
}

function periodName({ year, month, dayKind }: PricePeriod): string {
  return `${format(new Date(year, month - 1), 'MMM yyyy')} ${dayKind}s`;
}

function periodHours({ startHour, endHour }: PricePeriod): string {
  return `${formatHour(startHour)} to ${formatHour(endHour % 24)}`;
}

/** Round down to two figures: the inputs are estimates */
function roughly(kwh: number): string {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(kwh)) - 1);
  return (Math.floor(kwh / unit) * unit).toLocaleString('en-US');
}

function conclusion(verdict: Verdict, trueUp: string, provider: Provider, sides: Record<Side, SideResult>): string {
  switch (verdict.kind) {
    case 'full':
      return `Do not export extra from your battery before your ${trueUp} true-up. Your credit already covers all, or nearly all, of the charges it can pay.`;
    case 'low-price':
      return `Exporting extra from your battery is unlikely to pay before your ${trueUp} true-up. It would earn less than the battery wear and losses.`;
    case 'export': {
      const { period } = verdict.best;
      return `Exporting extra probably pays on ${periodName(period)}, ${periodHours(period)}, up to about ${roughly(verdict.kwh)} kWh in all. Then stop and check again.`;
    }
    case 'unsure': {
      const missing = verdict.sides.filter((side) => sides[side].status === 'missing');
      if (missing.length > 0) return `Not clear yet. Fill in the ${missing.join(' and ')} column${missing.length > 1 ? 's' : ''}.`;
      const noLimit = verdict.sides.filter((side) => sides[side].roomLow === -Infinity);
      if (noLimit.length > 0) return `Not clear yet. Estimate the ${noLimit.join(' and ')} credit still to come.`;
      return `Not clear. It depends on how ${PROVIDER_NAMES[provider]} settles the year, which we do not know.`;
    }
  }
}

const linkClass = 'text-[#0000ee] underline';
const inputClass = 'w-full h-11 pc:h-8 px-2 border bg-white text-base text-right tabular-nums rounded-none';

export default function CreditsPage() {
  const { allRates, contractYear, error } = useRateStore();
  const [today] = useState(() => new Date());
  const [provider, setProvider] = useState<Provider>('sdcp');
  /** Months from this one to the true-up's, or null until chosen */
  const [monthsToTrueUp, setMonthsToTrueUp] = useState<number | null>(null);
  const [wearText, setWearText] = useState(String(DEFAULT_WEAR_CENTS));
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  // The contract year can be changed from this page too
  useEffect(() => writeUrlState({ ...readUrlState(), contractYear }), [contractYear]);

  // A year ahead, so that high prices after the true-up can be pointed out
  const yearAhead = useMemo(() => {
    const schedules = new Map<number, YearSchedule | null>();
    return pricePeriods((year) => {
      if (!schedules.has(year)) schedules.set(year, getYearSchedule(allRates, year));
      return schedules.get(year)!;
    }, { year: today.getFullYear(), month: today.getMonth() + 1 }, 13);
  }, [allRates, today]);

  const amountOf = (side: Side, field: Field) => parseAmount(amounts[`${side}.${field}`] ?? '', MAX_DOLLARS);
  const inputOf = (side: Side): SideInput => ({
    creditLeft: amountOf(side, 'creditLeft').value,
    uncovered: amountOf(side, 'uncovered').value,
    chargesToCome: amountOf(side, 'chargesToCome').value,
    creditToCome: amountOf(side, 'creditToCome').value,
  });
  const inputs = { generation: inputOf('generation'), delivery: inputOf('delivery') };
  const sides = {
    generation: assessSide(inputs.generation, sideRule(provider, 'generation')),
    delivery: assessSide(inputs.delivery, sideRule(provider, 'delivery')),
  };
  const nothingEntered = SIDES.every((side) => sides[side].status === 'missing');

  const parsedWear = parseAmount(wearText, MAX_WEAR_CENTS);
  const wear = (parsedWear.value ?? DEFAULT_WEAR_CENTS) / 100;

  const monthsAway = ({ year, month }: PricePeriod) => (year - today.getFullYear()) * 12 + month - 1 - today.getMonth();
  const results = yearAhead
    .filter(([period]) => monthsToTrueUp === null || monthsAway(period) <= monthsToTrueUp)
    .map((runs) => assessBestHours(runs, sides, wear));
  const topPrice = Math.max(...results.map(({ period }) => listedPrice(period)));
  const verdict = results.length > 0 ? decide(results, sides, wear) : null;
  const shown = results.filter((result) => (
    listedPrice(result.period) >= Math.min(HIGH_PRICE, topPrice)
    || (verdict?.kind === 'export' && verdict.best === result)
  ));
  const laterHigh = monthsToTrueUp === null ? undefined : yearAhead.map(([period]) => period).find((period) => (
    monthsAway(period) > monthsToTrueUp && listedPrice(period) >= Math.max(HIGH_PRICE, topPrice * 2)
  ));

  const trueUpMonths = Array.from({ length: 13 }, (_, i) => format(addMonths(startOfMonth(today), i), 'MMM yyyy'));
  const trueUp = monthsToTrueUp === null ? null : trueUpMonths[monthsToTrueUp];

  const amountInput = (side: Side, field: Field, label: string) => {
    const key = `${side}.${field}`;
    const { invalid } = amountOf(side, field);
    return (
      <label key={side} className="block">
        <span className="sm:hidden text-xs">{SIDE_NAMES[side]} $</span>
        <input
          type="text" inputMode="decimal" autoComplete="off" placeholder="$"
          value={amounts[key] ?? ''}
          onChange={(e) => setAmounts({ ...amounts, [key]: e.target.value })}
          aria-label={`${label}, ${side}, dollars`} aria-invalid={invalid} aria-describedby={`help-${field}`}
          className={`${inputClass} ${invalid ? 'border-red-700' : 'border-black'}`}
        />
        {invalid && <span className="block text-xs text-red-700">Enter an amount from 0 to {dollars(MAX_DOLLARS)}</span>}
      </label>
    );
  };

  const sum = (side: Side, a: Field, b: Field) => {
    const values = [inputs[side][a], inputs[side][b]].filter((value) => value !== undefined);
    return values.length > 0 ? dollars(values.reduce((total, value) => total + value, 0)) : '?';
  };
  const shownOr = (value: number | undefined) => (value === undefined ? '?' : dollars(value));
  const sideRows: [string, (side: Side) => string][] = [
    ['Credit so far', (side) => shownOr(inputs[side].creditLeft)],
    ['Credit still to come', (side) => shownOr(inputs[side].creditToCome)],
    ['Charges to cover by true-up', (side) => sum(side, 'uncovered', 'chargesToCome')],
    ['Room for more credit', (side) => roomText(sides[side])],
    ['Credit beyond the charges', (side) => LEFTOVER[sideRule(provider, side).leftover]],
  ];

  const cell = 'border border-black px-2 py-1';

  return (
    <div className="flex-1 flex flex-col bg-white text-black">
      <main className="w-full max-w-4xl px-4 pb-4 text-sm sm:text-base">
        <PageLink page="prices" className="inline-flex items-center min-h-11 pc:min-h-9">← Back to prices</PageLink>
        <h2 ref={heading} tabIndex={-1} className="text-lg sm:text-2xl leading-tight font-bold outline-none">
          How much export credit can you use?
        </h2>
        <p className="mt-1">
          Generation credit only pays generation charges, and delivery credit only pays delivery charges. Once one side
          is covered for the year, more credit there may be worth little. Enter figures from your latest bill to see
          how much room is left. Nothing you type is saved or sent.
        </p>

        {error && (
          <p role="alert" className="mt-2 border border-black bg-red-50 p-2 text-red-900">
            {error}. Still using the previously loaded contract year.
          </p>
        )}

        <fieldset className="mt-3">
          <legend className="font-bold">Who supplies your electricity generation?</legend>
          <div className="mt-1 flex">
            {PROVIDERS.map((option) => (
              <button
                key={option} type="button" onClick={() => setProvider(option)} aria-pressed={provider === option}
                className={`flex-1 sm:flex-none min-h-11 pc:min-h-8 px-2 sm:px-3 -ml-px first:ml-0 border border-black text-[13px] leading-tight sm:text-sm cursor-pointer ${provider === option ? 'bg-[#2563EB] text-white' : 'bg-white'}`}
              >
                {PROVIDER_NAMES[option]}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-3 border-t border-black">
          <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] sm:grid-cols-[minmax(0,1fr)_18.75rem] items-center gap-x-3 py-2 border-b border-black">
            <label htmlFor="true-up">
              <span className="font-bold">Next true-up</span>
              <span className="block text-xs sm:text-sm text-gray-600">The end of your 12-month billing year, shown on your bill as the true-up period or date.</span>
            </label>
            <select
              id="true-up" value={monthsToTrueUp ?? ''}
              onChange={(e) => setMonthsToTrueUp(e.target.value === '' ? null : Number(e.target.value))}
              className="w-full h-11 pc:h-8 px-2 border border-black bg-white text-base cursor-pointer rounded-none"
            >
              <option value="">Choose…</option>
              {trueUpMonths.map((name, i) => <option key={name} value={i}>{name}</option>)}
            </select>
          </div>

          <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_9rem_9rem] gap-x-3 pt-2 text-right font-bold" aria-hidden="true">
            <span />
            {SIDES.map((side) => <span key={side}>{SIDE_NAMES[side]}</span>)}
          </div>
          {fields(provider, trueUp).map(({ field, label, help }) => (
            <div key={field} className="grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_9rem_9rem] items-center gap-x-3 gap-y-1 py-2 border-b border-black">
              <div className="col-span-2 sm:col-span-1">
                <span className="font-bold">{label}</span>
                <span id={`help-${field}`} className="block text-xs sm:text-sm text-gray-600">{help}</span>
              </div>
              {SIDES.map((side) => amountInput(side, field, label))}
            </div>
          ))}

          <div className="grid grid-cols-[minmax(0,1fr)_5rem] sm:grid-cols-[minmax(0,1fr)_9rem] items-center gap-x-3 py-2 border-b border-black">
            <label htmlFor="wear">
              <span className="font-bold">Battery wear, ¢ per kWh</span>
              <span className="block text-xs sm:text-sm text-gray-600">
                {DEFAULT_WEAR_CENTS}¢ is our assumption, not a published figure. For yours, divide the battery's price by
                the kWh it should deliver in its life: $8,000 ÷ 100,000 kWh is 8¢.
              </span>
            </label>
            <div>
              <input
                id="wear" type="text" inputMode="decimal" autoComplete="off" placeholder={String(DEFAULT_WEAR_CENTS)}
                value={wearText} onChange={(e) => setWearText(e.target.value)} aria-invalid={parsedWear.invalid}
                className={`${inputClass} ${parsedWear.invalid ? 'border-red-700' : 'border-black'}`}
              />
              {parsedWear.invalid && <span className="block text-xs text-red-700">Enter 0 to {MAX_WEAR_CENTS}. Using {DEFAULT_WEAR_CENTS}¢.</span>}
            </div>
          </div>
        </div>

        <section aria-label="Result" className="mt-4">
          <p role="status" className="border border-black bg-amber-50 p-2 sm:text-lg font-bold">
            {trueUp && verdict ? conclusion(verdict, trueUp, provider, sides) : 'Choose your next true-up month.'}
          </p>
          {laterHigh && (
            <p className="mt-2">
              The next high prices, in {format(new Date(laterHigh.year, laterHigh.month - 1), 'MMMM yyyy')}, come after
              this true-up. Check again once the new bill year starts.
            </p>
          )}

          <table className="mt-3 w-full border-collapse tabular-nums">
            <thead>
              <tr>
                <th scope="col" className={`${cell} text-left`}>This bill year</th>
                {SIDES.map((side) => <th key={side} scope="col" className={`${cell} text-right`}>{SIDE_NAMES[side]}</th>)}
              </tr>
            </thead>
            <tbody>
              {sideRows.map(([label, text]) => (
                <tr key={label}>
                  <th scope="row" className={`${cell} text-left font-normal`}>{label}</th>
                  {SIDES.map((side) => <td key={side} className={`${cell} text-right`}>{text(side)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>

          {shown.length > 0 && (
            <table className="mt-3 w-full border-collapse tabular-nums">
              <caption className="mb-1 text-left">
                One more kWh from your battery at the highest prices{trueUp ? ' before your true-up' : ''}, contract year {contractYear}:
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={`${cell} text-left`}>When</th>
                  <th scope="col" className={`${cell} text-right`}>Listed</th>
                  <th scope="col" className={`${cell} text-right`}>Usable</th>
                  <th scope="col" className={`${cell} text-right`}>After wear and losses</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(({ period, worthLow, worthHigh, netLow, netHigh }) => (
                  <tr key={periodName(period)}>
                    <th scope="row" className={`${cell} text-left font-normal`}>
                      {periodName(period)}
                      <span className="block text-xs sm:text-sm text-gray-600">{periodHours(period)}</span>
                    </th>
                    <td className={`${cell} text-right`}>
                      {cents(listedPrice(period))}
                      <span className="block text-xs sm:text-sm text-gray-600">
                        {cents(period.price.generation)} gen + {cents(period.price.delivery)} del
                      </span>
                    </td>
                    <td className={`${cell} text-right`}>{nothingEntered ? '?' : centsRange(worthLow, worthHigh)}</td>
                    <td className={`${cell} text-right`}>{nothingEntered ? '?' : centsRange(netLow, netHigh)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-2">
            Run your home first. If you would have to buy the energy back later, exporting it only pays when buying it
            costs less than “Usable”.
          </p>
        </section>

        <section className="mt-4">
          <h3 className="font-bold">What this assumes, and what it cannot tell you</h3>
          <ul className="mt-1 pl-5 list-disc space-y-1">
            {provider === 'sdcp' && (
              <li>
                Community Power's{' '}
                <a className={linkClass} target="_blank" rel="noopener noreferrer" href="https://sdcommunitypower.org/wp-content/uploads/2025/11/Net-Billing-Tariff-9.25.25.pdf">policy</a>{' '}
                lets credit pay generation charges from the same year and sets the rest to zero. Its wording leaves some
                doubt about which charges count, so we count each charge once.
              </li>
            )}
            {provider === 'sdge' && (
              <li>
                We have not confirmed how SDG&E's true-up treats generation credit if you buy generation from SDG&E. The
                room shown for generation could be wrong; check your last true-up bill.
              </li>
            )}
            {provider === 'cea' && (
              <li>
                We could not find Clean Energy Alliance's true-up rules, so its side is a range. Ask them what happens
                to unused credit.
              </li>
            )}
            <li>
              SDG&E says unused credit{' '}
              <a className={linkClass} target="_blank" rel="noopener noreferrer" href="https://www.sdge.com/solar/solar-billing-plan">rolls over until you use it</a>.
              {' '}Extra delivery credit may help in a later year, but only if that year has room.
            </li>
            <li>
              If you export more kWh than you import in a year, the bill adds a{' '}
              <a className={linkClass} target="_blank" rel="noopener noreferrer" href="https://www.sdge.com/solar/solar-billing-plan/UnderstandingYourSolarBill">true-up adjustment</a>.
              {' '}We assume credit can pay it.
            </li>
            <li>
              Payments for surplus kWh are left out: storing solar energy for a better hour does not add kWh.
            </li>
            <li>
              Losses mean 10% lost in the battery, an assumption, and the noon credit you give up by storing solar
              energy. Provider adders are left out. Credit cannot pay fixed or non-bypassable charges, so leave those out too.
            </li>
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}
