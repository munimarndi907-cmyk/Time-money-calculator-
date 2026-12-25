import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { WorkRecord, WorkRecordInput } from '../types';
import {
  calculateShift,
  formatDurationLabel,
  formatHMS,
  formatINR,
  roundMoney,
} from '../utils/timeMoney';

interface EditRecordModalProps {
  record: WorkRecord;
  onClose: () => void;
  onSave: (id: string, input: WorkRecordInput) => Promise<void> | void;
}

export const EditRecordModal: React.FC<EditRecordModalProps> = ({
  record,
  onClose,
  onSave,
}) => {
  const [date, setDate] = useState(record.date);
  const [startTime, setStartTime] = useState(record.startTime);
  const [endTime, setEndTime] = useState(record.endTime);
  const [rateInput, setRateInput] = useState(String(record.hourlyRate));
  const [note, setNote] = useState(record.note);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const timesChanged = startTime !== record.startTime || endTime !== record.endTime;

  const parsedRate = useMemo(() => {
    const num = Number(rateInput);
    return Number.isFinite(num) && num >= 0 ? Math.min(1_000_000, num) : 0;
  }, [rateInput]);

  const computed = useMemo(() => {
    // Preserve exact seconds for timer records when user only adjusts rate, date, or note
    if (record.source === 'timer' && !timesChanged && record.durationSeconds > 0) {
      return {
        durationSeconds: record.durationSeconds,
        isOvernight: record.isOvernight,
        totalEarned: roundMoney((record.durationSeconds / 3600) * parsedRate),
        valid: true,
      };
    }
    const shift = calculateShift(startTime, endTime, parsedRate);
    return {
      durationSeconds: shift.durationSeconds,
      isOvernight: shift.isOvernight,
      totalEarned: shift.totalEarned,
      valid: shift.valid,
    };
  }, [record.source, record.durationSeconds, record.isOvernight, timesChanged, startTime, endTime, parsedRate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!computed.valid) {
      setErrorMsg('Ending time must be different from starting time.');
      return;
    }
    setSaving(true);
    try {
      await onSave(record.id, {
        date,
        startTime,
        endTime,
        isOvernight: computed.isOvernight,
        durationSeconds: computed.durationSeconds,
        hourlyRate: parsedRate,
        totalEarned: computed.totalEarned,
        source: record.source,
        note: note.trim().slice(0, 160),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-record-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#131C26] border-t sm:border border-slate-200 dark:border-[#233040] p-4 sm:p-6 shadow-xl pb-safe max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-slate-200 dark:bg-[#2A394C] sm:hidden" />

        <div className="flex items-center justify-between gap-2 mb-3">
          <h2
            id="edit-record-title"
            className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Edit Work Record
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit modal"
            className="h-9 w-9 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1E2A38] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Updated calculation preview */}
        <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B1117] p-3.5 mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Updated Time</p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {computed.valid
                ? formatDurationLabel(computed.durationSeconds, record.source === 'timer' && !timesChanged)
                : '0 Hours'}
            </p>
            <p className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
              {formatHMS(computed.durationSeconds)}
              {computed.isOvernight ? ' · Next day' : ''}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">Updated Money</p>
            <p className="font-mono tabular-nums text-xl font-bold text-emerald-700 dark:text-emerald-400">
              {formatINR(computed.totalEarned)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="edit-date" className="mb-1 block text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
              Date
            </label>
            <input
              id="edit-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full h-10 sm:h-11 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-3 text-sm sm:text-base text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div>
              <label htmlFor="edit-start" className="mb-1 block text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                Starting Time
              </label>
              <input
                id="edit-start"
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setErrorMsg('');
                }}
                required
                className="w-full h-10 sm:h-11 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-2.5 text-sm sm:text-base font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
            <div>
              <label htmlFor="edit-end" className="mb-1 block text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                Ending Time
              </label>
              <input
                id="edit-end"
                type="time"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setErrorMsg('');
                }}
                required
                className="w-full h-10 sm:h-11 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-2.5 text-sm sm:text-base font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-rate" className="mb-1 block text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
              Hourly Rate (₹)
            </label>
            <input
              id="edit-rate"
              type="number"
              inputMode="decimal"
              min="0"
              max="1000000"
              step="any"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              className="w-full h-10 sm:h-11 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-3 text-sm sm:text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label htmlFor="edit-note" className="mb-1 block text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
              Note
            </label>
            <input
              id="edit-note"
              type="text"
              maxLength={160}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional description"
              className="w-full h-10 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs sm:text-sm font-medium text-red-600 dark:text-red-400">
              {errorMsg}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 sm:h-11 rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-4 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2532] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !computed.valid}
              className="h-10 sm:h-11 rounded-xl bg-emerald-700 dark:bg-emerald-500 px-4 text-sm font-semibold text-white dark:text-emerald-950 hover:bg-emerald-800 dark:hover:bg-emerald-400 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
