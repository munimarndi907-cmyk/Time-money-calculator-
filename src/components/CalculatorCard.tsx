import React, { useMemo, useState } from 'react';
import { Calendar, Check, Clock, IndianRupee, Plus } from 'lucide-react';
import {
  calculateShift,
  formatDurationLabel,
  formatHMS,
  formatINR,
  formatTime12h,
  getLocalDateString,
} from '../utils/timeMoney';
import type { WorkRecordInput } from '../types';

interface CalculatorCardProps {
  defaultHourlyRate: number;
  onDefaultRateChange: (rate: number) => void;
  onSaveRecord: (input: WorkRecordInput) => Promise<void> | void;
}

const QUICK_RATES = [100, 150, 200, 300, 500];
const SHIFT_PRESETS = [
  { label: '9–5', fullLabel: '9 AM – 5 PM', start: '09:00', end: '17:00' },
  { label: '8–4', fullLabel: '8 AM – 4 PM', start: '08:00', end: '16:00' },
  { label: '10–6', fullLabel: '10 AM – 6 PM', start: '10:00', end: '18:00' },
];

export const CalculatorCard: React.FC<CalculatorCardProps> = ({
  defaultHourlyRate,
  onDefaultRateChange,
  onSaveRecord,
}) => {
  const [date, setDate] = useState<string>(() => getLocalDateString());
  const [startTime, setStartTime] = useState<string>('09:00');
  const [endTime, setEndTime] = useState<string>('17:00');
  const [rateInput, setRateInput] = useState<string>(() => String(defaultHourlyRate || 100));
  const [note, setNote] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [justSaved, setJustSaved] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const parsedRate = useMemo(() => {
    const num = Number(rateInput);
    return Number.isFinite(num) && num >= 0 ? Math.min(1_000_000, num) : 0;
  }, [rateInput]);

  const calc = useMemo(
    () => calculateShift(startTime, endTime, parsedRate),
    [startTime, endTime, parsedRate]
  );

  const handleRateChange = (val: string) => {
    setRateInput(val);
    setErrorMsg('');
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0 && num <= 1_000_000) {
      onDefaultRateChange(num);
    }
  };

  const handleQuickRate = (rate: number) => {
    setRateInput(String(rate));
    setErrorMsg('');
    onDefaultRateChange(rate);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calc.valid) {
      setErrorMsg('Please select a different ending time than starting time.');
      return;
    }
    if (!date) {
      setErrorMsg('Please select a work date.');
      return;
    }

    setErrorMsg('');
    setSaving(true);
    try {
      await onSaveRecord({
        date,
        startTime,
        endTime,
        isOvernight: calc.isOvernight,
        durationSeconds: calc.durationSeconds,
        hourlyRate: parsedRate,
        totalEarned: calc.totalEarned,
        source: 'calculator',
        note: note.trim().slice(0, 160),
      });
      setNote('');
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Time and money calculator"
      className="rounded-xl sm:rounded-2xl bg-white dark:bg-[#131C26] border border-slate-200 dark:border-[#233040] p-3.5 sm:p-6 shadow-sm"
    >
      <div className="flex items-baseline justify-between gap-2 mb-3 sm:mb-4">
        <div>
          <h2 className="text-[15px] sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
            Shift Calculator
          </h2>
          <p className="hidden sm:block text-sm text-slate-500 dark:text-slate-400">
            Enter start time, end time, and hourly rate
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDate(getLocalDateString())}
          className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          Set Today
        </button>
      </div>

      {/* Live Result Readout — Compact 2-col on mobile */}
      <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B1117] p-3 sm:p-5 mb-3.5 sm:mb-5">
        <div className="grid grid-cols-2 gap-3 items-end">
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Money
            </p>
            <p
              data-testid="calc-total-money"
              className="mt-0.5 sm:mt-1 font-mono tabular-nums text-2xl sm:text-4xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400 truncate"
            >
              {formatINR(calc.totalEarned)}
            </p>
          </div>
          <div className="text-right min-w-0">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Time
            </p>
            <p
              data-testid="calc-total-time"
              className="mt-0.5 sm:mt-1 text-base sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums truncate"
            >
              {calc.valid ? formatDurationLabel(calc.durationSeconds) : '0 Hours'}
            </p>
            <p className="font-mono tabular-nums text-[10px] sm:text-xs text-slate-500 dark:text-slate-400">
              {calc.valid ? formatHMS(calc.durationSeconds) : '00:00:00'}
              {calc.isOvernight ? ' · Next day' : ''}
            </p>
          </div>
        </div>
        {calc.valid && (
          <div className="mt-2 pt-2 sm:mt-3 sm:pt-3 border-t border-slate-200/80 dark:border-[#233040] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            <span>{formatTime12h(startTime)} – {formatTime12h(endTime)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatINR(parsedRate)}/hr</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-3 sm:space-y-4">
        {/* Preset Shift Buttons */}
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {SHIFT_PRESETS.map((preset) => {
            const active = startTime === preset.start && endTime === preset.end;
            return (
              <button
                key={preset.fullLabel}
                type="button"
                onClick={() => {
                  setStartTime(preset.start);
                  setEndTime(preset.end);
                  setErrorMsg('');
                }}
                className={`h-8 sm:h-9 rounded-lg px-2.5 sm:px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#1C2735] dark:text-slate-300 dark:hover:bg-[#263446]'
                }`}
              >
                <span className="sm:hidden">{preset.label}</span>
                <span className="hidden sm:inline">{preset.fullLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Date Input */}
        <div>
          <label
            htmlFor="calc-date"
            className="mb-1 flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            Work Date
          </label>
          <input
            id="calc-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="w-full h-10 sm:h-12 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-3 text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        {/* Start & End Time Row */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <div>
            <label
              htmlFor="calc-start-time"
              className="mb-1 flex items-center gap-1 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              Start Time
            </label>
            <input
              id="calc-start-time"
              type="time"
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value);
                setErrorMsg('');
              }}
              required
              className="w-full h-10 sm:h-12 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-2.5 sm:px-3 text-sm sm:text-base font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
          <div>
            <label
              htmlFor="calc-end-time"
              className="mb-1 flex items-center gap-1 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              End Time
            </label>
            <input
              id="calc-end-time"
              type="time"
              value={endTime}
              onChange={(e) => {
                setEndTime(e.target.value);
                setErrorMsg('');
              }}
              required
              className="w-full h-10 sm:h-12 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-2.5 sm:px-3 text-sm sm:text-base font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>

        {/* Hourly Rate */}
        <div>
          <label
            htmlFor="calc-hourly-rate"
            className="mb-1 flex items-center gap-1 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            <IndianRupee className="h-3.5 w-3.5 text-slate-400" />
            Hourly Rate (₹)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm sm:text-base font-semibold text-slate-500 dark:text-slate-400">
              ₹
            </span>
            <input
              id="calc-hourly-rate"
              type="number"
              inputMode="decimal"
              min="0"
              max="1000000"
              step="any"
              value={rateInput}
              onChange={(e) => handleRateChange(e.target.value)}
              placeholder="100"
              className="w-full h-10 sm:h-12 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] pl-7 sm:pl-8 pr-3 text-sm sm:text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {QUICK_RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => handleQuickRate(rate)}
                className={`h-7 sm:h-8 rounded-md sm:rounded-lg px-2 sm:px-2.5 text-[11px] sm:text-xs font-mono tabular-nums font-medium transition-colors cursor-pointer ${
                  parsedRate === rate
                    ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#1C2735] dark:text-slate-300 dark:hover:bg-[#263446]'
                }`}
              >
                ₹{rate}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Note */}
        <div>
          <label
            htmlFor="calc-note"
            className="mb-1 block text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Note <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="calc-note"
            type="text"
            maxLength={160}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Shop shift, Overtime"
            className="w-full h-10 sm:h-11 rounded-lg sm:rounded-xl border border-slate-200 dark:border-[#2A394C] bg-white dark:bg-[#0F1720] px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs sm:text-sm font-medium text-red-600 dark:text-red-400">
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={saving || !calc.valid}
          className="w-full h-11 sm:h-[50px] rounded-xl bg-emerald-700 dark:bg-emerald-500 px-4 py-2.5 text-sm sm:text-base font-semibold text-white dark:text-emerald-950 hover:bg-emerald-800 dark:hover:bg-emerald-400 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
        >
          {justSaved ? (
            <>
              <Check className="h-4 w-4 sm:h-5 sm:w-5" />
              Record Saved
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 sm:h-5 sm:w-5" />
              {saving ? 'Saving...' : `Save Record · ${formatINR(calc.totalEarned)}`}
            </>
          )}
        </button>
      </form>
    </section>
  );
};
