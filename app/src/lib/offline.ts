// Lessons that were opened once are kept in IndexedDB so they can be read offline.
// Cleared on sign-out. Nothing is stored before sign-in.
import type { Lesson } from '../types';

const DB = 'seder';
const STORE = 'lessons';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'unit_id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const db = await open();
    return await new Promise<T>((res, rej) => {
      const t = db.transaction(STORE, mode);
      const rq = run(t.objectStore(STORE));
      t.oncomplete = () => res(rq.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  } catch {
    return undefined; // private mode / quota: offline reading is simply unavailable
  }
}
export const saveLesson = (l: Lesson) => tx('readwrite', (s) => s.put(l));
export const loadLesson = (unitId: string) => tx<Lesson | undefined>('readonly', (s) => s.get(unitId));
export const savedLessonIds = async () => ((await tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys())) || []) as string[];
export const clearLessons = () => tx('readwrite', (s) => s.clear());
