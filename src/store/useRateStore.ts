/**
 * Zustand store for managing rate data and UI state
 * Keeps state management simple and centralized
 */

import { create } from 'zustand';
import type { RateEntry, RateFilters } from '../types';
import { loadRates, filterRates } from '../services/dataService';
import { pageHref, readPage, readUrlState, type Page } from '../utils/urlState';
import { recallContractYear, rememberContractYear } from '../utils/rememberedYear';
import type { ContractYear } from '../config/contractYears';

interface RateStore {
  // Data state
  allRates: RateEntry[];
  filteredRates: RateEntry[];
  isLoading: boolean;
  error: string | null;
  /** Null until the visitor chooses one, if neither the address nor an earlier visit named it */
  contractYear: ContractYear | null;
  page: Page;

  // Filter state
  filters: RateFilters;

  // Actions
  loadData: (year?: ContractYear) => Promise<void>;
  setFilters: (filters: Partial<RateFilters>) => void;
  resetFilters: () => void;
  switchContractYear: (year: ContractYear) => Promise<void>;
  openPage: (page: Page) => void;
}

/**
 * Default filters - show both generation and delivery rates for full picture
 */
const defaultFilters: RateFilters = {
  rateTypes: ['generation', 'delivery'],
};

/**
 * Main rate store
 */
export const useRateStore = create<RateStore>((set, get) => ({
  // Initial state
  allRates: [],
  filteredRates: [],
  isLoading: false,
  error: null,
  contractYear: readUrlState().contractYear ?? recallContractYear(),
  page: readPage(),
  filters: defaultFilters,

  // Load data for a specific contract year
  loadData: async (year?: ContractYear) => {
    const contractYear = year ?? get().contractYear;
    if (contractYear === null) return;
    // While other prices are on screen, contractYear stays theirs until the new ones arrive
    set({ isLoading: true, error: null, ...(get().allRates.length === 0 && { contractYear }) });

    try {
      const rates = await loadRates(contractYear);
      const filtered = filterRates(rates, get().filters);

      set({
        allRates: rates,
        filteredRates: filtered,
        isLoading: false,
        contractYear,
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to load data',
        isLoading: false,
      });
    }
  },

  // Update filters and re-filter data
  setFilters: (newFilters) => {
    const updatedFilters = { ...get().filters, ...newFilters };
    const filtered = filterRates(get().allRates, updatedFilters);

    set({
      filters: updatedFilters,
      filteredRates: filtered,
    });
  },

  // Reset filters to defaults
  resetFilters: () => {
    const filtered = filterRates(get().allRates, defaultFilters);

    set({
      filters: defaultFilters,
      filteredRates: filtered,
    });
  },

  // The visitor chose this contract year. It is remembered even if it is already on screen,
  // which it can be because of a shared link, and even if it then fails to load.
  switchContractYear: async (year: ContractYear) => {
    rememberContractYear(year);
    if (year === get().contractYear && get().allRates.length > 0) return;
    await get().loadData(year);
  },

  // Open another page as a step in the browser's history, so that Back returns from it
  openPage: (page: Page) => {
    try {
      window.history.pushState(null, '', pageHref(page));
    } catch {
      // Not allowed in sandboxed frames; the page still opens
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    set({ page });
  },
}));

/** The contract year, for the parts of the page that are only shown once it is known */
export function useContractYear(): ContractYear {
  const contractYear = useRateStore((state) => state.contractYear);
  if (contractYear === null) throw new Error('No contract year has been chosen');
  return contractYear;
}

window.addEventListener('popstate', () => useRateStore.setState({ page: readPage() }));
