// Builds the practice question bank from lesson blocks.
import type { Block, Confidence, FigureBlock, Lesson, PastExamBlock } from '../types';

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
  confidence?: Confidence;
  /** past exam: the question's id in the exam ("ir-2025A-9") and where else it appeared; shown through lib/labels */
  examId?: string;
  alsoIn?: string[];
  /** a choice question whose answer nobody knows: the pick is not graded and no result is saved */
  ungraded?: boolean;
  /** a question of a mock exam: which exam of the lesson, and its place in it */
  exam?: number;
  examN?: number;
  /** the section that explains the answer; it may be in another lesson */
  sec?: string;
  /** the figure that belongs to the question */
  figure?: FigureBlock;
}

/** `answer` may be a 0-based index, the option text, or a letter (א/ב/ג/ד, a/b/c/d). */
export function answerIndex(options: string[] | null | undefined, answer: number | string | null | undefined): number {
  if (!options?.length || answer == null) return -1;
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

/** A past-exam choice question with no decided answer: open confidence, or no (valid) answer in the data. */
export function isUndecided(b: PastExamBlock): boolean {
  if (b.kind !== 'mcq' || !b.options?.length) return false;
  return b.confidence === 'open' || answerIndex(b.options, b.answer) < 0;
}
/** Model answer of an open past-exam question. Older data holds it in `answer` as a string. */
export function openAnswer(b: PastExamBlock): string {
  if (b.model_answer) return b.model_answer;
  return typeof b.answer === 'string' ? b.answer : '';
}

export function questionsOfBlock(b: Block, unitId: string, version: number): Question[] {
  const sec = 'sec' in b && typeof b.sec === 'string' && b.sec ? { sec: b.sec } : {};
  const base = { unitId, blockId: b.id, lessonVersion: version, ...sec };
  switch (b.type) {
    case 'mcq':
      return [{ ...base, qid: b.qid, kind: 'choice', source: 'mcq', stem: b.stem, options: b.options, correct: answerIndex(b.options, b.answer), explanation: b.explanation || undefined }];
    case 'past_exam': {
      const exam = { ...base, qid: b.qid, source: 'past_exam' as const, stem: b.stem, explanation: b.explanation || undefined, unofficial: !b.official_key, confidence: b.confidence, examId: b.qid, alsoIn: b.also_in || undefined };
      if (b.kind === 'mcq' && b.options?.length) {
        const ungraded = isUndecided(b);
        return [{ ...exam, kind: 'choice', options: b.options, correct: ungraded ? -1 : answerIndex(b.options, b.answer), ungraded }];
      }
      // open questions are self-graded, like `written`
      return [{ ...exam, kind: 'self', modelAnswer: openAnswer(b), mustInclude: b.must_include || undefined, limit: b.limit != null && b.limit !== '' ? String(b.limit) : undefined }];
    }
    case 'written':
      return [{ ...base, qid: b.qid, kind: 'self', source: 'written', stem: b.stem, modelAnswer: b.model_answer, mustInclude: b.must_include || undefined, limit: b.limit != null && b.limit !== '' ? String(b.limit) : undefined }];
    case 'quick_check':
      return (b.items || []).map((it, i) => ({ ...base, qid: `${b.id}#${i}`, kind: 'self' as const, source: 'quick_check' as const, stem: it.q, modelAnswer: it.a }));
    default:
      return [];
  }
}
const examKey = (b: Block): string | null => {
  const { exam, exam_n } = b as { exam?: unknown; exam_n?: unknown };
  return typeof exam === 'number' && typeof exam_n === 'number' ? `${exam}#${exam_n}` : null;
};
export function questionsOfLesson(l: Lesson): Question[] {
  const figures = new Map<string, FigureBlock>();
  for (const b of l.blocks || []) if (b.type === 'figure' && examKey(b)) figures.set(examKey(b)!, b);
  return (l.blocks || []).flatMap((b) => {
    // a mock exam that is read on its page (`exam` without `exam_n`): its questions need their choice and their passage around them
    if (b.type === 'written' && b.exam != null && b.exam_n == null) return [];
    const qs = questionsOfBlock(b, l.unit_id, l.version);
    const k = b.type === 'mcq' || b.type === 'written' ? examKey(b) : null;
    if (!k || (b.type !== 'mcq' && b.type !== 'written')) return qs;
    return qs.map((q) => ({ ...q, exam: b.exam!, examN: b.exam_n!, figure: figures.get(k) }));
  });
}
/** The mock exams of a lesson, each with its questions in order. */
export function mockExams(l: Lesson): { n: number; questions: Question[] }[] {
  const by = new Map<number, Question[]>();
  for (const q of questionsOfLesson(l)) if (q.exam != null) by.set(q.exam, [...(by.get(q.exam) || []), q]);
  return [...by.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, qs]) => ({ n, questions: qs.filter((q, i) => qs.findIndex((x) => x.qid === q.qid) === i).sort((a, b) => a.examN! - b.examN!) }));
}
/** Questions of a mock exam stay out of the mixed practice of a course, so the exam is not seen before it is taken. */
export const outsideMocks = (qs: Question[]) => qs.filter((q) => q.exam == null);
/** What a quick exam draws from: choice questions with a decided answer, each once, none from a mock exam. */
export function quickExamPool(lessons: Lesson[]): Question[] {
  const seen = new Set<string>();
  return outsideMocks(lessons.flatMap(questionsOfLesson)).filter((q) => {
    if (q.kind !== 'choice' || q.ungraded || (q.correct ?? -1) < 0) return false;
    // the options are part of it: "איזו טענה נכונה?" can open many questions
    const stem = 's:' + [q.stem, ...q.options!].join('|').replace(/\s+/g, ' ').trim();
    if (seen.has(q.qid) || seen.has(stem)) return false;
    seen.add(q.qid).add(stem);
    return true;
  });
}
/** A quick exam is offered only where a course has this many of them. */
export const MIN_QUICK = 10;
/** Open questions for practice, for a course without enough choice questions. */
export const openPool = (lessons: Lesson[]): Question[] => outsideMocks(lessons.flatMap(questionsOfLesson)).filter((q) => q.kind === 'self' && q.source !== 'quick_check');
export const SOURCE_LABEL: Record<Question['source'], string> = { mcq: 'שאלת תרגול', past_exam: 'ממבחן עבר', written: 'שאלה פתוחה', quick_check: 'בדיקה מהירה' };
