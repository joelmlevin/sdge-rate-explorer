/**
 * Contract Comparison - how the rates on screen differ from other contract years.
 * A secondary feature: it is a link until opened, and only then loads the other years.
 */

import { useEffect, useMemo, useState } from 'react';
import type { RateEntry, RateComponent } from '../../types';
import { AVAILABLE_CONTRACT_YEARS, type ContractYear } from '../../config/contractYears';
import { loadSchedules } from '../../services/dataService';
import { useRateStore } from '../../store/useRateStore';
import { designs } from '../../styles/designs';
import type { AnchoredScale } from '../../utils/anchoredScale';
import { getComponentRate } from '../../utils/calendarUtils';
import { toCents } from '../../utils/rateUtils';
import { DAY_KINDS, getYearSchedule, isSameSchedule, type YearSchedule } from '../../utils/schedule';
import MonthHourGrid from './MonthHourGrid';

interface ContractComparisonProps {
  rates: RateEntry[];
  year: number;
  rateComponent: RateComponent;
  onMonthClick?: (month: number) => void;
}

/** Contract years with the same prices in the calendar year on screen */
interface Group {
  contractYears: ContractYear[];
  schedule: YearSchedule;
}

const PERIODS = [
  { label: 'All hours', from: 0, to: 24 },
  { label: '9 AM to 4 PM', from: 9, to: 16 },
  { label: '4 PM to 9 PM', from: 16, to: 21 },
];

// Brown (lower) -> near-white (no difference) -> blue (higher), one color per anchor
const DIFFERENCE_COLORS = [
  [140, 81, 10], [219, 172, 98], [246, 232, 204],
  [247, 247, 247],
  [215, 230, 242], [110, 173, 212], [24, 84, 146],
];
const DIFFERENCE_SCALE: AnchoredScale = {
  anchors: [-100, -10, -1, 0, 1, 10, 100],
  ramp: (position) => {
    const index = position * (DIFFERENCE_COLORS.length - 1);
    const from = DIFFERENCE_COLORS[Math.floor(index)];
    const to = DIFFERENCE_COLORS[Math.ceil(index)];
    return `rgb(${from.map((c, i) => Math.round(c + (to[i] - c) * (index % 1))).join(', ')})`;
  },
  label: (cents, i) => (i === 0 ? '≤−100' : i === 6 ? '≥100' : signed(cents, 0)),
};

const listFormat = new Intl.ListFormat('en');
const list = (contractYears: ContractYear[]) => listFormat.format(contractYears.map(String));

function signed(value: number, digits: number): string {
  const size = Math.abs(value).toFixed(digits);
  if (Number(size) === 0) return size;
  return `${value < 0 ? '−' : '+'}${size}`;
}

export default function ContractComparison(props: ContractComparisonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-t" style={{ borderColor: designs.minimal.colors.border }}>
      <button type="button" onClick={() => setIsOpen(!isOpen)} aria-expanded={isOpen}
              className="min-h-11 pc:min-h-9 px-4 text-sm sm:text-base text-[#0000ee] underline cursor-pointer">
        {isOpen ? 'Hide contract year comparison' : 'Compare contract years'}
      </button>
      {isOpen && <Comparison {...props} />}
    </div>
  );
}

function Comparison({ rates, year, rateComponent, onMonthClick }: ContractComparisonProps) {
  const contractYear = useRateStore((state) => state.contractYear);
  const { colors } = designs.minimal;
  // null means that the contract year failed to load
  const [loaded, setLoaded] = useState<Partial<Record<ContractYear, Map<number, YearSchedule> | null>>>({});
  const [attempt, setAttempt] = useState(0);
  const [chosen, setChosen] = useState<ContractYear | null>(null);

  const others = AVAILABLE_CONTRACT_YEARS.filter((other) => other !== contractYear);

  // One file at a time, because each takes several megabytes while it is being read
  useEffect(() => {
    let isCurrent = true;
    (async () => {
      for (const other of AVAILABLE_CONTRACT_YEARS) {
        if (other === contractYear) continue;
        const schedules = await loadSchedules(other).catch(() => null);
        if (!isCurrent) return;
        setLoaded((previous) => ({ ...previous, [other]: schedules }));
      }
    })();
    return () => { isCurrent = false; };
  }, [contractYear, attempt]);

  const current = useMemo(() => getYearSchedule(rates, year), [rates, year]);

  if (!current) return null;
  if (others.some((other) => loaded[other] === undefined)) {
    return <p className="px-4 pb-3 text-sm" style={{ color: colors.text.secondary }}>Loading the other contract years…</p>;
  }

  const groups: Group[] = [{ contractYears: [contractYear], schedule: current }];
  const uncovered: ContractYear[] = [];
  for (const other of others) {
    if (!loaded[other]) continue;
    const schedule = loaded[other].get(year);
    if (!schedule) {
      uncovered.push(other);
      continue;
    }
    const match = groups.find((group) => isSameSchedule(group.schedule, schedule));
    if (match) match.contractYears.push(other);
    else groups.push({ contractYears: [other], schedule });
  }
  const failed = others.filter((other) => loaded[other] === null);
  const [own, ...different] = groups;
  const compared = different.find((group) => chosen && group.contractYears.includes(chosen)) ?? different[0];

  return (
    <div>
      <div className="px-4 pb-3 text-sm sm:text-base leading-snug" style={{ color: colors.text.primary }}>
        {groups.filter((group) => group.contractYears.length > 1).map((group) => (
          <p key={group.contractYears[0]}>
            Contract years {list([...group.contractYears].sort())} have identical rates in {year}.
          </p>
        ))}
        {uncovered.length > 0 && (
          <p>
            {uncovered.length > 1 ? `Contract years ${list(uncovered)} have` : `Contract year ${uncovered[0]} has`} no rates for {year}.
          </p>
        )}
        {failed.length > 0 && (
          <p>
            Could not load {list(failed)}.{' '}
            <button type="button" className="text-[#0000ee] underline cursor-pointer"
                    onClick={() => {
                      setLoaded((previous) => Object.fromEntries(Object.entries(previous).filter(([, schedules]) => schedules)));
                      setAttempt(attempt + 1);
                    }}>
              Try again
            </button>
          </p>
        )}
        {!compared && failed.length === 0 && <p>There is no other set of rates to compare for {year}.</p>}

        {different.length > 1 && (
          <div className="mt-2 flex">
            {different.map((group) => (
              <button key={group.contractYears[0]} type="button" onClick={() => setChosen(group.contractYears[0])}
                      aria-pressed={group === compared}
                      className="h-11 pc:h-7 px-3 -ml-px first:ml-0 border border-black text-sm pc:text-[13px] cursor-pointer"
                      style={{
                        backgroundColor: group === compared ? colors.accent : colors.surface,
                        color: group === compared ? '#FFFFFF' : colors.text.primary,
                      }}>
                {group.contractYears.join(' / ')}
              </button>
            ))}
          </div>
        )}
      </div>

      {compared && (
        <Difference own={own} other={compared} contractYear={contractYear} year={year}
                    rateComponent={rateComponent} onMonthClick={onMonthClick} />
      )}
    </div>
  );
}

interface DifferenceProps {
  own: Group;
  other: Group;
  contractYear: ContractYear;
  year: number;
  rateComponent: RateComponent;
  onMonthClick?: (month: number) => void;
}

function Difference({ own, other, contractYear, year, rateComponent, onMonthClick }: DifferenceProps) {
  const { colors } = designs.minimal;
  const otherName = other.contractYears.join('/');
  const rateName = rateComponent === 'total' ? 'rate' : `${rateComponent} rate`;

  // Every hour of the year that both have a rate for, in cents
  const hours = DAY_KINDS.flatMap((dayKind) => own.schedule[dayKind].flatMap((ownHours, month) => (
    ownHours.flatMap((rate, hour) => {
      const otherRate = other.schedule[dayKind][month][hour];
      return rate && otherRate ? [{
        hour,
        count: rate.hours,
        own: toCents(getComponentRate(rate, rateComponent)),
        other: toCents(getComponentRate(otherRate, rateComponent)),
      }] : [];
    })
  )));
  const countHours = (matches: (difference: number) => boolean) => (
    hours.reduce((sum, h) => (matches(h.own - h.other) ? sum + h.count : sum), 0).toLocaleString('en-US')
  );
  // The published rates have four decimals of a dollar, so anything under 0.005¢ is zero
  const higher = countHours((difference) => difference > 0.005);
  const lower = countHours((difference) => difference < -0.005);

  const averages = PERIODS.map(({ label, from, to }) => {
    const inPeriod = hours.filter((h) => h.hour >= from && h.hour < to);
    const total = inPeriod.reduce((sum, h) => sum + h.count, 0);
    const average = (which: 'own' | 'other') => inPeriod.reduce((sum, h) => sum + h[which] * h.count, 0) / total;
    return { label, own: average('own'), other: average('other') };
  });

  const cellClass = 'border border-black px-1.5 sm:px-3 py-1 font-normal text-right first:text-left';

  return (
    <>
      <div className="px-4 pb-3 text-sm sm:text-base leading-snug" style={{ color: colors.text.primary }}>
        <h3 className="mb-1 text-base sm:text-lg font-bold">
          Contract year {contractYear} compared with {otherName}, for calendar year {year}
        </h3>
        <p>The {contractYear} {rateName} is higher in {higher} hours of the year and lower in {lower}.</p>

        <table className="my-2 border-collapse max-[359px]:text-xs tabular-nums">
          <thead>
            <tr>
              <th scope="col" className={cellClass}>Simple average, ¢/kWh</th>
              <th scope="col" className={cellClass}>{contractYear}</th>
              <th scope="col" className={cellClass}>{otherName}</th>
              <th scope="col" className={cellClass}>Difference</th>
            </tr>
          </thead>
          <tbody>
            {averages.map((average) => (
              <tr key={average.label}>
                <th scope="row" className={`${cellClass} whitespace-nowrap`}>{average.label}</th>
                <td className={cellClass}>{average.own.toFixed(1)}</td>
                <td className={cellClass}>{average.other.toFixed(1)}</td>
                <td className={cellClass}>{signed(average.own - average.other, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="max-w-3xl text-xs sm:text-sm" style={{ color: colors.text.secondary }}>
          These averages count every hour equally, but no home exports equally at every hour.
          They are not an estimate of what you would earn: that depends on when you export, and how much.
        </p>
      </div>

      <div className="border-t" style={{ borderColor: colors.border }}>
        <MonthHourGrid
          title={`Difference by month and hour (¢/kWh): ${contractYear} minus ${otherName}`}
          scale={DIFFERENCE_SCALE}
          legendEnds={[`${contractYear} is lower`, `${contractYear} is higher`]}
          phoneNote={`${contractYear} minus ${otherName}, in whole cents per kWh.`}
          onMonthClick={onMonthClick}
          getCell={(dayKind, month, hour) => {
            const rate = own.schedule[dayKind][month - 1][hour];
            const otherRate = other.schedule[dayKind][month - 1][hour];
            if (!rate || !otherRate) return null;
            const ownCents = toCents(getComponentRate(rate, rateComponent));
            const otherCents = toCents(getComponentRate(otherRate, rateComponent));
            const difference = ownCents - otherCents;
            return {
              value: difference,
              text: signed(difference, 1),
              shortText: signed(difference, 0),
              exact: `${signed(difference, 2)}¢`,
              detail: `${contractYear}: ${ownCents.toFixed(2)}¢, ${otherName}: ${otherCents.toFixed(2)}¢`,
            };
          }}
        />
      </div>
    </>
  );
}
