import React, { useMemo, useState } from 'react';
import { Calendar, Download, Pencil, Search, Trash2 } from 'lucide-react';
import type { WorkRecord, WorkRecordInput } from '../types';
import {
  exportRecordsCSV,
  formatCompactHM,
  formatDurationLabel,
  formatFriendlyDate,
  formatINR,
  formatTime12h,
  getLocalDateString,
  getMonthPrefix,
  getWeekStartAndEnd,
} from '../utils/timeMoney';
import { EditRecordModal } from './EditRecordModal';

type HistoryFilter = 'all' | 'today' | 'week' | 'month';

interface HistoryViewProps {
  records: WorkRecord[];
  compact?: boolean;
  onUpdateRecord: (id: string, input: WorkRecordInput) => Promise<void> | void;
  onDeleteRecord: (id: string) => Promise<void> | void;
  onViewAll?: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  records,
  compact = false,
  onUpdateRecord,
  onDeleteRecord,
  onViewAll,
}) => {
  const todayStr = getLocalDateString();
  const [filter, setFilter] = useState<HistoryFilter>(compact ? 'today' : 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editing, setEditing] = useState<WorkRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredRecords = useMemo(() => {
    const week = getWeekStartAndEnd(todayStr);
    const monthPrefix = getMonthPrefix(todayStr);
    const q = searchQuery.trim().toLowerCase();

    return records.filter((r) => {
      if (filter === 'today' && r.date !== todayStr) return false;
      if (filter === 'week' && (r.date < week.start || r.date > week.end)) return false;
      if (filter === 'month' && !r.date.startsWith(monthPrefix)) return false;
      if (q) {
        const hay = `${r.note} ${r.date} ${formatFriendlyDate(r.date, todayStr)} ${r.source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, filter, searchQuery, todayStr]);

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      { date: string; totalEarned: number; totalSeconds: number; items: WorkRecord[] }
    >();
    const list = compact ? filteredRecords.slice(0, 5) : filteredRecords;
    for (const r of list) {
      const group = map.get(r.date) || {
        date: r.date,
        totalEarned: 0,
        totalSeconds: 0,
        items: [],
      };
      group.totalEarned += r.totalEarned;
      group.totalSeconds += r.durationSeconds;
      group.items.push(r);
      map.set(r.date, group);
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredRecords, compact]);

  const filteredTotalEarned = useMemo(
    () => filteredRecords.reduce((acc, r) => acc + r.totalEarned, 0),
    [filteredRecords]
  );
  const filteredTotalSeconds = useMemo(
    () => filteredRecords.reduce((acc, r) => acc + r.durationSeconds, 0),
    [filteredRecords]
  );

  const handleConfirmDelete = async (id: string) => {
    await onDeleteRecord(id);
    setConfirmDeleteId(null);
  };

  return (
    <section
      aria-label="Daily work history"
      className="rounded-xl sm:rounded-2xl bg-white dark:bg-[#131C26] border border-slate-200 dark:border-[#233040] p-3.5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-[15px] sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
            {compact ? "Today's Records" : 'Daily Work History'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredRecords.length} {filteredRecords.length === 1 ? 'entry' : 'entries'} ·{' '}
            {formatCompactHM(filteredTotalSeconds)} · {formatINR(filteredTotalEarned)}
          </p>
        </div>
        {compact && onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View All
          </button>
        ) : (
          <button
            type="button"
            disabled={filteredRecords.length === 0}
            onClick={() => exportRecordsCSV(filteredRecords)}
            className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-3 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2532] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            Export CSV
          </button>
        )}
      </div>

      {!compact && (
        <div className="mb-3.5 space-y-2.5">
          {/* Search Input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search note or date..."
              className="w-full h-10 sm:h-11 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-[#F4F6F8] dark:bg-[#0B1117] pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white dark:focus:bg-[#0F1720] focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          {/* Filter Tabs */}
          <div className="inline-flex flex-wrap gap-1 rounded-lg sm:rounded-xl bg-slate-100 dark:bg-[#0B1117] p-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'Week' },
                { id: 'month', label: 'Month' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`h-8 sm:h-9 rounded-md sm:rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white dark:bg-[#1C2735] text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Records List */}
      {grouped.length === 0 ? (
        <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B1117] px-5 py-10 text-center">
          <Calendar className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500 mb-2.5" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {compact ? 'No work recorded today yet' : 'No matching records found'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {compact
              ? 'Save a shift from the calculator or stop the live timer to see it here.'
              : 'Try changing the filter or add a new record from the Calculator tab.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <div key={group.date}>
              {!compact && (
                <div className="flex items-center justify-between gap-2 pb-2 mb-1 border-b border-slate-200 dark:border-[#233040]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <span>{formatFriendlyDate(group.date, todayStr)}</span>
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                      {group.date}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatCompactHM(group.totalSeconds)}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatINR(group.totalEarned)}
                    </span>
                  </div>
                </div>
              )}

              <ul className="divide-y divide-slate-100 dark:divide-[#1E2A38]">
                {group.items.map((rec) => (
                  <li
                    key={rec.id}
                    className="py-2.5 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        <span>
                          {formatTime12h(rec.startTime)} – {formatTime12h(rec.endTime)}
                        </span>
                        {rec.isOvernight && (
                          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                            (next day)
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>
                          {formatDurationLabel(rec.durationSeconds, rec.source === 'timer')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatINR(rec.hourlyRate)}/hr</span>
                      </div>
                      {rec.note && (
                        <p className="mt-0.5 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 truncate max-w-[180px] sm:max-w-md">
                          {rec.note}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                      <span className="font-mono tabular-nums text-sm sm:text-lg font-bold text-emerald-700 dark:text-emerald-400 mr-1 sm:mr-2">
                        {formatINR(rec.totalEarned)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditing(rec)}
                        aria-label={`Edit record from ${formatTime12h(rec.startTime)}`}
                        className="h-9 w-9 sm:h-10 sm:w-10 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-[#1E2A38] transition-colors cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rec.id)}
                        aria-label={`Delete record from ${formatTime12h(rec.startTime)}`}
                        className="h-9 w-9 sm:h-10 sm:w-10 flex items-center justify-center rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <EditRecordModal
          record={editing}
          onClose={() => setEditing(null)}
          onSave={onUpdateRecord}
        />
      )}

      {/* Delete Confirmation Dialog (replaces window.confirm) */}
      {confirmDeleteId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setConfirmDeleteId(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#131C26] border border-slate-200 dark:border-[#233040] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="delete-confirm-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Delete this record?
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              This work entry will be permanently removed from your history and totals.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="min-h-[46px] rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-4 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2532] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDelete(confirmDeleteId)}
                className="min-h-[46px] rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
