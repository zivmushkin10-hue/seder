import { courses, examEvents } from '../state';
import type { Course, ExamEvent } from '../types';
import { daysUntil } from './dates';

export interface ExamRow {
  course: Course;
  date: string;
  days: number;
  time: string | null;
  note: string | null;
  kind: 'exam_a' | 'exam_b';
}
/** מועד א / ב per course. exam_events rows win over courses.exam_a/exam_b (they carry the time). */
export function examRows(kind: 'exam_a' | 'exam_b'): ExamRow[] {
  const out: ExamRow[] = [];
  for (const c of courses.value) {
    const ev = examEvents.value.find((e) => e.course_slug === c.slug && e.kind === kind);
    const date = ev?.date || (kind === 'exam_a' ? c.exam_a : c.exam_b);
    if (!date) continue;
    out.push({ course: c, date, days: daysUntil(date), time: ev?.time_text || null, note: ev?.note || null, kind });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
export const nextExam = (): ExamRow | null => [...examRows('exam_a'), ...examRows('exam_b')].filter((r) => r.days >= 0).sort((a, b) => a.date.localeCompare(b.date))[0] || null;
/** The exam of a course that comes next, on either date. */
export const nextExamOf = (slug: string): ExamRow | null => [...examRows('exam_a'), ...examRows('exam_b')].find((r) => r.course.slug === slug && r.days >= 0) || null;
/** The last two weeks before an exam, when going over the course comes first. */
export const REVIEW_DAYS = 14;
export const examIsNear = (r: ExamRow | null) => !!r && r.days >= 0 && r.days <= REVIEW_DAYS;
export const otherEvents = (): ExamEvent[] => examEvents.value.filter((e) => e.kind === 'reinforcement' || e.kind === 'other').sort((a, b) => a.date.localeCompare(b.date));
/** Homework to hand in and quizzes that are still ahead, the nearest first. */
export const dueEvents = (): ExamEvent[] =>
  examEvents.value.filter((e) => (e.kind === 'assignment' || e.kind === 'quiz') && daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
export const EVENT_KIND_LABEL: Record<ExamEvent['kind'], string> = { exam_a: 'מועד א', exam_b: 'מועד ב', reinforcement: 'תגבור', assignment: 'הגשה', quiz: 'בוחן', other: 'אירוע' };
