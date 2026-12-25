import React, { useEffect, useState } from 'react';
import { IndianRupee, Pause, Play, RotateCcw, Square } from 'lucide-react';
import type { ActiveTimerState } from '../types';
import {
  formatDurationParts,
  formatHMS,
  formatINR,
  roundMoney,
} from '../utils/timeMoney';

interface TimerPanelProps {
  timer: ActiveTimerState;
  dailyGoalHours: number;
  compact?: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onStopAndSave: () => Promise<void> | void;
  onRateChange: (rate: number) => void;
  onNoteChange: (note: string) => void;
}

export const TimerPanel: React.FC<TimerPanelProps> = ({
  timer,
  dailyGoalHours,
  compact = false,
  onStart,
  onPause,
  onReset,
  onStopAndSave,
  onRateChange,
  onNoteChange,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!timer.running) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [timer.running, timer.startMs]);

  const elapsedSeconds = timer.running
    ? timer.accumulatedSeconds + Math.max(0, Math.floor((nowMs - timer.startMs) / 1000))
    : timer.accumulatedSeconds;

  const hasElapsed = elapsedSeconds > 0;
  const parts = formatDurationParts(elapsedSeconds);
  const earnedSoFar = roundMoney((elapsedSeconds / 3600) * Math.max(0, timer.rate));
  const goalSeconds = Math.max(1800, dailyGoalHours * 3600);
  const progress = Math.min(1, elapsedSeconds / goalSeconds);

  const ringSize = compact ? 156 : 186;
  const strokeWidth = compact ? 9 : 11;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const handleStop = async () => {
    setSaving(true);
    try {
      await onStopAndSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Live work timer"
      className="rounded-xl sm:rounded-2xl bg-white dark:bg-[#131C26] border border-slate-200 dark:border-[#233040] p-4 sm:p-6 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-[15px] sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
            Live Work Timer
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {timer.running
              ? 'Counting live earnings'
              : hasElapsed
                ? 'Paused — resume or save'
                : 'Start to track time live'}
          </p>
        </div>
        {timer.running && (
          <span
            aria-label="Timer running"
            className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
            Running
          </span>
        )}
      </div>

      {/* Circular Timer Display */}
      <div className="flex flex-col items-center justify-center py-1">
        <div
          className="relative flex items-center justify-center"
          style={{ width: ringSize, height: ringSize }}
        >
          <svg
            width={ringSize}
            height={ringSize}
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              fill="none"
              className="stroke-slate-100 dark:stroke-[#1E2A38]"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              fill="none"
              className="stroke-emerald-600 dark:stroke-emerald-400 transition-[stroke-dashoffset] duration-500 ease-out"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <span
              data-testid="timer-hms"
              className={`font-mono tabular-nums font-bold tracking-tight text-slate-900 dark:text-slate-100 ${
                compact ? 'text-xl' : 'text-3xl'
              }`}
            >
              {formatHMS(elapsedSeconds)}
            </span>
            <span className="mt-0.5 font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 text-sm sm:text-base">
              {formatINR(earnedSoFar, { forceDecimals: elapsedSeconds > 0 && elapsedSeconds < 3600 })}
            </span>
            {!compact && (
              <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Goal: {dailyGoalHours}h ({Math.round(progress * 100)}%)
              </span>
            )}
          </div>
        </div>

        {/* Hours / Minutes / Seconds Breakdown */}
        <div className="mt-3 grid grid-cols-3 gap-2 w-full max-w-xs text-center">
          <div className="rounded-lg sm:rounded-xl bg-[#F4F6F8] dark:bg-[#0B1117] py-1.5 sm:py-2 px-2">
            <p className="font-mono tabular-nums text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              {parts.hours}
            </p>
            <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Hours
            </p>
          </div>
          <div className="rounded-lg sm:rounded-xl bg-[#F4F6F8] dark:bg-[#0B1117] py-1.5 sm:py-2 px-2">
            <p className="font-mono tabular-nums text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              {parts.minutes}
            </p>
            <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Minutes
            </p>
          </div>
          <div className="rounded-lg sm:rounded-xl bg-[#F4F6F8] dark:bg-[#0B1117] py-1.5 sm:py-2 px-2">
            <p className="font-mono tabular-nums text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              {parts.seconds}
            </p>
            <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Seconds
            </p>
          </div>
        </div>
      </div>

      {/* Timer Rate & Note */}
      <div className={`mt-3 grid gap-2.5 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        <div>
          <label
            htmlFor={compact ? 'timer-rate-compact' : 'timer-rate-full'}
            className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            <IndianRupee className="h-3.5 w-3.5" />
            Hourly Rate (₹)
          </label>
          <input
            id={compact ? 'timer-rate-compact' : 'timer-rate-full'}
            type="number"
            inputMode="decimal"
            min="0"
            max="1000000"
            step="any"
            value={timer.rate}
            onChange={(e) => {
              const num = Number(e.target.value);
              if (Number.isFinite(num) && num >= 0 && num <= 1_000_000) {
                onRateChange(num);
              }
            }}
            className="w-full h-10 sm:h-11 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-3 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
        {!compact && (
          <div>
            <label
              htmlFor="timer-note-full"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Session Note (optional)
            </label>
            <input
              id="timer-note-full"
              type="text"
              maxLength={120}
              value={timer.note}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="What are you working on?"
              className="w-full h-10 sm:h-11 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        )}
      </div>

      {/* Primary Controls */}
      <div className="mt-4 flex flex-col gap-2">
        {!timer.running ? (
          <button
            type="button"
            onClick={onStart}
            className="w-full h-11 sm:h-12 rounded-xl bg-emerald-700 dark:bg-emerald-500 px-4 text-sm sm:text-base font-semibold text-white dark:text-emerald-950 hover:bg-emerald-800 dark:hover:bg-emerald-400 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Play className="h-4 w-4 sm:h-5 sm:w-5 fill-current" />
            {hasElapsed ? 'Resume Timer' : 'Start Timer'}
          </button>
        ) : (
          <button
            type="button"
            onClick={onPause}
            className="w-full h-11 sm:h-12 rounded-xl bg-slate-900 dark:bg-slate-100 px-4 text-sm sm:text-base font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Pause className="h-4 w-4 sm:h-5 sm:w-5 fill-current" />
            Pause Timer
          </button>
        )}

        {(timer.running || hasElapsed) && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={saving || !hasElapsed}
              onClick={handleStop}
              className="h-10 sm:h-11 rounded-xl bg-red-600 dark:bg-red-500 px-3 text-xs sm:text-sm font-semibold text-white hover:bg-red-700 dark:hover:bg-red-400 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              {saving ? 'Saving...' : 'Stop & Save'}
            </button>
            <button
              type="button"
              onClick={onReset}
              className="h-10 sm:h-11 rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-3 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2532] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
