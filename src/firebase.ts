import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  ActiveTimerState,
  AppSettings,
  ThemeMode,
  WorkRecord,
  WorkRecordInput,
} from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

// Payload sanitizers synced verbatim with firebase-blueprint.json
function clampNumber(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function sanitizeNote(note: string, maxLen: number): string {
  return String(note ?? '').trim().slice(0, maxLen);
}

function sanitizeRecordId(id: string): string {
  const cleaned = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned || `rec_${Date.now()}`;
}

function sanitizeTheme(theme: string): ThemeMode {
  if (theme === 'light' || theme === 'dark' || theme === 'system') return theme;
  return 'system';
}

function sanitizeRecordPayload(ownerId: string, input: WorkRecordInput) {
  const dateRegex = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
  const timeRegex = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  const now = new Date();
  const fallbackDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const date = dateRegex.test(input.date) ? input.date : fallbackDate;
  const startTime = timeRegex.test(input.startTime) ? input.startTime : '09:00';
  const endTime = timeRegex.test(input.endTime) ? input.endTime : '17:00';
  const durationSeconds = Math.round(clampNumber(input.durationSeconds, 1, 86400, 1));
  const hourlyRate = Math.round(clampNumber(input.hourlyRate, 0, 1_000_000, 0) * 100) / 100;
  const totalEarned = Math.round(clampNumber(input.totalEarned, 0, 24_000_000, 0) * 100) / 100;
  const source = input.source === 'timer' ? 'timer' : 'calculator';
  const note = sanitizeNote(input.note, 160);

  return {
    ownerId,
    date,
    startTime,
    endTime,
    isOvernight: Boolean(input.isOvernight),
    durationSeconds,
    hourlyRate,
    totalEarned,
    source,
    note,
  };
}

function mapTimestampMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

export async function ensureUserSettings(
  userId: string,
  defaults: { settings: AppSettings; timer: ActiveTimerState }
): Promise<{ settings: AppSettings; timer: ActiveTimerState }> {
  const path = `users/${userId}`;
  const ref = doc(db, 'users', userId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        settings: {
          defaultHourlyRate: clampNumber(Number(data.defaultHourlyRate), 0, 1_000_000, defaults.settings.defaultHourlyRate),
          dailyGoalHours: clampNumber(Number(data.dailyGoalHours), 0.5, 24, defaults.settings.dailyGoalHours),
          theme: sanitizeTheme(String(data.theme)),
        },
        timer: {
          running: Boolean(data.activeTimerRunning),
          startMs: clampNumber(Number(data.activeTimerStartMs), 0, 9_999_999_999_999, 0),
          accumulatedSeconds: clampNumber(Number(data.activeTimerAccumulatedSeconds), 0, 604800, 0),
          rate: clampNumber(Number(data.activeTimerRate), 0, 1_000_000, defaults.settings.defaultHourlyRate),
          note: sanitizeNote(String(data.activeTimerNote ?? ''), 120),
        },
      };
    }

    await setDoc(ref, {
      ownerId: userId,
      defaultHourlyRate: clampNumber(defaults.settings.defaultHourlyRate, 0, 1_000_000, 100),
      dailyGoalHours: clampNumber(defaults.settings.dailyGoalHours, 0.5, 24, 8),
      theme: sanitizeTheme(defaults.settings.theme),
      activeTimerRunning: Boolean(defaults.timer.running),
      activeTimerStartMs: clampNumber(defaults.timer.startMs, 0, 9_999_999_999_999, 0),
      activeTimerAccumulatedSeconds: clampNumber(defaults.timer.accumulatedSeconds, 0, 604800, 0),
      activeTimerRate: clampNumber(defaults.timer.rate, 0, 1_000_000, 100),
      activeTimerNote: sanitizeNote(defaults.timer.note, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return defaults;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudSettings(userId: string, settings: AppSettings): Promise<void> {
  const path = `users/${userId}`;
  const ref = doc(db, 'users', userId);
  try {
    await updateDoc(ref, {
      defaultHourlyRate: clampNumber(settings.defaultHourlyRate, 0, 1_000_000, 100),
      dailyGoalHours: clampNumber(settings.dailyGoalHours, 0.5, 24, 8),
      theme: sanitizeTheme(settings.theme),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudTimerState(userId: string, timer: ActiveTimerState): Promise<void> {
  const path = `users/${userId}`;
  const ref = doc(db, 'users', userId);
  try {
    await updateDoc(ref, {
      activeTimerRunning: Boolean(timer.running),
      activeTimerStartMs: clampNumber(timer.startMs, 0, 9_999_999_999_999, 0),
      activeTimerAccumulatedSeconds: clampNumber(timer.accumulatedSeconds, 0, 604800, 0),
      activeTimerRate: clampNumber(timer.rate, 0, 1_000_000, 100),
      activeTimerNote: sanitizeNote(timer.note, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserRecords(
  userId: string,
  onData: (records: WorkRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${userId}/records`;
  const q = query(
    collection(db, 'users', userId, 'records'),
    where('ownerId', '==', userId),
    orderBy('date', 'desc'),
    limit(500)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: WorkRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          date: String(d.date ?? ''),
          startTime: String(d.startTime ?? '09:00'),
          endTime: String(d.endTime ?? '17:00'),
          isOvernight: Boolean(d.isOvernight),
          durationSeconds: Number(d.durationSeconds ?? 0),
          hourlyRate: Number(d.hourlyRate ?? 0),
          totalEarned: Number(d.totalEarned ?? 0),
          source: d.source === 'timer' ? 'timer' : 'calculator',
          note: String(d.note ?? ''),
          createdAtMs: mapTimestampMs(d.createdAt),
          updatedAtMs: mapTimestampMs(d.updatedAt),
        };
      });
      items.sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        if (b.startTime !== a.startTime) return b.startTime.localeCompare(a.startTime);
        return b.createdAtMs - a.createdAtMs;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function createCloudRecord(
  userId: string,
  recordId: string,
  input: WorkRecordInput
): Promise<void> {
  const safeId = sanitizeRecordId(recordId);
  const path = `users/${userId}/records/${safeId}`;
  try {
    const payload = sanitizeRecordPayload(userId, input);
    await setDoc(doc(db, 'users', userId, 'records', safeId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudRecord(
  userId: string,
  recordId: string,
  input: WorkRecordInput
): Promise<void> {
  const safeId = sanitizeRecordId(recordId);
  const path = `users/${userId}/records/${safeId}`;
  try {
    const payload = sanitizeRecordPayload(userId, input);
    await updateDoc(doc(db, 'users', userId, 'records', safeId), {
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
      isOvernight: payload.isOvernight,
      durationSeconds: payload.durationSeconds,
      hourlyRate: payload.hourlyRate,
      totalEarned: payload.totalEarned,
      source: payload.source,
      note: payload.note,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudRecord(userId: string, recordId: string): Promise<void> {
  const safeId = sanitizeRecordId(recordId);
  const path = `users/${userId}/records/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'records', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchUploadLocalRecords(
  userId: string,
  records: WorkRecord[]
): Promise<number> {
  if (records.length === 0) return 0;
  const path = `users/${userId}/records`;
  try {
    let uploaded = 0;
    const chunkSize = 400;
    for (let i = 0; i < records.length; i += chunkSize) {
      const slice = records.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const rec of slice) {
        const safeId = sanitizeRecordId(rec.id);
        const ref = doc(db, 'users', userId, 'records', safeId);
        const payload = sanitizeRecordPayload(userId, rec);
        batch.set(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        uploaded += 1;
      }
      await batch.commit();
    }
    return uploaded;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
