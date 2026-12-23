// Builds the practice question bank from lesson blocks.
import type { Block, Lesson } from '../types';

export type QKind = 'choice' | 'self';
export interface Question {
  qid: string;
  unitId: string;
  blockId: string;
  lessonVersion: number;
  kind: QKind;
  source: 'mcq' | 'past_exam' | 'written' | 'quick_check';
  stem: string;
  options?: string[];
  correct?: number; // index into options
  explanation?: string;
  modelAnswer?: string;
  mustInclude?: string[];
  limit?: string;
  unofficial?: boolean; // past exam without an official key
  confidence?: 'high' | 'disputed' | 'open';
  alsoIn?: string[];
}

/** `answer` may be a 0-based index, the option text, or a letter (א/ב/ג/ד, a/b/c/d). */
export function answerIndex(options: string[] | undefined, answer: number | string): number {
  if (!options?.length) return -1;
  if (typeof answer === 'number') return answer >= 0 && answer < options.length ? answer : -1;
  const a = String(answer).trim();
  const byText = options.findIndex((o) => o.trim() === a);
  if (byText >= 0) return byText;
  if (/^\d+$/.test(a)) return Number(a) < options.length ? Number(a) : -1;
  const heb = 'אבגדהוזח'.indexOf(a);
  if (a.length === 1 && heb >= 0 && heb < options.length) return heb;
  const lat = 'abcdefgh'.indexOf(a.toLowerCase());
  if (a.length === 1 && lat >= 0 && lat < options.length) return lat;
  return -1;
}

export function questionsOfBlock(b: Block, unitId: string, version: number): Question[] {
  const base = { unitId, blockId: b.id, lessonVersion: version };
  switch (b.type) {
    case 'mcq':
      return [{ ...base, qid: b.qid, kind: 'choice', source: 'mcq', stem: b.stem, options: b.options, correct: answerIndex(b.options, b.answer), explanation: b.explanation }];
    case 'past_exam':
      if (b.kind === 'mcq' && b.options?.length)
        return [{ ...base, qid: b.qid, kind: 'choice', source: 'past_exam', stem: b.stem, options: b.options, correct: answerIndex(b.options, b.answer), explanation: b.explanation, unofficial: !b.official_key, confidence: b.confidence, alsoIn: b.also_in }];
      return [{ ...base, qid: b.qid, kind: 'self', source: 'past_exam', stem: b.stem, modelAnswer: String(b.answer ?? ''), explanation: b.explanation, unofficial: !b.official_key, confidence: b.confidence, alsoIn: b.also_in }];
    case 'written':
      return [{ ...base, qid: b.qid, kind: 'self', source: 'written', stem: b.stem, modelAnswer: b.model_answer, mustInclude: b.must_include, limit: b.limit != null ? String(b.limit) : undefined }];
    case 'quick_check':
      return (b.items || []).map((it, i) => ({ ...base, qid: `${b.id}#${i}`, kind: 'self' as const, source: 'quick_check' as const, stem: it.q, modelAnswer: it.a }));
    default:
      return [];
  }
}
export function questionsOfLesson(l: Lesson): Question[] {
  return (l.blocks || []).flatMap((b) => questionsOfBlock(b, l.unit_id, l.version));
}
export const SOURCE_LABEL: Record<Question['source'], string> = { mcq: 'שאלת תרגול', past_exam: 'ממבחן עבר', written: 'שאלה פתוחה', quick_check: 'בדיקה מהירה' };
