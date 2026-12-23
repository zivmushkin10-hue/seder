import { useState } from 'preact/hooks';
import { api } from '../api';
import { CATEGORY_LABEL, CATEGORY_ORDER, ERROR_TEXT, LESSON_STATUS_LABEL, RECORDING_KIND_LABEL, RECORDINGS_HELP, STATUS_LABEL, UNIT_KIND_LABEL, UNIT_STATE_LABEL } from '../copy';
import { fmtDate, inDays } from '../lib/dates';
import { examRows } from '../lib/exams';
import { formatBytes, safeUrl, typeLabel } from '../lib/files';
import { useLoad } from '../lib/hooks';
import { httpUrl } from '../lib/labels';
import { outsideMocks, questionsOfLesson } from '../lib/questions';
import { loc } from '../lib/router';
import { courseBySlug, courseCounts, hideCountdown, lessonIndex, practice, statusOf, unitsByCourse } from '../state';
import type { Material, Recording, Unit } from '../types';
import { Empty, ErrorBox, L, Link, Loading } from '../ui/basics';
import { CardsLink, ExamLinks } from '../ui/ExamLinks';
import { Icon } from '../ui/icons';
import { Ring } from '../ui/Ring';
import { Page } from '../ui/Shell';
import { StatusPicker } from '../ui/StatusPicker';

type Tab = 'lessons' | 'materials' | 'practice' | 'past';
const TABS: { id: Tab; label: string }[] = [
  { id: 'lessons', label: 'שיעורים' },
  { id: 'materials', label: 'חומרים' },
  { id: 'practice', label: 'תרגול' },
  { id: 'past', label: 'מבחני עבר' },
];

export function Course({ slug }: { slug: string }) {
  const course = courseBySlug.value[slug];
  if (!course)
    return (
      <Page title="קורס" back="/courses">
        <Empty title="הקורס לא נמצא" action={<Link to="/courses" class="btn">לרשימת הקורסים</Link>} />
      </Page>
    );
  const q = loc.value.query.get('tab') as Tab | null;
  const tab: Tab = q && TABS.some((t) => t.id === q) ? q : course.mode === 'materials' ? 'materials' : 'lessons';
  const exam = examRows('exam_a').find((r) => r.course.slug === slug);
  const c = courseCounts(slug);
  const hide = hideCountdown.s.value === '1';

  return (
    <Page title={course.title} back="/courses" accent={`var(--c-${slug})`}>
      <div class="course-head">
        {exam && (
          <p class="course-when">
            מבחן מועד א: <L>{fmtDate(exam.date)}</L>
            {!hide && exam.days >= 0 && <strong> · {inDays(exam.days)}</strong>}
          </p>
        )}
        <p class="course-count">
          {c.ready} מתוך {c.total} יחידות מוכנות
        </p>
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

      <nav class="tabs" aria-label="חלקי הקורס">
        {TABS.map((t) => (
          <Link to={`/c/${slug}?tab=${t.id}`} replace class={'tabs-item' + (tab === t.id ? ' is-on' : '')} aria-current={tab === t.id ? 'page' : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === 'lessons' && <LessonsTab slug={slug} materialsOnly={course.mode === 'materials'} />}
      {tab === 'materials' && <MaterialsTab slug={slug} />}
      {tab === 'practice' && <PracticeTab slug={slug} />}
      {tab === 'past' && <MaterialsTab slug={slug} pastOnly />}
    </Page>
  );
}

function LessonsTab({ slug, materialsOnly }: { slug: string; materialsOnly: boolean }) {
  const list = unitsByCourse.value[slug] || [];
  const [open, setOpen] = useState<string | null>(null);
  if (!list.length) return <Empty icon="book" title="עוד אין יחידות בקורס הזה" />;
  return (
    <>
      {materialsOnly && <p class="note">בקורס הזה אין שיעורים כתובים. היחידות כאן משמשות למעקב, והחומרים נמצאים בלשונית "חומרים".</p>}
      <ol class="units">
        {list.map((u) => (
          <UnitRow u={u} open={open === u.id} onToggle={() => setOpen(open === u.id ? null : u.id)} />
        ))}
      </ol>
    </>
  );
}

export function UnitRow({ u, open, onToggle }: { u: Unit; open: boolean; onToggle: () => void }) {
  const st = statusOf(u.id);
  const lesson = lessonIndex.value[u.id];
  const body = (
    <>
      <span class="unit-n">
        <L>{u.n}</L>
      </span>
      <span class="unit-main">
        <span class="unit-title">{u.title}</span>
        <span class="unit-sub">
          {u.kind !== 'content' && <span class="tag">{UNIT_KIND_LABEL[u.kind]}</span>}
          {lesson ? <span>{LESSON_STATUS_LABEL[lesson.status]}</span> : <span class={'tag tag-' + u.state}>{u.state === 'ready' ? 'בלי שיעור כתוב' : UNIT_STATE_LABEL[u.state]}</span>}
        </span>
      </span>
    </>
  );
  return (
    <li class={'unit' + (open ? ' is-open' : '')}>
      <div class="unit-row">
        <button class="unit-ring" onClick={onToggle} aria-expanded={open} aria-label={`הסטטוס שלי: ${STATUS_LABEL[st]}. שינוי`}>
          <Ring status={st} size={26} />
        </button>
        {lesson ? (
          <Link to={`/c/${u.course_slug}/u/${u.id}`} class="unit-link">
            {body}
            <Icon name="forward" />
          </Link>
        ) : (
          <div class="unit-link is-off">{body}</div>
        )}
      </div>
      {open && (
        <div class="unit-pick">
          <StatusPicker unitId={u.id} onPicked={onToggle} />
          {u.need_to_know && <p class="unit-need">{u.need_to_know}</p>}
        </div>
      )}
    </li>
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
  const lessons = useLoad(() => (pastOnly ? api.listLessons((unitsByCourse.value[slug] || []).map((u) => u.id)) : Promise.resolve([])), [slug, pastOnly]);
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
              <small>{pastQ} שאלות עם תשובות והסברים. התשובות לא רשמיות.</small>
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
  const { data, error, loading, reload } = useLoad(() => api.listLessons(unitList.map((u) => u.id)), [slug]);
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
          <small>{total} שאלות, שאלה אחת בכל מסך</small>
        </span>
        <Icon name="forward" />
      </Link>}
      {wrong > 0 && (
        <Link to={`/c/${slug}/practice?set=wrong`} class="cta cta-quiet">
          <Icon name="refresh" />
          <span>
            <strong>רק מה שטעיתי בו</strong>
            <small>{wrong} שאלות</small>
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
                  {total} שאלות{right + wrong > 0 ? ` · ${right} נכונות, ${wrong} לחזרה` : ' · עוד לא תרגלת'}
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
