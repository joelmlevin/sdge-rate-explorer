/**
 * Day View V2 - Bar chart visualization (hour vs rate)
 * Clean, data-focused design with generation/delivery details on hover only
 */

import { useState } from 'react';
import { processDayRates, getComponentRate } from '../../utils/calendarUtils';
import { toCents } from '../../utils/rateUtils';
import type { RateEntry, RateComponent } from '../../types';
import { format } from 'date-fns';
import { designs, type DesignVariant } from '../../styles/designs';

interface DayViewProps {
  rates: RateEntry[];
  date: Date;
  design?: DesignVariant;
  rateComponent?: RateComponent;
  datePickerComponent?: React.ReactNode;
}

export default function DayViewV2({ rates, date, design = 'minimal', rateComponent = 'total', datePickerComponent }: DayViewProps) {
  const daySummary = processDayRates(rates, date);
  const [tappedHour, setTappedHour] = useState<number | null>(null);
  const designSystem = designs[design];

  if (!daySummary) {
    return (
      <div className={`${designSystem.borders.radius} p-12 text-center`}
           style={{ backgroundColor: designSystem.colors.surface, borderColor: designSystem.colors.border }}>
        <p style={{ color: designSystem.colors.text.tertiary }}>No data available for this date.</p>
      </div>
    );
  }

  const { hourlyRates } = daySummary;

  // Recompute stats based on selected rate component
  const componentRates = hourlyRates.map(h => getComponentRate(h, rateComponent));
  const minRate = Math.min(...componentRates);
  const maxRate = Math.max(...componentRates);
  const avgRate = componentRates.reduce((sum, r) => sum + r, 0) / componentRates.length;
  const bestExportHour = hourlyRates.reduce((best, curr) =>
    getComponentRate(curr, rateComponent) > getComponentRate(best, rateComponent) ? curr : best
  ).hour;

  // Calculate scale for bar chart
  const yMax = Math.ceil(maxRate * 100) / 100; // Round up to nearest 0.01
  const yMin = Math.floor(minRate * 100) / 100; // Round down to nearest 0.01
  const range = yMax - yMin || 1; // Avoid 0/0 when every hour has the same rate

  // Touch screens have no hover, so a tapped hour (or the best one) is shown below the chart
  const detail = hourlyRates.find(h => h.hour === tappedHour)
    ?? hourlyRates.find(h => h.hour === bestExportHour)!;

  return (
    <div className={`${designSystem.borders.radius} overflow-hidden shadow-sm pc:shadow-none`}
         style={{ backgroundColor: designSystem.colors.surface }}>
      {/* Header */}
      <div className="px-4 py-3 sm:px-8 sm:py-6 pc:px-4 pc:py-3 border-b" style={{ borderColor: designSystem.colors.border }}>
        <div className="flex items-center justify-between sm:justify-start gap-3 mb-2 sm:mb-3 pc:mb-2">
          <h2 className="text-xl sm:text-3xl pc:text-2xl font-bold" style={{ color: designSystem.colors.text.primary }}>
            <span className="sm:hidden">{format(date, 'EEE, MMM d, yyyy')}</span>
            <span className="hidden sm:inline">{format(date, 'EEEE, MMMM d, yyyy')}</span>
          </h2>
          {datePickerComponent}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 sm:gap-8 text-sm pc:gap-5 pc:text-base">
          <div>
            <span style={{ color: designSystem.colors.text.secondary }}>Average: </span>
            <span className="font-bold pc:font-normal tabular-nums" style={{ color: designSystem.colors.text.primary }}>
              {toCents(avgRate).toFixed(2)}¢/kWh
            </span>
          </div>
          <div>
            <span style={{ color: designSystem.colors.text.secondary }}>Range: </span>
            <span className="font-bold pc:font-normal tabular-nums" style={{ color: designSystem.colors.text.primary }}>
              {toCents(minRate).toFixed(2)} - {toCents(maxRate).toFixed(2)}¢/kWh
            </span>
          </div>
          <div>
            <span style={{ color: designSystem.colors.text.secondary }}>Best export: </span>
            <span className="font-bold pc:font-normal" style={{ color: '#10B981' }}>
              {formatHour(bestExportHour)}
            </span>
          </div>
        </div>
      </div>

      {/* Bar chart */}
      <div className="px-3 py-5 sm:p-8 pc:px-4 pc:pt-4 pc:pb-4">
        <div className="flex gap-1 sm:gap-4 pc:gap-1">
          {/* Y-axis labels and ticks */}
          <div className="flex flex-col justify-between" style={{ height: '320px', paddingBottom: '24px' }}>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium pc:text-base pc:font-normal tabular-nums" style={{ color: designSystem.colors.text.secondary }}>
                {toCents(yMax).toFixed(2)}¢
              </span>
              <div style={{ width: '8px', height: '1px', backgroundColor: designSystem.colors.border }}></div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium pc:text-base pc:font-normal tabular-nums" style={{ color: designSystem.colors.text.secondary }}>
                {toCents(yMin).toFixed(2)}¢
              </span>
              <div style={{ width: '8px', height: '1px', backgroundColor: designSystem.colors.border }}></div>
            </div>
          </div>

          {/* Chart area */}
          <div className="flex-1 min-w-0">
            <div className="flex gap-0.5 sm:gap-1 lg:gap-2 pc:gap-px items-end h-80">
              {hourlyRates.map((hourData) => {
                const { hour, totalRate, generationRate, deliveryRate } = hourData;
                const isBest = hour === bestExportHour;
                const displayRate = getComponentRate(hourData, rateComponent);
                const barHeight = ((displayRate - yMin) / range) * 100;

                return (
                  <div key={hour} className="flex-1 min-w-0 flex flex-col items-center group"
                       onClick={() => setTappedHour(hour)}>
                    {/* Bar */}
                    <div className="w-full flex items-end" style={{ height: '300px' }}>
                      <div
                        className={`w-full transition-all rounded-t-sm lg:rounded-lg pc:rounded-none relative ${hour === detail.hour ? 'pointer-coarse:ring-2 ring-gray-900' : ''}`}
                        style={{
                          height: `${barHeight}%`,
                          backgroundColor: isBest ? '#10B981' : designSystem.colors.accent,
                          opacity: isBest ? 1 : 0.7,
                        }}
                      >
                        {/* Hover tooltip - with white background for readability */}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20">
                          <div className="text-xs whitespace-nowrap" style={{ backgroundColor: '#FFFFFF', padding: '8px 11px', border: '1px solid #000000' }}>
                            <div className="font-bold mb-1.5 text-gray-900">{formatHour(hour)}</div>
                            <div className="font-bold text-base text-gray-900">{toCents(displayRate).toFixed(2)}¢/kWh</div>
                            <div className="text-[10px] text-gray-600 mt-2 pt-2 border-t border-gray-300 space-y-0.5">
                              <div style={{ fontWeight: rateComponent === 'generation' ? 700 : 400 }}>Gen: {toCents(generationRate).toFixed(2)}¢</div>
                              <div style={{ fontWeight: rateComponent === 'delivery' ? 700 : 400 }}>Del: {toCents(deliveryRate).toFixed(2)}¢</div>
                              <div style={{ fontWeight: rateComponent === 'total' ? 700 : 400 }}>Total: {toCents(totalRate).toFixed(2)}¢</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Hour label - increased from text-[10px] to text-sm */}
                    <div className={`mt-2 text-xs lg:text-sm font-medium pc:mt-0.5 lg:pc:text-base pc:font-normal tabular-nums whitespace-nowrap ${hour % 3 === 0 ? '' : 'invisible lg:visible'}`}
                         style={{ color: isBest ? '#10B981' : designSystem.colors.text.tertiary }}>
                      {formatHourCompact(hour)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="hidden pointer-coarse:block mt-4 rounded-lg px-4 py-3" aria-live="polite"
             style={{ backgroundColor: designSystem.colors.background, color: designSystem.colors.text.secondary }}>
          <div className="flex items-baseline justify-between">
            <span className="font-semibold" style={{ color: designSystem.colors.text.primary }}>
              {formatHour(detail.hour)}{detail.hour === bestExportHour && ' (best)'}
            </span>
            <span className="text-lg font-bold tabular-nums" style={{ color: designSystem.colors.text.primary }}>
              {toCents(getComponentRate(detail, rateComponent)).toFixed(2)}¢/kWh
            </span>
          </div>
          <div className="mt-1 flex justify-between text-xs tabular-nums">
            <span>Tap a bar for that hour</span>
            <span>Gen {toCents(detail.generationRate).toFixed(2)}¢ + Del {toCents(detail.deliveryRate).toFixed(2)}¢</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatHour(hour: number): string {
  if (hour === 0) return '12:00 AM';
  if (hour === 12) return '12:00 PM';
  if (hour < 12) return `${hour}:00 AM`;
  return `${hour - 12}:00 PM`;
}

function formatHourCompact(hour: number): string {
  if (hour === 0) return '12a';
  if (hour === 12) return '12p';
  if (hour < 12) return `${hour}a`;
  return `${hour - 12}p`;
}
