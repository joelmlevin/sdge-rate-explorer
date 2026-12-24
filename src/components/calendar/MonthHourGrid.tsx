/**
 * Month-by-hour grid - 12 month columns and 24 hour rows on one screen, with a switch
 * between weekdays and weekends. Shared by the rate grid and the contract comparison.
 */

import { useState, type ReactNode } from 'react';
import { designs } from '../../styles/designs';
import { getReadableTextColor } from '../../utils/colorScale';
import { colorOnScale, scaleGradient, type AnchoredScale } from '../../utils/anchoredScale';
import { formatHour } from '../../utils/dateUtils';
import type { DayKind } from '../../utils/schedule';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const DAY_KINDS: { kind: DayKind; label: string; inSentence: string }[] = [
  { kind: 'weekday', label: 'Weekday', inSentence: 'weekday' },
  { kind: 'weekend', label: 'Weekend & holiday', inSentence: 'weekend/holiday' },
];

export interface GridCell {
  /** The number that sets the color, in the units of `scale` */
  value: number;
  /** Cell text on wide screens */
  text: string;
  /** Cell text on phones, where about three characters fit */
  shortText: string;
  /** Value in cents to two decimals, shown on hover or tap */
  exact: string;
  /** What the exact value is made of */
  detail: ReactNode;
}

interface MonthHourGridProps {
  title: string;
  getCell: (dayKind: DayKind, month: number, hour: number) => GridCell | null;
  scale: AnchoredScale;
  /** Names the two ends of the legend */
  legendEnds?: [string, string];
  /** Shown under the grid on phones */
  phoneNote: string;
  onMonthClick?: (month: number) => void;
}

interface Position {
  month: number;
  hour: number;
}

export default function MonthHourGrid({ title, getCell, scale, legendEnds, phoneNote, onMonthClick }: MonthHourGridProps) {
  const { colors } = designs.minimal;
  const [dayKind, setDayKind] = useState<DayKind>('weekday');
  const [hovered, setHovered] = useState<(Position & { box: DOMRect }) | null>(null);
  const [tapped, setTapped] = useState<Position | null>(null);

  const dayName = DAY_KINDS.find(({ kind }) => kind === dayKind)!.inSentence;
  const describe = ({ month, hour }: Position) => `${MONTHS[month - 1]} ${dayName}, ${formatHour(hour)}`;
  const hoveredCell = hovered && getCell(dayKind, hovered.month, hovered.hour);
  const tappedCell = tapped && getCell(dayKind, tapped.month, tapped.hour);
  const line = `1px solid ${colors.borderLight}`;

  return (
    <section aria-label={title} className="month-hour-grid">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 sm:px-4 sm:py-1.5">
        <h3 className="hidden sm:block text-lg leading-tight font-bold" style={{ color: colors.text.primary }}>{title}</h3>
        <div className="flex w-full sm:w-auto">
          {DAY_KINDS.map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              onClick={() => setDayKind(kind)}
              aria-pressed={dayKind === kind}
              className="flex-1 sm:flex-none h-10 sm:h-11 pc:h-7 px-3 -ml-px max-sm:last:-mr-px sm:first:ml-0 border border-black max-sm:border-t-0 text-sm pc:text-[13px] whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: dayKind === kind ? colors.accent : colors.surface,
                color: dayKind === kind ? '#FFFFFF' : colors.text.primary,
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <table className="w-full table-fixed border-separate border-spacing-0 tabular-nums" onPointerLeave={() => setHovered(null)}>
        <thead>
          <tr>
            <th scope="col" className="sticky top-0 z-10 w-[1.625rem] sm:w-[60px] p-0"
                style={{ backgroundColor: colors.background, borderTop: `1px solid ${colors.border}`, borderBottom: `1px solid ${colors.border}` }}>
              <span className="sr-only">Hour</span>
            </th>
            {MONTHS.map((name, i) => (
              <th key={name} scope="col" className="sticky top-0 z-10 p-0 font-normal"
                  style={{ backgroundColor: colors.background, borderLeft: line, borderTop: `1px solid ${colors.border}`, borderBottom: `1px solid ${colors.border}` }}>
                <button type="button" onClick={() => onMonthClick?.(i + 1)} title={`Open ${name}`}
                        className="block w-full h-7 sm:h-9 pc:h-6 text-xs max-[359px]:text-[11px] sm:text-base sm:leading-none text-[#0000ee] underline cursor-pointer">
                  {name}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HOURS.map((hour) => {
            const borderBottom = hour === 23 ? 'none' : line;
            return (
              <tr key={hour} className="h-(--hour-row)">
                <th scope="row" className="p-0 text-center font-normal text-[11px] sm:text-base leading-none sm:leading-none whitespace-nowrap"
                    style={{ backgroundColor: colors.background, borderBottom, color: colors.text.secondary }}>
                  <span className="sm:hidden">{`${hour % 12 || 12}${hour < 12 ? 'a' : 'p'}`}</span>
                  <span className="hidden sm:inline">{formatHour(hour)}</span>
                </th>
                {MONTHS.map((name, i) => {
                  const month = i + 1;
                  const cell = getCell(dayKind, month, hour);
                  if (!cell) return <td key={name} className="p-0" style={{ backgroundColor: colors.background, borderLeft: line, borderBottom }} />;

                  const backgroundColor = colorOnScale(scale, cell.value);
                  const isTapped = tapped?.month === month && tapped.hour === hour;
                  return (
                    <td
                      key={name}
                      className={`p-0 text-center text-(length:--hour-text) leading-none hover:ring-2 hover:ring-inset hover:ring-blue-500 ${isTapped ? 'pointer-coarse:ring-2 pointer-coarse:ring-inset pointer-coarse:ring-gray-900' : ''}`}
                      style={{ backgroundColor, borderLeft: line, borderBottom, color: getReadableTextColor(backgroundColor) }}
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse') setHovered({ month, hour, box: e.currentTarget.getBoundingClientRect() });
                      }}
                      onClick={() => setTapped({ month, hour })}
                    >
                      <span className={`sm:hidden ${cell.shortText.length > 3 ? 'tracking-tighter' : ''}`}>{cell.shortText}</span>
                      <span className="hidden sm:inline">{cell.text}</span>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Details of the tapped hour (touch screens have no hover) */}
      <div className="hidden pointer-coarse:flex sticky bottom-0 z-10 items-center justify-between gap-3 min-h-12 px-4 py-0.5 border-t border-black text-sm max-[359px]:text-xs" aria-live="polite"
           style={{ backgroundColor: colors.surface, color: colors.text.secondary }}>
        {tapped && tappedCell ? (
          <div className="flex-1 flex flex-wrap items-center justify-between gap-x-3 whitespace-nowrap tabular-nums">
            <div>
              <span className="font-bold" style={{ color: colors.text.primary }}>{tappedCell.exact}</span>
              {' '}{describe(tapped)}
            </div>
            <div className="text-xs max-[359px]:text-[11px]">{tappedCell.detail}</div>
          </div>
        ) : (
          <span>Tap an hour for details, or a month to open it.</span>
        )}
      </div>

      {/* Legend: one tick per anchor, evenly spaced like the colors */}
      <div className="px-4 pt-2 pb-1.5 border-t text-[11px] sm:text-sm tabular-nums"
           style={{ borderColor: colors.border, backgroundColor: colors.background, color: colors.text.secondary }}>
        {legendEnds && (
          <div className="mb-1 flex justify-between text-xs sm:text-sm">
            <span>← {legendEnds[0]}</span>
            <span>{legendEnds[1]} →</span>
          </div>
        )}
        <div className="h-2.5" style={{ background: scaleGradient(scale) }} />
        <div className="relative h-4 sm:h-5 mt-0.5">
          {scale.anchors.map((anchor, i) => {
            const last = scale.anchors.length - 1;
            return (
              <span key={anchor}
                    className={`absolute whitespace-nowrap ${i === 0 ? '' : i === last ? '-translate-x-full' : '-translate-x-1/2'}`}
                    style={{ left: `${(i / last) * 100}%` }}>
                {scale.label(anchor, i)}
              </span>
            );
          })}
        </div>
        <p className="sm:hidden text-xs">{phoneNote}</p>
      </div>

      {/* Hover tooltip */}
      {hovered && hoveredCell && (
        <div
          className="pointer-coarse:hidden fixed z-50 pointer-events-none px-[11px] py-2 bg-white border border-black text-xs text-black whitespace-nowrap"
          style={{
            ...(hovered.box.top > 120
              ? { bottom: window.innerHeight - hovered.box.top + 6 }
              : { top: hovered.box.bottom + 6 }),
            ...(hovered.box.left > window.innerWidth / 2
              ? { right: document.documentElement.clientWidth - hovered.box.right }
              : { left: hovered.box.left }),
          }}
        >
          <div className="font-bold">{describe(hovered)}</div>
          <div className="my-0.5 font-bold text-base">{hoveredCell.exact}/kWh</div>
          <div>{hoveredCell.detail}</div>
        </div>
      )}
    </section>
  );
}
