// Tiny history router with a configurable base path (BASE ends with '/').
import { signal } from '@preact/signals';
import { BASE } from '../config';

export interface Loc {
  path: string; // always starts with '/', never includes BASE
  query: URLSearchParams;
  hash: string; // without '#'
  key: string;
}

let counter = 0;
const newKey = () => `${Date.now().toString(36)}-${counter++}`;

/** An address that was cut in the middle of a letter ("%D7%") must not stop the app from starting. */
const decode = (s: string, f: (x: string) => string) => {
  try {
    return f(s);
  } catch {
    return s;
  }
};
function read(): Loc {
  let p = decode(location.pathname, decodeURI);
  const b = BASE.replace(/\/$/, '');
  if (b && (p === b || p.startsWith(b + '/'))) p = p.slice(b.length);
  if (!p.startsWith('/')) p = '/' + p;
  if (p.length > 1) p = p.replace(/\/+$/, '');
  if (p === '/index.html') p = '/';
  const key = (history.state && history.state.key) || 'initial';
  return { path: p, query: new URLSearchParams(location.search), hash: decode(location.hash.slice(1), decodeURIComponent), key };
}

if (!(history.state as { key?: string } | null)?.key) history.replaceState({ ...(history.state || {}), key: newKey(), depth: 0 }, '');
export const loc = signal<Loc>(read());
export const href = (to: string) => BASE.replace(/\/$/, '') + (to.startsWith('/') ? to : '/' + to);
/** Path + query + hash of the current location, for "return here after sign-in". */
export const currentFull = () => {
  const l = loc.value;
  const q = l.query.toString();
  return l.path + (q ? '?' + q : '') + (l.hash ? '#' + l.hash : '');
};

// ---- where each screen was scrolled to. Kept for the tab, so a reload does not forget it.
const SCROLLS = 'seder.scroll';
const scrolls = new Map<string, number>(
  (() => {
    try {
      const v = JSON.parse(sessionStorage.getItem(SCROLLS) || '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  })(),
);
function rememberScroll() {
  const k = loc.value.key;
  scrolls.delete(k);
  scrolls.set(k, window.scrollY);
  if (scrolls.size > 60) scrolls.delete(scrolls.keys().next().value!);
}
const storeScrolls = () => {
  rememberScroll();
  try {
    sessionStorage.setItem(SCROLLS, JSON.stringify([...scrolls]));
  } catch {
    /* only a convenience */
  }
};
window.addEventListener('pagehide', storeScrolls);
document.addEventListener('visibilitychange', () => document.hidden && storeScrolls()); // a phone may close the page without pagehide

let stopRestore = () => {};
/** Goes back to `y` as the content arrives, until it is reached or the reader moves the page. */
function restoreScroll(y: number) {
  stopRestore();
  const until = Date.now() + 4000;
  const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
  let settled = 0;
  const step = () => {
    window.scrollTo(0, y);
    // a moment longer after it was reached, because fonts and figures still move the page
    if (Math.abs(window.scrollY - y) < 2) settled++;
    if (settled > 6 || Date.now() > until) stopRestore();
  };
  const t = setInterval(step, 80);
  stopRestore = () => {
    clearInterval(t);
    events.forEach((e) => window.removeEventListener(e, stopRestore, true));
    stopRestore = () => {};
  };
  events.forEach((e) => window.addEventListener(e, stopRestore, { capture: true, passive: true }));
  step();
}
/** Before a reload that the app starts by itself: come back to this very place and not to the #anchor of the address. */
export function keepScrollForReload() {
  storeScrolls();
  if (location.hash && window.scrollY > 0) history.replaceState({ ...history.state, key: loc.value.key }, '', location.pathname + location.search);
}

// ---- moving between screens. Map (0) > line (1) > stop (2). Going in, the new screen opens out of the
// point that was tapped; going back, it closes into it. Browsers without view transitions just switch.
const levelOf = (p: string) => (p === '/' ? 0 : /^\/c\/[^/]+$/.test(p) ? 1 : /^\/c\/[^/]+\/u\/[^/]+$/.test(p) ? 2 : -1);
let tap: { x: number; y: number; at: number; el: Element | null } = { x: 0, y: 0, at: 0, el: null };
const origins = new Map<string, { x: number; y: number }>();
document.addEventListener(
  'click',
  (e) => {
    const el = e.target instanceof Element ? e.target.closest('a, button') : null;
    const dot = el?.querySelector('[data-stop]')?.getBoundingClientRect();
    tap = { x: dot ? dot.left + dot.width / 2 : e.clientX, y: dot ? dot.top + dot.height / 2 : e.clientY, at: Date.now(), el };
  },
  true,
);
const later = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let running = 0;

/** Switches the screen by calling `change`, with the matching movement when there is one. */
function move(from: string, to: string, change: () => void) {
  const a = levelOf(from);
  const b = levelOf(to);
  const doc = document as Document & { startViewTransition?: (cb: () => Promise<void>) => { finished: Promise<void>; ready: Promise<void> } };
  if (a < 0 || b < 0 || a === b || !doc.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  const root = document.documentElement;
  const deep = a < b ? to : from;
  if (a < b && Date.now() - tap.at < 600) origins.set(deep, { x: tap.x, y: tap.y });
  const o = origins.get(deep) || { x: innerWidth / 2, y: innerHeight / 2 };
  root.style.setProperty('--vx', `${o.x}px`);
  root.style.setProperty('--vy', `${o.y}px`);
  root.dataset.go = `${a < b ? 'in' : 'out'}-${Math.max(a, b)}`;
  // the roundel that was tapped travels to the head of the next screen
  const stop = a < b ? tap.el?.querySelector<HTMLElement>('[data-stop]') : null;
  if (stop) stop.style.viewTransitionName = 'stop';
  const mine = ++running;
  const t = doc.startViewTransition(async () => {
    if (stop) stop.style.viewTransitionName = '';
    change();
    await later(40); // rendering is paused here, so wait on a timer and not on a frame
  });
  t.ready.catch(() => {});
  t.finished
    .catch(() => {})
    .then(() => {
      if (mine === running) delete root.dataset.go;
    });
}

// how many in-app entries are below us, so "back" knows if it can pop; a reload keeps them
let depth = Number((history.state as { depth?: number } | null)?.depth) || 0;

export function navigate(to: string, opts: { replace?: boolean; keepScroll?: boolean } = {}) {
  stopRestore();
  rememberScroll();
  const state = { key: opts.replace ? loc.value.key : newKey(), depth: opts.replace ? depth : depth + 1 };
  if (opts.replace) history.replaceState(state, '', href(to));
  else if ((history.state as { sheet?: string } | null)?.sheet) {
    // a link inside an open sheet takes the place of the sheet, so back does not stop on it
    history.replaceState(state, '', href(to));
    depth++;
  } else {
    history.pushState(state, '', href(to));
    depth++;
  }
  const next = read();
  move(loc.value.path, next.path, () => {
    loc.value = next;
    if (!opts.keepScroll && !next.hash) window.scrollTo(0, 0);
  });
}

/** Back inside the app when there is history, otherwise go to the given parent. */
export function goBack(fallback: string) {
  if (depth > 0) history.back();
  else navigate(fallback, { replace: true });
}

window.addEventListener('popstate', (e) => {
  const st = e.state as { key?: string; depth?: number; sheet?: string } | null;
  if (st?.sheet) return; // sheet entries are handled by Sheet itself
  stopRestore();
  depth = st?.depth ?? 0;
  const next = read();
  if (next.path === loc.value.path && next.query.toString() === loc.value.query.toString() && next.hash === loc.value.hash) return;
  rememberScroll();
  const y = scrolls.get(next.key) ?? (next.hash ? null : 0);
  const change = () => {
    loc.value = next;
    if (y === 0) window.scrollTo(0, 0);
  };
  // a swipe back already has the browser's own movement
  if ((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition) change();
  else move(loc.value.path, next.path, change);
  if (y) restoreScroll(y);
});
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
// the page was reloaded while a sheet was open: the sheet is gone, so its history entry goes too
if ((history.state as { sheet?: string } | null)?.sheet) history.back();
// after a reload the page opens where it was
if (!loc.value.hash && (scrolls.get(loc.value.key) || 0) > 0 ) restoreScroll(scrolls.get(loc.value.key)!);

/** Intercepts plain left clicks on in-app links. */
export function onLinkClick(e: MouseEvent, to: string, replace = false) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  navigate(to, { replace });
}

/** Matches '/c/:slug/u/:unit' style patterns. */
export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/').filter(Boolean);
  const b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) out[a[i].slice(1)] = b[i];
    else if (a[i] !== b[i]) return null;
  }
  return out;
}
