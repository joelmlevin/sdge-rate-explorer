/**
 * One calendar year of export prices, reduced to a 12-month by 24-hour table for
 * weekdays and another for weekends.
 *
 * Within a contract year, SDG&E's price depends only on the calendar year, the month,
 * the hour, and whether the day is a weekday (holidays are priced as weekend days),
 * so the first price found for each combination stands for all of them.
 */

import type { RateEntry } from '../types';
import type { HourlyRate } from './calendarUtils';

export type DayKind = 'weekday' | 'weekend';

export interface ScheduleRate extends HourlyRate {
  /** How many hours of the year have this price */
  hours: number;
}

/** Look up as schedule[dayKind][month - 1][hour] */
export type YearSchedule = Record<DayKind, (ScheduleRate | undefined)[][]>;

function emptyMonths(): (ScheduleRate | undefined)[][] {
  return Array.from({ length: 12 }, () => new Array<ScheduleRate | undefined>(24).fill(undefined));
}

/** Count one hour towards the schedule of the year it falls in */
export function addHour(
  schedules: Map<number, YearSchedule>,
  year: number, month: number, hour: number, dayKind: DayKind,
  generationRate: number, deliveryRate: number,
) {
  let schedule = schedules.get(year);
  if (!schedule) schedules.set(year, schedule = { weekday: emptyMonths(), weekend: emptyMonths() });
  const hours = schedule[dayKind][month - 1];
  const known = hours[hour];
  if (known) known.hours++;
  else hours[hour] = { hour, generationRate, deliveryRate, totalRate: generationRate + deliveryRate, hours: 1 };
}

/** The schedule for one calendar year, or null if the data does not cover it */
export function getYearSchedule(rates: RateEntry[], year: number): YearSchedule | null {
  const schedules = new Map<number, YearSchedule>();
  for (const r of rates) {
    if (r.year !== year) continue;
    addHour(schedules, year, r.month, r.hour, r.dayType === 'weekday' ? 'weekday' : 'weekend',
            r.generationRate ?? 0, r.deliveryRate ?? 0);
  }
  return schedules.get(year) ?? null;
}
