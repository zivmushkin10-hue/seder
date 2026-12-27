import { useMemo } from 'preact/hooks';
import { offerOf, useBank } from '../lib/bank';
import { fmtDate, fmtWeekday, inDays } from '../lib/dates';
import { dueEvents, EVENT_KIND_LABEL, examIsNear, examRows, nextExamOf, otherEvents, type ExamRow } from '../lib/exams';
import { REVIEW_TEXT } from '../copy';
import { buildIcs, downloadBlob } from '../lib/ics';
import { useLoad } from '../lib/hooks';
import { fetchLessons } from '../lib/lessons';
import { courses, hideCountdown, lessonIndex, units } from '../state';
import { daysUntil } from '../lib/dates';
import { Empty, L, Link } from '../ui/basics';
import { canReview, MockLinks } from '../ui/ExamLinks';
import { Icon } from '../ui/icons';
import { shortTitle } from '../lib/labels';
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
          {canReview(r.course.slug) && nextExamOf(r.course.slug)?.kind === r.kind && (
            <Link to={`/c/${r.course.slug}/review`} class={examIsNear(r) ? 'btn exam-review is-near' : 'more exam-review'} aria-label={`${REVIEW_TEXT.title}: ${r.course.title}`}>
              {REVIEW_TEXT.title}
            </Link>
          )}
          {r.days >= 0 && (
            <button class="linkbtn exam-cal" onClick={() => addToCalendar(`מבחן ${label}: ${r.course.title}`, `${r.kind}-${r.course.slug}`, r.date, r.time, r.note)} aria-label={`הוספה ליומן: מבחן ${label}, ${r.course.title}`}>
              <Icon name="calendar" size={18} /> המבחן ליומן
            </button>
          )}
          {extra.length > 0 && (
            <ul class="exam-extra">
              {extra.map((e) => (
                <li class={daysUntil(e.date) < 0 ? 'is-past' : ''}>
                  <span>
                    <strong>{EVENT_KIND_LABEL[e.kind]}</strong>{' '}
                    {fmtWeekday(e.date)} <L>{fmtDate(e.date)}</L>
                    {e.time_text && (
                      <>
                        , <L>{e.time_text}</L>
                      </>
                    )}
                    {e.note ? ` · ${e.note}` : ''}
                  </span>
                  <button class="linkbtn exam-cal" onClick={() => addToCalendar(`${EVENT_KIND_LABEL[e.kind]}: ${r.course.title}`, `event-${e.id}`, e.date, e.time_text, e.note)} aria-label={`הוספה ליומן: ${EVENT_KIND_LABEL[e.kind]} ${r.course.title}`}>
                    <Icon name="calendar" size={18} /> {EVENT_KIND_LABEL[e.kind]} ליומן
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </li>
    );
  };

  return (
    <Page title="מבחנים והגשות">
      <Due />
      {!a.length && !b.length && <Empty icon="calendar" title="לוח המבחנים עוד לא הוזן" />}
      {a.length > 0 && (
        <section aria-labelledby="ex-a">
          <h2 class="h-sec" id="ex-a">
            מועד א
          </h2>
          <ol class="exams">{a.map(row)}</ol>
        </section>
      )}
      <TryOut />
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
      <p class="fine page-foot">התאריכים לפי לוח המבחנים של המחזור. שינויים של המכללה מתעדכנים כאן ידנית, ולכן בדקו תמיד גם מול ההודעות הרשמיות.</p>
    </Page>
  );
}

/** What has to be handed in, and the quizzes, before the exams themselves. */
function Due() {
  const list = dueEvents();
  if (!list.length) return null;
  return (
    <section aria-labelledby="ex-due">
      <h2 class="h-sec" id="ex-due">
        הגשות ובחנים
      </h2>
      <ul class="ruled">
        {list.map((e) => {
          const course = courses.value.find((c) => c.slug === e.course_slug);
          const d = daysUntil(e.date);
          return (
            <li class="ev" style={e.course_slug ? { '--accent': `var(--c-${e.course_slug})` } : undefined} key={e.id}>
              <span class="ev-day">
                <strong>{d === 0 ? 'היום' : d === 1 ? 'מחר' : fmtWeekday(e.date)}</strong>
                <L>{fmtDate(e.date)}</L>
              </span>
              <span class="ev-main">
                <span class="ev-title">
                  <span class="dot" aria-hidden="true" />
                  {EVENT_KIND_LABEL[e.kind]}
                  {course ? `: ${course.title}` : ''}
                </span>
                <span class="ev-sub">{[e.time_text, e.note].filter(Boolean).join(' · ')}</span>
                <button
                  class="linkbtn exam-cal"
                  onClick={() => addToCalendar(`${EVENT_KIND_LABEL[e.kind]}: ${course?.title || ''}`, `event-${e.id}`, e.date, e.time_text, e.note)}
                  aria-label={`הוספה ליומן: ${EVENT_KIND_LABEL[e.kind]} ${course?.title || ''}`}
                >
                  <Icon name="calendar" size={18} /> ליומן
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      <p class="fine">המועדים לפי אתר הקורס. לפני הגשה בדקו גם שם.</p>
    </section>
  );
}

/** Practising under exam conditions: the mock exams that were published, and for every course what its questions allow. */
function TryOut() {
  const mockIds = useMemo(() => units.value.filter((u) => u.kind === 'mock' && lessonIndex.value[u.id]?.published).map((u) => u.id), [units.value, lessonIndex.value]);
  const mocks = useLoad(() => fetchLessons(mockIds).catch(() => []), [mockIds.join()]);
  const withLessons = courses.value.filter((c) => units.value.some((u) => u.course_slug === c.slug && u.kind !== 'mock' && lessonIndex.value[u.id]?.published));
  const bank = useBank(withLessons.map((c) => c.slug));
  if (!withLessons.length && !mockIds.length) return null;
  const slugOf = (unitId: string) => units.value.find((u) => u.id === unitId)?.course_slug || '';
  return (
    <section aria-labelledby="ex-try">
      <h2 class="h-sec" id="ex-try">
        להתאמן כמו במבחן
      </h2>
      {(mocks.data || []).map((l) => (
        <div style={{ '--accent': `var(--c-${slugOf(l.unit_id)})`, '--block': `var(--b-${slugOf(l.unit_id)})` }} key={l.unit_id}>
          <h3 class="h-cat">{shortTitle(courses.value.find((c) => c.slug === slugOf(l.unit_id))?.title || '')}</h3>
          <MockLinks lesson={l} />
        </div>
      ))}
      {withLessons.length > 0 && (
        <ul class="ruled">
          {withLessons.map((c) => {
            const offer = offerOf(bank, c.slug);
            return (
              <li>
                <Link to={offer === 'quick' ? `/c/${c.slug}/exam` : offer === 'open' ? `/c/${c.slug}/practice?set=open` : `/c/${c.slug}?tab=practice`} class="rowlink" style={{ '--accent': `var(--c-${c.slug})` }}>
                  <span class="rowlink-bar" aria-hidden="true" />
                  <span class="rowlink-main">
                    <span class="rowlink-title">{shortTitle(c.title)}</span>
                    <span class="rowlink-sub">{offer === 'quick' ? 'מבחן מהיר, 10 או 25 שאלות' : offer === 'open' ? 'תרגול שאלות פתוחות' : 'תרגול'}</span>
                  </span>
                  <Icon name="forward" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
