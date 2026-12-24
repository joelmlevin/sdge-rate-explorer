/**
 * Contract Comparison - pick any two contract years and see how their rates differ,
 * by month and hour, in the calendar year on screen.
 * A secondary feature: it is a link until opened, and only then loads the rates it needs.
 */

import { useEffect, useState } from 'react';
import type { RateComponent } from '../../types';
import { AVAILABLE_CONTRACT_YEARS, type ContractYear } from '../../config/contractYears';
import { loadSchedules } from '../../services/dataService';
import { useRateStore } from '../../store/useRateStore';
import { designs } from '../../styles/designs';
import type { AnchoredScale } from '../../utils/anchoredScale';
import { getComponentRate } from '../../utils/calendarUtils';
import { toCents } from '../../utils/rateUtils';
import { isSameSchedule, type YearSchedule } from '../../utils/schedule';
import MonthHourGrid from './MonthHourGrid';

interface ContractComparisonProps {
  year: number;
  rateComponent: RateComponent;
  onMonthClick?: (month: number) => void;
}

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

function signed(value: number, digits: number): string {
  const size = Math.abs(value).toFixed(digits);
  if (Number(size) === 0) return size;
  return `${value < 0 ? '−' : '+'}${size}`;
}

/** The contract year furthest from this one, as a starting point for the comparison */
function furthestFrom(contractYear: ContractYear): ContractYear {
  return AVAILABLE_CONTRACT_YEARS.reduce((best, other) => (
    Math.abs(other - contractYear) > Math.abs(best - contractYear) ? other : best
  ));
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

type Loaded = Map<number, YearSchedule> | 'failed';

function Comparison({ year, rateComponent, onMonthClick }: ContractComparisonProps) {
  const { colors } = designs.minimal;
  const currentContract = useRateStore((state) => state.contractYear);
  // Until chosen here, the first follows the contract year at the top of the page
  const [chosenFirst, setChosenFirst] = useState<ContractYear | null>(null);
  const [chosenSecond, setChosenSecond] = useState<ContractYear | null>(null);
  const first = chosenFirst ?? currentContract;
  const second = chosenSecond && chosenSecond !== first ? chosenSecond : furthestFrom(first);

  const [loaded, setLoaded] = useState<Partial<Record<ContractYear, Loaded>>>({});
  const [attempt, setAttempt] = useState(0);

  // One file at a time, because each takes several megabytes while it is being read
  useEffect(() => {
    let isCurrent = true;
    (async () => {
      for (const contractYear of [first, second]) {
        const result: Loaded = await loadSchedules(contractYear).catch(() => 'failed' as const);
        if (!isCurrent) return;
        setLoaded((previous) => ({ ...previous, [contractYear]: result }));
      }
    })();
    return () => { isCurrent = false; };
  }, [first, second, attempt]);

  const select = (label: string, value: ContractYear, other: ContractYear, onChange: (contractYear: ContractYear) => void) => (
    <select value={value} aria-label={label}
            onChange={(e) => onChange(Number(e.target.value) as ContractYear)}
            className="h-10 sm:h-11 pc:h-7 px-1.5 sm:px-3 border border-black bg-white text-base sm:text-sm pc:text-[13px] cursor-pointer">
      {AVAILABLE_CONTRACT_YEARS.map((contractYear) => (
        <option key={contractYear} value={contractYear} disabled={contractYear === other}>
          {contractYear}
        </option>
      ))}
    </select>
  );

  const message = (text: string) => <p className="px-4 pb-3 text-sm sm:text-base">{text}</p>;

  const result = () => {
    const failed = [first, second].filter((contractYear) => loaded[contractYear] === 'failed');
    if (failed.length > 0) {
      return (
        <p className="px-4 pb-3 text-sm sm:text-base">
          Could not load {failed.join(' or ')}.{' '}
          <button type="button" className="text-[#0000ee] underline cursor-pointer"
                  onClick={() => { setLoaded({}); setAttempt(attempt + 1); }}>
            Try again
          </button>
        </p>
      );
    }
    const firstYears = loaded[first];
    const secondYears = loaded[second];
    if (!(firstYears instanceof Map) || !(secondYears instanceof Map)) return message('Loading…');

    const a = firstYears.get(year);
    const b = secondYears.get(year);
    if (!a || !b) {
      return message(`Contract year ${[!a && first, !b && second].filter(Boolean).join(' and ')} has no rates for ${year}.`);
    }

    return (
      <>
        {isSameSchedule(a, b) && message(`These two contract years have identical rates in ${year}.`)}
        <div className="border-t" style={{ borderColor: colors.border }}>
          <MonthHourGrid
            title={`${year} difference (¢/kWh): ${first} minus ${second}`}
            scale={DIFFERENCE_SCALE}
            legendEnds={[`${first} is lower`, `${first} is higher`]}
            phoneNote={`${first} minus ${second}, in whole cents per kWh.`}
            onMonthClick={onMonthClick}
            getCell={(dayKind, month, hour) => {
              const rateA = a[dayKind][month - 1][hour];
              const rateB = b[dayKind][month - 1][hour];
              if (!rateA || !rateB) return null;
              const centsA = toCents(getComponentRate(rateA, rateComponent));
              const centsB = toCents(getComponentRate(rateB, rateComponent));
              const difference = centsA - centsB;
              return {
                value: difference,
                text: signed(difference, 1),
                shortText: signed(difference, 0),
                exact: `${signed(difference, 2)}¢`,
                detail: `${first}: ${centsA.toFixed(2)}¢, ${second}: ${centsB.toFixed(2)}¢`,
              };
            }}
          />
        </div>
      </>
    );
  };

  return (
    <div style={{ color: colors.text.primary }}>
      <div className="px-4 pb-3 flex flex-wrap items-center gap-2 text-sm sm:text-base">
        {select('First contract year', first, second, setChosenFirst)}
        <span>minus</span>
        {select('Second contract year', second, first, setChosenSecond)}
      </div>
      {result()}
    </div>
  );
}
