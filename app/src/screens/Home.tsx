import { useState } from 'preact/hooks';
import { SITE_NAME } from '../config';
import { ago, fmtDate, fmtWeekday } from '../lib/dates';
import { EVENT_KIND_LABEL, examIsNear, examRows, nextExamOf } from '../lib/exams';
import { courseBySlug, courseCounts, courses, examEvents, statusOf, unitsByCourse } from '../state';
import { daysUntil } from '../lib/dates';
import { firstLesson, hereNow } from '../lib/here';
import { lineName } from '../lib/labels';
import { HOME_NEWS } from '../lib/news';
import { L, Link } from '../ui/basics';
import { canReview, ReviewLink } from '../ui/ExamLinks';
import { Icon } from '../ui/icons';
import { allNews, NewsList, useLastVisit } from '../ui/news';
import { LineMap } from '../ui/LineMap';
import { Ring } from '../ui/Ring';
import { Page, SearchButton } from '../ui/Shell';
import { helpSeen, showHelpCard } from './Help';

export function Home() {
  const here = hereNow(courses.value.map((c) => c.slug));
  const hereCourse = here && courseBySlug.value[here.unit.course_slug];
  const first = here ? null : firstLesson(examRows('exam_a').filter((r) => r.days >= 0).map((r) => r.course.slug));
  const firstCourse = first && courseBySlug.value[first.course_slug];
  // the first exam of the coming two weeks whose course has something to go over
  const near = courses.value.map((c) => nextExamOf(c.slug)).filter((r) => examIsNear(r) && canReview(r!.course.slug)).sort((a, b) => a!.days - b!.days)[0];
  const week = examEvents.value.map((e) => ({ e, d: daysUntil(e.date) })).filter((x) => x.d >= 0 && x.d <= 7).sort((a, b) => a.d - b.d);
  const since = useLastVisit();
  const news = allNews();
  const [helpCard, setHelpCard] = useState(showHelpCard);

  return (
    <Page
      title={SITE_NAME}
      home
      docTitle="מפה"
      actions={
        <>
          <SearchButton />
          <Link to="/me" class="iconbtn" aria-label="הפרופיל שלי">
            <Icon name="user" />
          </Link>
        </>
      }
    >
      {first && firstCourse && (
        <Link to={`/c/${first.course_slug}/u/${first.id}`} class="go go-first" style={{ '--accent': `var(--c-${first.course_slug})`, '--block': `var(--b-${first.course_slug})` }}>
          <span class="roundel roundel-inv" data-stop aria-hidden="true">
            <L>{first.n}</L>
          </span>
          <span class="go-main">
            <strong>להתחיל כאן</strong>
            <span>
              {lineName(firstCourse)}: {first.title}
            </span>
          </span>
        </Link>
      )}
      <LineMap />

      {near && (
        <div style={{ '--accent': `var(--c-${near.course.slug})`, '--block': `var(--b-${near.course.slug})` }}>
          <ReviewLink slug={near.course.slug} near name={lineName(near.course)} />
        </div>
      )}
      {here && hereCourse && (
        <Link
          to={`/c/${hereCourse.slug}/u/${here.unit.id}${here.block ? '#' + here.block : ''}`}
          class="go"
          style={{ '--accent': `var(--c-${hereCourse.slug})`, '--block': `var(--b-${hereCourse.slug})` }}
        >
          <span class="roundel roundel-inv" data-stop aria-hidden="true">
            <L>{here.unit.n}</L>
          </span>
          <span class="go-main">
            <strong>להמשיך: {here.unit.title}</strong>
            <span>{here.block ? `${lineName(hereCourse)}, נקרא ${ago(here.at)}` : `התחנה הבאה בקו ${lineName(hereCourse)}`}</span>
          </span>
        </Link>
      )}

      {helpCard && (
        <aside class="welcome" aria-label="למי שהצטרף עכשיו">
          <Icon name="help" />
          <span class="welcome-main">
            <strong>חדשים באתר?</strong>
            <Link to="/help" class="more">
              איך משתמשים באתר, בשתי דקות
            </Link>
          </span>
          <button
            class="iconbtn"
            aria-label="לא להציג שוב"
            onClick={() => {
              helpSeen();
              setHelpCard(false);
            }}
          >
            <Icon name="x" size={18} />
          </button>
        </aside>
      )}

      <div class="home-cols">
      <section class="block" aria-labelledby="week-h">
        <h2 class="h-sec" id="week-h">
          השבוע
        </h2>
        {week.length ? (
          <ul class="ruled">
            {week.map(({ e, d }) => (
              <li class="ev" style={e.course_slug ? { '--accent': `var(--c-${e.course_slug})` } : undefined}>
                <span class="ev-day">
                  <strong>{d === 0 ? 'היום' : d === 1 ? 'מחר' : fmtWeekday(e.date)}</strong>
                  <L>{fmtDate(e.date)}</L>
                </span>
                <span class="ev-main">
                  <span class="ev-title">
                    <span class="dot" aria-hidden="true" />
                    {EVENT_KIND_LABEL[e.kind]}
                    {e.course_slug && courseBySlug.value[e.course_slug] ? `: ${courseBySlug.value[e.course_slug].title}` : ''}
                  </span>
                  <span class="ev-sub">
                    {e.time_text && <L>{e.time_text}</L>}
                    {e.time_text && e.note ? ' · ' : ''}
                    {e.note}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p class="muted">אין תגבורים או מבחנים בשבעת הימים הקרובים.</p>
        )}
      </section>

      <section class="block" aria-labelledby="new-h">
        <div class="h-row">
          <h2 class="h-sec" id="new-h">
            מה חדש
          </h2>
          {news.length > 0 && (
            <Link to="/news" class="more" aria-label="מה חדש, הכול">
              הכול
            </Link>
          )}
        </div>
        {news.length ? <NewsList items={news.slice(0, HOME_NEWS)} since={since} /> : <p class="muted">עוד אין עדכונים.</p>}
      </section>
      </div>
      {!helpCard && (
        <p class="home-help">
          <Link to="/help" class="more">
            איך משתמשים באתר
          </Link>
        </p>
      )}
    </Page>
  );
}

/** "3 מתוך 7 יחידות מוכנות" with one ring per unit. */
export function ReadyStrip({ slug }: { slug: string }) {
  const list = unitsByCourse.value[slug] || [];
  const c = courseCounts(slug);
  if (!list.length) return null;
  return (
    <div class="ready">
      <span class="ready-rings" aria-hidden="true">
        {list.map((u) => (
          <Ring status={statusOf(u.id)} size={16} />
        ))}
      </span>
      <span class="ready-text">
        {c.ready} מתוך {c.total} יחידות מוכנות
      </span>
    </div>
  );
}
