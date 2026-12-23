// Global app state (signals) and the actions that keep it in sync with the backend.
import { computed, signal } from '@preact/signals';
import { api } from './api';
import { clearLessons } from './lib/offline';
import { ApiError, type Announcement, type Course, type ExamEvent, type LessonIndexRow, type Member, type PracticeResult, type ProgressStatus, type ReadingPosition, type Session, type Unit } from './types';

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
export const progress = signal<Record<string, ProgressStatus>>({});
export const positions = signal<Record<string, ReadingPosition>>({});
export const practice = signal<Record<string, PracticeResult>>({});
/** unit ids whose status is saved locally and still waiting to reach the server */
export const pendingProgress = signal<Record<string, ProgressStatus>>({});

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

// ---- preferences (device-local)
const pref = <T extends string>(key: string, def: T) => {
  const s = signal<T>((localStorage.getItem(key) as T) || def);
  return { s, set: (v: T) => (localStorage.setItem(key, v), (s.value = v)) };
};
export const themePref = pref<'system' | 'light' | 'dark'>('seder.theme', 'system');
export const hideCountdown = pref<'0' | '1'>('seder.hideCountdown', '0');
export function applyTheme() {
  const t = themePref.s.value;
  if (t === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#12161d' : '#f7f8f5');
}

// ---- bootstrap
const CACHE = 'seder.cache.v1';
const QUEUE = 'seder.progressQueue.v1';
const RETURN_TO = 'seder.returnTo';

export const rememberReturnTo = (full: string) => sessionStorage.setItem(RETURN_TO, full);
export const takeReturnTo = () => {
  const v = sessionStorage.getItem(RETURN_TO);
  sessionStorage.removeItem(RETURN_TO);
  return v;
};

interface CacheShape {
  userId: string;
  member: Member;
  courses: Course[];
  units: Unit[];
  lessonIndex: LessonIndexRow[];
  examEvents: ExamEvent[];
  announcements: Announcement[];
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
  progress.value = { ...d.progress, ...pendingProgress.value };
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
    progress: progress.value,
    positions: positions.value,
    practice: practice.value,
  };
  try {
    localStorage.setItem(CACHE, JSON.stringify(d));
  } catch {
    /* storage full: the cache is only a convenience */
  }
}

export async function loadAll(): Promise<void> {
  const s = session.value;
  if (!s) return;
  try {
    pendingProgress.value = JSON.parse(localStorage.getItem(QUEUE) || '{}');
  } catch {
    pendingProgress.value = {};
  }
  // show the last known data immediately (also the offline start path)
  let hadCache = false;
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) || 'null') as CacheShape | null;
    if (c && c.userId === s.userId) {
      applyData(c);
      hadCache = true;
      fromCache.value = true;
      boot.value = 'ready';
    }
  } catch {
    /* ignore a broken cache */
  }
  if (!hadCache) boot.value = 'loading';
  try {
    const m = await api.getMyMember();
    if (!m || m.status !== 'active') {
      boot.value = 'disabled';
      return;
    }
    const [c, u, li, ev, an, pr, pos, prac] = await Promise.all([
      api.listCourses(),
      api.listUnits(),
      api.listLessonIndex(),
      api.listExamEvents(),
      api.listAnnouncements(),
      api.listProgress(),
      api.listReadingPositions(),
      api.listPracticeResults(),
    ]);
    applyData({
      userId: s.userId,
      member: m,
      courses: c,
      units: u,
      lessonIndex: li,
      examEvents: ev,
      announcements: an,
      progress: Object.fromEntries(pr.map((p) => [p.unit_id, p.status])),
      positions: Object.fromEntries(pos.map((p) => [p.unit_id, p])),
      practice: Object.fromEntries(prac.map((p) => [p.qid, p.result])),
    });
    fromCache.value = false;
    boot.value = 'ready';
    writeCache();
    void flushProgress();
  } catch (e) {
    if (hadCache) return; // keep working from the cache; the offline bar explains
    bootError.value = e instanceof ApiError ? e.code : 'unknown';
    boot.value = 'error';
  }
}

let signingOut = false;
export async function signOutEverywhere() {
  if (signingOut) return;
  signingOut = true;
  try {
    await signOutNow();
  } finally {
    signingOut = false;
  }
}
async function signOutNow() {
  await api.signOut();
  localStorage.removeItem(CACHE);
  localStorage.removeItem(QUEUE);
  await clearLessons();
  session.value = null;
  member.value = null;
  progress.value = {};
  positions.value = {};
  practice.value = {};
  pendingProgress.value = {};
  boot.value = 'anon';
}

// ---- progress: optimistic, with a retry queue that survives reloads
let flushing = false;
export function setStatus(unitId: string, status: ProgressStatus) {
  progress.value = { ...progress.value, [unitId]: status };
  pendingProgress.value = { ...pendingProgress.value, [unitId]: status };
  localStorage.setItem(QUEUE, JSON.stringify(pendingProgress.value));
  writeCache();
  void flushProgress();
}
export async function flushProgress() {
  if (flushing || !session.value) return;
  flushing = true;
  try {
    for (const [unitId, status] of Object.entries(pendingProgress.value)) {
      try {
        await api.setProgress(unitId, status);
      } catch {
        break; // stay queued; retried on reconnect / next change / timer
      }
      // drop only if the user did not change it again meanwhile
      if (pendingProgress.value[unitId] === status) {
        const { [unitId]: _done, ...rest } = pendingProgress.value;
        pendingProgress.value = rest;
        localStorage.setItem(QUEUE, JSON.stringify(rest));
      }
    }
  } finally {
    flushing = false;
  }
}

export function savePosition(unitId: string, blockId: string) {
  if (positions.value[unitId]?.block_id === blockId) return;
  positions.value = { ...positions.value, [unitId]: { unit_id: unitId, block_id: blockId, updated_at: new Date().toISOString() } };
  writeCache();
  api.setReadingPosition(unitId, blockId).catch(() => {});
}
export function savePractice(qid: string, result: PracticeResult) {
  practice.value = { ...practice.value, [qid]: result };
  writeCache();
  api.savePracticeResult(qid, result).catch(() => {});
}

window.addEventListener('online', () => {
  online.value = true;
  void flushProgress();
  if (fromCache.value) void loadAll();
});
window.addEventListener('offline', () => (online.value = false));
setInterval(() => Object.keys(pendingProgress.value).length && online.value && void flushProgress(), 30_000);

export function errText(e: unknown, map: Record<string, string>): string {
  const code = e instanceof ApiError ? e.code : 'unknown';
  return map[code] || map.unknown;
}
