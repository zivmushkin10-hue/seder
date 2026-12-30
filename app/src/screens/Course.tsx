import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { CATEGORY_LABEL, CATEGORY_ORDER, ERROR_TEXT, RECORDING_KIND_LABEL, RECORDINGS_HELP, STATUS_LABEL, UNIT_KIND_LABEL, UNIT_STATE_LABEL } from '../copy';
import { fmtDate, inDays } from '../lib/dates';
import { examIsNear, examRows, nextExamOf, type ExamRow } from '../lib/exams';
import { formatBytes, safeUrl, typeLabel } from '../lib/files';
import { useLoad } from '../lib/hooks';
import { fetchLessons } from '../lib/lessons';
import { hereOn, justFinished } from '../lib/here';
import { httpUrl, questionsWord, shortTitle } from '../lib/labels';
import { outsideMocks, questionsOfLesson } from '../lib/questions';
import { ROUND } from '../lib/round';
import { loc } from '../lib/router';
import { courseBySlug, hideCountdown, lessonIndex, practice, statusOf, unitsByCourse } from '../state';
import type { Material, Recording, Unit } from '../types';
import { Empty, ErrorBox, L, Link, Loading } from '../ui/basics';
import { CardsLink, ExamLinks, ReviewLink } from '../ui/ExamLinks';
import { Icon } from '../ui/icons';
import { Ring } from '../ui/Ring';
import { shortDay } from '../ui/LineMap';
import { Page, SearchButton } from '../ui/Shell';
import { Sheet } from '../ui/Sheet';
import { StatusPicker } from '../ui/StatusPicker';

type Tab = 'lessons' | 'materials' | 'practice' | 'past';
const TABS: { id: Tab; label: string }[] = [
  { id: 'lessons', label: 'תחנות' },
  { id: 'materials', label: 'חומרים' },
  { id: 'practice', label: 'תרגול' },
  { id: 'past', label: 'מבחני עבר' },
];

export function Course({ slug }: { slug: string }) {
  const course = courseBySlug.value[slug];
  if (!course)
    return (
      <Page title="קורס" back="/">
        <Empty title="הקורס לא נמצא" action={<Link to="/" class="btn">למפה</Link>} />
      </Page>
    );
  const q = loc.value.query.get('tab') as Tab | null;
  const tab: Tab = q && TABS.some((t) => t.id === q) ? q : 'lessons';
  const exam = examRows('exam_a').find((r) => r.course.slug === slug);
  const hide = hideCountdown.s.value === '1';
  // with large text the tabs can be wider than the screen: the open one is kept in view
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = tabs.current;
    if (el && el.scrollWidth > el.clientWidth + 1) el.querySelector('.is-on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tab]);

  return (
    <Page title={course.title} back="/" backLabel="חזרה למפה" accent={`var(--c-${slug})`} actions={<SearchButton />}>
      <div class="line-head">
        {exam && exam.days >= 0 && (
          <span class={'roundel roundel-inv' + (hide ? ' is-long' : '')} data-head-stop aria-hidden="true">
            <L>{hide ? shortDay(exam.date) : exam.days}</L>
          </span>
        )}
        <div>
          <p class="line-title" aria-hidden="true">
            {shortTitle(course.title)}
          </p>
          {exam && (
            <p>
              המבחן ב-<L>{fmtDate(exam.date)}</L>
              {!hide && exam.days >= 0 && <>, {inDays(exam.days)}</>}
            </p>
          )}
        </div>
      </div>
      <div class="course-head">
        {(course.exam_format || course.grade_rules || course.lecturer) && (
          <details class="fold">
            <summary>פרטי הקורס והמבחן</summary>
            <dl class="kv">
              {course.lecturer && (
                <>
                  <dt>מרצה</dt>
                  <dd>{course.lecturer}</dd>
                </>
              )}
              {course.exam_format && (
                <>
                  <dt>מבנה המבחן</dt>
                  <dd>{course.exam_format}</dd>
                </>
              )}
              {course.grade_rules && (
                <>
                  <dt>הרכב הציון</dt>
                  <dd>{course.grade_rules}</dd>
                </>
              )}
              {course.exam_b && (
                <>
                  <dt>מועד ב</dt>
                  <dd>
                    <L>{fmtDate(course.exam_b)}</L>
                  </dd>
                </>
              )}
            </dl>
          </details>
        )}
      </div>

      <nav class="tabs" aria-label="חלקי הקורס" ref={tabs}>
        {TABS.map((t) => (
          <Link to={`/c/${slug}?tab=${t.id}`} replace class={'tabs-item' + (tab === t.id ? ' is-on' : '')} aria-current={tab === t.id ? 'page' : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === 'lessons' && <LessonsTab slug={slug} materialsOnly={course.mode === 'materials'} exam={exam || null} />}
      {tab === 'materials' && <MaterialsTab slug={slug} />}
      {tab === 'practice' && <PracticeTab slug={slug} />}
      {tab === 'past' && <MaterialsTab slug={slug} pastOnly />}
    </Page>
  );
}

// where the train stood when this line was last on the screen, so that it can be seen moving on
const trainWas = new Map<string, number>();

function LessonsTab({ slug, materialsOnly, exam }: { slug: string; materialsOnly: boolean; exam: ExamRow | null }) {
  const list = unitsByCourse.value[slug] || [];
  const [open, setOpen] = useState<Unit | null>(null);
  const near = examIsNear(nextExamOf(slug));
  const here = hereOn(slug);
  const hide = hideCountdown.s.value === '1';
  const line = useRef<HTMLOListElement>(null);
  const train = useRef<HTMLSpanElement>(null);

  // the train stands on its stop; when that changed since the last visit it travels there
  useLayoutEffect(() => {
    const el = train.current;
    const stops = line.current?.querySelectorAll<HTMLElement>('.stop-n');
    if (!el || !here || !stops?.[here.index]) return;
    const topOf = (i: number) => {
      const s = stops[i].getBoundingClientRect();
      return s.top + s.height / 2 - line.current!.getBoundingClientRect().top - el.offsetHeight / 2;
    };
    const place = () => (el.style.insetBlockStart = `${topOf(here.index)}px`);
    place();
    const from = trainWas.get(slug);
    trainWas.set(slug, here.index);
    if (from != null && from !== here.index && stops[from] && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const dy = topOf(from) - topOf(here.index);
      stops[here.index].scrollIntoView({ block: 'center' });
      el.animate?.([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 900, delay: 450, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' });
    }
    else if (justFinished.current) stops[here.index].scrollIntoView({ block: 'center' });
    justFinished.current = false;
    const ro = new ResizeObserver(place);
    ro.observe(line.current!);
    return () => ro.disconnect();
  }, [slug, here?.index, list.length]);

  if (!list.length) return <Empty icon="book" title="עוד אין יחידות בקורס הזה" />;
  return (
    <>
      {materialsOnly && <p class="muted stops-note">בקורס הזה אין שיעורים כתובים. בכל תחנה מחכים הקבצים והתרגולים שלה.</p>}
      {near && <ReviewLink slug={slug} near />}
      <ol class="stops" ref={line}>
        {here && (
          <li class="train stop-train" ref={train as never} aria-hidden="true">
            <L>{here.unit.n}</L>
          </li>
        )}
        {list.map((u) => (
          <Stop u={u} here={here?.unit.id === u.id ? (here.block ? 'read' : 'next') : null} materialsOnly={materialsOnly} onOpen={() => setOpen(u)} />
        ))}
        {exam && (
          <li class="stop stop-last">
            <Link to="/exams" class="stop-link">
              <span class={'roundel' + (hide || exam.days < 0 ? ' is-long' : '')} aria-hidden="true">
                <L>{exam.days < 0 ? '✓' : hide ? shortDay(exam.date) : exam.days}</L>
              </span>
              <span class="stop-main">
                <strong>תחנה אחרונה: המבחן</strong>
                <span>
                  <L>{fmtDate(exam.date)}</L>
                  {exam.time && (
                    <>
                      , <L>{exam.time}</L>
                    </>
                  )}
                </span>
              </span>
            </Link>
          </li>
        )}
      </ol>
      {!near && <ReviewLink slug={slug} />}
      <UnitSheet slug={slug} unit={open} onClose={() => setOpen(null)} />
    </>
  );
}

/** One stop: its number is the lesson, the ring beside it is where I stand with it. */
function Stop({ u, here, materialsOnly, onOpen }: { u: Unit; here: 'read' | 'next' | null; materialsOnly: boolean; onOpen: () => void }) {
  const st = statusOf(u.id);
  const lesson = lessonIndex.value[u.id];
  const done = st !== 'not_started';
  const note = here ? (here === 'read' ? 'כאן עצרת' : 'התחנה הבאה') : lesson ? (done ? STATUS_LABEL[st] : 'שיעור מוכן') : materialsOnly || u.state === 'ready' ? 'קבצים ותרגולים' : UNIT_STATE_LABEL[u.state];
  const body = (
    <>
      <span class="stop-n" data-stop aria-hidden="true">
        <L>{u.n}</L>
      </span>
      <span class="stop-main">
        <strong>{u.title}</strong>
        <span>
          {u.kind !== 'content' && !here && UNIT_KIND_LABEL[u.kind] ? `${UNIT_KIND_LABEL[u.kind]}, ` : ''}
          {note}
        </span>
      </span>
    </>
  );
  return (
    <li class={'stop' + (done ? ' is-done' : '') + (lesson || materialsOnly ? '' : ' is-open') + (here ? ' is-here' : '')}>
      {lesson ? (
        <Link to={`/c/${u.course_slug}/u/${u.id}`} class="stop-link">
          {body}
        </Link>
      ) : (
        <button class="stop-link" onClick={onOpen} aria-haspopup="dialog">
          {body}
        </button>
      )}
      <button class="stop-ring" onClick={onOpen} aria-haspopup="dialog" aria-label={`${u.title}: ${STATUS_LABEL[st]}. פרטים ושינוי סטטוס`}>
        <Ring status={st} size={26} />
      </button>
    </li>
  );
}

/** A stop up close: my status, what to know for the exam, and its files. */
function UnitSheet({ slug, unit, onClose }: { slug: string; unit: Unit | null; onClose: () => void }) {
  const mats = useLoad(() => (unit ? api.listMaterials(slug).catch(() => [] as Material[]) : Promise.resolve([] as Material[])), [slug, unit?.id]);
  const files = (mats.data || []).filter((m) => m.unit_id === unit?.id).sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.sort - b.sort);
  return (
    <Sheet open={!!unit} onClose={onClose} title={unit ? `${unit.n}. ${unit.title}` : ''}>
      {unit && (
        <div class="unit-sheet">
          <StatusPicker unitId={unit.id} />
          {unit.need_to_know && (
            <section>
              <h3 class="h-cat">מה צריך לדעת</h3>
              <p>{unit.need_to_know}</p>
            </section>
          )}
          {lessonIndex.value[unit.id] && (
            <Link to={`/c/${slug}/u/${unit.id}`} class="btn btn-primary btn-block">
              לפתוח את השיעור
            </Link>
          )}
          <section>
            <h3 class="h-cat">קבצים</h3>
            {mats.loading ? (
              <Loading />
            ) : files.length ? (
              <ul class="ruled files">
                {files.map((m) => (
                  <li>
                    <MaterialRow m={m} />
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <p class="muted">עוד לא הועלו קבצים ליחידה הזאת.</p>
                {(mats.data?.length || 0) > 0 && (
                  <Link to={`/c/${slug}?tab=materials`} class="more">
                    לכל חומרי הקורס
                  </Link>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </Sheet>
  );
}

// ---------- materials

export function MaterialRow({ m }: { m: Material }) {
  const meta = (
    <span class="file-meta">
      <span class="file-type">{m.external_url && !m.storage_path ? 'קישור' : typeLabel(m.mime, m.storage_path)}</span>
      {m.size_bytes ? <L>{formatBytes(m.size_bytes)}</L> : null}
    </span>
  );
  if (m.external_url && !m.storage_path)
    return (
      <a class="file" href={safeUrl(m.external_url) || undefined} target="_blank" rel="noopener noreferrer">
        <Icon name="external" />
        <span class="file-title">{m.title}</span>
        {meta}
      </a>
    );
  return (
    <Link to={`/file/m/${m.id}`} class="file">
      <Icon name="file" />
      <span class="file-title">{m.title}</span>
      {meta}
    </Link>
  );
}

/** d.m.yy, as the lesson pages write recording dates ("הרצאה 10.11.26"). */
const shortDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${Number(d)}.${Number(m)}.${y.slice(2)}`;
};

/**
 * The recordings of the course on the college's site: a link to the folder of all of them, then one row
 * per meeting, by date. Nothing is shown when the course has none (or they cannot be loaded).
 */
function RecordingsSection({ slug }: { slug: string }) {
  const { data } = useLoad(() => api.listRecordings(slug).catch(() => [] as Recording[]), [slug]);
  const rows = (data || []).filter((r) => httpUrl(r.url));
  if (!rows.length) return null;
  const folders = rows.filter((r) => r.kind === 'folder');
  const meetings = rows.filter((r) => r.kind !== 'folder' && r.rec_date).sort((a, b) => String(a.rec_date).localeCompare(String(b.rec_date)));
  return (
    <section class="matgroup recgroup" aria-labelledby="mg-recordings">
      <h2 class="h-sec" id="mg-recordings">
        הקלטות
      </h2>
      <p class="rec-help">{RECORDINGS_HELP}</p>
      <ul class="ruled files">
        {folders.map((r) => (
          <li>
            <a class="file file-folder" href={httpUrl(r.url)!} target="_blank" rel="noopener noreferrer">
              <Icon name="folder" />
              <span class="file-title">{r.title?.trim() || RECORDING_KIND_LABEL.folder}</span>
              <Icon name="external" size={18} />
            </a>
          </li>
        ))}
        {meetings.map((r) => {
          const label = `${RECORDING_KIND_LABEL[r.kind]} ${shortDate(r.rec_date!)}`;
          return (
            <li>
              <a class="file" href={httpUrl(r.url)!} target="_blank" rel="noopener noreferrer" aria-label={`${label}, לצפייה בהקלטה (נפתח בלשונית חדשה)`}>
                <Icon name="headphones" />
                <span class="file-title">
                  {label}
                  {(r.title?.trim() || r.note?.trim()) && <small class="file-note">{[r.title?.trim(), r.note?.trim()].filter(Boolean).join(' · ')}</small>}
                </span>
                <span class="file-meta">
                  {r.minutes ? (
                    <span>
                      <L>{r.minutes}</L> דק׳
                    </span>
                  ) : null}
                  <Icon name="external" size={18} />
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MaterialsTab({ slug, pastOnly }: { slug: string; pastOnly?: boolean }) {
  const { data, error, loading, reload } = useLoad(() => api.listMaterials(slug), [slug]);
  const lessons = useLoad(() => (pastOnly ? fetchLessons((unitsByCourse.value[slug] || []).map((u) => u.id)) : Promise.resolve([])), [slug, pastOnly]);
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox text={ERROR_TEXT[error as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={reload} />;
  const all = (data || []).filter((m) => (pastOnly ? m.category === 'past_exam' : true));
  const unitList = unitsByCourse.value[slug] || [];
  const past = lessons.data || [];
  const pastQ = pastOnly ? (lessons.data || []).flatMap(questionsOfLesson).filter((x) => x.source === 'past_exam').length : 0;

  if (pastOnly)
    return (
      <>
        {pastQ > 0 && (
          <Link to={`/c/${slug}/practice?set=past`} class="cta">
            <Icon name="practice" />
            <span>
              <strong>תרגול שאלות ממבחני עבר</strong>
              <small>{questionsWord(pastQ)} עם תשובות והסברים. התשובות לא רשמיות.</small>
            </span>
            <Icon name="forward" />
          </Link>
        )}
        <ExamLinks slug={slug} lessons={past} />
        {all.length ? (
          <ul class="ruled files">
            {all.map((m) => (
              <li>
                <MaterialRow m={m} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon="file" title="עוד לא הועלו מבחני עבר לקורס הזה" />
        )}
      </>
    );

  if (!all.length)
    return (
      <>
        <RecordingsSection slug={slug} />
        <Empty icon="folder" title="עוד לא הועלו חומרים לקורס הזה" />
      </>
    );
  const groups: { key: string; title: string; items: Material[] }[] = [];
  const general = all.filter((m) => !m.unit_id || !unitList.some((u) => u.id === m.unit_id));
  if (general.length) groups.push({ key: 'general', title: 'כללי לקורס', items: general });
  for (const u of unitList) {
    const items = all.filter((m) => m.unit_id === u.id);
    if (items.length) groups.push({ key: u.id, title: `${u.n}. ${u.title}`, items });
  }
  return (
    <div class="matgroups">
      <RecordingsSection slug={slug} />
      {groups.map((g) => (
        <section class="matgroup" aria-labelledby={'mg-' + g.key}>
          <h2 class="h-sec" id={'mg-' + g.key}>
            {g.title}
          </h2>
          {CATEGORY_ORDER.filter((cat) => g.items.some((m) => m.category === cat)).map((cat) => (
            <div class="matcat">
              <h3 class="h-cat">{CATEGORY_LABEL[cat]}</h3>
              <ul class="ruled files">
                {g.items
                  .filter((m) => m.category === cat)
                  .sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, 'he'))
                  .map((m) => (
                    <li>
                      <MaterialRow m={m} />
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

// ---------- practice tab

function PracticeTab({ slug }: { slug: string }) {
  const unitList = unitsByCourse.value[slug] || [];
  const { data, error, loading, reload } = useLoad(() => fetchLessons(unitList.map((u) => u.id)), [slug]);
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox text={ERROR_TEXT[error as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={reload} />;
  const perUnit = unitList
    .map((u) => {
      const l = (data || []).find((x) => x.unit_id === u.id);
      const qs = l ? questionsOfLesson(l) : [];
      const right = qs.filter((x) => practice.value[x.qid] === 'right').length;
      const wrong = qs.filter((x) => practice.value[x.qid] === 'wrong' || practice.value[x.qid] === 'partial').length;
      return { u, total: qs.length, mixed: outsideMocks(qs).length, right, wrong };
    })
    .filter((x) => x.total > 0);
  const total = perUnit.reduce((s, x) => s + x.mixed, 0);
  const wrong = perUnit.reduce((s, x) => s + x.wrong, 0);
  const cards = <CardsLink slug={slug} lessons={data || []} />;
  if (!perUnit.length)
    return (
      <>
        {cards}
        <Empty icon="practice" title="עוד אין שאלות תרגול בקורס הזה">שאלות יופיעו כאן כשיתפרסמו שיעורים עם שאלות.</Empty>
      </>
    );
  return (
    <>
      {total > 0 && <Link to={`/c/${slug}/practice`} class="cta">
        <Icon name="practice" />
        <span>
          <strong>תרגול מכל הקורס</strong>
          <small>{total > ROUND ? `סבב של ${ROUND} שאלות מעורבבות. קודם מה שעוד לא תרגלתם, ואחר כך הטעויות.` : `${questionsWord(total)} מעורבבות`}</small>
        </span>
        <Icon name="forward" />
      </Link>}
      {wrong > 0 && (
        <Link to={`/c/${slug}/practice?set=wrong`} class="cta cta-quiet">
          <Icon name="refresh" />
          <span>
            <strong>רק מה שטעיתי בו</strong>
            <small>{questionsWord(wrong)}</small>
          </span>
          <Icon name="forward" />
        </Link>
      )}
      {cards}
      <ExamLinks slug={slug} lessons={data || []} />
      <h2 class="h-sec">לפי יחידה</h2>
      <ul class="ruled">
        {perUnit.map(({ u, total, right, wrong }) => (
          <li>
            <Link to={`/c/${slug}/u/${u.id}/practice`} class="rowlink">
              <span class="rowlink-main">
                <span class="rowlink-title">
                  {u.n}. {u.title}
                </span>
                <span class="rowlink-sub">
                  {[questionsWord(total), right > 0 && (right === 1 ? 'אחת נכונה' : `${right} נכונות`), wrong > 0 && (wrong === 1 ? 'אחת לחזרה' : `${wrong} לחזרה`), !right && !wrong && 'עוד לא תרגלתם'].filter(Boolean).join(' · ')}
                </span>
              </span>
              <Icon name="forward" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
