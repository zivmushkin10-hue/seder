// What is put into a lesson besides its own blocks: one short self-check after some of the sections, and the
// parts at its end that belong in the list of contents. Pure, no runtime imports.
import type { Block, McqBlock, SectionBlock, WrittenBlock } from '../types';

/** A section without a number is a sub-section, unless `level` says otherwise. */
export const isSub = (b: SectionBlock) => (b.level != null ? b.level === 2 : b.n == null);
const isTop = (b: Block) => b?.type === 'section' && !isSub(b);

/** Revision, question banks and mock exams: the lesson itself is practice. */
const NO_CHECKS = new Set(['ir-14', 'ir-15', 'ir-16', 'phil-12', 'phil-13']);
/** This many sections stand between two checks, at the least. */
const APART = 2;

export type CheckBlock = McqBlock | WrittenBlock;
const canAsk = (b: Block): b is CheckBlock =>
  !!b && ((b.type === 'mcq' && Array.isArray(b.options) && b.options.length > 1 && b.answer != null) || (b.type === 'written' && !!b.model_answer)) && b.exam == null && !!b.sec;

/**
 * The checks of a lesson: id of the block after which one stands -> the question. Only the lesson's own practice
 * questions, never one of a past exam. None after the last section, because the questions themselves follow it.
 */
export function shortChecks(blocks: Block[], unitId: string): Map<string, CheckBlock> {
  const out = new Map<string, CheckBlock>();
  if (NO_CHECKS.has(unitId)) return out;
  const type = blocks.some((b) => b?.type === 'mcq') ? 'mcq' : 'written';
  const pool = blocks.filter((b): b is CheckBlock => canAsk(b) && b.type === type);
  const tops = blocks.flatMap((b, i) => (isTop(b) ? [i] : []));
  const used = new Set<string>();
  let last = -Infinity;
  for (let k = 0; k + 1 < tops.length; k++) {
    if (k - last < APART) continue;
    const part = blocks.slice(tops[k], tops[k + 1]);
    const q = pool.find((x) => !used.has(x.id) && part.some((b) => b.id === x.sec));
    if (!q) continue;
    used.add(q.id);
    out.set(part[part.length - 1].id, q);
    last = k;
  }
  return out;
}

export interface TailItem {
  id: string;
  kind: 'remember' | 'concepts' | 'questions';
}
const QUESTIONS: Block['type'][] = ['past_exam', 'mcq', 'written', 'quick_check'];
/** What comes after the last section and is worth a line in the contents, in the order of the lesson. */
export function lessonTail(blocks: Block[]): TailItem[] {
  const from = blocks.reduce((at, b, i) => (b?.type === 'section' ? i : at), -1) + 1;
  const first = (types: Block['type'][]) => blocks.findIndex((b, i) => i >= from && types.includes(b?.type));
  const at = { remember: first(['remember']), concepts: first(['concepts']), questions: first(QUESTIONS) };
  // the words that introduce the questions belong to them
  if (at.questions > from && blocks[at.questions - 1].type === 'text') at.questions--;
  return (Object.keys(at) as TailItem['kind'][])
    .filter((k) => at[k] >= 0)
    .sort((a, b) => at[a] - at[b])
    .map((kind) => ({ id: blocks[at[kind]].id, kind }));
}

/** "ir-10.s9b" -> unit "ir-10". An id without a unit in it belongs to the lesson of the question. */
export function secTarget(sec: string, unitId: string): { unitId: string; blockId: string } {
  const dot = sec.indexOf('.');
  return { unitId: dot > 0 ? sec.slice(0, dot) : unitId, blockId: sec };
}

export interface Digest {
  summary: string;
  remember: string[];
  /** key points: Markdown, with the title the author gave */
  points: { title: string | null; text: string }[];
}
/** What a lesson leaves for the days before the exam; null when it has nothing of that kind. */
export function digestOf(blocks: Block[]): Digest | null {
  const text = (x: unknown): x is string => typeof x === 'string' && !!x.trim();
  const d: Digest = { summary: '', remember: [], points: [] };
  for (const b of blocks || []) {
    if (b?.type === 'summary' && text(b.text)) d.summary ||= b.text;
    else if (b?.type === 'remember') d.remember.push(...(b.items || []).filter(text));
    else if (b?.type === 'key_point' && text(b.text)) d.points.push({ title: b.title?.trim() || null, text: b.text });
  }
  return d.remember.length || d.points.length ? d : null;
}
