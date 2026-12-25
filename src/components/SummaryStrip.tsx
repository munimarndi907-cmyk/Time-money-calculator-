import React from 'react';
import type { DashboardSummary } from '../utils/timeMoney';
import { formatCompactHM, formatINR } from '../utils/timeMoney';

interface SummaryStripProps {
  summary: DashboardSummary;
  dailyGoalHours: number;
  onOpenSummary?: () => void;
}

export const SummaryStrip: React.FC<SummaryStripProps> = ({
  summary,
  dailyGoalHours,
  onOpenSummary,
}) => {
  const goalPct = Math.min(
    100,
    Math.round((summary.todaySeconds / (Math.max(0.5, dailyGoalHours) * 3600)) * 100)
  );

  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-4">
      {/* Today KPI */}
      <button
        type="button"
        onClick={onOpenSummary}
        className="text-left rounded-xl sm:rounded-2xl bg-white dark:bg-[#131C26] border border-slate-200 dark:border-[#233040] p-2.5 sm:p-5 shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors cursor-pointer min-w-0"
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
            Today
          </span>
          <span className="hidden sm:inline text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
            {goalPct}% goal
          </span>
        </div>
        <p
          data-testid="today-earnings"
          className="mt-0.5 sm:mt-1.5 font-mono tabular-nums text-[15px] sm:text-2xl lg:text-3xl font-bold text-slate-900 dark:text-slate-100 truncate"
        >
          {formatINR(summary.todayEarnings)}
        </p>
        <div className="mt-0.5 sm:mt-2 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
          {formatCompactHM(summary.todaySeconds)}
          <span className="hidden sm:inline">
            {' '}worked · {summary.todayCount} {summary.todayCount === 1 ? 'record' : 'records'}
          </span>
        </div>
        <div className="mt-1.5 sm:mt-3 h-1 sm:h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#1E2A38] overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-300"
            style={{ width: `${goalPct}%` }}
          />
        </div>
      </button>

      {/* Weekly KPI */}
      <button
        type="button"
        onClick={onOpenSummary}
        className="text-left rounded-xl sm:rounded-2xl bg-white dark:bg-[#131C26] border border-slate-200 dark:border-[#233040] p-2.5 sm:p-5 shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors cursor-pointer min-w-0"
      >
        <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 truncate block">
          <span className="sm:hidden">Week</span>
          <span className="hidden sm:inline">This Week</span>
        </span>
        <p
          data-testid="week-earnings"
          className="mt-0.5 sm:mt-1.5 font-mono tabular-nums text-[15px] sm:text-2xl lg:text-3xl font-bold text-slate-900 dark:text-slate-100 truncate"
        >
          {formatINR(summary.weekEarnings)}
        </p>
        <div className="mt-0.5 sm:mt-2 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
          {formatCompactHM(summary.weekSeconds)}
          <span className="hidden sm:inline"> · {summary.weekCount} shifts</span>
        </div>
      </button>

      {/* Monthly KPI */}
      <button
        type="button"
        onClick={onOpenSummary}
        className="text-left rounded-xl sm:rounded-2xl bg-white dark:bg-[#131C26] border border-slate-200 dark:border-[#233040] p-2.5 sm:p-5 shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors cursor-pointer min-w-0"
      >
        <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 truncate block">
          <span className="sm:hidden">Month</span>
          <span className="hidden sm:inline">This Month</span>
        </span>
        <p
          data-testid="month-earnings"
          className="mt-0.5 sm:mt-1.5 font-mono tabular-nums text-[15px] sm:text-2xl lg:text-3xl font-bold text-slate-900 dark:text-slate-100 truncate"
        >
          {formatINR(summary.monthEarnings)}
        </p>
        <div className="mt-0.5 sm:mt-2 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
          {formatCompactHM(summary.monthSeconds)}
          <span className="hidden sm:inline"> · {summary.activeDaysThisMonth} days</span>
        </div>
      </button>
    </div>
  );
};
