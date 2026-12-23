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
let depth = 0; // how many in-app entries are below us, so "back" knows if it can pop

export function navigate(to: string, opts: { replace?: boolean; keepScroll?: boolean } = {}) {
  scrolls.set(loc.value.key, window.scrollY);
  const state = { key: opts.replace ? loc.value.key : newKey(), depth: opts.replace ? depth : depth + 1 };
  if (opts.replace) history.replaceState(state, '', href(to));
  else {
    history.pushState(state, '', href(to));
    depth++;
  }
  loc.value = read();
  if (!opts.keepScroll && !loc.value.hash) window.scrollTo(0, 0);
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
  loc.value = next;
  const y = scrolls.get(next.key);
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
