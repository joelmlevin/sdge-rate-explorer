/**
 * How much more export credit a customer can use before their true-up, and what one more
 * exported kWh is worth. Pure arithmetic: dollars and $/kWh in, no page or storage access.
 *
 * Generation and delivery credit are two separate accounts. Each pays only its own kind
 * of charge, so nothing here ever moves money from one side to the other.
 */

import type { DayKind, YearSchedule } from './schedule';

export const SIDES = ['generation', 'delivery'] as const;
export type Side = typeof SIDES[number];

export const PROVIDERS = ['sdge', 'sdcp', 'cea'] as const;
export type Provider = typeof PROVIDERS[number];

/** Share of the energy put into a home battery that comes back out. An assumption. */
export const BATTERY_EFFICIENCY = 0.9;

/** From a bill, in dollars. Undefined means left blank, which is not the same as zero. */
export interface SideInput {
  /** Unused credit, as of the latest bill */
  creditLeft?: number;
  /** Charges this bill year that credit has not covered yet */
  uncovered?: number;
  /** Import charges expected from now to the true-up */
  chargesToCome?: number;
  /** Credit expected from now to the true-up without exporting anything extra */
  creditToCome?: number;
}

/** What is known about one side's true-up, from published rules */
export interface SideRule {
  /** Can credit earned later pay charges from earlier in the bill year? */
  coversEarlierCharges: boolean | 'unknown';
  /** What happens to credit beyond the year's charges */
  leftover: 'carries' | 'lost' | 'unconfirmed' | 'unknown';
}

export function sideRule(provider: Provider, side: Side): SideRule {
  if (side === 'delivery') return { coversEarlierCharges: true, leftover: 'carries' };
  if (provider === 'sdcp') return { coversEarlierCharges: true, leftover: 'lost' };
  if (provider === 'sdge') return { coversEarlierCharges: true, leftover: 'unconfirmed' };
  return { coversEarlierCharges: 'unknown', leftover: 'unknown' };
}

/**
 * missing: not enough was entered. covered: credit in hand already meets every charge to come.
 * room: more credit can be used. unsure: there may be room, but an unknown could fill it.
 */
export type SideStatus = 'missing' | 'covered' | 'room' | 'unsure';

export interface SideResult {
  status: SideStatus;
  /** Room for more credit in dollars; negative is excess. -Infinity is "no lower limit known". */
  roomLow: number;
  roomHigh: number;
}

export function assessSide(input: SideInput, rule: SideRule): SideResult {
  const { creditLeft, uncovered, chargesToCome, creditToCome } = input;
  if (chargesToCome === undefined || (creditLeft === undefined && uncovered === undefined)) {
    return { status: 'missing', roomLow: -Infinity, roomHigh: Infinity };
  }
  const roomHigh = (uncovered ?? 0) + chargesToCome - (creditLeft ?? 0) - (creditToCome ?? 0);
  const roomLow = creditToCome === undefined
    ? -Infinity
    : roomHigh - (rule.coversEarlierCharges === true ? 0 : uncovered ?? 0);
  const status = roomHigh <= 0 ? 'covered' : roomLow > 0 ? 'room' : 'unsure';
  return { status, roomLow, roomHigh };
}

/** A run of high-price hours in one month, on weekdays or on weekends and holidays. Prices in $/kWh. */
export interface PricePeriod {
  year: number;
  /** 1-12 */
  month: number;
  dayKind: DayKind;
  startHour: number;
  /** Exclusive: 21 means the run ends at 9 PM */
  endHour: number;
  price: Record<Side, number>;
  /** What the same solar energy earns if it is exported around noon instead of stored */
  noonPrice: Record<Side, number>;
}

const NOON_HOURS = [10, 11, 12, 13];
/** Hours that pay at least this share of the day's best price belong to the same run */
const RUN_SHARE = 0.75;

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function listedPrice({ price }: PricePeriod): number {
  return price.generation + price.delivery;
}

/**
 * The best runs of hours of every month and day type, starting with a given month. Each
 * inner list is one month and day type: the best run by listed price, then by generation
 * price alone and by delivery price alone, which can peak at other hours.
 */
export function pricePeriods(
  scheduleFor: (year: number) => YearSchedule | null,
  from: { year: number; month: number }, months: number,
): PricePeriod[][] {
  const periods: PricePeriod[][] = [];
  for (let i = 0; i < months; i++) {
    const year = from.year + Math.floor((from.month - 1 + i) / 12);
    const month = (from.month - 1 + i) % 12 + 1;
    const schedule = scheduleFor(year);
    if (!schedule) continue;
    for (const dayKind of ['weekday', 'weekend'] as const) {
      const hours = schedule[dayKind][month - 1].filter((hour) => hour !== undefined);
      if (hours.length < 24) continue;
      const noon = NOON_HOURS.map((hour) => hours[hour]);
      periods.push((['totalRate', 'generationRate', 'deliveryRate'] as const).map((rate) => {
        const best = hours.reduce((a, b) => (b[rate] > a[rate] ? b : a));
        const inRun = (hour: number) => hours[hour][rate] >= best[rate] * RUN_SHARE;
        let startHour = best.hour;
        let endHour = best.hour + 1;
        while (startHour > 0 && inRun(startHour - 1)) startHour--;
        while (endHour < 24 && inRun(endHour)) endHour++;
        const run = hours.slice(startHour, endHour);
        return {
          year, month, dayKind, startHour, endHour,
          price: { generation: average(run.map((h) => h.generationRate)), delivery: average(run.map((h) => h.deliveryRate)) },
          noonPrice: { generation: average(noon.map((h) => h.generationRate)), delivery: average(noon.map((h) => h.deliveryRate)) },
        };
      }));
    }
  }
  return periods;
}

/** What one more battery kWh earns and what is left after costs, counting only these sides */
function perKwh(period: PricePeriod, usable: readonly Side[], wear: number): { worth: number; net: number } {
  const sum = (price: Record<Side, number>) => usable.reduce((total, side) => total + price[side], 0);
  const worth = sum(period.price);
  // The battery is filled with solar that could have been exported around noon. Filling it
  // for one kWh out takes more than one kWh in.
  return { worth, net: worth - wear - sum(period.noonPrice) / BATTERY_EFFICIENCY };
}

export interface PeriodResult {
  period: PricePeriod;
  /** $/kWh this bill year. Low counts only sides that surely have room, high adds the unsure ones. */
  worthLow: number;
  worthHigh: number;
  netLow: number;
  netHigh: number;
}

export type SideResults = Record<Side, SideResult>;

export function assessPeriod(period: PricePeriod, sides: SideResults, wear: number): PeriodResult {
  const surely = SIDES.filter((side) => sides[side].status === 'room');
  const possibly = SIDES.filter((side) => sides[side].status !== 'covered');
  const low = perKwh(period, surely, wear);
  const high = perKwh(period, possibly, wear);
  return {
    period,
    worthLow: low.worth,
    worthHigh: high.worth,
    netLow: Math.min(low.net, high.net),
    netHigh: Math.max(low.net, high.net),
  };
}

/** Other hours replace the highest listed price only if they are better by at least this ($/kWh) */
const WORTH_MOVING = 0.01;

/** One month and day type at the hours that suit the sides with room */
export function assessBestHours([byListedPrice, ...others]: PricePeriod[], sides: SideResults, wear: number): PeriodResult {
  return others.map((period) => assessPeriod(period, sides, wear)).reduce(
    (best, other) => (other.netHigh >= best.netHigh + WORTH_MOVING ? other : best),
    assessPeriod(byListedPrice, sides, wear),
  );
}

/**
 * About how many kWh to export in this period before it stops paying this well. As one side
 * fills up, a kWh is worth only what the other side still pays. Once that leaves less than
 * half of the first gain, the count ends.
 */
export function kwhWorthExporting(period: PricePeriod, sides: SideResults, wear: number): number {
  const room = SIDES.filter((side) => sides[side].status === 'room')
    .map((side) => ({ side, dollars: sides[side].roomLow }));
  const gain = () => perKwh(period, room.map(({ side }) => side), wear).net;
  const firstGain = gain();
  let kwh = 0;
  while (room.length > 0 && gain() > 0 && gain() >= firstGain / 2) {
    const kwhToFill = room.map(({ side, dollars }) => (period.price[side] > 0 ? dollars / period.price[side] : Infinity));
    const step = Math.min(...kwhToFill);
    if (step === Infinity) break;
    kwh += step;
    room.forEach((entry) => { entry.dollars -= step * period.price[entry.side]; });
    room.splice(kwhToFill.indexOf(step), 1);
  }
  return kwh;
}

export type Verdict =
  /** Both sides are covered (or as good as covered) */
  | { kind: 'full' }
  /** Even with room, no listed price before the true-up beats the costs */
  | { kind: 'low-price' }
  | { kind: 'export'; best: PeriodResult; kwh: number }
  | { kind: 'unsure'; sides: Side[] };

export function decide(periods: PeriodResult[], sides: SideResults, wear: number): Verdict {
  if (SIDES.every((side) => sides[side].status === 'covered')) return { kind: 'full' };
  if (periods.every(({ netHigh }) => netHigh <= 0)) return { kind: 'low-price' };

  const best = periods.reduce((a, b) => (b.netLow > a.netLow ? b : a));
  const kwh = best.netLow > 0 ? kwhWorthExporting(best.period, sides, wear) : 0;
  if (kwh >= 1) return { kind: 'export', best, kwh };

  const open = SIDES.filter((side) => sides[side].status === 'missing' || sides[side].status === 'unsure');
  return open.length > 0 ? { kind: 'unsure', sides: open } : { kind: 'full' };
}
