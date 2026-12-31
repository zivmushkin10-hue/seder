// Global app state (signals) and the actions that keep it in sync with the backend.
import { computed, signal } from '@preact/signals';
import { api } from './api';
import { FIX_DAYS } from './lib/news';
import { clearLessons, openLessons } from './lib/offline';
import { createQueue, type Failure, type PendingMap, type QueueDeps, type ServerMap } from './lib/queue';
import { forgetLocal, keyOf, readLocal, writeLocal } from './lib/store';
import { ApiError, type Announcement, type ChangelogRow, type Course, type ExamEvent, type LessonIndexRow, type Member, type PracticeResult, type ProgressStatus, type ReadingPosition, type Session, type Unit } from './types';

export type Boot = 'starting' | 'anon' | 'loading' | 'ready' | 'disabled' | 'error';
export const boot = signal<Boot>('starting');
export const bootError = signal<string>('');
export const session = signal<Session | null>(null);
export const member = signal<Member | null>(null);
export const online = signal<boolean>(navigator.onLine);
export const fromCache = signal(false);

export const courses = signal<Course[]>([]);
export const units = signal<Unit[]>([]);
export const lessonIndex = signal<Record<string, LessonIndexRow>>({});
export const examEvents = signal<ExamEvent[]>([]);
export const announcements = signal<Announcement[]>([]);
/** corrections of the last weeks, for "מה חדש" */
export const recentFixes = signal<ChangelogRow[]>([]);
export const progress = signal<Record<string, ProgressStatus>>({});
export const positions = signal<Record<string, ReadingPosition>>({});
export const practice = signal<Record<string, PracticeResult>>({});
/** unit ids whose status is saved locally and still waiting to reach the server */
export const pendingProgress = signal<PendingMap<ProgressStatus>>({});
/** when the shared data was last read from the server (0: not in this session) */
export const loadedAt = signal(0);

export const isAdmin = computed(() => member.value?.role === 'admin');
export const courseBySlug = computed(() => Object.fromEntries(courses.value.map((c) => [c.slug, c])) as Record<string, Course>);
export const unitById = computed(() => Object.fromEntries(units.value.map((u) => [u.id, u])) as Record<string, Unit>);
export const unitsByCourse = computed(() => {
  const m: Record<string, Unit[]> = {};
  for (const u of units.value) (m[u.course_slug] ||= []).push(u);
  for (const k in m) m[k].sort((a, b) => a.sort - b.sort || a.n - b.n);
  return m;
});
export const statusOf = (unitId: string): ProgressStatus => progress.value[unitId] || 'not_started';

export function courseCounts(slug: string) {
  const list = unitsByCourse.value[slug] || [];
  const c = { total: list.length, not_started: 0, learned: 0, practiced: 0, ready: 0 };
  for (const u of list) c[statusOf(u.id)]++;
  return c;
}

// ---- toasts
export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'ok' | 'error';
  action?: { label: string; run: () => void };
  sticky?: boolean;
}
export const toasts = signal<Toast[]>([]);
let toastId = 0;
export function toast(text: string, kind: Toast['kind'] = 'info', extra: Partial<Toast> = {}) {
  const id = ++toastId;
  toasts.value = [...toasts.value.filter((t) => t.text !== text), { id, text, kind, ...extra }];
  if (!extra.sticky) setTimeout(() => dismissToast(id), kind === 'error' ? 6500 : 3800);
  return id;
}
export const dismissToast = (id: number) => (toasts.value = toasts.value.filter((t) => t.id !== id));

// storage may be full or blocked; nothing here may stop the app
const getItem = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const setItem = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* only a convenience */
  }
};
const removeItem = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* nothing to remove */
  }
};

// ---- preferences (device-local)
const pref = <T extends string>(key: string, def: T) => {
  const s = signal<T>((getItem(key) as T) || def);
  return { s, set: (v: T) => (setItem(key, v), (s.value = v)) };
};
export const themePref = pref<'system' | 'light' | 'dark'>('seder.theme', 'system');
export const hideCountdown = pref<'0' | '1'>('seder.hideCountdown', '0');
export function applyTheme() {
  const t = themePref.s.value;
  if (t === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0e1628' : '#ffffff');
}

// ---- bootstrap
const CACHE = 'seder.cache.v1';
/** the queues of the first version had no owner; they belong to the account of the saved data */
const OLD_QUEUES = { 'seder.progressQueue.v1': 'q.progress', 'seder.practiceQueue.v1': 'q.practice' };

interface CacheShape {
  userId: string;
  member: Member;
  courses: Course[];
  units: Unit[];
  lessonIndex: LessonIndexRow[];
  examEvents: ExamEvent[];
  announcements: Announcement[];
  recentFixes?: ChangelogRow[];
  progress: Record<string, ProgressStatus>;
  positions: Record<string, ReadingPosition>;
  practice: Record<string, PracticeResult>;
}
function applyData(d: CacheShape) {
  member.value = d.member;
  courses.value = d.courses;
  units.value = d.units;
  lessonIndex.value = Object.fromEntries(d.lessonIndex.map((l) => [l.unit_id, l]));
  examEvents.value = d.examEvents;
  announcements.value = d.announcements;
  recentFixes.value = d.recentFixes || [];
  progress.value = d.progress;
  positions.value = d.positions;
  practice.value = d.practice;
}
function writeCache() {
  if (!session.value || !member.value) return;
  const d: CacheShape = {
    userId: session.value.userId,
    member: member.value,
    courses: courses.value,
    units: units.value,
    lessonIndex: Object.values(lessonIndex.value),
    examEvents: examEvents.value,
    announcements: announcements.value,
    recentFixes: recentFixes.value,
    progress: progress.value,
    positions: positions.value,
    practice: practice.value,
  };
  setItem(CACHE, JSON.stringify(d));
}

// ---- the student's own rows: optimistic, with queues that survive reloads (lib/queue)
const failure = (e: unknown): Failure => {
  if (!(e instanceof ApiError)) return 'skip';
  if (e.refused) return 'refused';
  return ['network', 'forbidden', 'server_error', 'throttled', 'not_configured'].includes(e.code) ? 'wait' : 'skip';
};
const time = (ts: string) => new Date(ts).getTime() || 0;
const queueFor = <V extends string>(name: string, d: Pick<QueueDeps<V>, 'changed' | 'overtaken' | 'fetchServer' | 'send'>) =>
  createQueue<V>({ ...d, read: () => readMine(name), write: (v) => writeMine(name, v), failure, now: Date.now });

const readProgress = async (): Promise<ServerMap<ProgressStatus>> => Object.fromEntries((await api.listProgress()).map((p) => [p.unit_id, { v: p.status, at: time(p.updated_at) }]));
const readPractice = async (): Promise<ServerMap<PracticeResult>> => Object.fromEntries((await api.listPracticeResults()).map((p) => [p.qid, { v: p.result, at: time(p.updated_at) }]));
const readPositions = async (): Promise<ServerMap<string>> => Object.fromEntries((await api.listReadingPositions()).map((p) => [p.unit_id, { v: p.block_id, at: time(p.updated_at) }]));
const positionOf = (unitId: string, v: string, at: number): ReadingPosition => ({ unit_id: unitId, block_id: v, updated_at: new Date(at).toISOString() });
const values = <V>(m: ServerMap<V>) => Object.fromEntries(Object.entries(m).map(([k, x]) => [k, x.v])) as Record<string, V>;

const progressQueue = queueFor<ProgressStatus>('q.progress', {
  changed: (p) => (pendingProgress.value = p),
  overtaken: (k, v) => (progress.value = { ...progress.value, [k]: v }),
  fetchServer: readProgress,
  send: async (rows) => {
    for (const r of rows) await api.setProgress(r.key, r.v);
  },
});
const practiceQueue = queueFor<PracticeResult>('q.practice', {
  changed: () => {},
  overtaken: (k, v) => (practice.value = { ...practice.value, [k]: v }),
  fetchServer: readPractice,
  send: (rows) => api.savePracticeResults(rows.map((r) => ({ qid: r.key, result: r.v }))),
});
const positionQueue = queueFor<string>('q.position', {
  changed: () => {},
  overtaken: (k, v, at) => (positions.value = { ...positions.value, [k]: positionOf(k, v, at) }),
  fetchServer: readPositions,
  send: async (rows) => {
    for (const r of rows) await api.setReadingPosition(r.key, r.v);
  },
});
const queues = [progressQueue, practiceQueue, positionQueue];
const flushAll = () => (session.peek() ? Promise.all(queues.map((q) => q.flush())).then(() => {}) : Promise.resolve());

export function setStatus(unitId: string, status: ProgressStatus) {
  progress.value = { ...progress.value, [unitId]: status };
  progressQueue.put([{ key: unitId, v: status }]);
  writeCache();
  void progressQueue.flush();
}
export function savePosition(unitId: string, blockId: string) {
  if (positions.value[unitId]?.block_id === blockId) return;
  positions.value = { ...positions.value, [unitId]: positionOf(unitId, blockId, Date.now()) };
  positionQueue.put([{ key: unitId, v: blockId }]);
  writeCache();
  void positionQueue.flush();
}
export const savePractice = (qid: string, result: PracticeResult) => savePracticeAll([{ qid, result }]);
/** Saves on this device at once, and on the server now or when the connection is back. */
export function savePracticeAll(rows: { qid: string; result: PracticeResult }[]) {
  if (!rows.length) return;
  practice.value = { ...practice.value, ...Object.fromEntries(rows.map((r) => [r.qid, r.result])) };
  practiceQueue.put(rows.map((r) => ({ key: r.qid, v: r.result })));
  writeCache();
  void practiceQueue.flush();
}

// ---- loading
function readCache(): CacheShape | null {
  try {
    const c = JSON.parse(getItem(CACHE) || 'null') as CacheShape | null;
    return c && c.userId ? c : null;
  } catch {
    return null;
  }
}

/** Start of a session: the last known data at once (also the offline start), then the server. */
export async function loadAll(): Promise<void> {
  const s = session.value;
  if (!s) return;
  let c = readCache();
  if (c && c.userId !== s.userId) {
    // another account was here before and did not sign out
    c = null;
    removeItem(CACHE);
    await clearLessons();
    if (session.value !== s) return;
  }
  for (const [old, name] of Object.entries(OLD_QUEUES)) {
    const raw = getItem(old);
    if (!raw) continue;
    if (c)
      try {
        writeMine(name, JSON.parse(raw));
      } catch {
        /* broken: nothing to save */
      }
    removeItem(old);
  }
  openLessons();
  try {
    if (c) applyData(c);
  } catch {
    c = null; // a cache of an unknown shape
  }
  progressQueue.open(c?.progress || {});
  practiceQueue.open(c?.practice || {});
  positionQueue.open(Object.fromEntries(Object.entries(c?.positions || {}).map(([k, p]) => [k, p.block_id])));
  if (c) {
    fromCache.value = true;
    boot.value = 'ready';
  } else boot.value = 'loading';
  await refreshAll();
}

let refreshing: Promise<void> | null = null;
let refreshingFor: Session | null = null;
/** Reads everything again. On a failure the screen keeps what it has. */
export function refreshAll(): Promise<void> {
  const s = session.value;
  if (!s) return Promise.resolve();
  if (refreshing && refreshingFor === s) return refreshing;
  const p: Promise<void> = readAll(s).finally(() => {
    if (refreshing === p) refreshing = null;
  });
  refreshingFor = s;
  return (refreshing = p);
}
async function readAll(s: Session): Promise<void> {
  const since = Date.now();
  const gone = () => session.value !== s; // signed out while the answer was on its way
  try {
    const m = await api.getMyMember();
    if (gone()) return;
    if (!m || m.status !== 'active') {
      removeItem(CACHE);
      await clearLessons();
      if (!gone()) boot.value = 'disabled';
      return;
    }
    const [c, u, li, ev, an, fixes, pr, pos, prac] = await Promise.all([
      api.listCourses(),
      api.listUnits(),
      api.listLessonIndex(),
      api.listExamEvents(),
      api.listAnnouncements(),
      api.listRecentChangelog(new Date(Date.now() - FIX_DAYS * 864e5).toISOString()).catch(() => recentFixes.peek()),
      readProgress(),
      readPositions(),
      readPractice(),
    ]);
    if (gone()) return;
    applyData({
      userId: s.userId,
      member: m,
      courses: c,
      units: u,
      lessonIndex: li,
      examEvents: ev,
      announcements: an,
      recentFixes: fixes,
      progress: values(progressQueue.merge(pr, since)),
      positions: Object.fromEntries(Object.entries(positionQueue.merge(pos, since)).map(([k, x]) => [k, positionOf(k, x.v, x.at)])),
      practice: values(practiceQueue.merge(prac, since)),
    });
    fromCache.value = false;
    loadedAt.value = Date.now();
    boot.value = 'ready';
    writeCache();
    void flushAll();
  } catch (e) {
    if (gone() || boot.value === 'ready') return; // keep working from what is here; the offline bar explains
    bootError.value = e instanceof ApiError ? e.code : 'unknown';
    boot.value = 'error';
  }
}

// ---- end of a session
function clearSession() {
  session.value = null;
  queues.forEach((q) => q.close());
  removeItem(CACHE);
  member.value = null;
  courses.value = [];
  units.value = [];
  lessonIndex.value = {};
  examEvents.value = [];
  announcements.value = [];
  recentFixes.value = [];
  progress.value = {};
  positions.value = {};
  practice.value = {};
  loadedAt.value = 0;
  fromCache.value = false;
  boot.value = 'anon';
}

let signingOut = false;
export async function signOutEverywhere() {
  if (signingOut) return;
  signingOut = true;
  try {
    const uid = session.value?.userId;
    // what still waits gets a last chance; without a connection it stays stored under the account until the next sign-in
    if (online.value) await Promise.race([flushAll(), new Promise((r) => setTimeout(r, 3000))]);
    clearSession();
    if (uid) forgetLocal(uid, ['exam.', 'search.', 'round.', 'bank']);
    await Promise.all([api.signOut(), clearLessons()]);
  } finally {
    signingOut = false;
  }
}
/**
 * The session ended without the student asking for it: it expired, or was closed in another tab. Exam answers and
 * changes that were not sent stay on the device for this account, so nothing is lost after signing in again.
 */
export async function sessionEnded() {
  if (signingOut || !session.value) return;
  clearSession();
  toast('החיבור לחשבון הסתיים. היכנסו שוב כדי להמשיך מאותו מקום.', 'info');
  await clearLessons();
}

// ---- small things kept only on this device, per account (lib/store)
const me = () => session.peek()?.userId || 'none';
export const readMine = (name: string) => readLocal(me(), name);
export const writeMine = (name: string, value: unknown) => writeLocal(me(), name, value);

// ---- what the student wrote for an open question: on this device only, one entry for each question.
// A question can stand on the page twice, so both places follow the same text.
const written = signal<Record<string, string>>({});
export function writtenFor(qid: string): string {
  const key = me() + ' ' + qid;
  const now = written.value[key];
  if (now != null) return now;
  const kept = readMine('answer.' + qid);
  return typeof kept === 'string' ? kept : '';
}
/** false: it stays on the screen, but was not saved */
export function saveWritten(qid: string, text: string): boolean {
  written.value = { ...written.value, [me() + ' ' + qid]: text };
  return writeMine('answer.' + qid, text.trim() ? text : null);
}
/** Calls back when another tab changed it. */
export function watchMine(name: string, cb: () => void): () => void {
  const on = (e: StorageEvent) => e.key === keyOf(me(), name) && cb();
  window.addEventListener('storage', on);
  return () => window.removeEventListener('storage', on);
}

/** Reads the data again when it is old: an installed app can stay open for days. */
const FRESH_FOR = 10 * 60_000;
const catchUp = () => {
  if (!online.value || boot.value !== 'ready') return;
  if (fromCache.value || Date.now() - loadedAt.value > FRESH_FOR) void refreshAll();
  else void flushAll();
};
window.addEventListener('online', () => {
  online.value = true;
  catchUp();
});
window.addEventListener('offline', () => (online.value = false));
document.addEventListener('visibilitychange', () => !document.hidden && catchUp());
setInterval(() => {
  if (!online.value || document.hidden || !session.value) return;
  if (fromCache.value && boot.value === 'ready') void refreshAll();
  else void flushAll();
}, 30_000);

export function errText(e: unknown, map: Record<string, string>): string {
  const code = e instanceof ApiError ? e.code : 'unknown';
  return map[code] || map.unknown;
}
