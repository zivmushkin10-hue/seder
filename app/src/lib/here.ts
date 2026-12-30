// Where the reader stands on a line: the lesson they read last, or the next one once they marked it as studied.
import { lessonIndex, positions, statusOf, unitById, unitsByCourse } from '../state';
import type { Unit } from '../types';

export interface Here {
  unit: Unit;
  /** 0-based place on the line */
  index: number;
  count: number;
  /** the block to continue from, when the reader stopped in the middle of this unit */
  block: string | null;
  at: string;
}

export function hereOn(slug: string): Here | null {
  const list = unitsByCourse.value[slug] || [];
  const last = Object.values(positions.value)
    .filter((p) => unitById.value[p.unit_id]?.course_slug === slug)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  if (!last) return null;
  let i = list.findIndex((u) => u.id === last.unit_id);
  if (i < 0) return null;
  let block: string | null = last.block_id;
  // done with it: the train waits at the next stop that has a lesson
  if (statusOf(list[i].id) !== 'not_started') {
    const next = list.findIndex((u, j) => j > i && lessonIndex.value[u.id]);
    if (next > 0) {
      i = next;
      block = null;
    }
  }
  return { unit: list[i], index: i, count: list.length, block, at: last.updated_at };
}

/** The line that was read last, over all courses. */
export function hereNow(slugs: string[]): Here | null {
  return slugs.map(hereOn).reduce<Here | null>((best, h) => (h && (!best || h.at > best.at) ? h : best), null);
}

/** For someone who did not read anything yet: the first lesson of the course whose exam comes first. `slugs` in the order of the exams. */
export function firstLesson(slugs: string[]): Unit | null {
  for (const s of slugs) {
    const u = (unitsByCourse.value[s] || []).find((x) => x.kind !== 'mock' && lessonIndex.value[x.id]?.published);
    if (u) return u;
  }
  return null;
}

/** The next stop on the line that has a lesson. */
export function nextLesson(slug: string, unitId: string): Unit | null {
  const list = unitsByCourse.value[slug] || [];
  const i = list.findIndex((u) => u.id === unitId);
  return (i >= 0 && list.slice(i + 1).find((u) => lessonIndex.value[u.id])) || null;
}

/** Set by the button at the end of a lesson: the line then opens on the next stop, even on the first visit. */
export const justFinished = { current: false };
