import { SITE_NAME } from '../config';
import { ago, fmtDate, fmtWeekday, inDays } from '../lib/dates';
import { EVENT_KIND_LABEL, examRows, nextExam } from '../lib/exams';
import { announcements, courseBySlug, courseCounts, examEvents, hideCountdown, lessonIndex, member, positions, unitById, unitsByCourse, statusOf } from '../state';
import { daysUntil } from '../lib/dates';
import { L, Link } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Ring } from '../ui/Ring';
import { Page } from '../ui/Shell';

export function Home() {
  const next = nextExam();
  const hide = hideCountdown.s.value === '1';
  const lastPos = Object.values(positions.value).sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  const lastUnit = lastPos ? unitById.value[lastPos.unit_id] : null;
  const week = examEvents.value.map((e) => ({ e, d: daysUntil(e.date) })).filter((x) => x.d >= 0 && x.d <= 7).sort((a, b) => a.d - b.d);
  const fresh = Object.values(lessonIndex.value)
    .filter((l) => daysUntil(l.updated_at) >= -14 && unitById.value[l.unit_id])
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 4);
  const first = (member.value?.display_name || '').split(' ')[0];

  return (
    <Page
      title={SITE_NAME}
      docTitle="בית"
      actions={
        <Link to="/me" class="iconbtn" aria-label="הפרופיל שלי">
          <Icon name="user" />
        </Link>
      }
    >
      <p class="hello">שלום{first ? `, ${first}` : ''}</p>

      {next ? (
        <section class="next" style={{ '--accent': `var(--c-${next.course.slug})` }} aria-labelledby="next-h">
          <p class="next-kicker" id="next-h">
            המבחן הבא{next.kind === 'exam_b' ? ' (מועד ב)' : ''}
          </p>
          <h2 class="next-title">
            <Link to={`/c/${next.course.slug}`}>{next.course.title}</Link>
          </h2>
          <p class="next-when">
            {!hide && <strong>{inDays(next.days)}</strong>}
            <span>
              {fmtWeekday(next.date)}, <L>{fmtDate(next.date)}</L>
              {next.time && (
                <>
                  {' '}
                  בשעה <L>{next.time}</L>
                </>
              )}
            </span>
          </p>
          <ReadyStrip slug={next.course.slug} />
          <Link to={`/c/${next.course.slug}`} class="btn btn-primary">
            ללמוד ל{shortTitle(next.course.title)}
          </Link>
        </section>
      ) : (
        <section class="next">
          <h2 class="next-title">אין מבחנים קרובים</h2>
          <p class="muted">כל המועדים שבלוח כבר עברו.</p>
        </section>
      )}

      {lastUnit && (
        <section class="block" aria-labelledby="resume-h">
          <h2 class="h-sec" id="resume-h">
            המשך מאיפה שעצרת
          </h2>
          <Link to={`/c/${lastUnit.course_slug}/u/${lastUnit.id}#${lastPos.block_id}`} class="rowlink rowlink-solo" style={{ '--accent': `var(--c-${lastUnit.course_slug})` }}>
            <span class="rowlink-bar" aria-hidden="true" />
            <span class="rowlink-main">
              <span class="rowlink-title">{lastUnit.title}</span>
              <span class="rowlink-sub">
                {courseBySlug.value[lastUnit.course_slug]?.title} · נקרא {ago(lastPos.updated_at)}
              </span>
            </span>
            <Icon name="forward" />
          </Link>
        </section>
      )}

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

      <section class="block" aria-labelledby="exams-h">
        <div class="h-row">
          <h2 class="h-sec" id="exams-h">
            לוח המבחנים, מועד א
          </h2>
          <Link to="/exams" class="more">
            כל המועדים
          </Link>
        </div>
        <ul class="strip">
          {examRows('exam_a').map((r) => (
            <li>
              <Link to={`/c/${r.course.slug}`} class={'strip-item' + (r.days < 0 ? ' is-past' : '')} style={{ '--accent': `var(--c-${r.course.slug})` }}>
                <span class="strip-name">{shortTitle(r.course.title)}</span>
                <span class="strip-date">
                  <L>{fmtDate(r.date)}</L>
                </span>
                {!hide && <span class="strip-days">{r.days < 0 ? 'עבר' : inDays(r.days)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section class="block" aria-labelledby="new-h">
        <h2 class="h-sec" id="new-h">
          מה חדש
        </h2>
        {announcements.value.length === 0 && fresh.length === 0 && <p class="muted">עוד אין עדכונים.</p>}
        <ul class="ruled">
          {announcements.value.slice(0, 3).map((a) => (
            <li class="news">
              <span class="news-title">{a.title}</span>
              <span class="news-body">{a.body}</span>
              <span class="news-date">{ago(a.created_at)}</span>
            </li>
          ))}
          {fresh.map((l) => {
            const u = unitById.value[l.unit_id];
            return (
              <li>
                <Link to={`/c/${u.course_slug}/u/${u.id}`} class="rowlink" style={{ '--accent': `var(--c-${u.course_slug})` }}>
                  <span class="rowlink-main">
                    <span class="rowlink-title">
                      {l.version > 1 ? 'שיעור עודכן' : 'שיעור חדש'}: {u.title}
                    </span>
                    <span class="rowlink-sub">
                      {courseBySlug.value[u.course_slug]?.title} · {ago(l.updated_at)}
                    </span>
                  </span>
                  <Icon name="forward" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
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

/** Drops "מבוא ל" so chips stay short: "מבוא למיקרו כלכלה" -> "מיקרו כלכלה". */
export function shortTitle(t: string) {
  return t.replace(/^מבוא ל/, '').replace(/ מתקדמים א$/, '');
}
