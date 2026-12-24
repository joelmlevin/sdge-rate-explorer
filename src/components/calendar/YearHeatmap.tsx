/**
 * Year Heatmap - Hourly rate visualization across entire year
 * X-axis: Days of year (one column each), Y-axis: Hours of day (24 rows)
 *
 * Drawn on a canvas with one pixel per day and hour, which the browser then scales
 * to the available width, so a full year fits on a phone as well as a desktop.
 */

import { useMemo, useRef, useEffect, useState, type PointerEvent } from 'react';
import { format } from 'date-fns';
import type { RateEntry, RateComponent } from '../../types';
import { toCents } from '../../utils/rateUtils';
import { designs, type DesignVariant } from '../../styles/designs';

interface YearHeatmapProps {
  rates: RateEntry[];
  year: number;
  design?: DesignVariant;
  rateComponent?: RateComponent;
  onDateClick?: (date: string) => void;
}

interface Cell {
  date: string;
  hour: number;
  rate: number;
}

// Purple (low) -> Teal (medium) -> Yellow (high)
const COLOR_STOPS = [[139, 92, 246], [20, 184, 166], [234, 179, 8]];
const LEGEND_POSITIONS = [0, 0.25, 0.5, 0.75, 1];

function colorAt(position: number): string {
  const [from, to] = position < 0.5 ? [COLOR_STOPS[0], COLOR_STOPS[1]] : [COLOR_STOPS[1], COLOR_STOPS[2]];
  const t = position < 0.5 ? position * 2 : (position - 0.5) * 2;
  return `rgb(${from.map((c, i) => Math.round(c + (to[i] - c) * t)).join(', ')})`;
}

export default function YearHeatmap({ rates, year, design = 'minimal', rateComponent = 'total', onDateClick }: YearHeatmapProps) {
  const designSystem = designs[design];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hovered, setHovered] = useState<{ cell: Cell; x: number; y: number } | null>(null);
  const [tapped, setTapped] = useState<{ date: string; hour: number } | null>(null);

  const { dates, grid, minRate, maxRate } = useMemo(() => {
    const byDate = new Map<string, Map<number, number>>();
    let min = Infinity;
    let max = -Infinity;
    for (const r of rates) {
      if (r.year !== year) continue;
      const rate = rateComponent === 'generation'
        ? (r.generationRate ?? 0)
        : rateComponent === 'delivery'
          ? (r.deliveryRate ?? 0)
          : r.rate;
      let hours = byDate.get(r.date);
      if (!hours) byDate.set(r.date, hours = new Map());
      hours.set(r.hour, rate);
      min = Math.min(min, rate);
      max = Math.max(max, rate);
    }
    return { dates: [...byDate.keys()].sort(), grid: byDate, minRate: min, maxRate: max };
  }, [rates, year, rateComponent]);

  // Draw the grid. The cube root spreads out the common low rates, which a linear
  // scale would flatten into one color next to the late-summer peaks.
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    dates.forEach((date, x) => {
      for (let hour = 0; hour < 24; hour++) {
        const rate = grid.get(date)?.get(hour);
        ctx.fillStyle = rate === undefined
          ? '#e5e7eb' // Missing: the hour skipped when daylight saving time starts
          : colorAt(Math.cbrt((rate - minRate) / (maxRate - minRate || 1)));
        ctx.fillRect(x, hour, 1, 1);
      }
    });
  }, [dates, grid, minRate, maxRate]);

  if (dates.length === 0) {
    return (
      <div className="p-4 sm:p-8 pc:px-4 pc:py-4">
        <p style={{ color: designSystem.colors.text.tertiary }}>
          No data available for {year} heatmap
        </p>
      </div>
    );
  }

  const cellAt = (e: PointerEvent<HTMLCanvasElement>): Cell | null => {
    const box = e.currentTarget.getBoundingClientRect();
    const column = Math.floor(((e.clientX - box.left) / box.width) * dates.length);
    const date = dates[Math.max(0, Math.min(dates.length - 1, column))];
    const hour = Math.max(0, Math.min(23, Math.floor(((e.clientY - box.top) / box.height) * 24)));
    const rate = grid.get(date)?.get(hour);
    return rate === undefined ? null : { date, hour, rate };
  };

  const handlePointer = (e: PointerEvent<HTMLCanvasElement>) => {
    const cell = cellAt(e);
    if (e.pointerType === 'mouse') {
      setHovered(cell && { cell, x: e.clientX, y: e.clientY });
    } else if (cell) {
      setTapped({ date: cell.date, hour: cell.hour });
    }
  };

  const tappedRate = tapped ? grid.get(tapped.date)?.get(tapped.hour) : undefined;
  const monthStarts = dates.flatMap((date, index) => (index === 0 || date.endsWith('-01') ? [{ date, index }] : []));
  const legend = LEGEND_POSITIONS.map((position) => ({
    position,
    label: `${toCents(minRate + position ** 3 * (maxRate - minRate)).toFixed(1)}¢`,
  }));
  const legendGradient = [0, 0.5, 1].map(colorAt).join(', ');

  return (
    <div className="p-4 sm:p-8 pc:px-4 pc:py-4">
      <h3 className="mb-3 sm:mb-4 text-lg sm:text-2xl pc:text-lg font-bold" style={{ color: designSystem.colors.text.primary }}>
        Hourly Rate Heatmap
      </h3>

      <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
        <div className="flex-1 min-w-0 flex" style={{ color: designSystem.colors.text.secondary }}>
          {/* Hour labels */}
          <div className="w-7 sm:w-9 shrink-0 pt-5 flex flex-col text-[11px]">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex-1 leading-none">
                {`${(i * 3) % 12 || 12}${i < 4 ? 'a' : 'p'}`}
              </div>
            ))}
          </div>

          <div className="flex-1 min-w-0">
            {/* Month labels: initials on phones */}
            <div className="relative h-5 text-[11px] font-bold">
              {monthStarts.map(({ date, index }) => {
                const month = format(new Date(`${date}T00:00:00`), 'MMM');
                return (
                  <div key={date} className="absolute" style={{ left: `${(index / dates.length) * 100}%` }}>
                    <span className="sm:hidden">{month[0]}</span>
                    <span className="hidden sm:inline">{month}</span>
                  </div>
                );
              })}
            </div>

            {/* pan-y: swiping up and down still scrolls; dragging sideways reads values */}
            <canvas
              ref={canvasRef}
              width={dates.length}
              height={24}
              role="img"
              aria-label={`Export rate for every hour of ${year}`}
              className="block w-full h-60 pc:h-48 cursor-pointer touch-pan-y [image-rendering:pixelated]"
              onPointerDown={handlePointer}
              onPointerMove={handlePointer}
              onPointerLeave={() => setHovered(null)}
              onClick={() => { if (hovered) onDateClick?.(hovered.cell.date); }}
            />
          </div>
        </div>

        {/* Legend: a horizontal strip on phones, a vertical bar on wider screens */}
        <div className="sm:hidden pl-7 text-[11px] tabular-nums" style={{ color: designSystem.colors.text.secondary }}>
          <div className="h-3 rounded-full" style={{ background: `linear-gradient(to right, ${legendGradient})` }} />
          <div className="mt-1 flex justify-between">
            {legend.map(({ position, label }) => <span key={position}>{label}</span>)}
          </div>
        </div>
        <div className="hidden sm:flex flex-col w-20 shrink-0">
          <div className="text-xs font-semibold mb-3 whitespace-nowrap" style={{ color: designSystem.colors.text.primary }}>
            Rate (¢/kWh)
          </div>
          <div className="flex-1 flex gap-3">
            <div className="w-5 rounded" style={{ background: `linear-gradient(to top, ${legendGradient})` }} />
            <div className="relative flex-1 text-[11px] tabular-nums" style={{ color: designSystem.colors.text.secondary }}>
              {legend.map(({ position, label }) => (
                <span key={position} className="absolute translate-y-1/2" style={{ bottom: `${position * 100}%` }}>
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Reading for the touched hour (touch screens have no hover) */}
      <div className="hidden pointer-coarse:flex mt-4 items-center justify-between gap-3 min-h-14 rounded-lg px-4 py-2 text-sm" aria-live="polite"
           style={{ backgroundColor: designSystem.colors.background, color: designSystem.colors.text.secondary }}>
        {tapped && tappedRate !== undefined ? (
          <>
            <span className="tabular-nums">
              <span className="font-bold" style={{ color: designSystem.colors.text.primary }}>
                {toCents(tappedRate).toFixed(2)}¢
              </span>
              {' '}{format(new Date(`${tapped.date}T00:00:00`), 'MMM d')}, {formatHour(tapped.hour)}
            </span>
            <button type="button" onClick={() => onDateClick?.(tapped.date)}
                    className="shrink-0 min-h-11 px-3 font-medium text-blue-600">
              Open week
            </button>
          </>
        ) : (
          <span>Tap or drag across the heatmap to read a rate.</span>
        )}
      </div>

      {/* Hover tooltip */}
      {hovered && (
        <div
          className="fixed pointer-events-none z-50 px-3 py-2 bg-white border border-black"
          style={{
            top: hovered.y - 40,
            ...(hovered.x > window.innerWidth - 200
              ? { right: window.innerWidth - hovered.x + 12 }
              : { left: hovered.x + 12 }),
          }}
        >
          <div className="text-xs font-semibold text-gray-700">
            {format(new Date(`${hovered.cell.date}T00:00:00`), 'MMM d, yyyy')} at {formatHour(hovered.cell.hour)}
          </div>
          <div className="text-sm font-bold text-teal-600">
            {toCents(hovered.cell.rate).toFixed(2)}¢/kWh
          </div>
        </div>
      )}
    </div>
  );
}

function formatHour(hour: number): string {
  return `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
}
