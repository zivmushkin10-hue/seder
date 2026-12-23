import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { SITE_NAME } from '../config';
import { goBack, loc } from '../lib/router';
import { dismissToast, fromCache, isAdmin, online, pendingProgress, toasts } from '../state';
import { Link } from './basics';
import { Icon, type IconName } from './icons';

const TABS: { to: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { to: '/', label: 'בית', icon: 'home', match: (p) => p === '/' },
  { to: '/courses', label: 'קורסים', icon: 'book', match: (p) => p.startsWith('/courses') || p.startsWith('/c/') || p.startsWith('/exam/') },
  { to: '/progress', label: 'המעקב שלי', icon: 'track', match: (p) => p.startsWith('/progress') },
  { to: '/summaries', label: 'סיכומים', icon: 'notes', match: (p) => p.startsWith('/summaries') },
  { to: '/exams', label: 'מבחנים', icon: 'calendar', match: (p) => p.startsWith('/exams') },
];

export function Nav() {
  const p = loc.value.path;
  return (
    <>
      <nav class="rail" aria-label="ניווט ראשי">
        <Link to="/" class="rail-brand">
          {SITE_NAME}
        </Link>
        <Link to="/search" class={'rail-link rail-search' + (p === '/search' ? ' is-on' : '')} aria-current={p === '/search' ? 'page' : undefined}>
          <Icon name="search" /> חיפוש
        </Link>
        {TABS.map((t) => (
          <Link to={t.to} class={'rail-link' + (t.match(p) ? ' is-on' : '')} aria-current={t.match(p) ? 'page' : undefined}>
            <Icon name={t.icon} /> {t.label}
          </Link>
        ))}
        <div class="rail-gap" />
        <Link to="/help" class={'rail-link' + (p === '/help' ? ' is-on' : '')} aria-current={p === '/help' ? 'page' : undefined}>
          <Icon name="help" /> איך משתמשים
        </Link>
        {isAdmin.value && (
          <Link to="/admin" class={'rail-link' + (p.startsWith('/admin') ? ' is-on' : '')}>
            <Icon name="shield" /> ניהול
          </Link>
        )}
        <Link to="/me" class={'rail-link' + (p === '/me' ? ' is-on' : '')}>
          <Icon name="user" /> הפרופיל שלי
        </Link>
      </nav>
      <nav class="tabbar" aria-label="ניווט ראשי">
        {TABS.map((t) => (
          <Link to={t.to} class={'tab' + (t.match(p) ? ' is-on' : '')} aria-current={t.match(p) ? 'page' : undefined}>
            <Icon name={t.icon} size={22} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

/** Opens the search from the top bar of a screen. */
export const SearchButton = () => (
  <Link to="/search" class="iconbtn" aria-label="חיפוש באתר">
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
 * `inner` hides the tab bar on phones so the screen can own the bottom edge.
 */
export function Page({ title, back, actions, children, wide, inner, footer, docTitle, accent }: { title: ComponentChildren; back?: string; actions?: ComponentChildren; children: ComponentChildren; wide?: boolean; inner?: boolean; footer?: ComponentChildren; docTitle?: string; accent?: string }) {
  useEffect(() => {
    document.title = (docTitle || (typeof title === 'string' ? title : '')) ? `${docTitle || title} · ${SITE_NAME}` : SITE_NAME;
  }, [docTitle, title]);
  useEffect(() => {
    document.documentElement.classList.toggle('is-inner', !!inner);
    return () => document.documentElement.classList.remove('is-inner');
  }, [inner]);
  return (
    <div class={'screen' + (footer ? ' has-foot' : '')} style={accent ? { '--accent': accent } : undefined}>
      <header class="top">
        {back != null ? (
          <button class="iconbtn" onClick={() => goBack(back)} aria-label="חזרה">
            <Icon name="back" />
          </button>
        ) : (
          <span class="top-brand-dot" aria-hidden="true" />
        )}
        <h1 class="top-title">{title}</h1>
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
