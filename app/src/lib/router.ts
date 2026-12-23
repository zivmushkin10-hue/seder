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

function read(): Loc {
  let p = decodeURI(location.pathname);
  const b = BASE.replace(/\/$/, '');
  if (b && p.startsWith(b)) p = p.slice(b.length);
  if (!p.startsWith('/')) p = '/' + p;
  if (p.length > 1) p = p.replace(/\/+$/, '');
  if (p === '/index.html') p = '/';
  const key = (history.state && history.state.key) || 'initial';
  return { path: p, query: new URLSearchParams(location.search), hash: decodeURIComponent(location.hash.slice(1)), key };
}

export const loc = signal<Loc>(read());
export const href = (to: string) => BASE.replace(/\/$/, '') + (to.startsWith('/') ? to : '/' + to);
/** Path + query + hash of the current location, for "return here after sign-in". */
export const currentFull = () => {
  const l = loc.value;
  const q = l.query.toString();
  return l.path + (q ? '?' + q : '') + (l.hash ? '#' + l.hash : '');
};

const scrolls = new Map<string, number>();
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

let depth = 0; // how many in-app entries are below us, so "back" knows if it can pop

export function navigate(to: string, opts: { replace?: boolean; keepScroll?: boolean } = {}) {
  scrolls.set(loc.value.key, window.scrollY);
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
  depth = st?.depth ?? 0;
  const next = read();
  if (next.path === loc.value.path && next.query.toString() === loc.value.query.toString() && next.hash === loc.value.hash) return;
  const y = scrolls.get(next.key);
  const change = () => {
    loc.value = next;
  };
  // a swipe back already has the browser's own movement
  if ((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition) change();
  else move(loc.value.path, next.path, change);
  if (y != null) for (const t of [0, 60, 250, 600]) setTimeout(() => window.scrollTo(0, y), t);
});
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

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
