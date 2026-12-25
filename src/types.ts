export type ThemeMode = 'light' | 'dark' | 'system';
export type AppTab = 'dashboard' | 'timer' | 'summary' | 'history';
export type RecordSource = 'calculator' | 'timer';

export interface WorkRecord {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  isOvernight: boolean;
  durationSeconds: number;
  hourlyRate: number;
  totalEarned: number;
  source: RecordSource;
  note: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ActiveTimerState {
  running: boolean;
  startMs: number; // epoch ms when current segment began (0 when paused/stopped)
  accumulatedSeconds: number; // elapsed seconds prior to current segment
  rate: number;
  note: string;
}

export interface AppSettings {
  defaultHourlyRate: number;
  dailyGoalHours: number;
  theme: ThemeMode;
}

export interface WorkRecordInput {
  date: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  durationSeconds: number;
  hourlyRate: number;
  totalEarned: number;
  source: RecordSource;
  note: string;
}
