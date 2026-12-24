/**
 * Year Rate Grid - every distinct export rate of a calendar year, by month and hour
 */

import { useMemo } from 'react';
import type { RateEntry, RateComponent } from '../../types';
import { getComponentRate } from '../../utils/calendarUtils';
import { getColorForRate } from '../../utils/colorScale';
import type { AnchoredScale } from '../../utils/anchoredScale';
import { toCents } from '../../utils/rateUtils';
import { getYearSchedule } from '../../utils/schedule';
import MonthHourGrid from './MonthHourGrid';

interface YearRateGridProps {
  rates: RateEntry[];
  year: number;
  rateComponent: RateComponent;
  onMonthClick?: (month: number) => void;
}

const RATE_SCALE: AnchoredScale = {
  // Ends at a dollar: the highest prices, up to $4 in the 2023 and 2024 contracts, share a color
  anchors: [0, 2, 5, 10, 20, 40, 70, 100],
  ramp: (position) => getColorForRate(position, 'viridis'),
  label: (cents) => (cents === 0 ? '0¢' : cents === 100 ? '100+' : `${cents}`),
};

const TITLES: Record<RateComponent, string> = {
  total: 'Total rate by month and hour (¢/kWh)',
  generation: 'Generation rate by month and hour (¢/kWh)',
  delivery: 'Delivery rate by month and hour (¢/kWh)',
};

export default function YearRateGrid({ rates, year, rateComponent, onMonthClick }: YearRateGridProps) {
  const schedule = useMemo(() => getYearSchedule(rates, year), [rates, year]);
  if (!schedule) return <p className="p-4 sm:p-12 text-center text-gray-500">No data available for {year}.</p>;

  return (
    <MonthHourGrid
      title={TITLES[rateComponent]}
      scale={RATE_SCALE}
      phoneNote="Rates of 10¢ or more are rounded to whole cents."
      onMonthClick={onMonthClick}
      getCell={(dayKind, month, hour) => {
        const rate = schedule[dayKind][month - 1][hour];
        if (!rate) return null;
        const cents = toCents(getComponentRate(rate, rateComponent));
        const oneDecimal = cents.toFixed(1);
        return {
          value: cents,
          text: oneDecimal,
          shortText: Number(oneDecimal) < 10 ? oneDecimal : cents.toFixed(0),
          exact: `${cents.toFixed(2)}¢`,
          detail: `Gen ${toCents(rate.generationRate).toFixed(2)}¢ + Del ${toCents(rate.deliveryRate).toFixed(2)}¢`,
        };
      }}
    />
  );
}
