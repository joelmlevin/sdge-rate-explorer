/**
 * Keeps what is on screen in the page address, so that it can be bookmarked or shared,
 * e.g. ?contract=2026&view=month&date=2027-08-12&rate=generation
 *
 * Defaults are left out. The contract year has no default, so it is always in the address,
 * and is null if the address does not name one.
 *
 * ?page=credits opens the credit page instead of the prices. The other parameters stay in
 * the address, so the way back leads to the same view.
 */

import { format, isValid, parse } from 'date-fns';
import { parseContractYear, type ContractYear } from '../config/contractYears';
import type { RateComponent } from '../types';

export const VIEW_MODES = ['day', 'week', 'month', 'year'] as const;
export type ViewMode = typeof VIEW_MODES[number];
const RATE_COMPONENTS: readonly RateComponent[] = ['total', 'generation', 'delivery'];

export interface UrlState {
  contractYear: ContractYear | null;
  viewMode: ViewMode;
  date: Date;
  rateComponent: RateComponent;
}

const DATE_FORMAT = 'yyyy-MM-dd';

function defaults(): UrlState {
  return { contractYear: null, viewMode: 'week', date: new Date(), rateComponent: 'total' };
}

/** A real calendar date in this century, or undefined (2026-02-31 is not a date) */
function parseDate(text: string | null): Date | undefined {
  if (!text || !/^20\d\d-\d\d-\d\d$/.test(text)) return undefined;
  const date = parse(text, DATE_FORMAT, new Date());
  return isValid(date) ? date : undefined;
}

/** Read the address. Each missing or invalid parameter falls back to its own default. */
export function readUrlState(search: string = window.location.search): UrlState {
  const params = new URLSearchParams(search);
  const fallback = defaults();
  return {
    contractYear: parseContractYear(params.get('contract')),
    viewMode: VIEW_MODES.find((mode) => mode === params.get('view')) ?? fallback.viewMode,
    date: parseDate(params.get('date')) ?? fallback.date,
    rateComponent: RATE_COMPONENTS.find((component) => component === params.get('rate')) ?? fallback.rateComponent,
  };
}

/** Update the address without adding a step to the browser's history */
export function writeUrlState(state: UrlState): void {
  const toParams = ({ contractYear, viewMode, date, rateComponent }: UrlState) => ({
    contract: String(contractYear),
    view: viewMode,
    date: format(date, DATE_FORMAT),
    rate: rateComponent,
  });

  try {
    const url = new URL(window.location.href);
    const fallback = Object.entries(toParams(defaults()));
    Object.entries(toParams(state)).forEach(([name, value], i) => {
      if (value === fallback[i][1]) url.searchParams.delete(name);
      else url.searchParams.set(name, value);
    });
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
  } catch {
    // Sandboxed frames forbid this, and some browsers limit how often it can be called.
    // The app works the same without it.
  }
}

export type Page = 'prices' | 'credits';

export function readPage(search: string = window.location.search): Page {
  return new URLSearchParams(search).get('page') === 'credits' ? 'credits' : 'prices';
}

/** The current address, but for another page */
export function pageHref(page: Page): string {
  const url = new URL(window.location.href);
  if (page === 'prices') url.searchParams.delete('page');
  else url.searchParams.set('page', page);
  return url.href;
}
