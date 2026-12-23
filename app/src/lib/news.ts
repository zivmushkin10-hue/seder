// "מה חדש": announcements, newly published lessons and corrections in one list, newest first. Pure.
import type { Announcement, ChangelogRow, LessonIndexRow, Unit } from '../types';

export type NewsItem =
  | { kind: 'announcement'; key: string; at: string; title: string; body: string }
  | { kind: 'lesson'; key: string; at: string; course: string; unitId: string }
  /** lessons of one course that were published on the same day */
  | { kind: 'lessons'; key: string; at: string; course: string; count: number }
  /** corrections of one lesson on the same day; `blockId` and `note` belong to the last one */
  | { kind: 'fix'; key: string; at: string; course: string; unitId: string; blockId: string | null; note: string; count: number };

export const FIX_DAYS = 30;
export const HOME_NEWS = 6;

export interface NewsInput {
  announcements: Announcement[];
  lessons: LessonIndexRow[];
  changelog: ChangelogRow[];
  units: Record<string, Unit>;
  now: number;
  /** timestamp -> calendar day in Israel */
  dayOf: (ts: string) => string;
}
const time = (ts: string) => new Date(ts).getTime();

export function mergeNews({ announcements, lessons, changelog, units, now, dayOf }: NewsInput): NewsItem[] {
  const out: NewsItem[] = announcements.map((a) => ({ kind: 'announcement', key: `a-${a.id}`, at: a.created_at, title: a.title, body: a.body }));

  const byDay = new Map<string, LessonIndexRow[]>();
  for (const l of lessons) {
    if (!l.published || !l.published_at || !units[l.unit_id]) continue;
    const k = `${units[l.unit_id].course_slug}|${dayOf(l.published_at)}`;
    byDay.set(k, [...(byDay.get(k) || []), l]);
  }
  for (const [k, ls] of byDay) {
    const course = k.split('|')[0];
    const at = ls.map((l) => l.published_at!).sort((a, b) => time(b) - time(a))[0];
    out.push(ls.length === 1 ? { kind: 'lesson', key: `l-${ls[0].unit_id}`, at, course, unitId: ls[0].unit_id } : { kind: 'lessons', key: `ls-${k}`, at, course, count: ls.length });
  }

  const fixes = new Map<string, ChangelogRow[]>();
  for (const c of changelog) {
    if (!units[c.unit_id] || now - time(c.created_at) > FIX_DAYS * 864e5) continue;
    const k = `${c.unit_id}|${dayOf(c.created_at)}`;
    fixes.set(k, [...(fixes.get(k) || []), c]);
  }
  for (const [k, cs] of fixes) {
    const last = cs.sort((a, b) => time(b.created_at) - time(a.created_at))[0];
    out.push({ kind: 'fix', key: `f-${k}`, at: last.created_at, course: units[last.unit_id].course_slug, unitId: last.unit_id, blockId: last.block_id, note: last.note, count: cs.length });
  }
  return out.filter((i) => !isNaN(time(i.at))).sort((a, b) => time(b.at) - time(a.at));
}

/** `since`: the end of the visit before this one. `last`: the latest moment of this visit. */
export interface Visit {
  since: number | null;
  last: number;
}
const VISIT_GAP = 30 * 60_000;
/** Half an hour without opening the list ends a visit. On the first visit ever nothing is marked as new. */
export function nextVisit(v: Visit | null, now: number): Visit {
  if (!v || typeof v.last !== 'number') return { since: null, last: now };
  return { since: now - v.last > VISIT_GAP ? v.last : v.since, last: now };
}
export const isNewSince = (at: string, since: number | null) => since != null && time(at) > since;
