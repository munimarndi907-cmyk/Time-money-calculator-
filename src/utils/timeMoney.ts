import type { WorkRecord } from '../types';

export function pad2(n: number): string {
  return String(Math.floor(Math.max(0, n))).padStart(2, '0');
}

export function getLocalDateString(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getLocalTimeString(date: Date = new Date()): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function parseTimeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function formatTime12h(time24: string): string {
  const [hRaw, mRaw] = time24.split(':').map(Number);
  if (Number.isNaN(hRaw) || Number.isNaN(mRaw)) return time24;
  const period = hRaw >= 12 ? 'PM' : 'AM';
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${pad2(mRaw)} ${period}`;
}

export function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number, options?: { forceDecimals?: boolean }): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = options?.forceDecimals || Math.abs(safe - Math.round(safe)) >= 0.005;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(safe);
}

export interface ShiftCalculation {
  durationMinutes: number;
  durationSeconds: number;
  hours: number;
  minutes: number;
  isOvernight: boolean;
  totalEarned: number;
  valid: boolean;
}

export function calculateShift(
  startTime: string,
  endTime: string,
  hourlyRate: number
): ShiftCalculation {
  const validPattern = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  if (!validPattern.test(startTime) || !validPattern.test(endTime)) {
    return {
      durationMinutes: 0,
      durationSeconds: 0,
      hours: 0,
      minutes: 0,
      isOvernight: false,
      totalEarned: 0,
      valid: false,
    };
  }
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  let diffMin = endMin - startMin;
  let isOvernight = false;

  if (diffMin < 0) {
    diffMin += 24 * 60;
    isOvernight = true;
  }

  const safeRate = Number.isFinite(hourlyRate) ? Math.max(0, Math.min(1_000_000, hourlyRate)) : 0;
  const durationSeconds = diffMin * 60;
  const hours = Math.floor(diffMin / 60);
  const minutes = diffMin % 60;
  const totalEarned = roundMoney((durationSeconds / 3600) * safeRate);

  return {
    durationMinutes: diffMin,
    durationSeconds,
    hours,
    minutes,
    isOvernight,
    totalEarned,
    valid: diffMin > 0 && diffMin <= 1440,
  };
}

export function formatHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

export function formatDurationParts(totalSeconds: number): {
  hours: number;
  minutes: number;
  seconds: number;
} {
  const safe = Math.max(0, Math.floor(totalSeconds));
  return {
    hours: Math.floor(safe / 3600),
    minutes: Math.floor((safe % 3600) / 60),
    seconds: safe % 60,
  };
}

export function formatDurationLabel(totalSeconds: number, includeSeconds = false): string {
  const { hours, minutes, seconds } = formatDurationParts(totalSeconds);
  if (includeSeconds) {
    if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
  }
  if (hours > 0 && minutes === 0) return hours === 1 ? '1 Hour' : `${hours} Hours`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes} min`;
  return `${seconds} sec`;
}

export function formatCompactHM(totalSeconds: number): string {
  const { hours, minutes, seconds } = formatDurationParts(totalSeconds);
  if (hours === 0 && minutes === 0) return `${seconds}s`;
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${pad2(minutes)}m`;
}

export function formatFriendlyDate(dateStr: string, todayStr: string = getLocalDateString()): string {
  if (dateStr === todayStr) return 'Today';
  const today = parseLocalDate(todayStr);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (dateStr === getLocalDateString(yesterday)) return 'Yesterday';

  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function formatDayMonthYear(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function getWeekStartAndEnd(refDateStr: string): { start: string; end: string; days: string[] } {
  const ref = parseLocalDate(refDateStr);
  const dayOfWeek = ref.getDay(); // 0 = Sun, 1 = Mon
  const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(ref);
  monday.setDate(ref.getDate() + offsetToMonday);

  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    days.push(getLocalDateString(cur));
  }
  return { start: days[0], end: days[6], days };
}

export function getMonthPrefix(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function getMonthDays(yearMonth: string): string[] {
  const [y, m] = yearMonth.split('-').map(Number);
  const totalDays = new Date(y, m, 0).getDate();
  const list: string[] = [];
  for (let d = 1; d <= totalDays; d++) {
    list.push(`${y}-${pad2(m)}-${pad2(d)}`);
  }
  return list;
}

export function formatMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export interface DayBucket {
  date: string;
  label: string;
  earnings: number;
  seconds: number;
  count: number;
}

export interface DashboardSummary {
  todayEarnings: number;
  todaySeconds: number;
  todayCount: number;
  weekEarnings: number;
  weekSeconds: number;
  weekCount: number;
  monthEarnings: number;
  monthSeconds: number;
  monthCount: number;
  allTimeEarnings: number;
  allTimeSeconds: number;
  averageHourlyRate: number;
  weekSeries: DayBucket[];
  monthSeries: DayBucket[];
  activeDaysThisMonth: number;
}

export function computeDashboardSummary(
  records: WorkRecord[],
  todayStr: string = getLocalDateString()
): DashboardSummary {
  const week = getWeekStartAndEnd(todayStr);
  const monthPrefix = getMonthPrefix(todayStr);
  const monthDays = getMonthDays(monthPrefix);

  const byDate = new Map<string, { earnings: number; seconds: number; count: number }>();

  let todayEarnings = 0;
  let todaySeconds = 0;
  let todayCount = 0;
  let weekEarnings = 0;
  let weekSeconds = 0;
  let weekCount = 0;
  let monthEarnings = 0;
  let monthSeconds = 0;
  let monthCount = 0;
  let allTimeEarnings = 0;
  let allTimeSeconds = 0;

  for (const r of records) {
    allTimeEarnings += r.totalEarned;
    allTimeSeconds += r.durationSeconds;

    const existing = byDate.get(r.date) || { earnings: 0, seconds: 0, count: 0 };
    existing.earnings += r.totalEarned;
    existing.seconds += r.durationSeconds;
    existing.count += 1;
    byDate.set(r.date, existing);

    if (r.date === todayStr) {
      todayEarnings += r.totalEarned;
      todaySeconds += r.durationSeconds;
      todayCount += 1;
    }
    if (r.date >= week.start && r.date <= week.end) {
      weekEarnings += r.totalEarned;
      weekSeconds += r.durationSeconds;
      weekCount += 1;
    }
    if (r.date.startsWith(monthPrefix)) {
      monthEarnings += r.totalEarned;
      monthSeconds += r.durationSeconds;
      monthCount += 1;
    }
  }

  const weekLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weekSeries: DayBucket[] = week.days.map((date, idx) => {
    const bucket = byDate.get(date);
    return {
      date,
      label: weekLabels[idx],
      earnings: roundMoney(bucket?.earnings || 0),
      seconds: bucket?.seconds || 0,
      count: bucket?.count || 0,
    };
  });

  const monthSeries: DayBucket[] = monthDays.map((date) => {
    const bucket = byDate.get(date);
    return {
      date,
      label: String(Number(date.slice(8, 10))),
      earnings: roundMoney(bucket?.earnings || 0),
      seconds: bucket?.seconds || 0,
      count: bucket?.count || 0,
    };
  });

  const activeDaysThisMonth = monthSeries.filter((d) => d.count > 0).length;
  const averageHourlyRate =
    allTimeSeconds > 0 ? roundMoney(allTimeEarnings / (allTimeSeconds / 3600)) : 0;

  return {
    todayEarnings: roundMoney(todayEarnings),
    todaySeconds,
    todayCount,
    weekEarnings: roundMoney(weekEarnings),
    weekSeconds,
    weekCount,
    monthEarnings: roundMoney(monthEarnings),
    monthSeconds,
    monthCount,
    allTimeEarnings: roundMoney(allTimeEarnings),
    allTimeSeconds,
    averageHourlyRate,
    weekSeries,
    monthSeries,
    activeDaysThisMonth,
  };
}

export function generateRecordId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
  }
  return `rec_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function exportRecordsCSV(records: WorkRecord[]): void {
  const header = ['Date', 'Start Time', 'End Time', 'Overnight', 'Hours', 'Minutes', 'Seconds', 'Hourly Rate (INR)', 'Total Earned (INR)', 'Source', 'Note'];
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const rows = records.map((r) => {
    const p = formatDurationParts(r.durationSeconds);
    return [
      r.date,
      formatTime12h(r.startTime),
      formatTime12h(r.endTime),
      r.isOvernight ? 'Yes' : 'No',
      String(p.hours),
      String(p.minutes),
      String(p.seconds),
      r.hourlyRate.toFixed(2),
      r.totalEarned.toFixed(2),
      r.source,
      escape(r.note || ''),
    ].join(',');
  });

  const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `time-money-history-${getLocalDateString()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
