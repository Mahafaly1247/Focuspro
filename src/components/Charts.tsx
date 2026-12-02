import React, { useState } from 'react';
import { formatDurationCompact } from '../utils/storage';

interface ProgressRingProps {
  progress: number; // 0 to 1+
  size?: number;
  strokeWidth?: number;
  accent?: 'violet' | 'crimson';
  children?: React.ReactNode;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  progress,
  size = 164,
  strokeWidth = 12,
  accent = 'violet',
  children,
}) => {
  const clamped = Math.min(1, Math.max(0, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clamped);
  const isOver = progress >= 1;
  const strokeColor = isOver || accent === 'crimson' ? '#E11D48' : '#8B5CF6';

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: 'stroke-dashoffset 400ms cubic-bezier(0.16, 1, 0.3, 1), stroke 250ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        {children}
      </div>
    </div>
  );
};

export interface BarChartDatum {
  label: string;
  fullLabel: string;
  primaryMinutes: number;
  secondaryMinutes?: number;
  isSelected?: boolean;
  dateKey?: string;
}

interface InteractiveBarChartProps {
  data: BarChartDatum[];
  goalMinutes?: number;
  height?: number;
  primaryLabel?: string;
  secondaryLabel?: string;
  onSelectBar?: (datum: BarChartDatum, index: number) => void;
}

export const InteractiveBarChart: React.FC<InteractiveBarChartProps> = ({
  data,
  goalMinutes,
  height = 190,
  primaryLabel = 'Écran',
  secondaryLabel = 'Concentration',
  onSelectBar,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = Math.max(
    60,
    goalMinutes || 0,
    ...data.map((d) => Math.max(d.primaryMinutes, d.secondaryMinutes || 0))
  );
  const yCeiling = Math.ceil(maxVal / 30) * 30;
  const activeIdx = hoveredIdx !== null ? hoveredIdx : data.findIndex((d) => d.isSelected);
  const activeDatum = activeIdx >= 0 ? data[activeIdx] : null;

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-4 mb-3 min-h-[24px]">
        <div className="flex items-center gap-4 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
            {primaryLabel}
          </span>
          {data.some((d) => d.secondaryMinutes !== undefined) && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-violet-500 inline-block" />
              {secondaryLabel}
            </span>
          )}
        </div>
        {activeDatum && (
          <div className="text-xs text-zinc-300 font-mono-num truncate">
            {activeDatum.fullLabel} · <span className="text-rose-400">{formatDurationCompact(activeDatum.primaryMinutes * 60)}</span>
            {activeDatum.secondaryMinutes !== undefined && (
              <>
                {' '}· <span className="text-violet-400">{formatDurationCompact(activeDatum.secondaryMinutes * 60)}</span>
              </>
            )}
          </div>
        )}
      </div>

      <div className="relative select-none" style={{ height }}>
        {/* Goal reference line */}
        {goalMinutes && goalMinutes <= yCeiling && (
          <div
            className="absolute left-0 right-0 border-t border-dashed border-zinc-600/70 pointer-events-none z-10 flex justify-end"
            style={{ bottom: `${(goalMinutes / yCeiling) * (height - 28) + 24}px` }}
          >
            <span className="text-[10px] font-mono-num text-zinc-400 bg-[#14151A] px-1.5 -translate-y-2.5">
              Objectif {Math.round(goalMinutes / 60)}h
            </span>
          </div>
        )}

        <div className="h-full flex items-end gap-1.5 sm:gap-2.5 pt-2 pb-6">
          {data.map((item, idx) => {
            const pHeightPct = Math.min(100, (item.primaryMinutes / yCeiling) * 100);
            const sHeightPct =
              item.secondaryMinutes !== undefined
                ? Math.min(100, (item.secondaryMinutes / yCeiling) * 100)
                : 0;
            const isOverGoal = goalMinutes ? item.primaryMinutes > goalMinutes : false;
            const isHighlighted = idx === hoveredIdx || item.isSelected;

            return (
              <button
                key={`${item.label}-${idx}`}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onSelectBar?.(item, idx)}
                className={`group flex-1 h-full flex flex-col justify-end items-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet-500 rounded-md transition-opacity ${
                  hoveredIdx !== null && hoveredIdx !== idx ? 'opacity-65' : 'opacity-100'
                }`}
                aria-label={`${item.fullLabel} : ${item.primaryMinutes} minutes`}
              >
                <div className="w-full flex-1 flex items-end justify-center gap-1 px-0.5">
                  <div
                    className={`w-full max-w-[18px] rounded-t-md transition-all duration-300 ${
                      isOverGoal
                        ? 'bg-gradient-to-t from-rose-600 to-rose-400'
                        : isHighlighted
                          ? 'bg-rose-400'
                          : 'bg-rose-500/80'
                    }`}
                    style={{ height: `${Math.max(4, pHeightPct)}%` }}
                  />
                  {item.secondaryMinutes !== undefined && (
                    <div
                      className={`w-full max-w-[12px] rounded-t-md transition-all duration-300 ${
                        isHighlighted ? 'bg-violet-400' : 'bg-violet-500/80'
                      }`}
                      style={{ height: `${Math.max(3, sHeightPct)}%` }}
                    />
                  )}
                </div>
                <span
                  className={`mt-1.5 text-[11px] font-mono-num whitespace-nowrap ${
                    item.isSelected ? 'text-white font-semibold' : 'text-zinc-500 group-hover:text-zinc-300'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface HourlyChartProps {
  hourlyMinutes: number[];
}

export const HourlyActivityChart: React.FC<HourlyChartProps> = ({ hourlyMinutes }) => {
  const [activeHour, setActiveHour] = useState<number | null>(null);
  const maxMin = Math.max(15, ...hourlyMinutes);

  return (
    <div>
      <div className="flex items-center justify-between text-xs text-zinc-400 mb-3 min-h-[20px]">
        <span>Répartition horaire (00 h — 23 h)</span>
        <span className="font-mono-num text-zinc-300">
          {activeHour !== null
            ? `${String(activeHour).padStart(2, '0')}h00 : ${hourlyMinutes[activeHour] || 0} min`
            : `Pic : ${Math.max(...hourlyMinutes)} min/h`}
        </span>
      </div>
      <div className="flex items-end gap-1 h-28 pt-2">
        {hourlyMinutes.map((mins, hour) => {
          const pct = Math.min(100, (mins / maxMin) * 100);
          const isPeak = mins >= 20;
          return (
            <button
              key={hour}
              type="button"
              onMouseEnter={() => setActiveHour(hour)}
              onMouseLeave={() => setActiveHour(null)}
              onClick={() => setActiveHour(hour)}
              aria-label={`${hour} heures : ${mins} minutes`}
              className="flex-1 h-full flex flex-col justify-end items-center group focus-visible:outline-none"
            >
              <div
                className={`w-full rounded-t-sm transition-colors ${
                  activeHour === hour
                    ? 'bg-violet-400'
                    : isPeak
                      ? 'bg-rose-500/90'
                      : mins > 0
                        ? 'bg-zinc-600 group-hover:bg-zinc-500'
                        : 'bg-zinc-800/60'
                }`}
                style={{ height: `${Math.max(4, pct)}%` }}
              />
            </button>
          );
        })}
      </div>
      <div className="flex justify-between text-[10px] font-mono-num text-zinc-500 mt-1.5">
        <span>00h</span>
        <span>06h</span>
        <span>12h</span>
        <span>18h</span>
        <span>23h</span>
      </div>
    </div>
  );
};
