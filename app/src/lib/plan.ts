// "מה ללמוד היום": which units to study on which day, so that every course is done a day before its exam. Pure.

export interface PlanTask {
  id: string;
  /** minutes that are still needed for it */
  left: number;
  /** a part of it was studied before */
  begun?: boolean;
}
export interface PlanCourse {
  slug: string;
  /** days from today to the exam */
  examIn: number;
  tasks: PlanTask[];
}
export type PlanItem =
  | { k: 'study'; slug: string; id: string; m: number; /** the unit ends here */ fin: boolean; /** only a part of the unit */ part: boolean }
  | { k: 'review'; slug: string; m: number }
  | { k: 'exam'; slug: string };
export interface PlanDay {
  n: number;
  items: PlanItem[];
}
export interface PlanSettings {
  /** minutes a day */
  min: number;
  /** weekdays without studying, 0 = Sunday */
  off: number[];
  /** courses that are left out */
  skip: string[];
  /** minutes for a unit that has files and no lesson */
  unit: number;
}
export const DEFAULTS: Omit<PlanSettings, 'min'> = { off: [], skip: [], unit: 60 };
export const MIN_PART = 10;

/** What was saved on the device, or null when it is missing or of an unknown shape. */
export function parseSettings(v: unknown): PlanSettings | null {
  const o = v as Partial<PlanSettings> | null;
  if (!o || typeof o.min !== 'number' || !(o.min >= MIN_PART)) return null;
  return {
    min: o.min,
    off: Array.isArray(o.off) ? o.off.filter((d) => Number.isInteger(d) && d >= 0 && d < 7) : [],
    skip: Array.isArray(o.skip) ? o.skip.map(String) : [],
    unit: typeof o.unit === 'number' && o.unit >= MIN_PART ? o.unit : DEFAULTS.unit,
  };
}

export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const weekdayOf = (iso: string) => new Date(iso + 'T12:00:00Z').getUTCDay();

/**
 * Days from `from` to the last exam. `capacity(n)` is the time on day n.
 * The day before an exam is for going over that course, so new material has to end before it.
 * Each day opens with the course whose exam comes first; the rest of the day goes to the course that has the most left per day.
 */
export function buildPlan(courses: PlanCourse[], capacity: (n: number) => number, from = 0): { days: PlanDay[]; late: string[] } {
  const list = courses.filter((c) => c.examIn >= from).map((c) => ({ slug: c.slug, examIn: c.examIn, tasks: c.tasks.map((t) => ({ ...t })) }));
  const byExam = [...list].sort((a, b) => a.examIn - b.examIn);
  const sum = (c: PlanCourse) => c.tasks.reduce((n, t) => n + t.left, 0);
  const days: PlanDay[] = [];
  const end = Math.max(from - 1, ...list.map((c) => c.examIn));
  for (let n = from; n <= end; n++) {
    const exams = byExam.filter((c) => c.examIn === n);
    if (exams.length) {
      days.push({ n, items: exams.map((c) => ({ k: 'exam', slug: c.slug })) });
      continue;
    }
    let t = capacity(n);
    const eve = byExam.filter((c) => c.examIn === n + 1);
    if (eve.length) {
      days.push({ n, items: eve.map((c) => ({ k: 'review', slug: c.slug, m: Math.round(t / eve.length) })) });
      continue;
    }
    const items: PlanItem[] = [];
    const used = new Set<string>();
    // the days that are left for new material, this one included
    const room = (c: PlanCourse) => c.examIn - 1 - n;
    const rate = (c: PlanCourse) => sum(c) / Math.max(1, room(c));
    while (t >= MIN_PART) {
      const open = byExam.filter((c) => c.tasks.length && room(c) > 0);
      if (!open.length) break;
      const fresh = open.filter((c) => !used.has(c.slug));
      const pool = fresh.length ? fresh : open;
      const c = used.size ? pool.reduce((a, b) => (rate(b) > rate(a) ? b : a)) : pool[0];
      // the first course leaves some time for another one, unless it needs the whole day itself
      const share = !used.size && open.length > 1 && rate(c) <= t * 0.6 ? Math.max(20, Math.round((t * 0.6) / 5) * 5) : t;
      const task = c.tasks[0];
      let m = Math.min(t, share, task.left);
      if (task.left - m < MIN_PART) m = task.left;
      const fin = m === task.left;
      items.push({ k: 'study', slug: c.slug, id: task.id, m, fin, part: !fin || !!task.begun });
      task.left -= m;
      task.begun = true;
      if (fin) c.tasks.shift();
      used.add(c.slug);
      t -= m;
    }
    // two pieces of one unit on one day are one piece
    const joined: PlanItem[] = [];
    for (const it of items) {
      const same = it.k === 'study' && joined.find((x) => x.k === 'study' && x.id === it.id);
      if (same && same.k === 'study' && it.k === 'study') {
        same.m += it.m;
        same.fin = it.fin;
        const whole = courses.find((x) => x.slug === it.slug)?.tasks.find((x) => x.id === it.id);
        same.part = !same.fin || !!whole?.begun || (whole ? whole.left > same.m : true);
      } else joined.push(it);
    }
    days.push({ n, items: joined });
  }
  return { days, late: byExam.filter((c) => c.tasks.length).map((c) => c.slug) };
}

/** The least time a day (in steps of five minutes) in which everything fits, or null when even eight hours do not. */
export function minutesNeeded(courses: PlanCourse[], capacity: (n: number, min: number) => number): number | null {
  for (let m = MIN_PART; m <= 480; m += 5) if (!buildPlan(courses, (n) => capacity(n, m)).late.length) return m;
  return null;
}

/** The courses as they will be once these items are done. */
export function afterItems(courses: PlanCourse[], items: PlanItem[]): PlanCourse[] {
  return courses.map((c) => ({
    ...c,
    tasks: c.tasks.flatMap((t) => {
      const it = items.find((x) => x.k === 'study' && x.id === t.id);
      if (!it || it.k !== 'study') return [t];
      const left = t.left - it.m;
      return it.fin || left <= 0 ? [] : [{ ...t, left, begun: true }];
    }),
  }));
}
