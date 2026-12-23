// What is known about the questions of a lesson without opening it: their ids and how many are of each kind.
// Kept on this device, and counted again when a lesson changes.
import { useEffect, useState } from 'preact/hooks';
import { lessonIndex, practice, readMine, session, unitById, unitsByCourse, writeMine } from '../state';
import type { Lesson } from '../types';
import { fetchLessons } from './lessons';
import { MIN_QUICK, openPool, questionsOfLesson, quickExamPool } from './questions';

export interface BankEntry {
  /** updated_at of the lesson that was counted */
  at: string;
  qids: string[];
  /** fit for a quick exam */
  closed: number;
  /** open questions for practice */
  open: number;
}
type Bank = Record<string, BankEntry>;
const NAME = 'bank';

const count = (l: Lesson): BankEntry => ({ at: l.updated_at, qids: [...new Set(questionsOfLesson(l).filter((q) => !q.ungraded).map((q) => q.qid))], closed: quickExamPool([l]).length, open: openPool([l]).length });
function read(): Bank {
  const v = readMine(NAME) as Bank | null;
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, e]) => Array.isArray(e?.qids) && typeof e.closed === 'number')) : {};
}
const published = (slug: string) => (unitsByCourse.value[slug] || []).filter((u) => lessonIndex.value[u.id]?.published);

/** The bank of these courses. Lessons that were not counted yet are read once, one course after another. */
export function useBank(slugs: string[]): Bank {
  const [bank, setBank] = useState<Bank>(read);
  const missing = slugs.flatMap(published).filter((u) => bank[u.id]?.at !== lessonIndex.value[u.id].updated_at);
  const key = missing.map((u) => u.id).join();
  useEffect(() => {
    if (!key) return;
    let live = true;
    const mine = session.peek();
    (async () => {
      for (const slug of slugs) {
        const ids = missing.filter((u) => u.course_slug === slug).map((u) => u.id);
        if (!ids.length) continue;
        const lessons = await fetchLessons(ids).catch(() => [] as Lesson[]);
        if (!live || session.peek() !== mine) return;
        if (!lessons.length) continue;
        const next = { ...read(), ...Object.fromEntries(lessons.map((l) => [l.unit_id, count(l)])) };
        writeMine(NAME, next);
        setBank(next);
      }
    })();
    return () => {
      live = false;
    };
  }, [key]);
  return bank;
}

export interface Tally {
  total: number;
  done: number;
  right: number;
}
/** How the practice of one unit stands; null when nothing is known, or nothing was practised. */
export function tallyOf(bank: Bank, unitId: string): Tally | null {
  const e = bank[unitId];
  const done = e?.qids.filter((id) => practice.value[id]) || [];
  return done.length ? { total: e.qids.length, done: done.length, right: done.filter((id) => practice.value[id] === 'right').length } : null;
}

/** What a course offers to someone who wants to test themselves. */
export function offerOf(bank: Bank, slug: string): 'quick' | 'open' | 'none' | null {
  const list = published(slug).filter((u) => unitById.value[u.id].kind !== 'mock');
  if (list.some((u) => !bank[u.id])) return null;
  const sum = (k: 'closed' | 'open') => list.reduce((s, u) => s + bank[u.id][k], 0);
  return sum('closed') >= MIN_QUICK ? 'quick' : sum('open') ? 'open' : 'none';
}
