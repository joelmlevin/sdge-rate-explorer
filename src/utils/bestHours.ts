/**
 * The best-paying run of hours for each month and day type
 */

import type { DayKind, YearSchedule } from './schedule';

/** Prices in $/kWh, averaged over the run */
export interface BestHours {
  year: number;
  /** 1-12 */
  month: number;
  dayKind: DayKind;
  startHour: number;
  /** Exclusive: 21 means the run ends at 9 PM */
  endHour: number;
  generation: number;
  delivery: number;
}

/** Neighboring hours that pay at least this share of the best hour belong to its run */
const RUN_SHARE = 0.75;

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function bestHours(schedule: YearSchedule, year: number, month: number, dayKind: DayKind): BestHours | null {
  const hours = schedule[dayKind][month - 1].filter((hour) => hour !== undefined);
  if (hours.length < 24) return null;

  const best = hours.reduce((a, b) => (b.totalRate > a.totalRate ? b : a));
  const inRun = (hour: number) => hours[hour].totalRate >= best.totalRate * RUN_SHARE;
  let startHour = best.hour;
  let endHour = best.hour + 1;
  while (startHour > 0 && inRun(startHour - 1)) startHour--;
  while (endHour < 24 && inRun(endHour)) endHour++;

  const run = hours.slice(startHour, endHour);
  return {
    year, month, dayKind, startHour, endHour,
    generation: average(run.map((hour) => hour.generationRate)),
    delivery: average(run.map((hour) => hour.deliveryRate)),
  };
}
