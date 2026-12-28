import '@fontsource/ibm-plex-sans-hebrew/hebrew-400.css';
import '@fontsource/ibm-plex-sans-hebrew/latin-400.css';
import '@fontsource/ibm-plex-sans-hebrew/hebrew-500.css';
import '@fontsource/ibm-plex-sans-hebrew/latin-500.css';
import '@fontsource/ibm-plex-sans-hebrew/hebrew-700.css';
import '@fontsource/ibm-plex-sans-hebrew/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';
import './styles/lesson.css';
import './styles/map.css';

import { render, type ComponentChildren } from 'preact';
import { lazy, Suspense } from 'preact/compat';
import { useEffect, useErrorBoundary, useRef } from 'preact/hooks';
import { api } from './api';
import { IS_MOCK, SITE_NAME } from './config';
import { ERROR_TEXT } from './copy';
import './lib/install';
import { loc, match } from './lib/router';
import { isMissingPart, recover, recoverOnce, startUpdates } from './lib/update';
import { applyTheme, boot, bootError, courses, isAdmin, loadAll, session, sessionEnded, signOutEverywhere, toast } from './state';
import { Auth } from './screens/Auth';
import { Contacts } from './screens/Contacts';
import { Course } from './screens/Course';
import { Courses } from './screens/Courses';
import { Exams } from './screens/Exams';
import { Help } from './screens/Help';
import { Home } from './screens/Home';
import { Today } from './screens/Today';
import { News } from './screens/News';
import { Profile } from './screens/Profile';
import { Progress } from './screens/Progress';
import { Search } from './screens/Search';
import { Summaries, SummaryUpload } from './screens/Summaries';
import { Viewer } from './screens/Viewer';
import { Empty, ErrorBox, Link, Loading } from './ui/basics';
import { Nav, Page, Toasts } from './ui/Shell';

const Admin = lazy(() => import('./screens/Admin'));
// the reader and the practice flow carry markdown-it + DOMPurify, so they load on first use
const Lesson = lazy(() => import('./screens/Lesson').then((m) => ({ default: m.Lesson })));
// fetched ahead, so that opening a lesson moves straight from its stop to its head
const ahead = () => void import('./screens/Lesson').catch(() => {});
setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(ahead) : ahead()), 2500);
const Practice = lazy(() => import('./screens/Practice').then((m) => ({ default: m.Practice })));
const MockExam = lazy(() => import('./screens/Exam').then((m) => ({ default: m.MockExam })));
const QuickExam = lazy(() => import('./screens/Exam').then((m) => ({ default: m.QuickExam })));
const Cards = lazy(() => import('./screens/Cards').then((m) => ({ default: m.Cards })));
const Review = lazy(() => import('./screens/Review').then((m) => ({ default: m.Review })));
const wait = (back: string) => (
  <Page title="טוען…" back={back} inner>
    <Loading />
  </Page>
);

/** Per-course accent colours come from the courses table; only plain hex values are accepted. */
function CourseColors() {
  const hex = (v: string | null) => (v && /^#[0-9a-f]{3,8}$/i.test(v) ? v : null);
  const light = courses.value.map((c) => (hex(c.accent_light) ? `--c-${c.slug}:${hex(c.accent_light)};` : '')).join('');
  const dark = courses.value.map((c) => (hex(c.accent_dark) ? `--c-${c.slug}:${hex(c.accent_dark)};` : '')).join('');
  const block = courses.value.map((c) => (hex(c.accent_light) ? `--b-${c.slug}:${hex(c.accent_light)};` : '')).join('');
  const css = `:root{${light}${block}}:root[data-theme="dark"]{${dark}}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${dark}}}`;
  return <style>{css}</style>;
}

function Routes() {
  const p = loc.value.path;
  let m: Record<string, string> | null;
  if (p === '/' || p === '/join') return <Home />;
  if (p === '/courses') return <Courses />;
  if ((m = match('/c/:slug', p))) return <Course slug={m.slug} key={m.slug} />;
  if ((m = match('/c/:slug/practice', p)))
    return (
      <Suspense fallback={wait(`/c/${m.slug}`)}>
        <Practice slug={m.slug} key={p} />
      </Suspense>
    );
  if ((m = match('/c/:slug/exam', p)))
    return (
      <Suspense fallback={wait(`/c/${m.slug}?tab=practice`)}>
        <QuickExam slug={m.slug} key={p} />
      </Suspense>
    );
  if ((m = match('/c/:slug/cards', p)))
    return (
      <Suspense fallback={wait(`/c/${m.slug}?tab=practice`)}>
        <Cards slug={m.slug} key={p} />
      </Suspense>
    );
  if ((m = match('/c/:slug/review', p)))
    return (
      <Suspense fallback={wait(`/c/${m.slug}`)}>
        <Review slug={m.slug} key={p} />
      </Suspense>
    );
  if ((m = match('/exam/:unit/:n', p)) && Number(m.n) > 0)
    return (
      <Suspense fallback={wait('/courses')}>
        <MockExam unitId={m.unit} n={Number(m.n)} key={p} />
      </Suspense>
    );
  if ((m = match('/c/:slug/u/:unit', p)))
    return (
      <Suspense fallback={wait(`/c/${m.slug}`)}>
        <Lesson slug={m.slug} unitId={m.unit} key={m.unit} />
      </Suspense>
    );
  if ((m = match('/c/:slug/u/:unit/practice', p)))
    return (
      <Suspense fallback={wait(`/c/${m.slug}`)}>
        <Practice slug={m.slug} unitId={m.unit} key={p} />
      </Suspense>
    );
  if ((m = match('/file/:kind/:id', p))) return <Viewer kind={m.kind} id={m.id} key={p} />;
  if (p === '/progress') return <Progress />;
  if (p === '/summaries') return <Summaries />;
  if (p === '/summaries/new') return <SummaryUpload />;
  if (p === '/exams') return <Exams />;
  if (p === '/contacts') return <Contacts />;
  if (p === '/today') return <Today />;
  if (p === '/search') return <Search />;
  if (p === '/news') return <News />;
  if (p === '/help') return <Help />;
  if (p === '/me') return <Profile />;
  if (p === '/admin' || (m = match('/admin/:tab', p))) {
    if (!isAdmin.value)
      return (
        <Page title="ניהול" back="/">
          <Empty icon="lock" title="האזור הזה פתוח רק למנהל האתר" action={<Link to="/" class="btn">לעמוד הבית</Link>} />
        </Page>
      );
    return (
      <Suspense fallback={<Page title="ניהול" back="/me"><Loading /></Page>}>
        <Admin tab={m?.tab} />
      </Suspense>
    );
  }
  return (
    <Page title="העמוד לא נמצא" back="/">
      <Empty title="אין עמוד בכתובת הזאת" action={<Link to="/" class="btn btn-primary">לעמוד הבית</Link>}>
        ייתכן שהקישור ישן או שנפלה בו טעות.
      </Empty>
    </Page>
  );
}

function Splash({ children }: { children?: ComponentChildren }) {
  return (
    <div class="splash" role="status">
      <span class="auth-logo" aria-hidden="true">
        {SITE_NAME}
      </span>
      {children || <span class="sr-only">טוען…</span>}
    </div>
  );
}

/** A screen that breaks, or whose code is gone from the server, must not leave an empty page. */
function Guard({ children }: { children: ComponentChildren }) {
  const path = loc.value.path;
  const brokeAt = useRef('');
  const [error, reset] = useErrorBoundary((e) => {
    console.error(e);
    brokeAt.current = path;
    if (isMissingPart(e)) recoverOnce();
  });
  // leaving the broken screen brings the app back
  useEffect(() => {
    if (error && brokeAt.current !== path) reset();
  }, [path, error]);
  if (!error) return <>{children}</>;
  const text = !isMissingPart(error) ? ERROR_TEXT.unknown : navigator.onLine ? ERROR_TEXT.old_version : ERROR_TEXT.network;
  return (
    <Page title={SITE_NAME} back="/">
      <ErrorBox text={text} onRetry={() => void recover()} />
    </Page>
  );
}

async function onSignedIn() {
  session.value = await api.getSession();
  await loadAll();
}

function App() {
  const b = boot.value;
  // move focus to the page on navigation so screen readers announce the new screen
  useEffect(() => {
    if (b === 'ready' && !loc.value.hash) document.getElementById('main')?.focus({ preventScroll: true });
  }, [loc.value.path, b]);

  if (b === 'starting') return <Splash />;
  if (b === 'anon')
    return (
      <>
        <Auth onSignedIn={onSignedIn} />
        <Toasts />
      </>
    );
  if (b === 'loading')
    return (
      <Splash>
        <p class="muted">טוען את החומר…</p>
      </Splash>
    );
  if (b === 'disabled')
    return (
      <Splash>
        <p>{ERROR_TEXT.disabled}</p>
        <button class="btn" onClick={() => signOutEverywhere()}>
          יציאה
        </button>
      </Splash>
    );
  if (b === 'error')
    return (
      <Splash>
        <ErrorBox text={ERROR_TEXT[bootError.value as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={() => loadAll()} />
        <button class="btn btn-quiet" onClick={() => signOutEverywhere()}>
          יציאה מהחשבון
        </button>
      </Splash>
    );
  return (
    <div class="app">
      <CourseColors />
      <a class="skip" href="#main" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>
        דילוג לתוכן
      </a>
      <Nav />
      <div class="app-col">
        <Guard>
          <Routes />
        </Guard>
      </div>
      <Toasts />
    </div>
  );
}

// ---- start
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

// hide the tab bar while the on-screen keyboard is open (touch devices)
if (matchMedia('(pointer: coarse)').matches) {
  const isField = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'file', 'button', 'submit'].includes((t as HTMLInputElement).type)));
  document.addEventListener('focusin', (e) => isField(e.target) && document.documentElement.classList.add('kb-open'));
  document.addEventListener('focusout', () => setTimeout(() => !isField(document.activeElement) && document.documentElement.classList.remove('kb-open'), 50));
}

render(<App />, document.getElementById('app')!);

(async () => {
  // before anything else, so that a session that turns out to be over while loading is noticed
  api.onAuthChange((s) => {
    if (!session.value) return;
    if (!s) void sessionEnded();
    else if (s.userId !== session.value.userId) location.reload(); // another account signed in, in another tab
  });
  try {
    session.value = await api.getSession();
  } catch {
    session.value = null;
  }
  if (session.value) await loadAll();
  else boot.value = 'anon';
})();

if (!IS_MOCK || import.meta.env.PROD)
  startUpdates({
    ready: (apply) => toast('גרסה חדשה זמינה', 'info', { sticky: true, action: { label: 'רענון', run: apply } }),
    offline: () => {
      // said once, and only to someone who is already inside
      if (boot.value === 'ready') toast('האתר נשמר במכשיר וייפתח גם בלי חיבור.', 'ok');
    },
  });
