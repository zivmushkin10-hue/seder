// A round of practice: which questions, in what order, and the place in it that is kept on this device. Pure.
import type { PracticeResult } from '../types';
import { shuffle } from './examRun.ts';
import type { Question } from './questions';

/** Questions in a round of a whole course. */
export const ROUND = 15;

/** A mixed round of a course: what was not practised yet, then mistakes, then the rest. */
export function courseRound(qs: Question[], results: Record<string, PracticeResult>, rand: () => number = Math.random, size = ROUND): Question[] {
  const turn = (q: Question) => (q.ungraded || results[q.qid] === 'right' ? 2 : results[q.qid] ? 1 : 0);
  const seen = new Set<string>();
  const once = qs.filter((q) => !seen.has(q.qid) && seen.add(q.qid));
  return [0, 1, 2].flatMap((t) => shuffle(once.filter((q) => turn(q) === t), rand)).slice(0, size);
}
/** How many questions of the pool were never answered. One without a key cannot be, so it is not counted. */
export const freshIn = (qs: Question[], results: Record<string, PracticeResult>) => new Set(qs.filter((q) => !q.ungraded && !results[q.qid]).map((q) => q.qid)).size;

export interface RoundState {
  qs: Question[];
  at: number;
  results: Record<string, PracticeResult>;
  /** the answer of the question at `at` is on the screen */
  shown: { pick: number | null } | null;
  /** a second go at the mistakes of a round */
  again: boolean;
}
export const newRound = (qs: Question[], again = false): RoundState => ({ qs, at: 0, results: {}, shown: null, again });

/** What to store, or null when there is nothing to come back to: not started yet, or finished. */
export function packRound(r: RoundState, tag: string) {
  if (r.at >= r.qs.length || (!r.at && !r.shown && !r.again)) return null;
  return { v: 1, tag, qids: r.qs.map((q) => q.qid), at: r.at, results: r.results, shown: r.shown, again: r.again };
}
/** The stored round with the questions as they are now. Questions that were removed since are left out. */
export function unpackRound(x: unknown, tag: string, qs: Question[]): RoundState | null {
  const s = x as ReturnType<typeof packRound>;
  if (!s || typeof s !== 'object' || s.v !== 1 || s.tag !== tag || !Array.isArray(s.qids) || typeof s.at !== 'number' || !s.results || typeof s.results !== 'object') return null;
  const by = new Map(qs.map((q) => [q.qid, q]));
  const list = s.qids.filter((id) => by.has(id));
  const at = s.qids.slice(0, s.at).filter((id) => by.has(id)).length;
  if (at >= list.length) return null;
  const pick = s.shown?.pick;
  const same = !!s.shown && by.has(s.qids[s.at]) && (pick == null || pick < (by.get(s.qids[s.at])!.options?.length ?? 0));
  return { qs: list.map((id) => by.get(id)!), at, results: s.results, shown: same ? { pick: typeof pick === 'number' ? pick : null } : null, again: !!s.again };
}
