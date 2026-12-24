/**
 * Year View V2 - Grid of 12 months with design system integration
 * Clean, scannable annual overview
 */

import { getMonthSummary, type MonthSummary } from '../../utils/calendarUtils';
import { toCents } from '../../utils/rateUtils';
import type { RateEntry, RateComponent } from '../../types';
import { designs, type DesignVariant } from '../../styles/designs';
import YearHeatmap from './YearHeatmap';

interface YearViewProps {
  rates: RateEntry[];
  year: number;
  onMonthClick?: (month: number) => void;
  onDateClick?: (date: string) => void;
  design?: DesignVariant;
  rateComponent?: RateComponent;
  datePickerComponent?: React.ReactNode;
}

export default function YearViewV2({ rates, year, onMonthClick, onDateClick, design = 'minimal', rateComponent = 'total', datePickerComponent }: YearViewProps) {
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const monthSummaries = months
    .map(month => getMonthSummary(rates, year, month, rateComponent))
    .filter((summary): summary is MonthSummary => summary !== null);

  const designSystem = designs[design];

  if (monthSummaries.length === 0) {
    return (
      <div className={`${designSystem.borders.radius} p-12 text-center shadow-sm pc:shadow-none`}
           style={{ backgroundColor: designSystem.colors.surface, borderColor: designSystem.colors.border }}>
        <p style={{ color: designSystem.colors.text.tertiary }}>No data available for {year}.</p>
      </div>
    );
  }

  return (
    <div className={`${designSystem.borders.radius} overflow-hidden shadow-sm pc:shadow-none`}
         style={{ backgroundColor: designSystem.colors.surface }}>
      {/* Header */}
      <div className="px-4 py-3 sm:px-8 sm:py-6 pc:px-4 pc:py-3 border-b" style={{ borderColor: designSystem.colors.border }}>
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <h2 className="text-2xl sm:text-4xl pc:text-2xl font-bold" style={{ color: designSystem.colors.text.primary }}>{year}</h2>
          {datePickerComponent}
        </div>
      </div>

      {/* Month grid - 3 columns on phones, 4 on wider screens */}
      <div className="p-2 sm:p-8 grid grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-4 pc:p-0 pc:gap-0 pc:grid-cols-4">
        {monthSummaries.map(month => (
          <MonthCard
            key={month.month}
            summary={month}
            onClick={() => onMonthClick?.(month.month)}
            design={design}
          />
        ))}
      </div>

      <p className="sm:hidden px-4 pb-3 text-xs" style={{ color: designSystem.colors.text.secondary }}>
        Average rate, with the average daily low and high below it (¢/kWh). Tap a month to open it.
      </p>

      {/* Year Heatmap */}
      <div className="border-t" style={{ borderColor: designSystem.colors.border }}>
        <YearHeatmap rates={rates} year={year} design={design} rateComponent={rateComponent} onDateClick={onDateClick} />
      </div>
    </div>
  );
}

interface MonthCardProps {
  summary: MonthSummary;
  onClick?: () => void;
  design: DesignVariant;
}

function MonthCard({ summary, onClick, design }: MonthCardProps) {
  const { monthName, dayCount, avgDailyMin, avgDailyMax, overallAvg } = summary;
  const designSystem = designs[design];

  return (
    <div
      className={`${designSystem.borders.radius} p-2.5 sm:p-5 pc:px-4 pc:py-3 border-2 pc:border pc:-ml-px pc:-mt-px relative pc:hover:z-10 cursor-pointer transition-all hover:shadow-lg pc:hover:shadow-none`}
      style={{
        backgroundColor: designSystem.colors.surface,
        borderColor: designSystem.colors.border,
      }}
      onClick={onClick}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = designSystem.colors.accent;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = designSystem.colors.border;
      }}
    >
      {/* Phones: average, then the low-high range */}
      <div className="sm:hidden tabular-nums">
        <h3 className="text-sm font-medium" style={{ color: designSystem.colors.text.secondary }}>
          {monthName.slice(0, 3)}
        </h3>
        <div className="text-lg leading-snug font-bold" style={{ color: designSystem.colors.text.primary }}>
          {toCents(overallAvg).toFixed(1)}¢
        </div>
        <div className="text-xs" style={{ color: designSystem.colors.text.secondary }}>
          {toCents(avgDailyMin).toFixed(1)}–{toCents(avgDailyMax).toFixed(1)}
        </div>
      </div>

      <h3 className="hidden sm:block text-lg font-bold mb-4 pc:mb-2" style={{ color: designSystem.colors.text.primary }}>
        {monthName}
      </h3>

      <div className="hidden sm:block space-y-3 text-sm pc:space-y-0 pc:text-base pc:leading-5">
        <div className="flex justify-between items-baseline">
          <span style={{ color: designSystem.colors.text.secondary }}>Days</span>
          <span className="font-bold pc:font-normal tabular-nums" style={{ color: designSystem.colors.text.primary }}>
            {dayCount}
          </span>
        </div>

        <div className="flex justify-between items-baseline">
          <span style={{ color: designSystem.colors.text.secondary }}>Avg Low</span>
          <span className="font-bold pc:font-normal tabular-nums" style={{ color: '#8B5CF6' }}>
            {toCents(avgDailyMin).toFixed(1)}¢
          </span>
        </div>

        <div className="flex justify-between items-baseline">
          <span style={{ color: designSystem.colors.text.secondary }}>Avg High</span>
          <span className="font-bold pc:font-normal tabular-nums" style={{ color: '#EAB308' }}>
            {toCents(avgDailyMax).toFixed(1)}¢
          </span>
        </div>

        <div className="pt-3 pc:pt-0 border-t flex justify-between items-baseline"
             style={{ borderColor: designSystem.colors.borderLight }}>
          <span className="font-medium pc:font-normal" style={{ color: designSystem.colors.text.secondary }}>Overall</span>
          <span className="font-bold pc:font-normal text-base tabular-nums" style={{ color: designSystem.colors.text.primary }}>
            {toCents(overallAvg).toFixed(1)}¢
          </span>
        </div>
      </div>

      {/* Visual indicator */}
      <div className={`hidden sm:block pc:hidden mt-4 h-2 ${designSystem.borders.radius}`} style={{
        background: 'linear-gradient(to right, #8B5CF6, #14B8A6, #EAB308)'
      }}></div>
    </div>
  );
}
