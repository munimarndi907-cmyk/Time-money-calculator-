import React, { useMemo, useState } from 'react';
import {
  formatCompactHM,
  formatFriendlyDate,
  formatINR,
  formatMonthLabel,
  getLocalDateString,
  getMonthPrefix,
  type DashboardSummary,
  type DayBucket,
} from '../utils/timeMoney';

interface SummaryChartsProps {
  summary: DashboardSummary;
  dailyGoalHours: number;
  onDailyGoalChange: (hours: number) => void;
}

const GOAL_PRESETS = [4, 6, 8, 10, 12];

export const SummaryCharts: React.FC<SummaryChartsProps> = ({
  summary,
  dailyGoalHours,
  onDailyGoalChange,
}) => {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const todayStr = getLocalDateString();
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  const series: DayBucket[] = period === 'week' ? summary.weekSeries : summary.monthSeries;
  const maxEarnings = useMemo(() => {
    const peak = Math.max(...series.map((d) => d.earnings), 0);
    return peak > 0 ? peak : 100;
  }, [series]);

  const activeBucket = useMemo(() => {
    return series.find((d) => d.date === selectedDate) || series.find((d) => d.date === todayStr) || series[0];
  }, [series, selectedDate, todayStr]);

  const bestDayThisMonth = useMemo(() => {
    return summary.monthSeries.reduce<DayBucket | null>(
      (best, cur) => (!best || cur.earnings > best.earnings ? cur : best),
      null
    );
  }, [summary.monthSeries]);

  const avgDailyEarnings =
    summary.activeDaysThisMonth > 0
      ? summary.monthEarnings / summary.activeDaysThisMonth
      : 0;

  return (
    <div className="space-y-3 sm:space-y-5">
      {/* Main Earnings Chart */}
      <section className="rounded-xl sm:rounded-2xl bg-white dark:bg-[#131C26] border border-slate-200 dark:border-[#233040] p-3.5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5 sm:mb-5">
          <div>
            <h2 className="text-[15px] sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
              Earnings Breakdown
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {period === 'week'
                ? 'Current week (Mon – Sun)'
                : formatMonthLabel(getMonthPrefix(todayStr))}
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B1117] p-1">
            <button
              type="button"
              onClick={() => setPeriod('week')}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                period === 'week'
                  ? 'bg-white dark:bg-[#1C2735] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              This Week
            </button>
            <button
              type="button"
              onClick={() => setPeriod('month')}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                period === 'month'
                  ? 'bg-white dark:bg-[#1C2735] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              This Month
            </button>
          </div>
        </div>

        {/* Selected Day Detail Readout */}
        {activeBucket && (
          <div className="mb-5 rounded-xl bg-[#F4F6F8] dark:bg-[#0B1117] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {formatFriendlyDate(activeBucket.date, todayStr)} · {activeBucket.date}
              </p>
              <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300 tabular-nums">
                {formatCompactHM(activeBucket.seconds)} · {activeBucket.count}{' '}
                {activeBucket.count === 1 ? 'record' : 'records'}
              </p>
            </div>
            <p className="font-mono tabular-nums text-xl font-bold text-emerald-700 dark:text-emerald-400">
              {formatINR(activeBucket.earnings)}
            </p>
          </div>
        )}

        {/* Responsive Interactive Bar Chart */}
        <div className="overflow-x-auto pb-1">
          <div
            className={`flex items-end gap-1.5 sm:gap-2.5 h-36 sm:h-52 pt-3 ${
              period === 'month' ? 'min-w-[500px]' : 'w-full'
            }`}
          >
            {series.map((bucket) => {
              const heightPct = bucket.earnings > 0 ? Math.max(8, (bucket.earnings / maxEarnings) * 100) : 3;
              const isSelected = activeBucket?.date === bucket.date;
              const isToday = bucket.date === todayStr;

              return (
                <button
                  key={bucket.date}
                  type="button"
                  onClick={() => setSelectedDate(bucket.date)}
                  title={`${bucket.date}: ${formatINR(bucket.earnings)} (${formatCompactHM(bucket.seconds)})`}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-2 group cursor-pointer focus:outline-none"
                >
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full rounded-t-md transition-all duration-200 ${
                        bucket.earnings === 0
                          ? 'bg-slate-200/70 dark:bg-[#1E2A38]'
                          : isSelected
                            ? 'bg-emerald-700 dark:bg-emerald-400'
                            : isToday
                              ? 'bg-emerald-600/80 dark:bg-emerald-500/80'
                              : 'bg-emerald-600/45 dark:bg-emerald-500/40 group-hover:bg-emerald-600/75 dark:group-hover:bg-emerald-400/75'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`font-mono tabular-nums text-[10px] sm:text-xs ${
                      isSelected || isToday
                        ? 'font-bold text-slate-900 dark:text-slate-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {bucket.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Insights & Daily Goal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl bg-white dark:bg-[#131C26] border border-slate-200 dark:border-[#233040] p-5 sm:p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Key Totals
          </h3>
          <dl className="divide-y divide-slate-100 dark:divide-[#1E2A38] text-sm">
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-600 dark:text-slate-400">All-Time Earnings</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(summary.allTimeEarnings)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-600 dark:text-slate-400">All-Time Hours</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatCompactHM(summary.allTimeSeconds)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-600 dark:text-slate-400">Average Hourly Rate</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(summary.averageHourlyRate)}/hr
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-600 dark:text-slate-400">Avg. per Active Day (Month)</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(avgDailyEarnings)}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-3">
              <dt className="text-slate-600 dark:text-slate-400">Best Day This Month</dt>
              <dd className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {bestDayThisMonth && bestDayThisMonth.earnings > 0
                  ? `${formatINR(bestDayThisMonth.earnings)} (${formatFriendlyDate(bestDayThisMonth.date, todayStr)})`
                  : '₹0'}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#131C26] border border-slate-200 dark:border-[#233040] p-5 sm:p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Daily Work Goal
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Used for the progress bar on Today's Earnings and the live timer ring.
          </p>

          <div className="mt-5 flex items-baseline justify-between">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Target per day
            </span>
            <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
              {dailyGoalHours} Hours
            </span>
          </div>

          <input
            type="range"
            min="1"
            max="16"
            step="0.5"
            value={dailyGoalHours}
            aria-label="Daily working hour goal"
            onChange={(e) => onDailyGoalChange(Number(e.target.value))}
            className="mt-4 w-full accent-emerald-700 dark:accent-emerald-400 h-2 rounded-lg cursor-pointer"
          />

          <div className="mt-4 flex flex-wrap gap-2">
            {GOAL_PRESETS.map((hrs) => (
              <button
                key={hrs}
                type="button"
                onClick={() => onDailyGoalChange(hrs)}
                className={`min-h-[40px] rounded-lg px-3.5 text-sm font-medium transition-colors cursor-pointer ${
                  dailyGoalHours === hrs
                    ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#1C2735] dark:text-slate-300 dark:hover:bg-[#263446]'
                }`}
              >
                {hrs}h
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
