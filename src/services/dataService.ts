/**
 * Data service for loading and processing SDGE rate data
 * Loads optimized JSON format (generated from CSV via preprocess-rates.js)
 */

import type { RateEntry, RateFilters } from '../types';
import { getMonthName, getDayOfWeekName } from '../utils/dateUtils';
import { toCents } from '../utils/rateUtils';
import { addHour, addRate, type YearSchedule } from '../utils/schedule';
import { AVAILABLE_CONTRACT_YEARS, DEFAULT_CONTRACT_YEAR, type ContractYear } from '../config/contractYears';

// In-memory cache for processed data (per contract year)
const cachedRates: Map<ContractYear, RateEntry[]> = new Map();
const cachePromises: Map<ContractYear, Promise<RateEntry[]>> = new Map();
const schedulePromises: Map<ContractYear, Promise<Map<number, YearSchedule>>> = new Map();

// Type for the optimized JSON format
interface OptimizedRateData {
  meta: {
    generated: string;
    version: string;
    dateRange: [string, string];
    totalHours: number;
    totalDays: number;
    description: string;
    format: string;
    fields: string[];
    dayTypes: Record<string, string>;
  };
  data: Array<[
    string,  // date
    number,  // hour
    number,  // generation
    number,  // delivery
    number,  // total
    string   // dayType (w/e/h)
  ]>;
}

async function fetchRateFile(contractYear: ContractYear): Promise<OptimizedRateData> {
  // Use import.meta.env.BASE_URL to get the correct base path for both dev and production
  const basePath = import.meta.env.BASE_URL || '/';
  const response = await fetch(`${basePath}rates-${contractYear}.json`);

  if (!response.ok) {
    throw new Error(`Failed to load rates for ${contractYear}: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * Load a contract year for comparison only, as one schedule per calendar year.
 * This keeps a few thousand prices in memory instead of about 175,000 rate entries.
 */
export function loadSchedules(contractYear: ContractYear): Promise<Map<number, YearSchedule>> {
  const existingPromise = schedulePromises.get(contractYear);
  if (existingPromise) return existingPromise;

  const loadPromise = (async () => {
    const schedules = new Map<number, YearSchedule>();
    const cached = cachedRates.get(contractYear);
    if (cached) {
      for (const rate of cached) addRate(schedules, rate);
    } else {
      const { data } = await fetchRateFile(contractYear);
      for (const [date, hour, generationRate, deliveryRate, , dayType] of data) {
        addHour(schedules, Number(date.slice(0, 4)), Number(date.slice(5, 7)), hour,
                dayType === 'w' ? 'weekday' : 'weekend', generationRate, deliveryRate);
      }
    }
    return schedules;
  })();

  schedulePromises.set(contractYear, loadPromise);
  // Forget a failed load so that it can be tried again
  loadPromise.catch(() => schedulePromises.delete(contractYear));
  return loadPromise;
}

/**
 * Load and parse the optimized JSON file for a specific contract year
 * Uses caching to avoid re-parsing on subsequent calls
 * @param contractYear The contract year to load (2023, 2024, 2025, or 2026)
 */
export async function loadRates(contractYear: ContractYear = DEFAULT_CONTRACT_YEAR): Promise<RateEntry[]> {
  // Validate contract year
  if (!AVAILABLE_CONTRACT_YEARS.includes(contractYear)) {
    throw new Error(`Invalid contract year: ${contractYear}. Available years: ${AVAILABLE_CONTRACT_YEARS.join(', ')}`);
  }

  // Return cached data if available
  const cached = cachedRates.get(contractYear);
  if (cached) {
    return cached;
  }

  // Return existing promise if already loading
  const existingPromise = cachePromises.get(contractYear);
  if (existingPromise) {
    return existingPromise;
  }

  // Start loading
  const loadPromise = (async () => {
    try {
      const json = await fetchRateFile(contractYear);
      const processed = processOptimizedData(json);

      // Cache the processed data
      cachedRates.set(contractYear, processed);

      return processed;
    } catch (error) {
      // Reset promise on error so it can be retried
      cachePromises.delete(contractYear);
      throw new Error(`Failed to load rates for ${contractYear}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  })();

  cachePromises.set(contractYear, loadPromise);
  return loadPromise;
}

/**
 * Process optimized JSON data into RateEntry objects
 * Format: [date, hour, generation, delivery, total, dayType]
 */
function processOptimizedData(data: OptimizedRateData): RateEntry[] {
  const dayTypeMap: Record<string, 'weekday' | 'weekend' | 'holiday'> = {
    'w': 'weekday',
    'e': 'weekend',
    'h': 'holiday'
  };

  // Rows are grouped by date, so the calendar fields are worked out once per day
  // rather than once per hour. This roughly halves processing time on phones.
  let calendar = { date: '', month: 0, monthName: '', year: 0, dayOfWeek: 0, dayOfWeekName: '' };

  return data.data.map((entry) => {
    const [date, hour, generationRate, deliveryRate, totalRate, dayTypeCode] = entry;

    // Create timestamp string (Pacific Time)
    const timestamp = `${date}T${String(hour).padStart(2, '0')}:00:00-08:00`;

    // Parse date components from the Pacific calendar date.
    // NOTE: `new Date("YYYY-MM-DD")` parses as UTC midnight, which rolls back to the
    // previous day when read with local getters in a negative-offset timezone (e.g.
    // Pacific). Appending a time forces local-midnight parsing, so the calendar date
    // -- and thus month/year/dayOfWeek -- is correct regardless of the browser's TZ.
    if (date !== calendar.date) {
      const dateObj = new Date(`${date}T00:00:00`);
      const month = dateObj.getMonth() + 1;
      const dayOfWeek = dateObj.getDay();
      calendar = {
        date,
        month,
        monthName: getMonthName(month),
        year: dateObj.getFullYear(),
        dayOfWeek,
        dayOfWeekName: getDayOfWeekName(dayOfWeek),
      };
    }

    // Decode day type
    const dayType = dayTypeMap[dayTypeCode] || 'weekday';

    return {
      ...calendar,
      timestamp,
      hour,
      rate: totalRate,
      rateCents: toCents(totalRate),
      rateType: 'generation', // Not needed anymore - we have combined data
      rateName: 'NBT',
      dayType,
      // Add generation and delivery rates as separate fields
      generationRate,
      deliveryRate,
      generationRateCents: toCents(generationRate),
      deliveryRateCents: toCents(deliveryRate),
    };
  });
}

/**
 * Filter rates based on provided criteria
 */
export function filterRates(rates: RateEntry[], filters: RateFilters): RateEntry[] {
  let filtered = rates;

  // Date range filter
  if (filters.dateRange) {
    filtered = filtered.filter((rate) => {
      return (
        rate.date >= filters.dateRange!.startDate &&
        rate.date <= filters.dateRange!.endDate
      );
    });
  }

  // Time range filter (hours of day)
  if (filters.timeRange) {
    filtered = filtered.filter((rate) => {
      return (
        rate.hour >= filters.timeRange!.startHour &&
        rate.hour <= filters.timeRange!.endHour
      );
    });
  }

  // Month filter
  if (filters.months && filters.months.length > 0) {
    filtered = filtered.filter((rate) => filters.months!.includes(rate.month));
  }

  // Year filter
  if (filters.years && filters.years.length > 0) {
    filtered = filtered.filter((rate) => filters.years!.includes(rate.year));
  }

  // Day type filter
  if (filters.dayTypes && filters.dayTypes.length > 0) {
    filtered = filtered.filter((rate) => filters.dayTypes!.includes(rate.dayType));
  }

  // Rate type filter
  if (filters.rateTypes && filters.rateTypes.length > 0) {
    filtered = filtered.filter((rate) => filters.rateTypes!.includes(rate.rateType));
  }

  // Rate name filter
  if (filters.rateNames && filters.rateNames.length > 0) {
    filtered = filtered.filter((rate) => filters.rateNames!.includes(rate.rateName));
  }

  return filtered;
}

/**
 * Get rates for a specific date
 */
export function getRatesForDate(rates: RateEntry[], date: string): RateEntry[] {
  return rates.filter((rate) => rate.date === date);
}

/**
 * Get rates for multiple dates
 */
export function getRatesForDates(rates: RateEntry[], dates: string[]): RateEntry[] {
  const dateSet = new Set(dates);
  return rates.filter((rate) => dateSet.has(rate.date));
}

/**
 * Get all unique years in the dataset
 */
export function getAvailableYears(rates: RateEntry[]): number[] {
  const years = new Set(rates.map((rate) => rate.year));
  return Array.from(years).sort((a, b) => a - b);
}

/**
 * Get all unique rate names in the dataset
 */
export function getAvailableRateNames(rates: RateEntry[]): string[] {
  const rateNames = new Set(rates.map((rate) => rate.rateName));
  return Array.from(rateNames).sort();
}

/**
 * Get date range of available data
 * Optimized with O(n) scan instead of O(n log n) sort
 */
export function getDateRange(rates: RateEntry[]): { min: string; max: string } {
  if (rates.length === 0) {
    return { min: '', max: '' };
  }

  // Single pass through data to find min/max
  let min = rates[0].date;
  let max = rates[0].date;

  for (const rate of rates) {
    if (rate.date < min) min = rate.date;
    if (rate.date > max) max = rate.date;
  }

  return { min, max };
}

/**
 * Clear the cache (useful for testing or if data needs to be reloaded)
 * @param contractYear Optional year to clear; if not provided, clears all years
 */
export function clearCache(contractYear?: ContractYear): void {
  if (contractYear) {
    cachedRates.delete(contractYear);
    cachePromises.delete(contractYear);
    schedulePromises.delete(contractYear);
  } else {
    cachedRates.clear();
    cachePromises.clear();
    schedulePromises.clear();
  }
}
