// One attempt at an exam (a mock exam of a lesson, or a quick exam of a course): the clock, putting a quick
// exam together, scoring. Pure; the screen keeps the attempt in localStorage.
import type { PracticeResult } from '../types';
import type { Question } from './questions';

export const MOCK_MINUTES = 120;
/** Quick exam: two minutes for a question. */
export const quickMinutes = (count: number) => count * 2;
export const QUICK_SIZES = [10, 25];

export interface Attempt {
  v: 1;
  /** version of the lesson when the attempt was last matched with it (0 for a quick exam) */
  version: number;
  qids: string[];
  /** a mark of the options of each choice question: when they change, a saved pick means nothing */
  sigs: Record<string, string>;
  startedAt: number;
  /** null: without a clock */
  minutes: number | null;
  answers: Record<string, number | string>;
  /** open questions answered on paper */
  paper: Record<string, boolean>;
  marked: Record<string, boolean>;
  /** index of the question on screen */
  at: number;
  submittedAt: number | null;
  /** open questions, after submitting: what was ticked, and the student's own verdict */
  checks: Record<string, boolean[]>;
  grades: Record<string, PracticeResult>;
}

export function sigOf(q: Question): string {
  let h = 5381;
  for (const c of (q.options || []).join('\u0001')) h = ((h * 33) ^ c.codePointAt(0)!) >>> 0;
  return h.toString(36);
}

export function newAttempt(qs: Question[], minutes: number | null, version: number, now: number): Attempt {
  return { v: 1, version, qids: qs.map((q) => q.qid), sigs: Object.fromEntries(qs.map((q) => [q.qid, sigOf(q)])), startedAt: now, minutes, answers: {}, paper: {}, marked: {}, at: 0, submittedAt: null, checks: {}, grades: {} };
}

/** Whatever was in storage -> an attempt, or null when it is not one. */
export function parseAttempt(x: unknown): Attempt | null {
  const a = x as Attempt | null;
  const obj = (v: unknown) => !!v && typeof v === 'object';
  if (!a || typeof a !== 'object' || a.v !== 1 || !Array.isArray(a.qids) || !a.qids.length || typeof a.startedAt !== 'number') return null;
  if (![a.sigs, a.answers, a.paper, a.marked, a.checks, a.grades].every(obj)) return null;
  return a;
}

/**
 * What to store when `next` is about to replace `stored`. Another tab may have handed the exam in, or started a new
 * one: an exam is handed in once, and an older attempt never comes back over it.
 */
export function saveOver(stored: Attempt | null, next: Attempt): Attempt {
  if (!stored) return next;
  if (stored.startedAt !== next.startedAt) return stored.startedAt > next.startedAt ? stored : next;
  return stored.submittedAt != null && stored.submittedAt !== next.submittedAt ? stored : next;
}

/** By id. The first one counts, as in the pool that the questions were drawn from. */
export function byQid(qs: Question[]): Map<string, Question> {
  const by = new Map<string, Question>();
  for (const q of qs) if (!by.has(q.qid)) by.set(q.qid, q);
  return by;
}

/**
 * Fits a saved attempt to the questions as they are now. When the lesson was corrected meanwhile, answers
 * stay unless the options of that very question changed. `changed` = questions the student should look at again.
 */
export function matchAttempt(a: Attempt, qs: Question[], version: number, addNew: boolean): { attempt: Attempt; changed: number } {
  if (a.submittedAt != null) return { attempt: a, changed: 0 }; // the result stays as it was handed in
  const by = byQid(qs);
  const qids = a.qids.filter((id) => by.has(id));
  let changed = a.qids.length - qids.length;
  if (addNew)
    for (const q of qs)
      if (!qids.includes(q.qid)) {
        qids.push(q.qid);
        changed++;
      }
  const answers = { ...a.answers };
  const sigs: Record<string, string> = {};
  for (const id of qids) {
    sigs[id] = sigOf(by.get(id)!);
    if (a.sigs[id] && a.sigs[id] !== sigs[id] && typeof answers[id] === 'number') {
      delete answers[id];
      changed++;
    }
  }
  if (!changed && a.version === version) return { attempt: a, changed: 0 };
  return { attempt: { ...a, version, qids, sigs, answers, at: Math.min(a.at, Math.max(0, qids.length - 1)) }, changed };
}

// ---- the clock: always computed from the stored start, never counted in memory
/** Milliseconds left; null without a clock. A device clock that was turned back never gives extra time. */
export function remainingMs(a: Pick<Attempt, 'startedAt' | 'minutes'>, now: number): number | null {
  if (a.minutes == null) return null;
  const all = a.minutes * 60_000;
  return Math.max(0, Math.min(all, a.startedAt + all - now));
}
/** 1:59:07, 9:05 */
export function fmtClock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`;
}
const NOTICES = [30, 10, 5, 1, 0];
/** The spoken notice ("10 minutes left") when the clock passes it between two readings. */
export function clockNotice(before: number, now: number): number | null {
  return NOTICES.filter((m) => before > m * 60_000 && now <= m * 60_000).pop() ?? null;
}

// ---- answers and score
export function isAnswered(a: Attempt, q: Question): boolean {
  if (q.kind === 'choice') return typeof a.answers[q.qid] === 'number';
  return !!a.paper[q.qid] || (typeof a.answers[q.qid] === 'string' && !!String(a.answers[q.qid]).trim());
}
export type Outcome = 'right' | 'wrong' | 'blank' | 'partial' | 'unchecked';
export function outcome(a: Attempt, q: Question): Outcome {
  if (q.kind === 'self') return a.grades[q.qid] || 'unchecked';
  if (!isAnswered(a, q)) return 'blank';
  return a.answers[q.qid] === q.correct ? 'right' : 'wrong';
}
export interface Score {
  choices: number;
  right: number;
  wrong: number;
  blank: number;
  /** of the choice questions, 0 to 100, rounded; null when there are none */
  percent: number | null;
  open: number;
  openChecked: number;
}
export function scoreOf(a: Attempt, qs: Question[]): Score {
  const n = (kind: Question['kind'], o?: Outcome) => qs.filter((q) => q.kind === kind && (!o || outcome(a, q) === o)).length;
  const choices = n('choice');
  const right = n('choice', 'right');
  const open = n('self');
  return { choices, right, wrong: n('choice', 'wrong'), blank: n('choice', 'blank'), percent: choices ? Math.round((right / choices) * 100) : null, open, openChecked: open - n('self', 'unchecked') };
}
/** Questions worth another round: wrong, left empty, and open ones the student marked as not (fully) known. */
export const mistakesOf = (a: Attempt, qs: Question[]) => qs.filter((q) => ['wrong', 'blank', 'partial'].includes(outcome(a, q)));
/** What goes to the practice results on submitting. A question left empty was not practised, so it is not reported. */
export function resultRows(a: Attempt, qs: Question[]): { qid: string; result: PracticeResult }[] {
  return qs.filter((q) => q.kind === 'choice' && isAnswered(a, q)).map((q) => ({ qid: q.qid, result: a.answers[q.qid] === q.correct ? 'right' : 'wrong' }));
}
/** Suggested verdict from the ticked points of an open question. */
export function suggestGrade(checks: boolean[] | undefined, points: number): PracticeResult | null {
  if (!points) return null;
  const hit = (checks || []).slice(0, points).filter(Boolean).length;
  return hit === points ? 'right' : hit === 0 ? 'wrong' : 'partial';
}

// ---- quick exam
export function shuffle<T>(list: T[], rand: () => number = Math.random): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** `count` random questions; those not used lately come first, then the ones used longest ago. */
export function drawQuestions(pool: Question[], count: number, recent: string[], rand: () => number = Math.random): Question[] {
  const age = new Map(recent.map((id, i) => [id, i]));
  const order = shuffle(pool, rand).sort((a, b) => (age.get(a.qid) ?? -1) - (age.get(b.qid) ?? -1));
  return shuffle(order.slice(0, count), rand);
}
/** Ids of used questions, oldest first. */
export const addUsed = (recent: string[], qids: string[], cap = 300) => [...recent.filter((id) => !qids.includes(id)), ...qids].slice(-cap);
