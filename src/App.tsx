import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Calculator,
  Cloud,
  CloudOff,
  History,
  Moon,
  Sun,
  Timer,
  UploadCloud,
} from 'lucide-react';
import {
  auth,
  batchUploadLocalRecords,
  createCloudRecord,
  deleteCloudRecord,
  ensureUserSettings,
  saveCloudSettings,
  saveCloudTimerState,
  signInWithGoogle,
  signOutUser,
  subscribeUserRecords,
  updateCloudRecord,
} from './firebase';
import type {
  ActiveTimerState,
  AppSettings,
  AppTab,
  ThemeMode,
  WorkRecord,
  WorkRecordInput,
} from './types';
import {
  computeDashboardSummary,
  formatDayMonthYear,
  formatINR,
  generateRecordId,
  getLocalDateString,
  getLocalTimeString,
  roundMoney,
} from './utils/timeMoney';
import { CalculatorCard } from './components/CalculatorCard';
import { TimerPanel } from './components/TimerPanel';
import { SummaryStrip } from './components/SummaryStrip';
import { SummaryCharts } from './components/SummaryCharts';
import { HistoryView } from './components/HistoryView';
import { AccountSyncModal } from './components/AccountSyncModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner } from './components/OfflineBanner';

const LS_RECORDS_KEY = 'tmc_records_v1';
const LS_SETTINGS_KEY = 'tmc_settings_v1';
const LS_TIMER_KEY = 'tmc_timer_v1';
const LS_THEME_KEY = 'tmc_theme_v1';

const DEFAULT_SETTINGS: AppSettings = {
  defaultHourlyRate: 100,
  dailyGoalHours: 8,
  theme: 'light',
};

const DEFAULT_TIMER: ActiveTimerState = {
  running: false,
  startMs: 0,
  accumulatedSeconds: 0,
  rate: 100,
  note: '',
};

function readLocalJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJSON(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function detectInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(LS_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Default to light
  }
  return 'light';
}

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Calculator', icon: Calculator },
  { id: 'timer', label: 'Timer', icon: Timer },
  { id: 'summary', label: 'Summary', icon: BarChart3 },
  { id: 'history', label: 'History', icon: History },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [theme, setTheme] = useState<ThemeMode>(() => detectInitialTheme());
  const [settings, setSettings] = useState<AppSettings>(() => {
    const loaded = readLocalJSON<Partial<AppSettings>>(LS_SETTINGS_KEY, {});
    return {
      defaultHourlyRate:
        typeof loaded.defaultHourlyRate === 'number' && loaded.defaultHourlyRate >= 0
          ? loaded.defaultHourlyRate
          : DEFAULT_SETTINGS.defaultHourlyRate,
      dailyGoalHours:
        typeof loaded.dailyGoalHours === 'number' && loaded.dailyGoalHours >= 0.5
          ? loaded.dailyGoalHours
          : DEFAULT_SETTINGS.dailyGoalHours,
      theme: detectInitialTheme(),
    };
  });
  const [timer, setTimer] = useState<ActiveTimerState>(() => {
    const loaded = readLocalJSON<Partial<ActiveTimerState>>(LS_TIMER_KEY, {});
    return {
      running: Boolean(loaded.running),
      startMs: typeof loaded.startMs === 'number' ? loaded.startMs : 0,
      accumulatedSeconds:
        typeof loaded.accumulatedSeconds === 'number' ? loaded.accumulatedSeconds : 0,
      rate: typeof loaded.rate === 'number' ? loaded.rate : DEFAULT_TIMER.rate,
      note: typeof loaded.note === 'string' ? loaded.note : '',
    };
  });

  const [localRecords, setLocalRecords] = useState<WorkRecord[]>(() =>
    readLocalJSON<WorkRecord[]>(LS_RECORDS_KEY, [])
  );
  const [cloudRecords, setCloudRecords] = useState<WorkRecord[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncingLocal, setSyncingLocal] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const settingsDebounceRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  // Apply light/dark class on <html> and sync Android status bar color
  useEffect(() => {
    const isDark =
      theme === 'dark' ||
      (theme === 'system' &&
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    document.documentElement.classList.toggle('dark', isDark);
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0b1117' : '#047857');
    }
    try {
      window.localStorage.setItem(LS_THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [theme]);

  // Persist local settings & timer whenever they change
  useEffect(() => {
    writeLocalJSON(LS_SETTINGS_KEY, { ...settings, theme });
  }, [settings, theme]);

  useEffect(() => {
    writeLocalJSON(LS_TIMER_KEY, timer);
  }, [timer]);

  useEffect(() => {
    writeLocalJSON(LS_RECORDS_KEY, localRecords);
  }, [localRecords]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Sync settings & subscribe records when signed in
  useEffect(() => {
    if (!authReady || !user) {
      setCloudRecords([]);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const synced = await ensureUserSettings(user.uid, {
          settings: { ...settings, theme },
          timer,
        });
        if (!cancelled) {
          setSettings(synced.settings);
          setTheme(synced.settings.theme === 'dark' ? 'dark' : synced.settings.theme === 'light' ? 'light' : theme);
          // Only overwrite local timer if cloud actually has an active/elapsed timer or local is idle
          if (synced.timer.running || synced.timer.accumulatedSeconds > 0) {
            setTimer(synced.timer);
          }
        }
      } catch (err) {
        console.error('Failed to sync user settings:', err);
      }
    })();

    const unsubRecords = subscribeUserRecords(
      user.uid,
      (items) => {
        setCloudRecords(items);
      },
      (err) => {
        console.error('Firestore records subscription error:', err);
        showToast('Could not sync cloud records. Showing local data.');
      }
    );

    return () => {
      cancelled = true;
      unsubRecords();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid]);

  // Active records source: cloud when signed in, local when guest
  const records = user ? cloudRecords : localRecords;
  const todayStr = getLocalDateString();
  const summary = useMemo(() => computeDashboardSummary(records, todayStr), [records, todayStr]);

  // Debounced cloud settings save
  const persistSettings = useCallback(
    (next: AppSettings) => {
      setSettings(next);
      if (!user) return;
      if (settingsDebounceRef.current) window.clearTimeout(settingsDebounceRef.current);
      settingsDebounceRef.current = window.setTimeout(() => {
        void saveCloudSettings(user.uid, next).catch((err) => {
          console.error('Failed to save settings to cloud:', err);
        });
      }, 650);
    },
    [user]
  );

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    persistSettings({ ...settings, theme: nextTheme });
  }, [theme, settings, persistSettings]);

  const handleDefaultRateChange = useCallback(
    (rate: number) => {
      persistSettings({ ...settings, defaultHourlyRate: rate });
      setTimer((prev) => (prev.running || prev.accumulatedSeconds > 0 ? prev : { ...prev, rate }));
    },
    [settings, persistSettings]
  );

  const handleDailyGoalChange = useCallback(
    (hours: number) => {
      persistSettings({ ...settings, dailyGoalHours: hours });
    },
    [settings, persistSettings]
  );

  // Record CRUD handlers
  const handleSaveRecord = useCallback(
    async (input: WorkRecordInput) => {
      const id = generateRecordId();
      const nowMs = Date.now();
      const newRec: WorkRecord = {
        id,
        ...input,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };

      if (user) {
        await createCloudRecord(user.uid, id, input);
      } else {
        setLocalRecords((prev) =>
          [newRec, ...prev].sort((a, b) => {
            if (b.date !== a.date) return b.date.localeCompare(a.date);
            if (b.startTime !== a.startTime) return b.startTime.localeCompare(a.startTime);
            return b.createdAtMs - a.createdAtMs;
          })
        );
      }
      showToast(`Saved ${formatINR(input.totalEarned)} to history`);
    },
    [user, showToast]
  );

  const handleUpdateRecord = useCallback(
    async (id: string, input: WorkRecordInput) => {
      if (user) {
        await updateCloudRecord(user.uid, id, input);
      } else {
        setLocalRecords((prev) =>
          prev
            .map((r) => (r.id === id ? { ...r, ...input, updatedAtMs: Date.now() } : r))
            .sort((a, b) => {
              if (b.date !== a.date) return b.date.localeCompare(a.date);
              if (b.startTime !== a.startTime) return b.startTime.localeCompare(a.startTime);
              return b.createdAtMs - a.createdAtMs;
            })
        );
      }
      showToast('Record updated');
    },
    [user, showToast]
  );

  const handleDeleteRecord = useCallback(
    async (id: string) => {
      if (user) {
        await deleteCloudRecord(user.uid, id);
      } else {
        setLocalRecords((prev) => prev.filter((r) => r.id !== id));
      }
      showToast('Record deleted');
    },
    [user, showToast]
  );

  // Timer discrete action handlers (never write on tick!)
  const pushTimerCloud = useCallback(
    (next: ActiveTimerState) => {
      if (!user) return;
      void saveCloudTimerState(user.uid, next).catch((err) => {
        console.error('Failed to sync timer state:', err);
      });
    },
    [user]
  );

  const handleTimerStart = useCallback(() => {
    const next: ActiveTimerState = {
      ...timer,
      running: true,
      startMs: Date.now(),
    };
    setTimer(next);
    pushTimerCloud(next);
  }, [timer, pushTimerCloud]);

  const handleTimerPause = useCallback(() => {
    const extra = timer.running ? Math.max(0, Math.floor((Date.now() - timer.startMs) / 1000)) : 0;
    const next: ActiveTimerState = {
      ...timer,
      running: false,
      startMs: 0,
      accumulatedSeconds: timer.accumulatedSeconds + extra,
    };
    setTimer(next);
    pushTimerCloud(next);
  }, [timer, pushTimerCloud]);

  const handleTimerReset = useCallback(() => {
    const next: ActiveTimerState = {
      running: false,
      startMs: 0,
      accumulatedSeconds: 0,
      rate: settings.defaultHourlyRate,
      note: '',
    };
    setTimer(next);
    pushTimerCloud(next);
  }, [settings.defaultHourlyRate, pushTimerCloud]);

  const handleTimerStopAndSave = useCallback(async () => {
    const nowMs = Date.now();
    const extra = timer.running ? Math.max(0, Math.floor((nowMs - timer.startMs) / 1000)) : 0;
    const totalSeconds = Math.min(86400, Math.max(1, timer.accumulatedSeconds + extra));
    const endDate = new Date(nowMs);
    const startDate = new Date(nowMs - totalSeconds * 1000);
    const startStr = getLocalTimeString(startDate);
    const endStr = getLocalTimeString(endDate);
    const isOvernight = getLocalDateString(startDate) !== getLocalDateString(endDate);
    const earned = roundMoney((totalSeconds / 3600) * Math.max(0, timer.rate));

    await handleSaveRecord({
      date: getLocalDateString(endDate),
      startTime: startStr,
      endTime: endStr,
      isOvernight,
      durationSeconds: totalSeconds,
      hourlyRate: timer.rate,
      totalEarned: earned,
      source: 'timer',
      note: timer.note.trim().slice(0, 160),
    });

    const resetState: ActiveTimerState = {
      running: false,
      startMs: 0,
      accumulatedSeconds: 0,
      rate: timer.rate,
      note: '',
    };
    setTimer(resetState);
    pushTimerCloud(resetState);
  }, [timer, handleSaveRecord, pushTimerCloud]);

  const handleTimerRateChange = useCallback(
    (rate: number) => {
      const next = { ...timer, rate };
      setTimer(next);
      persistSettings({ ...settings, defaultHourlyRate: rate });
    },
    [timer, settings, persistSettings]
  );

  const handleTimerNoteChange = useCallback(
    (note: string) => {
      setTimer((prev) => ({ ...prev, note }));
    },
    []
  );

  // Google Auth handlers
  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      showToast('Signed in — cloud sync active');
    } catch (err) {
      console.error('Sign-in failed:', err);
      showToast('Sign-in cancelled or failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
      setShowSyncModal(false);
      showToast('Signed out — saved locally on device');
    } catch (err) {
      console.error('Sign-out failed:', err);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUploadLocalToCloud = async () => {
    if (!user || localRecords.length === 0) return;
    setSyncingLocal(true);
    try {
      const count = await batchUploadLocalRecords(user.uid, localRecords);
      setLocalRecords([]);
      writeLocalJSON(LS_RECORDS_KEY, []);
      showToast(`Uploaded ${count} ${count === 1 ? 'record' : 'records'} to cloud`);
    } catch (err) {
      console.error('Upload local failed:', err);
      showToast('Could not upload local records');
    } finally {
      setSyncingLocal(false);
    }
  };

  const isDark = theme === 'dark';

  return (
    <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B1117] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Sticky Top Bar (48px mobile, 64px desktop) */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#131C26]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#233040] pt-safe">
        <div className="mx-auto max-w-6xl px-3 sm:px-6 h-12 lg:h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="text-[15px] sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="sm:hidden">Time Money</span>
            <span className="hidden sm:inline">Time Money Calculator</span>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-emerald-700 dark:border-emerald-400 text-slate-900 dark:text-slate-100 font-semibold'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Compact Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light mode' : 'Dark mode'}
              className="h-9 w-9 sm:h-10 sm:w-10 flex items-center justify-center rounded-lg sm:rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2A38] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="h-[18px] w-[18px] sm:h-5 sm:w-5" /> : <Moon className="h-[18px] w-[18px] sm:h-5 sm:w-5" />}
            </button>
            <button
              type="button"
              onClick={() => setShowSyncModal(true)}
              aria-label={user ? 'Cloud sync account' : 'Sign in to sync'}
              title={user ? 'Cloud sync active' : 'Sign in to sync'}
              className={`h-9 sm:h-10 px-2.5 sm:px-3 flex items-center gap-1.5 rounded-lg sm:rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                user
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                  : 'border border-slate-200 dark:border-[#2A394C] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2A38]'
              }`}
            >
              {user ? <Cloud className="h-4 w-4" /> : <CloudOff className="h-4 w-4" />}
              <span className="hidden sm:inline">{user ? 'Synced' : 'Sync'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-3 sm:px-6 py-2.5 sm:py-6 pb-20 lg:pb-10 space-y-2.5 sm:space-y-5">
        {/* Quiet date heading + optional live timer link */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            {formatDayMonthYear(todayStr)}
          </p>
          {timer.running && activeTab !== 'timer' && (
            <button
              type="button"
              onClick={() => setActiveTab('timer')}
              className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
              Timer running
            </button>
          )}
        </div>

        {/* Offer 1-tap upload if user signed in with unsynced local records */}
        {user && localRecords.length > 0 && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <UploadCloud className="h-5 w-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <p className="text-sm text-emerald-950 dark:text-emerald-100">
                You have <strong>{localRecords.length}</strong> local{' '}
                {localRecords.length === 1 ? 'record' : 'records'} ready to back up to your cloud account.
              </p>
            </div>
            <button
              type="button"
              disabled={syncingLocal}
              onClick={handleUploadLocalToCloud}
              className="min-h-[42px] rounded-xl bg-emerald-700 dark:bg-emerald-500 px-4 text-sm font-semibold text-white dark:text-emerald-950 hover:bg-emerald-800 dark:hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {syncingLocal ? 'Uploading...' : 'Sync Now'}
            </button>
          </div>
        )}

        {/* Active View */}
        {activeTab === 'dashboard' && (
          <div className="space-y-2.5 sm:space-y-5">
            <SummaryStrip
              summary={summary}
              dailyGoalHours={settings.dailyGoalHours}
              onOpenSummary={() => setActiveTab('summary')}
            />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-5 items-start">
              <div className="lg:col-span-7">
                <CalculatorCard
                  defaultHourlyRate={settings.defaultHourlyRate}
                  onDefaultRateChange={handleDefaultRateChange}
                  onSaveRecord={handleSaveRecord}
                />
              </div>
              <div className="lg:col-span-5 space-y-3 sm:space-y-5">
                <div className="hidden lg:block">
                  <TimerPanel
                    timer={timer}
                    dailyGoalHours={settings.dailyGoalHours}
                    compact
                    onStart={handleTimerStart}
                    onPause={handleTimerPause}
                    onReset={handleTimerReset}
                    onStopAndSave={handleTimerStopAndSave}
                    onRateChange={handleTimerRateChange}
                    onNoteChange={handleTimerNoteChange}
                  />
                </div>
                <HistoryView
                  records={records}
                  compact
                  onUpdateRecord={handleUpdateRecord}
                  onDeleteRecord={handleDeleteRecord}
                  onViewAll={() => setActiveTab('history')}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'timer' && (
          <div className="mx-auto max-w-xl">
            <TimerPanel
              timer={timer}
              dailyGoalHours={settings.dailyGoalHours}
              onStart={handleTimerStart}
              onPause={handleTimerPause}
              onReset={handleTimerReset}
              onStopAndSave={handleTimerStopAndSave}
              onRateChange={handleTimerRateChange}
              onNoteChange={handleTimerNoteChange}
            />
          </div>
        )}

        {activeTab === 'summary' && (
          <div className="space-y-4 sm:space-y-6">
            <SummaryStrip
              summary={summary}
              dailyGoalHours={settings.dailyGoalHours}
            />
            <SummaryCharts
              summary={summary}
              dailyGoalHours={settings.dailyGoalHours}
              onDailyGoalChange={handleDailyGoalChange}
            />
          </div>
        )}

        {activeTab === 'history' && (
          <HistoryView
            records={records}
            onUpdateRecord={handleUpdateRecord}
            onDeleteRecord={handleDeleteRecord}
          />
        )}
      </main>

      {/* Fixed Mobile Bottom Tab Bar (56px — combined with 48px header = 104px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#131C26]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#233040] pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active
                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" />
                <span className="text-[10px] leading-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-sm font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* Offline Notice */}
      <OfflineBanner />

      {/* Backup & Sync Modal */}
      {showSyncModal && (
        <AccountSyncModal
          user={user}
          authBusy={authBusy}
          localCount={localRecords.length}
          cloudCount={cloudRecords.length}
          syncingLocal={syncingLocal}
          onClose={() => setShowSyncModal(false)}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onUploadLocal={handleUploadLocalToCloud}
        />
      )}
    </div>
  );
}
