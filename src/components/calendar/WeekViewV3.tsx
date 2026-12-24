/**
 * Week View V3 - Fixed alignment using CSS Grid
 * Ensures perfect column alignment between headers and data rows
 */

import { Fragment, useState } from 'react';
import { getWeekDays, getComponentRate } from '../../utils/calendarUtils';
import { toCents } from '../../utils/rateUtils';
import { getColorForRate, getLegendColors, getReadableTextColor } from '../../utils/colorScale';
import type { RateEntry, RateComponent } from '../../types';
import { eachDayOfInterval, format, startOfWeek, endOfWeek } from 'date-fns';
import { designs, type DesignVariant } from '../../styles/designs';

interface WeekViewProps {
  rates: RateEntry[];
  date: Date;
  design?: DesignVariant;
  rateComponent?: RateComponent;
  onDayClick?: (date: Date) => void;
  datePickerComponent?: React.ReactNode;
}

export default function WeekViewV3({ rates, date, design = 'minimal', rateComponent = 'total', onDayClick, datePickerComponent }: WeekViewProps) {
  const weekDays = getWeekDays(rates, date);
  const weekStart = startOfWeek(date, { weekStartsOn: 0 });
  const weekEnd = endOfWeek(date, { weekStartsOn: 0 });
  const designSystem = designs[design];
  const [tapped, setTapped] = useState<{ date: string; hour: number } | null>(null);

  if (weekDays.length === 0) {
    return (
      <div className={`${designSystem.borders.radius} p-12 text-center shadow-sm pc:shadow-none`}
           style={{ backgroundColor: designSystem.colors.surface, borderColor: designSystem.colors.border }}>
        <p style={{ color: designSystem.colors.text.tertiary }}>No data available for this week.</p>
      </div>
    );
  }

  // Always seven columns: weeks at the edges of the data have days with no rates
  const columns = eachDayOfInterval({ start: weekStart, end: weekEnd }).map(dateObj => {
    const date = format(dateObj, 'yyyy-MM-dd');
    return {
      date,
      dateObj,
      isWeekend: dateObj.getDay() === 0 || dateObj.getDay() === 6,
      hourlyRates: weekDays.find(d => d.date === date)?.hourlyRates ?? [],
    };
  });
  // Touch screens have no hover, so the tapped hour's details go in a bar at the bottom
  const tappedDay = columns.find(d => d.date === tapped?.date);
  const tappedRate = tappedDay?.hourlyRates.find(h => h.hour === tapped?.hour);

  // Calculate global min/max for consistent coloring (based on selected component)
  const allRates = weekDays.flatMap(d => d.hourlyRates.map(h => getComponentRate(h, rateComponent)));
  const minRate = Math.min(...allRates);
  const maxRate = Math.max(...allRates);

  return (
    <div className={`${designSystem.borders.radius} overflow-clip shadow-sm pc:shadow-none`}
         style={{ backgroundColor: designSystem.colors.surface }}>
      {/* Header */}
      <div className="px-4 py-3 sm:px-8 sm:py-6 pc:px-4 pc:py-3 border-b" style={{ borderColor: designSystem.colors.border }}>
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <h2 className="text-lg sm:text-3xl pc:text-2xl font-bold" style={{ color: designSystem.colors.text.primary }}>
            <span className="hidden sm:inline">Week of </span>{format(weekStart, 'MMM d')} - {format(weekEnd, 'MMM d, yyyy')}
          </h2>
          {datePickerComponent}
        </div>
      </div>

      {/* Grid container - 8 columns (1 for time + 7 for days) */}
      <div>
        <div className="grid grid-cols-[2.25rem_repeat(7,minmax(0,1fr))] sm:grid-cols-[60px_repeat(7,minmax(0,1fr))]">

          {/* Day headers row */}
          <div className="sticky top-0 z-10" style={{
            backgroundColor: designSystem.colors.background,
            borderBottom: `1px solid ${designSystem.colors.border}`,
          }}></div>

          {columns.map(day => (
            <div
              key={`header-${day.date}`}
              className="sticky top-0 z-10 text-center py-2 sm:py-4 pc:py-1 cursor-pointer"
              style={{
                backgroundColor: day.isWeekend ? designSystem.colors.weekend.bg : designSystem.colors.background,
                borderLeft: `1px solid ${designSystem.colors.borderLight}`,
                borderBottom: `1px solid ${designSystem.colors.border}`,
                color: day.isWeekend ? designSystem.colors.weekend.text : designSystem.colors.text.primary,
              }}
              onClick={() => onDayClick?.(day.dateObj)}
            >
              <div className="font-bold text-sm sm:text-base pc:font-normal pc:leading-5">{format(day.dateObj, 'EEE')}</div>
              <div className="text-[11px] sm:text-xs sm:mt-1 pc:m-0 pc:text-base pc:leading-5 whitespace-nowrap" style={{ color: designSystem.colors.text.secondary }}>
                <span className="hidden sm:inline">{format(day.dateObj, 'MMM ')}</span>{format(day.dateObj, 'd')}
              </div>
            </div>
          ))}

          {/* Hour rows */}
          {Array.from({ length: 24 }, (_, hour) => (
            <Fragment key={hour}>
              {/* Hour label */}
              <div
                className="flex items-center justify-center h-7 sm:h-9 text-[11px] sm:text-xs font-medium pc:text-base pc:font-normal"
                style={{
                  backgroundColor: designSystem.colors.background,
                  borderRight: `1px solid ${designSystem.colors.borderLight}`,
                  borderBottom: hour === 23 ? 'none' : `1px solid ${designSystem.colors.borderLight}`,
                  color: designSystem.colors.text.secondary,
                }}
              >
                <span className="sm:hidden">{formatHourCompact(hour)}</span>
                <span className="hidden sm:inline">{formatHour(hour)}</span>
              </div>

              {/* Day cells for this hour */}
              {columns.map(day => {
                const hourRate = day.hourlyRates.find(h => h.hour === hour);

                if (!hourRate) {
                  return (
                    <div
                      key={`${day.date}-${hour}`}
                      className="h-7 sm:h-9"
                      style={{
                        backgroundColor: designSystem.colors.background,
                        borderLeft: `1px solid ${designSystem.colors.borderLight}`,
                        borderBottom: hour === 23 ? 'none' : `1px solid ${designSystem.colors.borderLight}`,
                      }}
                    />
                  );
                }

                const componentRateVal = getComponentRate(hourRate, rateComponent);
                const normalized = (componentRateVal - minRate) / (maxRate - minRate || 1);
                const bgColor = getColorForRate(normalized, 'viridis');

                const textColor = getReadableTextColor(bgColor);
                const isTapped = tapped?.date === day.date && tapped.hour === hour;

                return (
                  <div
                    key={`${day.date}-${hour}`}
                    className={`flex items-center justify-center h-7 sm:h-9 text-xs sm:text-sm font-semibold sm:font-bold pc:text-base pc:font-normal tabular-nums cursor-pointer hover:ring-2 hover:ring-inset hover:ring-blue-500 group relative ${isTapped ? 'pointer-coarse:ring-3 pointer-coarse:ring-inset pointer-coarse:ring-gray-900' : ''}`}
                    onClick={() => setTapped({ date: day.date, hour })}
                    style={{
                      backgroundColor: bgColor,
                      borderLeft: `1px solid ${designSystem.colors.borderLight}`,
                      borderBottom: hour === 23 ? 'none' : `1px solid ${designSystem.colors.borderLight}`,
                      color: textColor,
                    }}
                  >
                    <span>{toCents(componentRateVal).toFixed(1)}<span className="hidden sm:inline">¢</span></span>

                    {/* Hover tooltip - with opaque white background for readability */}
                    <div className="absolute z-20 bottom-full left-1/2 -translate-x-1/2 mb-3 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                      <div className="text-xs whitespace-nowrap" style={{ backgroundColor: '#FFFFFF', padding: '8px 11px', border: '1px solid #000000' }}>
                        <div className="font-bold mb-1" style={{ color: '#000000' }}>
                          {format(day.dateObj, 'EEE, MMM d')} at {formatHour(hour)}
                        </div>
                        <div className="font-bold text-base" style={{ color: '#000000' }}>{toCents(componentRateVal).toFixed(2)}¢/kWh</div>
                        <div className="text-[10px] mt-1.5 pt-1.5 border-t space-y-0.5" style={{ color: '#333333', borderColor: 'rgba(0, 0, 0, 0.2)' }}>
                          <div style={{ fontWeight: rateComponent === 'generation' ? 700 : 400 }}>Gen: {toCents(hourRate.generationRate).toFixed(2)}¢</div>
                          <div style={{ fontWeight: rateComponent === 'delivery' ? 700 : 400 }}>Del: {toCents(hourRate.deliveryRate).toFixed(2)}¢</div>
                          <div style={{ fontWeight: rateComponent === 'total' ? 700 : 400 }}>Total: {toCents(hourRate.totalRate).toFixed(2)}¢</div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      {/* Details of the tapped hour (touch screens) */}
      <div className="hidden pointer-coarse:flex sticky bottom-0 z-10 items-center justify-between gap-3 min-h-14 px-4 py-2 border-t text-sm" aria-live="polite"
           style={{ borderColor: designSystem.colors.border, backgroundColor: designSystem.colors.surface, color: designSystem.colors.text.secondary }}>
        {tappedDay && tappedRate ? (
          <>
            <div className="tabular-nums">
              <div>
                <span className="font-bold" style={{ color: designSystem.colors.text.primary }}>
                  {toCents(getComponentRate(tappedRate, rateComponent)).toFixed(2)}¢
                </span>
                {' '}{format(tappedDay.dateObj, 'EEE, MMM d')}, {formatHour(tappedRate.hour)}
              </div>
              <div className="text-xs">
                Gen {toCents(tappedRate.generationRate).toFixed(2)}¢ + Del {toCents(tappedRate.deliveryRate).toFixed(2)}¢
              </div>
            </div>
            <button type="button" onClick={() => onDayClick?.(tappedDay.dateObj)}
                    className="shrink-0 min-h-11 px-3 font-medium text-blue-600">
              Open day
            </button>
          </>
        ) : (
          <span>Tap an hour for details, or a day name to open that day.</span>
        )}
      </div>

      {/* Legend */}
      <div className="px-4 py-3 sm:px-8 sm:py-4 pc:px-4 pc:py-1 border-t flex items-center justify-between text-xs sm:text-sm pc:text-base"
           style={{
             borderColor: designSystem.colors.border,
             backgroundColor: designSystem.colors.background,
             color: designSystem.colors.text.secondary,
           }}>
        <div className="font-semibold pc:font-normal">
          <span className="hidden sm:inline">Low: </span>{toCents(minRate).toFixed(2)}¢<span className="hidden sm:inline">/kWh</span>
        </div>
        <div className="flex-1 mx-3 sm:mx-6 h-3 sm:h-4 pc:h-2.5 rounded-full pc:rounded-none" style={{
          background: `linear-gradient(to right, ${getLegendColors(9).join(', ')})`
        }}></div>
        <div className="font-semibold pc:font-normal">
          <span className="hidden sm:inline">High: </span>{toCents(maxRate).toFixed(2)}¢/kWh
        </div>
        {rateComponent !== 'total' && (
          <div className="ml-4 text-xs px-2 py-1 rounded" style={{ backgroundColor: designSystem.colors.background, color: designSystem.colors.text.secondary }}>
            {rateComponent === 'generation' ? 'Generation only' : 'Delivery only'}
          </div>
        )}
      </div>
    </div>
  );
}

function formatHour(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  if (hour < 12) return `${hour} AM`;
  return `${hour - 12} PM`;
}

function formatHourCompact(hour: number): string {
  return `${hour % 12 || 12}${hour < 12 ? 'a' : 'p'}`;
}
