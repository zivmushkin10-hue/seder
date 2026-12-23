// Reading lessons with a fallback to the copies saved on this device.
import { api } from '../api';
import { ApiError, type Lesson } from '../types';
import { loadLesson, saveLesson } from './offline';

/** Network first; falls back to the copy saved in this device when offline or failing. */
export async function fetchLesson(unitId: string): Promise<{ lesson: Lesson | null; saved: boolean }> {
  if (!navigator.onLine) {
    const c = await loadLesson(unitId);
    if (c) return { lesson: c, saved: true };
    throw new ApiError('network');
  }
  try {
    const l = await api.getLesson(unitId);
    if (l) void saveLesson(l);
    return { lesson: l, saved: false };
  } catch (e) {
    const c = await loadLesson(unitId);
    if (c) return { lesson: c, saved: true };
    throw e;
  }
}
/** The lessons of several units. Without a connection: those that were opened on this device. */
export async function fetchLessons(unitIds: string[]): Promise<Lesson[]> {
  try {
    if (!navigator.onLine) throw new ApiError('network');
    return await api.listLessons(unitIds);
  } catch (e) {
    const saved = (await Promise.all(unitIds.map((id) => loadLesson(id)))).filter((l): l is Lesson => !!l);
    if (saved.length) return saved;
    throw e;
  }
}
