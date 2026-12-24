/**
 * Remembers the visitor's contract year in this browser.
 *
 * Storage can be missing, blocked (private windows, sandboxed frames) or cleared: Safari
 * deletes it after seven days of use without a visit to the site. The page address also
 * holds the year, so a bookmark keeps working in all of those cases.
 */

import { parseContractYear, type ContractYear } from '../config/contractYears';

const KEY = 'sdge-rate-explorer.contractYear';

export function recallContractYear(): ContractYear | null {
  try {
    return parseContractYear(window.localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function rememberContractYear(year: ContractYear): void {
  try {
    window.localStorage.setItem(KEY, String(year));
  } catch {
    // The app works the same without it, but asks again next time
  }
}
