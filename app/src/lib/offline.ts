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
  let db: IDBDatabase | undefined;
  try {
    db = await open();
    const t = db.transaction(STORE, mode);
    return await new Promise<T>((res, rej) => {
      const rq = run(t.objectStore(STORE));
      t.oncomplete = () => res(rq.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  } catch {
    return undefined; // private mode / quota: offline reading is simply unavailable
  } finally {
    db?.close();
  }
}
// a lesson that arrives after signing out must not be written back
let closed = false;
export const openLessons = () => void (closed = false);
export const saveLesson = async (l: Lesson) => (closed ? undefined : tx('readwrite', (s) => s.put(l)));
export const dropLesson = (unitId: string) => tx('readwrite', (s) => s.delete(unitId));
export const loadLesson = (unitId: string) => tx<Lesson | undefined>('readonly', (s) => s.get(unitId));
export const clearLessons = () => ((closed = true), tx('readwrite', (s) => s.clear()));
