/**
 * Calendar Explorer V2 - Redesigned with three aesthetic options
 * Production-ready with polished UI and UX
 */

import { useMemo, useState, useEffect, useEffectEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useRateStore } from '../../store/useRateStore';
import MonthViewV2 from './MonthViewV2';
import WeekViewV3 from './WeekViewV3';
import DayViewV2 from './DayViewV2';
import YearViewV2 from './YearViewV2';
import QuickDatePicker from '../shared/QuickDatePicker';
import Footer from '../shared/Footer';
import { addDays, addMonths, addWeeks, addYears, endOfMonth, endOfWeek, endOfYear, format, isSameMonth, parse, startOfMonth, startOfWeek, startOfYear } from 'date-fns';
import { designs, type DesignVariant } from '../../styles/designs';
import { getDateRange } from '../../services/dataService';
import { readUrlState, writeUrlState, VIEW_MODES, type ViewMode } from '../../utils/urlState';
import type { RateComponent } from '../../types';

/** SDG&E guarantees export prices for this many years from permission to operate */
const GUARANTEE_YEARS = 9;

/** Short name of the period on screen, e.g. "Dec 20 - 26, 2026" */
function periodLabel(mode: ViewMode, { start, end }: { start: Date; end: Date }): string {
  if (mode === 'day') return format(start, 'EEE, MMM d, yyyy');
  if (mode === 'week') return `${format(start, 'MMM d')} - ${format(end, isSameMonth(start, end) ? 'd, yyyy' : 'MMM d, yyyy')}`;
  return format(start, mode === 'month' ? 'MMMM yyyy' : 'yyyy');
}

/** Which day to select when browsing to a month: today if it is this month, else the 1st */
function dateInMonth(month: Date): Date {
  const today = new Date();
  return isSameMonth(month, today) ? today : startOfMonth(month);
}

export default function CalendarExplorerV2() {
  const { allRates, isLoading, error, contractYear } = useRateStore();

  const [viewMode, setViewMode] = useState<ViewMode>(() => readUrlState().viewMode);
  // The selected date is the only navigation state. The year and month are read
  // from it, so switching views can never land on a different period.
  const [selectedDate, setSelectedDate] = useState(() => readUrlState().date);
  const selectedYear = selectedDate.getFullYear();
  const selectedMonth = selectedDate.getMonth() + 1;
  const [rateComponent, setRateComponent] = useState<RateComponent>(() => readUrlState().rateComponent);

  // Holding an arrow key changes the date many times a second, so wait for a pause.
  // contractYear only changes once its rates have loaded, so the address never names
  // a contract year that failed to load.
  useEffect(() => {
    const timer = setTimeout(() => writeUrlState({ contractYear, viewMode, date: selectedDate, rateComponent }), 150);
    return () => clearTimeout(timer);
  }, [contractYear, viewMode, selectedDate, rateComponent]);

  const design: DesignVariant = 'minimal';

  const designSystem = designs[design];
  const availableRange = useMemo(() => (
    allRates.length ? getDateRange(allRates) : null
  ), [allRates]);
  const parsedRange = useMemo(() => {
    if (!availableRange) return null;
    return {
      min: parse(availableRange.min, 'yyyy-MM-dd', new Date()),
      max: parse(availableRange.max, 'yyyy-MM-dd', new Date()),
    };
  }, [availableRange]);
  const activeRange = useMemo(() => {
    if (viewMode === 'day') {
      return { start: selectedDate, end: selectedDate };
    }
    if (viewMode === 'week') {
      return {
        start: startOfWeek(selectedDate, { weekStartsOn: 0 }),
        end: endOfWeek(selectedDate, { weekStartsOn: 0 }),
      };
    }
    if (viewMode === 'month') {
      const monthStart = startOfMonth(new Date(selectedYear, selectedMonth - 1));
      return { start: monthStart, end: endOfMonth(monthStart) };
    }
    const yearStart = startOfYear(new Date(selectedYear, 0));
    return { start: yearStart, end: endOfYear(yearStart) };
  }, [selectedDate, selectedMonth, selectedYear, viewMode]);
  const suggestedDate = useMemo(() => {
    if (!parsedRange || !activeRange) return null;
    if (activeRange.end < parsedRange.min) return parsedRange.min;
    if (activeRange.start > parsedRange.max) return parsedRange.max;
    return null;
  }, [activeRange, parsedRange]);

  // The earliest a guarantee can end is nine years after the contract year began.
  // The tool does not know the user's own date, so this only says "may".
  const isPastGuarantee = activeRange.end.getFullYear() >= contractYear + GUARANTEE_YEARS;

  // Navigation handlers
  const goToToday = () => setSelectedDate(new Date());

  const step = (direction: 1 | -1) => {
    if (viewMode === 'day') setSelectedDate(addDays(selectedDate, direction));
    else if (viewMode === 'week') setSelectedDate(addWeeks(selectedDate, direction));
    else if (viewMode === 'month') setSelectedDate(dateInMonth(addMonths(startOfMonth(selectedDate), direction)));
    else setSelectedDate(addYears(selectedDate, direction));
  };

  const openDay = (date: Date) => {
    setSelectedDate(date);
    setViewMode('day');
  };

  const handleMonthClick = (month: number) => {
    if (month !== selectedMonth) {
      setSelectedDate(dateInMonth(new Date(selectedYear, month - 1, 1)));
    }
    setViewMode('month');
  };

  const handleRateTypeKeyDown = (e: ReactKeyboardEvent<HTMLSelectElement>) => {
    const key = e.key.toLowerCase();
    if (key === 't' || key === 'g' || key === 'd') {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Keyboard shortcuts
  const handleShortcut = useEffectEvent((e: KeyboardEvent) => {
    // Leave browser shortcuts alone (Alt+Left is "back", Ctrl/Cmd+D is "bookmark")
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Ignore while typing, or while the date dialog is open
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (document.querySelector('[role="dialog"]')) return;

    const key = e.key.toLowerCase();
    if (key === 'arrowleft' || key === 'arrowright') {
      e.preventDefault();
      step(key === 'arrowleft' ? -1 : 1);
      return;
    }
    const mode = VIEW_MODES.find((m) => m[0] === key);
    if (mode) setViewMode(mode);
  });

  useEffect(() => {
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const buttonStyle = (active: boolean): React.CSSProperties => ({
    backgroundColor: active ? designSystem.colors.accent : designSystem.colors.surface,
    color: active ? '#FFFFFF' : designSystem.colors.text.primary,
    border: `${designSystem.borders.width} solid #000000`,
  });
  const buttonClass = 'h-10 sm:h-11 pc:h-7 px-1.5 sm:px-3 -ml-px first:ml-0 text-sm pc:text-[13px] cursor-pointer';

  const datePicker = (
    <QuickDatePicker
      currentDate={selectedDate}
      availableRange={parsedRange}
      onDateChange={setSelectedDate}
    />
  );

  return (
    <div className="flex-1 flex flex-col" style={{ backgroundColor: designSystem.colors.background }}>
      <div className="w-full">
        {/* Controls. Wider screens: one row. Phones: view tabs and rate selector, then the
            arrows around the date, which opens the date picker. */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 sm:gap-3 px-4 py-2 border-b border-black bg-white">
          <div className="flex flex-1 sm:flex-none">
            {VIEW_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                aria-pressed={viewMode === mode}
                className={`flex-1 sm:flex-none max-[359px]:px-0 max-[359px]:text-xs ${buttonClass}`}
                style={buttonStyle(viewMode === mode)}
              >
                <span className="sm:underline">{mode[0].toUpperCase()}</span>{mode.slice(1)}
              </button>
            ))}
          </div>

          <div className="sm:order-last">
            {/* 16px text on phones: iOS zooms the page when a smaller select is focused */}
            <select
              value={rateComponent}
              onChange={(e) => setRateComponent(e.target.value as RateComponent)}
              onKeyDown={handleRateTypeKeyDown}
              aria-label="Rate component"
              className={`${buttonClass} text-base sm:text-sm`}
              style={buttonStyle(false)}
            >
              <option value="total">Total</option>
              <option value="generation">Generation</option>
              <option value="delivery">Delivery</option>
            </select>
          </div>

          <div className="flex items-center w-full sm:w-auto sm:ml-auto">
            <button type="button" onClick={() => step(-1)} aria-label={`Previous ${viewMode}`}
                    className={`min-w-11 pc:min-w-0 hover:opacity-80 ${buttonClass}`} style={buttonStyle(false)}>
              ←<span className="hidden sm:inline"> Previous</span>
            </button>
            <div className="sm:hidden flex-1 -ml-px">
              <QuickDatePicker
                currentDate={selectedDate}
                availableRange={parsedRange}
                onDateChange={setSelectedDate}
                label={periodLabel(viewMode, activeRange)}
              />
            </div>
            <button type="button" onClick={() => step(1)} aria-label={`Next ${viewMode}`}
                    className={`min-w-11 pc:min-w-0 hover:opacity-80 sm:order-last ${buttonClass}`} style={buttonStyle(false)}>
              <span className="hidden sm:inline">Next </span>→
            </button>
            <button type="button" onClick={goToToday} className={`max-sm:ml-2 ${buttonClass}`} style={buttonStyle(true)}>
              Today
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="border-b border-black bg-red-50 p-4 text-sm text-red-900">
            {error}. Still showing the previously loaded contract year.
          </div>
        )}

        {suggestedDate && !isLoading && parsedRange && (
          <div className="border-b border-black bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-semibold">
                  No data available for this contract year in the selected {viewMode} view.
                </p>
                <p className="mt-1 text-xs text-amber-800">
                  Available dates: {format(parsedRange.min, 'MMM d, yyyy')} – {format(parsedRange.max, 'MMM d, yyyy')}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDate(suggestedDate)}
                className="border border-black bg-white px-3 py-2 text-[13px] text-black hover:bg-gray-100"
              >
                Go to {format(suggestedDate, 'MMM d, yyyy')}
              </button>
            </div>
          </div>
        )}

        {isPastGuarantee && !suggestedDate && (
          <p className="border-b border-black bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900">
            SDG&E guarantees export prices for nine years from your permission-to-operate date.
            Prices after that are illustrative only, and the dates shown here may fall after yours ends.
          </p>
        )}

        {/* View content */}
        {viewMode === 'month' && (
          <MonthViewV2
            rates={allRates}
            year={selectedYear}
            month={selectedMonth}
            onDayClick={(date) => openDay(parse(date, 'yyyy-MM-dd', new Date()))}
            design={design}
            rateComponent={rateComponent}
            datePickerComponent={datePicker}
          />
        )}

        {viewMode === 'week' && (
          <WeekViewV3
            rates={allRates}
            date={selectedDate}
            design={design}
            rateComponent={rateComponent}
            onDayClick={openDay}
            datePickerComponent={datePicker}
          />
        )}

        {viewMode === 'day' && (
          <DayViewV2
            rates={allRates}
            date={selectedDate}
            design={design}
            rateComponent={rateComponent}
            datePickerComponent={datePicker}
          />
        )}

        {viewMode === 'year' && (
          <YearViewV2
            rates={allRates}
            year={selectedYear}
            onMonthClick={handleMonthClick}
            rateComponent={rateComponent}
            onDateClick={(date) => {
              setSelectedDate(parse(date, 'yyyy-MM-dd', new Date()));
              setViewMode('week');
            }}
            design={design}
            datePickerComponent={datePicker}
          />
        )}
      </div>

      {/* Footer */}
      <Footer />
    </div>
  );
}
