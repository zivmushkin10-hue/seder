// Reading lessons, with the copies saved on this device. A copy is used without asking the server again when the
// list of lessons, read a moment ago, says that the lesson did not change; otherwise the server comes first.
import { api } from '../api';
import { lessonIndex, loadedAt } from '../state';
import { ApiError, type Lesson } from '../types';
import { dropLesson, loadLesson, saveLesson } from './offline';

const LIST_FRESH_FOR = 5 * 60_000;
/** With a copy at hand, a slow connection is not waited for longer than this. */
const PATIENCE = 6000;

const listIsFresh = () => Date.now() - loadedAt.peek() < LIST_FRESH_FOR;
const isCurrent = (l: Lesson | undefined): l is Lesson => !!l && listIsFresh() && lessonIndex.peek()[l.unit_id]?.updated_at === l.updated_at;
const patient = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new ApiError('network')), ms))]);

export async function fetchLesson(unitId: string): Promise<{ lesson: Lesson | null; saved: boolean }> {
  const copy = await loadLesson(unitId);
  if (isCurrent(copy)) return { lesson: copy, saved: false };
  if (!navigator.onLine) {
    if (copy) return { lesson: copy, saved: true };
    throw new ApiError('network');
  }
  try {
    const asked = api.getLesson(unitId).then((l) => {
      void (l ? saveLesson(l) : dropLesson(unitId)); // null: it is not published any more
      return l;
    });
    asked.catch(() => {});
    return { lesson: await (copy ? patient(asked, PATIENCE) : asked), saved: false };
  } catch (e) {
    if (copy) return { lesson: copy, saved: true };
    throw e;
  }
}

/** The lessons of several units. `saved`: there was no answer, so these are only the ones kept on this device. */
export async function fetchLessonSet(unitIds: string[]): Promise<{ lessons: Lesson[]; saved: boolean }> {
  // units without a lesson are not asked about, once the list is known
  const ids = listIsFresh() ? unitIds.filter((id) => lessonIndex.peek()[id]) : unitIds;
  const copies = (await Promise.all(ids.map(loadLesson))).filter((l): l is Lesson => !!l);
  const current = copies.filter(isCurrent);
  const missing = ids.filter((id) => !current.some((l) => l.unit_id === id));
  if (!missing.length) return { lessons: current, saved: false };
  try {
    if (!navigator.onLine) throw new ApiError('network');
    const fetched = await api.listLessons(missing);
    fetched.forEach((l) => void saveLesson(l));
    return { lessons: [...current, ...fetched], saved: false };
  } catch (e) {
    if (copies.length) return { lessons: copies, saved: true };
    throw e;
  }
}
export const fetchLessons = async (unitIds: string[]): Promise<Lesson[]> => (await fetchLessonSet(unitIds)).lessons;
