import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { CALLOUT_LABEL, ERROR_TEXT, LESSON_STATUS_HELP, LESSON_STATUS_LABEL, LESSON_STATUS_ORDER, ORIGIN_LABEL, ORIGIN_SOFT } from '../copy';
import { clock, fmtDate } from '../lib/dates';
import { useLoad } from '../lib/hooks';
import { loadLesson, saveLesson } from '../lib/offline';
import { answerIndex, questionsOfLesson } from '../lib/questions';
import { loc } from '../lib/router';
import { courseBySlug, lessonIndex, online, positions, savePosition, unitById, unitsByCourse } from '../state';
import { ApiError, type Block, type CalloutKind, type Lesson as LessonT, type Origin } from '../types';
import { Empty, ErrorBox, L, Link, Loading, T } from '../ui/basics';
import { Icon, type IconName } from '../ui/icons';
import { Md } from '../ui/Md';
import { ReportSheet, takeSelection, type ReportTarget } from '../ui/ReportSheet';
import { Page } from '../ui/Shell';
import { Sheet } from '../ui/Sheet';
import { StatusPicker } from '../ui/StatusPicker';
import { MaterialRow } from './Course';

/** Network first; falls back to the copy saved in this device when offline or failing. */
async function fetchLesson(unitId: string): Promise<{ lesson: LessonT | null; saved: boolean }> {
  if (!navigator.onLine) {
    const c = await loadLesson(unitId);
    if (c) return { lesson: c, saved: true };
    throw new ApiError('network');
  }
  try {
    const l = await api.getLesson(unitId);
    if (l) void saveLesson(l);
    return { lesson: l, saved: false };
  } catch (e) {
    const c = await loadLesson(unitId);
    if (c) return { lesson: c, saved: true };
    throw e;
  }
}

const HEB = 'אבגדהוזחטי';
const optLetter = (i: number) => HEB[i] || String(i + 1);

export function Lesson({ slug, unitId }: { slug: string; unitId: string }) {
  const unit = unitById.value[unitId];
  const course = courseBySlug.value[slug];
  const { data, error, loading, reload } = useLoad(() => fetchLesson(unitId), [unitId]);
  const changelog = useLoad(() => api.listChangelog(unitId).catch(() => []), [unitId]);
  const mats = useLoad(() => api.listMaterials(slug).then((m) => m.filter((x) => x.unit_id === unitId)).catch(() => []), [slug, unitId]);
  const [report, setReport] = useState<ReportTarget | null>(null);
  const [tocOpen, setTocOpen] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const startPos = useRef(positions.peek()[unitId]?.block_id || null);
  const lesson = data?.lesson || null;
  const blocks = lesson?.blocks || [];
  const back = `/c/${slug}`;

  const toc = useMemo(() => blocks.filter((b): b is Extract<Block, { type: 'section' }> => b.type === 'section').map((b) => ({ id: b.id, n: b.n, title: b.title })), [lesson]);
  const qCount = useMemo(() => (lesson ? questionsOfLesson(lesson).length : 0), [lesson]);
  const siblings = unitsByCourse.value[slug] || [];
  const idx = siblings.findIndex((u) => u.id === unitId);
  const nextUnit = idx >= 0 ? siblings[idx + 1] : null;

  // deep link to a block (#id), once the blocks are on the page
  useEffect(() => {
    if (!lesson) return;
    const h = loc.value.hash;
    if (h) {
      const el = document.getElementById(h);
      if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 50);
      setResumeDismissed(true);
    }
  }, [lesson, loc.value.hash]);

  // current section (for the mini table of contents) and reading position
  useEffect(() => {
    if (!lesson) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-block]'));
    if (!els.length || !('IntersectionObserver' in window)) return;
    let timer: number | undefined;
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.block!;
          if (e.isIntersecting) visible.add(id);
          else visible.delete(id);
        }
        const firstVisible = els.find((el) => visible.has(el.dataset.block!));
        if (!firstVisible) return;
        const id = firstVisible.dataset.block!;
        const i = blocks.findIndex((b) => b.id === id);
        let sec: string | null = null;
        for (let j = i; j >= 0; j--) if (blocks[j].type === 'section') { sec = blocks[j].id; break; }
        setCurrent(sec);
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (window.scrollY > 200) savePosition(unitId, id);
        }, 1500);
      },
      { rootMargin: '-96px 0px -55% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [lesson]);

  const openReport = (b: Block | null, label: string) =>
    lesson && setReport({ unitId, blockId: b?.id || null, lessonVersion: lesson.version, selectedText: takeSelection(b?.id || null), label });

  const title = (lesson?.meta?.title as string) || unit?.title || 'שיעור';
  const resumeBlock = startPos.current && blocks.findIndex((b) => b.id === startPos.current) > 1 ? blocks.find((b) => b.id === startPos.current) : null;
  const currentTitle = toc.find((t) => t.id === current)?.title;

  const jump = (id: string) => {
    setTocOpen(false);
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 80);
  };

  return (
    <Page
      title={unit ? unit.title : 'שיעור'}
      back={back}
      inner
      accent={`var(--c-${slug})`}
      footer={unit && lesson ? <StatusPicker unitId={unitId} compact /> : undefined}
      actions={
        lesson && (
          <button class="iconbtn" onClick={() => openReport(null, 'השיעור כולו')} aria-label="דיווח על טעות בשיעור">
            <Icon name="flag" />
          </button>
        )
      }
    >
      {loading && !data && <Loading label="טוען את השיעור…" />}
      {error && !data && (
        <ErrorBox
          text={error === 'network' ? (online.value ? ERROR_TEXT.network : 'אין חיבור, והשיעור הזה עוד לא נשמר במכשיר. שיעורים נשמרים לקריאה בלי חיבור אחרי שפותחים אותם פעם אחת.') : ERROR_TEXT.unknown}
          onRetry={reload}
        />
      )}
      {data && !lesson && (
        <Empty icon="book" title="לשיעור הזה עוד אין טקסט" action={<Link to={`/c/${slug}?tab=materials`} class="btn">לחומרי הקורס</Link>}>
          ייתכן שהוא בהכנה. בינתיים אפשר להיעזר בחומרים של הקורס.
        </Empty>
      )}

      {lesson && (
        <article class="lesson">
          <header class="lesson-head">
            <p class="lesson-course">
              <Link to={back}>{course?.title}</Link>
              {unit && (
                <>
                  {' '}
                  · יחידה <L>{unit.n}</L>
                </>
              )}
            </p>
            <h2 class="lesson-title">{title}</h2>
            {lesson.meta?.subtitle && <p class="lesson-sub">{String(lesson.meta.subtitle)}</p>}
            <ol class="ladder" aria-label="מצב הבדיקה של השיעור">
              {LESSON_STATUS_ORDER.map((s, i) => {
                const cur = LESSON_STATUS_ORDER.indexOf(lesson.status);
                return (
                  <li class={i < cur ? 'is-done' : i === cur ? 'is-cur' : ''} aria-current={i === cur ? 'step' : undefined}>
                    <span class="ladder-dot" aria-hidden="true" />
                    {LESSON_STATUS_LABEL[s]}
                  </li>
                );
              })}
            </ol>
            <p class="lesson-meta">
              {LESSON_STATUS_HELP[lesson.status]} גרסה <L>{lesson.version}</L>, עודכן <L>{fmtDate(lesson.updated_at)}</L>
              {lesson.meta?.est_minutes ? (
                <>
                  , כ-<L>{Number(lesson.meta.est_minutes)}</L> דקות קריאה
                </>
              ) : null}
              .
            </p>
            {data?.saved && (
              <p class="note">
                <Icon name="offline" size={18} /> מוצג העותק שנשמר במכשיר. ייתכן שיש גרסה חדשה יותר.
              </p>
            )}
            {(changelog.data?.length || 0) > 0 && (
              <details class="fold">
                <summary>מה השתנה בשיעור ({changelog.data!.length})</summary>
                <ul class="changes">
                  {changelog.data!.map((c) => (
                    <li>
                      <L>{fmtDate(c.created_at)}</L> {c.note}{' '}
                      {c.block_id && blocks.some((b) => b.id === c.block_id) && (
                        <button class="linkbtn" onClick={() => jump(c.block_id!)}>
                          למקום בשיעור
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </header>

          {resumeBlock && !resumeDismissed && (
            <div class="resume" role="status">
              <span>
                עצרת ב: <strong>{blockLabel(resumeBlock)}</strong>
              </span>
              <button
                class="btn btn-small"
                onClick={() => {
                  setResumeDismissed(true);
                  jump(resumeBlock.id);
                }}
              >
                להמשיך משם
              </button>
              <button class="iconbtn" aria-label="סגירה" onClick={() => setResumeDismissed(true)}>
                <Icon name="x" size={18} />
              </button>
            </div>
          )}

          {toc.length > 1 && (
            <>
              <button class="toc-bar" onClick={() => setTocOpen(true)} aria-haspopup="dialog">
                <Icon name="track" size={18} />
                <span class="toc-bar-text">{currentTitle || 'תוכן השיעור'}</span>
                <Icon name="down" size={18} />
              </button>
              <nav class="toc-side" aria-label="תוכן השיעור">
                <p class="toc-h">בשיעור הזה</p>
                <ol>
                  {toc.map((t) => (
                    <li>
                      <a href={'#' + t.id} class={current === t.id ? 'is-on' : ''} onClick={(e) => (e.preventDefault(), jump(t.id))}>
                        {t.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
              <Sheet open={tocOpen} onClose={() => setTocOpen(false)} title="תוכן השיעור">
                <ol class="toc-list">
                  {toc.map((t) => (
                    <li>
                      <button class={current === t.id ? 'is-on' : ''} onClick={() => jump(t.id)}>
                        {t.n != null && <L>{t.n}</L>} {t.title}
                      </button>
                    </li>
                  ))}
                </ol>
              </Sheet>
            </>
          )}

          <div class="lesson-body">
            {blocks.map((b) => (
              <BlockView b={b} key={b.id} onReport={() => openReport(b, blockLabel(b))} />
            ))}
          </div>

          <footer class="lesson-end">
            {(mats.data?.length || 0) > 0 && (
              <section aria-labelledby="lm-h">
                <h3 class="h-sec" id="lm-h">
                  חומרי היחידה
                </h3>
                <ul class="ruled files">
                  {mats.data!.map((m) => (
                    <li>
                      <MaterialRow m={m} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {qCount > 0 && (
              <Link to={`/c/${slug}/u/${unitId}/practice`} class="cta">
                <Icon name="practice" />
                <span>
                  <strong>לתרגל את היחידה</strong>
                  <small>{qCount} שאלות, שאלה אחת בכל מסך</small>
                </span>
                <Icon name="forward" />
              </Link>
            )}
            {nextUnit && lessonIndex.value[nextUnit.id] ? (
              <Link to={`/c/${slug}/u/${nextUnit.id}`} class="cta cta-quiet">
                <Icon name="book" />
                <span>
                  <strong>היחידה הבאה</strong>
                  <small>
                    {nextUnit.n}. {nextUnit.title}
                  </small>
                </span>
                <Icon name="forward" />
              </Link>
            ) : (
              <Link to={back} class="more">
                חזרה לרשימת היחידות
              </Link>
            )}
          </footer>
        </article>
      )}
      <ReportSheet target={report} onClose={() => setReport(null)} />
    </Page>
  );
}

function blockLabel(b: Block): string {
  switch (b.type) {
    case 'section':
      return b.title;
    case 'summary':
      return 'תקציר';
    case 'sources':
      return 'טבלת המקורות';
    case 'listen':
      return 'מה לשמוע';
    case 'callout':
      return CALLOUT_LABEL[b.kind] || 'הערה';
    case 'table':
      return b.caption || 'טבלה';
    case 'concepts':
      return 'מושגים';
    case 'thinker_card':
      return b.thinker;
    case 'past_exam':
      return 'שאלה ממבחן עבר';
    case 'mcq':
      return 'שאלת תרגול';
    case 'written':
      return 'שאלה פתוחה';
    case 'reading_guide':
      return 'הנחיית קריאה';
    case 'quick_check':
      return 'בדיקה מהירה';
    case 'not_covered':
      return 'מה לא נכלל';
    default:
      return 'חלק בשיעור';
  }
}

function OriginBadge({ origin }: { origin?: Origin }) {
  if (!origin || !ORIGIN_LABEL[origin]) return null;
  return <span class={'origin' + (ORIGIN_SOFT.includes(origin) ? ' origin-soft' : '')}>{ORIGIN_LABEL[origin]}</span>;
}

function ListenChip({ rec, from, to, required }: { rec?: string | null; from?: number | null; to?: number | null; required?: boolean }) {
  if (!rec) return null;
  return (
    <span class="listen-chip">
      <Icon name="headphones" size={16} />
      <span>{rec}</span>
      {from != null && (
        <L>
          {clock(from)}
          {to != null ? `–${clock(to)}` : ''}
        </L>
      )}
      {required != null && <span class={'req' + (required ? ' is-req' : '')}>{required ? 'חובה' : 'רשות'}</span>}
    </span>
  );
}

function Refs({ refs }: { refs?: string[] }) {
  if (!refs?.length) return null;
  return (
    <p class="refs">
      <span>מקור: </span>
      {refs.join(' · ')}
    </p>
  );
}

const cell = (v: string | ComponentChildren) => (typeof v === 'string' ? <T>{v}</T> : v);

/** Table that turns into stacked cards under 600px (CSS, using data-label). */
function DataTable({ caption, cols, rows }: { caption?: string; cols: string[]; rows: (string | ComponentChildren)[][] }) {
  return (
    <div class="tbl-wrap">
      <table class="tbl">
        {caption && <caption>{caption}</caption>}
        <thead>
          <tr>
            {cols.map((c) => (
              <th scope="col">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr>
              {cols.map((c, i) => (i === 0 ? <th scope="row" data-label={c}>{cell(r[i])}</th> : <td data-label={c}>{cell(r[i])}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const CALLOUT_ICON: Record<CalloutKind, IconName> = { discrepancy: 'alert', lecturer_view: 'megaphone', fact_check: 'check', exam_tip: 'flag', unrecorded: 'offline' };
const CONFIDENCE: Record<string, string> = { high: 'ביטחון גבוה בתשובה', disputed: 'התשובה שנויה במחלוקת', open: 'אין תשובה מוסכמת' };

function Unofficial({ official, confidence }: { official: boolean; confidence?: string }) {
  return (
    <p class="badges">
      {!official && <span class="badge badge-warn">תשובה לא רשמית</span>}
      {confidence && CONFIDENCE[confidence] && <span class={'badge' + (confidence === 'high' ? '' : ' badge-warn')}>{CONFIDENCE[confidence]}</span>}
    </p>
  );
}

function Options({ options, correct, reveal }: { options: string[]; correct: number; reveal?: boolean }) {
  return (
    <ol class="opts">
      {options.map((o, i) => (
        <li class={reveal && i === correct ? 'is-right' : ''}>
          <span class="opt-l">{optLetter(i)}.</span>
          <span><T>{o}</T></span>
          {reveal && i === correct && <Icon name="check" size={18} />}
        </li>
      ))}
    </ol>
  );
}

function BlockView({ b, onReport }: { b: Block; onReport: () => void }) {
  const body = renderBlock(b);
  if (!body) return null;
  return (
    <section class={`blk blk-${b.type}`} id={b.id} data-block={b.id}>
      {body}
      <button class="blk-report" onClick={onReport} aria-label={`דיווח על טעות: ${blockLabel(b)}`} title="דיווח על טעות">
        <Icon name="flag" size={16} />
        <span>דיווח על טעות</span>
      </button>
    </section>
  );
}

function renderBlock(b: Block): ComponentChildren {
  switch (b.type) {
    case 'summary':
      return (
        <>
          <p class="lead"><T>{b.text}</T></p>
          {b.exam_relevance && (
            <p class="exam-rel">
              <strong>למבחן: </strong>
              <T>{b.exam_relevance}</T>
            </p>
          )}
        </>
      );
    case 'sources':
      return (
        <details class="fold">
          <summary>על מה השיעור מבוסס ({b.rows.length} מקורות)</summary>
          <DataTable cols={['מקור', 'מה נלקח ממנו', 'סימון בשיעור']} rows={b.rows.map((r) => [r.src, r.gives, r.marked_as || ''])} />
        </details>
      );
    case 'listen':
      return (
        <>
          <h3 class="blk-h">
            <Icon name="headphones" size={18} /> מה לשמוע בהקלטות
          </h3>
          <ul class="listen">
            {b.rows.map((r) => (
              <li>
                <ListenChip rec={r.rec} from={r.from} to={r.to} required={!!r.required} />
                <span class="listen-topic"><T>{r.topic}</T></span>
              </li>
            ))}
          </ul>
        </>
      );
    case 'section':
      return (
        <>
          <h3 class="sec-h">
            {b.n != null && (
              <span class="sec-n" aria-hidden="true">
                <L>{b.n}</L>
              </span>
            )}
            {b.title}
          </h3>
          <p class="sec-meta">
            <OriginBadge origin={b.origin} />
            <ListenChip rec={b.rec} from={b.from} to={b.to} />
          </p>
          <Md src={b.body_md} />
          <Refs refs={b.refs} />
        </>
      );
    case 'callout':
      return (
        <div class={`callout callout-${b.kind}`}>
          <p class="callout-h">
            <Icon name={CALLOUT_ICON[b.kind] || 'info'} size={18} /> {CALLOUT_LABEL[b.kind] || 'הערה'}
          </p>
          <Md src={b.text} />
        </div>
      );
    case 'table':
      return <DataTable caption={b.caption} cols={b.cols || []} rows={b.rows || []} />;
    case 'concepts':
      return (
        <>
          <h3 class="blk-h">מושגים</h3>
          <dl class="concepts">
            {b.rows.map((r) => (
              <div>
                <dt>
                  {r.term}
                  {r.aliases?.map((a) => (
                    <span class="alias">
                      <L>{a}</L>
                    </span>
                  ))}
                </dt>
                <dd>
                  <T>{r.def}</T>
                  {(r.by || r.t != null) && (
                    <span class="concept-by">
                      {r.by}
                      {r.t != null && (
                        <>
                          {' '}
                          <L>{clock(r.t)}</L>
                        </>
                      )}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </>
      );
    case 'thinker_card':
      return (
        <div class="thinker">
          <h3 class="thinker-name">{b.thinker}</h3>
          <dl>
            <dt>השאלה</dt>
            <dd><T>{b.question}</T></dd>
            <dt>התשובה</dt>
            <dd><T>{b.answer}</T></dd>
            <dt>הטיעון</dt>
            <dd><T>{b.argument}</T></dd>
            <dt>ההתנגדות</dt>
            <dd><T>{b.objection}</T></dd>
          </dl>
        </div>
      );
    case 'past_exam': {
      const correct = answerIndex(b.options, b.answer);
      return (
        <div class="q">
          <p class="q-kicker">
            ממבחן עבר{b.also_in?.length ? ` · הופיעה גם ב: ${b.also_in.join(', ')}` : ''}
          </p>
          <p class="q-stem"><T>{b.stem}</T></p>
          {b.kind === 'mcq' && b.options?.length ? <Options options={b.options} correct={-1} /> : null}
          <details class="answer">
            <summary>הצגת התשובה</summary>
            <Unofficial official={!!b.official_key} confidence={b.confidence} />
            {b.kind === 'mcq' && b.options?.length && correct >= 0 ? (
              <p class="answer-main">
                התשובה: {optLetter(correct)}. <T>{b.options[correct]}</T>
              </p>
            ) : (
              <p class="answer-main"><T>{String(b.answer ?? '')}</T></p>
            )}
            {b.explanation && <Md src={b.explanation} />}
            <Refs refs={b.refs} />
          </details>
        </div>
      );
    }
    case 'mcq': {
      const correct = answerIndex(b.options, b.answer);
      return (
        <div class="q">
          <p class="q-kicker">שאלת תרגול{b.tags?.length ? ` · ${b.tags.join(', ')}` : ''}</p>
          <p class="q-stem"><T>{b.stem}</T></p>
          <Options options={b.options || []} correct={-1} />
          <details class="answer">
            <summary>הצגת התשובה</summary>
            {correct >= 0 && (
              <p class="answer-main">
                התשובה: {optLetter(correct)}. <T>{b.options[correct]}</T>
              </p>
            )}
            {b.explanation && <Md src={b.explanation} />}
          </details>
        </div>
      );
    }
    case 'written':
      return (
        <div class="q">
          <p class="q-kicker">שאלה פתוחה{b.limit ? ` · ${b.limit}` : ''}</p>
          <p class="q-stem"><T>{b.stem}</T></p>
          <details class="answer">
            <summary>הצגת תשובה לדוגמה</summary>
            <Md src={b.model_answer} />
            {b.must_include?.length ? (
              <>
                <p class="answer-h">מה חייב להופיע בתשובה</p>
                <ul class="must">
                  {b.must_include.map((m) => (
                    <li><T>{m}</T></li>
                  ))}
                </ul>
              </>
            ) : null}
          </details>
        </div>
      );
    case 'reading_guide':
      return (
        <div class="guide">
          <h3 class="blk-h">
            <Icon name="book" size={18} /> הנחיית קריאה
          </h3>
          <Md src={b.text} />
          {b.questions?.length ? (
            <ol class="guide-q">
              {b.questions.map((q) => (
                <li><T>{q}</T></li>
              ))}
            </ol>
          ) : null}
        </div>
      );
    case 'quick_check':
      return (
        <>
          <h3 class="blk-h">בדיקה מהירה</h3>
          <ul class="quick">
            {b.items.map((it) => (
              <li>
                <details class="answer">
                  <summary><T>{it.q}</T></summary>
                  <p class="answer-main"><T>{it.a}</T></p>
                </details>
              </li>
            ))}
          </ul>
        </>
      );
    case 'not_covered':
      return (
        <div class="notcov">
          <h3 class="blk-h">מה לא נכלל בשיעור</h3>
          <ul>
            {b.items.map((it) => (
              <li>
                <span class="tag">{it.kind}</span> <T>{it.text}</T>
              </li>
            ))}
          </ul>
        </div>
      );
    default:
      return null; // unknown block types are skipped instead of breaking the page
  }
}
