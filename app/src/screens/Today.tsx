import { useEffect, useMemo, useState } from 'preact/hooks';
import { daysUntil, fmtDate, fmtWeekday, inDays, todayIL } from '../lib/dates';
import { dueEvents, EVENT_KIND_LABEL, examRows } from '../lib/exams';
import { lineName } from '../lib/labels';
import { addDays, afterItems, buildPlan, DEFAULTS, minutesNeeded, parseSettings, weekdayOf, type PlanCourse, type PlanItem, type PlanSettings } from '../lib/plan';
import { courseBySlug, hideCountdown, lessonIndex, readMine, setStatus, statusOf, toast, unitById, unitsByCourse, watchMine, writeMine } from '../state';
import { canReview } from '../ui/ExamLinks';
import { Empty, L, Link } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Page } from '../ui/Shell';

const SETTINGS = 'plan';
const DAY = 'plan.day';
const SPENT = 'plan.spent';
const TIMES = [30, 60, 90, 120, 180];
const UNIT_TIMES = [30, 60, 90];
const WEEKDAYS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
const WEEKDAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

/** The list of one day is kept, so that it does not change while the student works through it. */
interface DayList {
  date: string;
  items: PlanItem[];
  /** pieces of a unit that were marked as done (a whole unit is done by its status) */
  did: string[];
}
const readDay = (): DayList | null => {
  const d = readMine(DAY) as DayList | null;
  return d && d.date === todayIL() && Array.isArray(d.items) && Array.isArray(d.did) ? d : null;
};
const readSpent = () => (readMine(SPENT) || {}) as Record<string, number>;
const keyOf = (it: PlanItem) => (it.k === 'study' ? it.id : `${it.k}:${it.slug}`);
const isDone = (it: PlanItem, did: string[]) => did.includes(keyOf(it)) || (it.k === 'study' && statusOf(it.id) !== 'not_started');

const hasLesson = (id: string) => !!lessonIndex.value[id]?.published;
/** The courses with an exam ahead and what is left to study in them. A course of lessons counts only the lessons that are on the site. */
function planCourses(s: PlanSettings): PlanCourse[] {
  const spent = readSpent();
  return examRows('exam_a')
    .filter((r) => r.days >= 0 && !s.skip.includes(r.course.slug))
    .map((r) => ({
      slug: r.course.slug,
      examIn: r.days,
      tasks: (unitsByCourse.value[r.course.slug] || [])
        .filter((u) => statusOf(u.id) === 'not_started' && (hasLesson(u.id) || r.course.mode === 'materials'))
        .map((u) => {
          const total = hasLesson(u.id) ? Number(lessonIndex.value[u.id].est_minutes) || 40 : s.unit;
          const used = Number(spent[u.id]) || 0;
          return { id: u.id, left: Math.max(10, total - used), begun: used > 0 };
        }),
    }));
}

/** For the home screen: the next thing of today's list, or null when there is no list yet. */
export function nextToday(): { title: string; done: boolean } | null {
  const s = parseSettings(readMine(SETTINGS));
  const d = s && readDay();
  if (!d || !d.items.length) return null;
  const it = d.items.find((x) => !isDone(x, d.did));
  return it ? { title: titleOf(it), done: false } : { title: '', done: true };
}
const courseName = (slug: string) => (courseBySlug.value[slug] ? lineName(courseBySlug.value[slug]) : slug);
function titleOf(it: PlanItem): string {
  if (it.k === 'exam') return `מבחן: ${courseName(it.slug)}`;
  if (it.k === 'review') return `חזרה לפני המבחן: ${courseName(it.slug)}`;
  return unitById.value[it.id]?.title || '';
}

export function Today() {
  const [settings, setSettings] = useState<PlanSettings | null>(() => parseSettings(readMine(SETTINGS)));
  const [list, setList] = useState<DayList | null>(readDay);
  const today = todayIL();
  // another tab changed the plan
  useEffect(() => {
    const again = () => {
      setSettings(parseSettings(readMine(SETTINGS)));
      setList(readDay());
    };
    const offs = [watchMine(SETTINGS, again), watchMine(DAY, again)];
    return () => offs.forEach((f) => f());
  }, []);

  const cap = (s: PlanSettings, n: number, min = s.min) => (s.off.includes(weekdayOf(addDays(today, n))) ? 0 : min);
  const saveList = (d: DayList) => {
    writeMine(DAY, d);
    setList(d);
  };
  /** A new list for today: what was done stays, and the time that is left is planned again. */
  const makeList = (s: PlanSettings, old: DayList | null, extra = false): DayList => {
    const done = (old?.items || []).filter((it) => isDone(it, old!.did));
    const used = done.reduce((n, it) => n + (it.k === 'exam' ? 0 : it.m), 0);
    const time = extra ? s.min : Math.max(0, cap(s, 0) - used);
    const first = buildPlan(planCourses(s), () => time).days[0]?.items || [];
    const ids = new Set(done.map(keyOf));
    return { date: today, items: [...done, ...first.filter((it) => !ids.has(keyOf(it)))], did: old?.did || [] };
  };
  const change = (next: PlanSettings) => {
    writeMine(SETTINGS, next);
    setSettings(next);
    saveList(makeList(next, list && list.date === today ? list : null));
  };
  // a new day, or the first visit after choosing
  useEffect(() => {
    if (settings && (!list || list.date !== today)) saveList(makeList(settings, null));
  }, [settings, list, today]);

  const items = list?.date === today ? list.items : [];
  const did = list?.date === today ? list.did : [];
  const open = items.filter((it) => !isDone(it, did));
  const statuses = settings ? planCourses(settings).map((c) => c.slug + c.tasks.map((t) => t.id + t.left).join()).join('|') : '';
  const ahead = useMemo(() => {
    if (!settings) return null;
    const now = planCourses(settings);
    const rest = buildPlan(afterItems(now, open), (n) => cap(settings, n), 1);
    const need = rest.late.length ? minutesNeeded(now, (n, m) => cap(settings, n, m)) : null;
    return { ...rest, need, any: now.length > 0 };
  }, [settings, list, statuses, today]);

  const finish = (it: PlanItem) => {
    const key = keyOf(it);
    if (it.k === 'study' && it.fin) {
      setStatus(it.id, 'learned');
      toast('סומן "למדתי" במעקב', 'ok', { action: { label: 'ביטול', run: () => setStatus(it.id, 'not_started') } });
      setList((d) => d && { ...d });
      return;
    }
    const spend = (sign: 1 | -1) => {
      if (it.k !== 'study') return;
      const spent = readSpent();
      writeMine(SPENT, { ...spent, [it.id]: Math.max(0, (Number(spent[it.id]) || 0) + sign * it.m) });
    };
    const d = list!;
    spend(1);
    saveList({ ...d, did: [...d.did, key] });
    toast('החלק של היום סומן', 'ok', {
      action: {
        label: 'ביטול',
        run: () => {
          spend(-1);
          const cur = readDay();
          if (cur) saveList({ ...cur, did: cur.did.filter((k) => k !== key) });
        },
      },
    });
  };

  const exams = examRows('exam_a').filter((r) => r.days >= 0);
  if (!exams.length)
    return (
      <Page title="מה ללמוד היום" back="/">
        <Empty icon="calendar" title="אין מבחנים של מועד א בהמשך" />
      </Page>
    );

  const times = (
    <>
      <p class="plan-label" id="plan-min">
        כמה דקות יש לכם ביום?
      </p>
      <div class="seg" role="group" aria-labelledby="plan-min">
        {TIMES.map((m) => (
          <button type="button" class={settings?.min === m ? 'is-on' : ''} aria-pressed={settings?.min === m} onClick={() => change({ ...(settings || DEFAULTS), min: m })}>
            <L>{m}</L>
          </button>
        ))}
      </div>
    </>
  );
  if (!settings)
    return (
      <Page title="מה ללמוד היום" back="/">
        <p class="plan-lead">בוחרים כמה זמן יש ביום, ומקבלים מה ללמוד היום ובהמשך השבוע, לפי תאריכי המבחנים ומה שכבר סימנתם במעקב.</p>
        {times}
        <p class="note plan-due">
          כבר למדתם חלק מהחומר? סמנו אותו קודם <Link to="/progress">במעקב</Link>, כדי שהתוכנית לא תתחיל מההתחלה.
        </p>
      </Page>
    );

  const soon = dueEvents().filter((e) => daysUntil(e.date) <= 7);
  const missing = exams.filter((r) => r.course.mode !== 'materials' && !settings.skip.includes(r.course.slug)).map((r) => ({ r, n: (unitsByCourse.value[r.course.slug] || []).filter((u) => !hasLesson(u.id)).length })).filter((x) => x.n > 0);
  const hide = hideCountdown.s.value === '1';

  return (
    <Page title="מה ללמוד היום" back="/">
      {ahead && ahead.any && (
        <p class={'plan-lead' + (ahead.late.length ? ' note note-warn' : '')} role="status">
          {ahead.late.length ? (
            <>
              בקצב הזה לא תספיקו את כל החומר ב{ahead.late.map(courseName).join(' וב')}.{' '}
              {ahead.need ? (
                <>
                  כדי להספיק צריך בערך <strong>{ahead.need} דקות ביום</strong>.
                </>
              ) : (
                'כדאי להוריד קורס מהתוכנית, או לבחור מה הכי חשוב.'
              )}
            </>
          ) : (
            'בקצב הזה תספיקו את כל החומר, ויישאר יום חזרה לפני כל מבחן.'
          )}
        </p>
      )}
      {times}

      <section class="plan-today" aria-labelledby="plan-now">
        <h2 class="h-sec" id="plan-now">
          היום, <L>{fmtDate(today)}</L>
        </h2>
        {items.length > 0 && (
          <ul class="ruled">
            {items.map((it) => {
              const done = isDone(it, did);
              const unit = it.k === 'study' ? unitById.value[it.id] : null;
              const to = it.k === 'study' ? (hasLesson(it.id) ? `/c/${it.slug}/u/${it.id}` : `/c/${it.slug}?tab=materials`) : it.k === 'review' && canReview(it.slug) ? `/c/${it.slug}/review` : `/c/${it.slug}`;
              const exam = exams.find((r) => r.course.slug === it.slug);
              return (
                <li class={'plan-item' + (done ? ' is-done' : '')} style={{ '--accent': `var(--c-${it.slug})`, '--block': `var(--b-${it.slug})` }} key={keyOf(it)}>
                  <span class="roundel" aria-hidden="true">
                    {done ? <Icon name="check" size={18} /> : unit ? <L>{unit.n}</L> : <Icon name="calendar" size={18} />}
                  </span>
                  <span class="plan-main">
                    <Link to={to} class="plan-title">
                      {titleOf(it)}
                    </Link>
                    <span class="plan-sub">
                      {[
                        it.k === 'study' ? courseName(it.slug) : '',
                        it.k !== 'exam' && it.m ? `${it.m} דקות` : '',
                        it.k === 'study' && it.part ? (it.fin ? 'החלק האחרון' : 'חלק מהיחידה') : '',
                        it.k === 'study' && !hasLesson(it.id) ? 'קבצים ותרגול' : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    {it.k === 'study' && exam && !hide && !done && <span class="plan-sub">המבחן {inDays(exam.days)}</span>}
                  </span>
                  {done ? (
                    <span class="plan-ok">בוצע</span>
                  ) : (
                    it.k !== 'exam' && (
                      <button type="button" class="btn btn-quiet btn-small" onClick={() => finish(it)} aria-label={`סיימתי: ${titleOf(it)}`}>
                        סיימתי
                      </button>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {!open.length && (
          <div class="plan-end">
            <p>{items.length ? 'סיימתם את מה שתוכנן להיום.' : settings.off.includes(weekdayOf(today)) ? 'היום יום חופשי בתוכנית.' : 'אין מה להוסיף להיום.'}</p>
            {ahead && ahead.days.some((d) => d.items.some((it) => it.k === 'study')) && (
              <button type="button" class="btn btn-quiet" onClick={() => saveList(makeList(settings, list, true))}>
                להוסיף עוד להיום
              </button>
            )}
          </div>
        )}
        {soon.length > 0 && (
          <div class="note plan-due">
            <strong>הגשות ובחנים בשבוע הקרוב</strong>
            <ul>
              {soon.map((e) => (
                <li>
                  {inDays(daysUntil(e.date))}: {EVENT_KIND_LABEL[e.kind]}
                  {e.course_slug ? ` ב${courseName(e.course_slug)}` : ''}
                  {e.time_text ? `, ${e.time_text}` : ''}
                </li>
              ))}
            </ul>
            <Link to="/exams" class="more">
              לכל הפרטים
            </Link>
          </div>
        )}
      </section>

      <section aria-labelledby="plan-week">
        <h2 class="h-sec" id="plan-week">
          ששת הימים הבאים
        </h2>
        <ul class="ruled">
          {Array.from({ length: 6 }, (_, i) => {
            const n = i + 1;
            const date = addDays(today, n);
            const day = ahead?.days.find((d) => d.n === n);
            return (
              <li class="ev" key={date}>
                <span class="ev-day">
                  <strong>{n === 1 ? 'מחר' : fmtWeekday(date)}</strong>
                  <L>{fmtDate(date)}</L>
                </span>
                <span class="ev-main">
                  {day?.items.length ? (
                    day.items.map((it) => (
                      <span class="plan-line" style={{ '--accent': `var(--c-${it.slug})` }}>
                        <span class="dot" aria-hidden="true" />
                        <span>
                          {titleOf(it)}
                          {it.k === 'study' && (
                            <span class="plan-sub">
                              {courseName(it.slug)} · {it.m} דקות{it.part ? (it.fin ? ' · החלק האחרון' : ' · חלק') : ''}
                            </span>
                          )}
                        </span>
                      </span>
                    ))
                  ) : (
                    <span class="muted">{settings.off.includes(weekdayOf(date)) ? 'יום חופשי' : 'פנוי'}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <details class="plan-set">
        <summary>התאמת התוכנית</summary>
        <p class="plan-label" id="plan-courses">
          קורסים בתוכנית
        </p>
        <div class="chips" role="group" aria-labelledby="plan-courses">
          {exams.map((r) => {
            const on = !settings.skip.includes(r.course.slug);
            return (
              <button type="button" class={'chip' + (on ? ' is-on' : '')} aria-pressed={on} onClick={() => change({ ...settings, skip: on ? [...settings.skip, r.course.slug] : settings.skip.filter((x) => x !== r.course.slug) })}>
                {courseName(r.course.slug)}
              </button>
            );
          })}
        </div>
        <p class="plan-label" id="plan-off">
          ימים בלי לימוד
        </p>
        <div class="chips" role="group" aria-labelledby="plan-off">
          {WEEKDAYS.map((w, d) => {
            const on = settings.off.includes(d);
            return (
              <button type="button" class={'chip' + (on ? ' is-on' : '')} aria-pressed={on} aria-label={`יום ${WEEKDAY_NAMES[d]}`} onClick={() => (on || settings.off.length < 6) && change({ ...settings, off: on ? settings.off.filter((x) => x !== d) : [...settings.off, d] })}>
                {w}
              </button>
            );
          })}
        </div>
        {exams.some((r) => r.course.mode === 'materials') && (
          <>
            <p class="plan-label" id="plan-unit">
              זמן ליחידה בקורסים בלי שיעורים באתר
            </p>
            <div class="seg" role="group" aria-labelledby="plan-unit">
              {UNIT_TIMES.map((m) => (
                <button type="button" class={settings.unit === m ? 'is-on' : ''} aria-pressed={settings.unit === m} onClick={() => change({ ...settings, unit: m })}>
                  {m} דק'
                </button>
              ))}
            </div>
          </>
        )}
      </details>
      <p class="fine page-foot">
        יחידה שסומנה "למדתי" ומעלה <Link to="/progress">במעקב</Link> יורדת מהתוכנית. הזמנים הם הערכה.
        {missing.length > 0 && ` לא נכללות יחידות שעוד לא באתר (${missing.map(({ r, n }) => `${courseName(r.course.slug)}: ${n}`).join(', ')}).`} ההגדרות נשמרות רק במכשיר הזה.
      </p>
    </Page>
  );
}
