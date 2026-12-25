import React from 'react';
import type { User } from 'firebase/auth';
import { Cloud, CloudOff, LogOut, UploadCloud, X } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface AccountSyncModalProps {
  user: User | null;
  authBusy: boolean;
  localCount: number;
  cloudCount: number;
  syncingLocal: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onUploadLocal: () => void;
}

export const AccountSyncModal: React.FC<AccountSyncModalProps> = ({
  user,
  authBusy,
  localCount,
  cloudCount,
  syncingLocal,
  onClose,
  onSignIn,
  onSignOut,
  onUploadLocal,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#131C26] border-t sm:border border-slate-200 dark:border-[#233040] p-5 sm:p-6 shadow-xl pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 dark:bg-[#2A394C] sm:hidden" />

        <div className="flex items-center justify-between gap-2 mb-4">
          <h2
            id="sync-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Backup & Sync
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1E2A38] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {user ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B1117] p-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 shrink-0">
                <Cloud className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user.displayName || 'Google Account'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </p>
                <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {cloudCount} cloud {cloudCount === 1 ? 'record' : 'records'} synced
                </p>
              </div>
            </div>

            {localCount > 0 && (
              <button
                type="button"
                disabled={syncingLocal}
                onClick={onUploadLocal}
                className="w-full min-h-[48px] rounded-xl bg-emerald-700 dark:bg-emerald-500 px-4 text-sm font-semibold text-white dark:text-emerald-950 hover:bg-emerald-800 dark:hover:bg-emerald-400 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <UploadCloud className="h-4 w-4" />
                {syncingLocal
                  ? 'Uploading...'
                  : `Upload ${localCount} Local ${localCount === 1 ? 'Record' : 'Records'}`}
              </button>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#1E2A38]">
              <PWAInstallButton />
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignOut}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B1117] p-4 flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-200 dark:bg-[#1E2A38] text-slate-600 dark:text-slate-300 shrink-0">
                <CloudOff className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Saved on this device
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  All {localCount} {localCount === 1 ? 'record is' : 'records are'} automatically saved locally. Sign in with Google to back up and sync across your phone and computer.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={authBusy}
              onClick={onSignIn}
              className="w-full min-h-[50px] rounded-xl bg-emerald-700 dark:bg-emerald-500 px-4 text-sm font-semibold text-white dark:text-emerald-950 hover:bg-emerald-800 dark:hover:bg-emerald-400 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Cloud className="h-4 w-4" />
              {authBusy ? 'Signing in...' : 'Sign in with Google'}
            </button>

            <div className="flex justify-center">
              <PWAInstallButton />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
