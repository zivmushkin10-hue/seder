import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { SITE_NAME } from '../config';
import { SEARCH_TEXT } from '../copy';
import { goBack, loc } from '../lib/router';
import { applyTheme, dismissToast, fromCache, isAdmin, online, pendingProgress, toasts } from '../state';
import { Link } from './basics';
import { Icon } from './icons';

const TABS: { to: string; label: string; match: (p: string) => boolean }[] = [
  { to: '/', label: 'מפה', match: (p) => p === '/' || p === '/join' || p.startsWith('/courses') || p.startsWith('/c/') || p.startsWith('/exam/') },
  { to: '/progress', label: 'מעקב', match: (p) => p.startsWith('/progress') },
  { to: '/summaries', label: 'סיכומים', match: (p) => p.startsWith('/summaries') },
  { to: '/exams', label: 'מבחנים', match: (p) => p.startsWith('/exams') },
  { to: '/contacts', label: 'פרטים', match: (p) => p === '/contacts' },
];

export function Nav() {
  const p = loc.value.path;
  return (
    <>
      <nav class="rail" aria-label="ניווט ראשי">
        <Link to="/" class="rail-brand">
          {SITE_NAME}
        </Link>
        {TABS.map((t) => (
          <Link to={t.to} class={'rail-link' + (t.match(p) ? ' is-on' : '')} aria-current={t.match(p) ? 'page' : undefined}>
            {t.label}
          </Link>
        ))}
        <div class="rail-gap" />
        <Link to="/search" class={'rail-search' + (p === '/search' ? ' is-on' : '')} aria-current={p === '/search' ? 'page' : undefined}>
          <Icon name="search" size={18} /> {SEARCH_TEXT.placeholder}
        </Link>
        <Link to="/help" class={'rail-link' + (p === '/help' ? ' is-on' : '')} aria-current={p === '/help' ? 'page' : undefined}>
          עזרה
        </Link>
        {isAdmin.value && (
          <Link to="/admin" class={'rail-link' + (p.startsWith('/admin') ? ' is-on' : '')}>
            ניהול
          </Link>
        )}
        <Link to="/me" class={'rail-link' + (p === '/me' ? ' is-on' : '')}>
          פרופיל
        </Link>
      </nav>
      <nav class="tabbar" aria-label="ניווט ראשי">
        {TABS.map((t) => (
          <Link to={t.to} class={'tab' + (t.match(p) ? ' is-on' : '')} aria-current={t.match(p) ? 'page' : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>
    </>
  );
}

/** Opens the search from the top bar of a screen. */
export const SearchButton = () => (
  <Link to="/search" class="iconbtn top-search" aria-label="חיפוש באתר">
    <Icon name="search" />
  </Link>
);

function StatusBar() {
  const waiting = Object.keys(pendingProgress.value).length;
  if (online.value && !fromCache.value) return null;
  return (
    <div class="offbar" role="status">
      <Icon name="offline" size={18} />
      <span>
        {online.value ? 'מוצג מידע שמור. מתחבר לשרת…' : 'אין חיבור. אפשר לקרוא שיעורים שכבר נפתחו במכשיר הזה.'}
        {waiting > 0 && ` ${waiting === 1 ? 'שינוי אחד ממתין' : waiting + ' שינויים ממתינים'} לסנכרון.`}
      </span>
    </div>
  );
}

/**
 * One screen. `back` = path of the parent screen: shows the back button (inner screens).
 * `backLabel`: the bar names the place that back leads to, and the screen shows its own title below it.
 * `inner` hides the tab bar on phones so the screen can own the bottom edge.
 */
export function Page({ title, back, actions, children, wide, inner, footer, docTitle, accent, backLabel, home }: { title: ComponentChildren; back?: string; actions?: ComponentChildren; children: ComponentChildren; wide?: boolean; inner?: boolean; footer?: ComponentChildren; docTitle?: string; accent?: string; backLabel?: string; home?: boolean }) {
  useEffect(() => {
    document.title = (docTitle || (typeof title === 'string' ? title : '')) ? `${docTitle || title} · ${SITE_NAME}` : SITE_NAME;
  }, [docTitle, title]);
  useEffect(() => {
    document.documentElement.classList.toggle('is-inner', !!inner);
    return () => document.documentElement.classList.remove('is-inner');
  }, [inner]);
  // the phone's own status bar takes the colour of the line that is open
  useEffect(() => {
    if (!accent) return;
    const c = getComputedStyle(document.documentElement).getPropertyValue(accent.replace(/^var\(--c-(.*)\)$/, '--b-$1')).trim();
    if (c) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c);
    // the installed app draws under the phone's white clock and battery: that strip takes the line's colour
    if (c) document.documentElement.style.setProperty('--strip', c);
    return () => {
      document.documentElement.style.removeProperty('--strip');
      applyTheme();
    };
  }, [accent]);
  return (
    <div class={'screen' + (footer ? ' has-foot' : '') + (accent ? ' is-line' : '') + (back != null ? ' is-sub' : '') + (home ? ' is-home' : '')} style={accent ? { '--accent': accent, '--block': accent.replace('--c-', '--b-') } : undefined}>
      <header class="top">
        {back != null && backLabel ? (
          <button class="top-back" onClick={() => goBack(back)}>
            <Icon name="back" />
            <span>{backLabel}</span>
          </button>
        ) : back != null ? (
          <button class="iconbtn" onClick={() => goBack(back)} aria-label="חזרה">
            <Icon name="back" />
          </button>
        ) : null}
        <h1 class={backLabel ? 'sr-only' : 'top-title'}>{title}</h1>
        <div class="top-actions">{actions}</div>
      </header>
      <StatusBar />
      <main id="main" tabIndex={-1} class={'page' + (wide ? ' page-wide' : '')}>
        {children}
      </main>
      {footer && <div class="foot">{footer}</div>}
    </div>
  );
}

export function Toasts() {
  return (
    <div class="toasts" aria-live="polite" aria-atomic="false">
      {toasts.value.map((t) => (
        <div class={`toast toast-${t.kind}`} key={t.id} role={t.kind === 'error' ? 'alert' : 'status'}>
          <span>{t.text}</span>
          {t.action && (
            <button
              class="toast-act"
              onClick={() => {
                t.action!.run();
                dismissToast(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button class="toast-x" aria-label="סגירת ההודעה" onClick={() => dismissToast(t.id)}>
            <Icon name="x" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
