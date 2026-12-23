import { fmtDate, fmtWeekday, inDays } from '../lib/dates';
import { EVENT_KIND_LABEL, examRows, otherEvents, type ExamRow } from '../lib/exams';
import { buildIcs, downloadBlob } from '../lib/ics';
import { hideCountdown } from '../state';
import { daysUntil } from '../lib/dates';
import { Empty, L, Link } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Page } from '../ui/Shell';

function addToCalendar(title: string, uid: string, date: string, time: string | null, note: string | null) {
  downloadBlob(new Blob([buildIcs({ uid, title, date, timeText: time, note })], { type: 'text/calendar;charset=utf-8' }), `${uid}.ics`);
}

export function Exams() {
  const a = examRows('exam_a');
  const b = examRows('exam_b');
  const others = otherEvents();
  const hide = hideCountdown.s.value === '1';

  const row = (r: ExamRow) => {
    const extra = others.filter((e) => e.course_slug === r.course.slug && (r.kind === 'exam_a' ? e.date <= r.date : e.date > (a.find((x) => x.course.slug === r.course.slug)?.date || '') && e.date <= r.date));
    const label = r.kind === 'exam_a' ? 'מועד א' : 'מועד ב';
    return (
      <li class={'exam' + (r.days < 0 ? ' is-past' : '')} style={{ '--accent': `var(--c-${r.course.slug})` }}>
        <div class="exam-date">
          <span class="exam-wd">{fmtWeekday(r.date)}</span>
          <span class="exam-d">
            <L>{fmtDate(r.date)}</L>
          </span>
          {r.time && (
            <span class="exam-t">
              <L>{r.time}</L>
            </span>
          )}
        </div>
        <div class="exam-main">
          <h3>
            <Link to={`/c/${r.course.slug}`}>{r.course.title}</Link>
          </h3>
          {!hide && <p class="exam-left">{r.days < 0 ? 'המועד עבר' : r.days === 0 ? 'היום' : `${inDays(r.days)}`}</p>}
          {r.note && <p class="muted">{r.note}</p>}
          {extra.length > 0 && (
            <ul class="exam-extra">
              {extra.map((e) => (
                <li class={daysUntil(e.date) < 0 ? 'is-past' : ''}>
                  <span class="tag">{EVENT_KIND_LABEL[e.kind]}</span>
                  <span>
                    {fmtWeekday(e.date)} <L>{fmtDate(e.date)}</L>
                    {e.time_text && (
                      <>
                        , <L>{e.time_text}</L>
                      </>
                    )}
                    {e.note ? ` · ${e.note}` : ''}
                  </span>
                  <button class="linkbtn" onClick={() => addToCalendar(`${EVENT_KIND_LABEL[e.kind]}: ${r.course.title}`, `event-${e.id}`, e.date, e.time_text, e.note)} aria-label={`הוספה ליומן: ${EVENT_KIND_LABEL[e.kind]} ${r.course.title}`}>
                    ליומן
                  </button>
                </li>
              ))}
            </ul>
          )}
          {r.days >= 0 && (
            <button class="btn btn-small" onClick={() => addToCalendar(`מבחן ${label}: ${r.course.title}`, `${r.kind}-${r.course.slug}`, r.date, r.time, r.note)}>
              <Icon name="calendar" size={18} /> הוספה ליומן
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <Page title="מבחנים">
      {!a.length && !b.length && <Empty icon="calendar" title="לוח המבחנים עוד לא הוזן" />}
      {a.length > 0 && (
        <section aria-labelledby="ex-a">
          <h2 class="h-sec" id="ex-a">
            מועד א
          </h2>
          <ol class="exams">{a.map(row)}</ol>
        </section>
      )}
      {b.length > 0 && (
        <section aria-labelledby="ex-b">
          <h2 class="h-sec" id="ex-b">
            מועד ב
          </h2>
          <ol class="exams">{b.map(row)}</ol>
        </section>
      )}
      {others.some((e) => !e.course_slug) && (
        <section aria-labelledby="ex-o">
          <h2 class="h-sec" id="ex-o">
            אירועים כלליים
          </h2>
          <ul class="ruled">
            {others
              .filter((e) => !e.course_slug)
              .map((e) => (
                <li class="ev">
                  <span class="ev-day">
                    <strong>{fmtWeekday(e.date)}</strong>
                    <L>{fmtDate(e.date)}</L>
                  </span>
                  <span class="ev-main">
                    <span class="ev-title">{e.note || EVENT_KIND_LABEL[e.kind]}</span>
                    {e.time_text && (
                      <span class="ev-sub">
                        <L>{e.time_text}</L>
                      </span>
                    )}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      )}
      <p class="fine">התאריכים לפי לוח המבחנים של המחזור. שינויים של המכללה מתעדכנים כאן ידנית, ולכן בדקו תמיד גם מול ההודעות הרשמיות.</p>
    </Page>
  );
}
