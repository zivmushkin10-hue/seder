// New versions of the site. A new version is fetched in the background and waits; it takes over when nothing can be
// lost: right after opening, when the student agrees, or while the app is in the background. Also the way out for a
// page that asks for a file of an old version that is no longer on the server.
import { registerSW } from 'virtual:pwa-register';
import { keepScrollForReload } from './router';

const CHECK_EVERY = 30 * 60_000;
const START = 8000;
const RECOVERED = 'seder.recovered';
const APPLIED = 'seder.applied';

const later = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** true when it did not happen in the last minute; remembers this time */
function oncePerMinute(key: string): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem(key) || 0) < 60_000) return false;
    sessionStorage.setItem(key, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

let touched = false;
for (const e of ['pointerdown', 'keydown'] as const) window.addEventListener(e, () => (touched = true), { once: true, capture: true });

/** Is there anything on the screen that a reload would throw away? */
function busyScreen(): boolean {
  if (document.documentElement.classList.contains('sheet-open')) return true;
  if (/\/(?:exam|practice|cards|admin)(?:\/|$)|\/summaries\/new/.test(location.pathname)) return true;
  const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('textarea:not([data-saved]), input:not([type=checkbox]):not([type=radio]):not([type=search])');
  return [...fields].some((f) => f.value !== '' && !f.hidden);
}

export function startUpdates(on: { ready: (apply: () => void) => void; offline: () => void }) {
  let waiting = false;
  let checked = Date.now();
  let reg: ServiceWorkerRegistration | undefined;
  const update = registerSW({
    onNeedRefresh() {
      waiting = true;
      if (performance.now() < START && !touched && !document.hidden && !busyScreen() && oncePerMinute(APPLIED)) {
        apply();
        void later(5000).then(() => on.ready(apply)); // still here: it did not take over
      } else on.ready(apply);
    },
    onOfflineReady: on.offline,
    onRegisteredSW(_url, r) {
      reg = r;
    },
  });
  const apply = () => {
    keepScrollForReload();
    void update(true);
  };
  // the browser looks for a new version only when a page is loaded, and an installed app can stay open for days
  const check = () => {
    if (!reg || waiting || !navigator.onLine || Date.now() - checked < CHECK_EVERY) return;
    checked = Date.now();
    reg.update().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
    else if (waiting && !busyScreen()) apply();
  });
  setInterval(check, 5 * 60_000);
}

/** The error of a part of the site that could not be fetched (React-style lazy screens). */
export const isMissingPart = (e: unknown) => /dynamically imported module|importing a module script|module script failed|unable to preload css|loading chunk/i.test(String((e as Error)?.message || e));

/** Loads the current version. The second time in a minute (or on request) also drops the stored copy of the site. */
export async function recover(): Promise<void> {
  const first = oncePerMinute(RECOVERED);
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg && navigator.onLine) {
      if (first) {
        await Promise.race([reg.update(), later(6000)]).catch(() => {});
        const sw = reg.installing || reg.waiting;
        if (sw) {
          for (let i = 0; i < 60 && sw.state === 'installing'; i++) await later(250);
          const taken = new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
          sw.postMessage({ type: 'SKIP_WAITING' });
          await Promise.race([taken, later(3000)]);
        }
      } else {
        await reg.unregister();
        for (const k of await caches.keys()) if (k.includes('precache')) await caches.delete(k);
      }
    }
  } catch {
    /* a plain reload is what is left */
  }
  location.reload();
}
/** Recovers without asking, at most once a minute. */
export function recoverOnce(): boolean {
  try {
    if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem(RECOVERED) || 0) < 60_000) return false;
  } catch {
    return false;
  }
  void recover();
  return true;
}
