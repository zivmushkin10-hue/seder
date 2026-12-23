import { createContext, type ComponentChildren } from 'preact';
import { useContext, useEffect, useErrorBoundary, useMemo, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { BOX_LABEL, CALLOUT_LABEL, ERROR_TEXT, LESSON_STATUS_HELP, LESSON_STATUS_LABEL, LESSON_STATUS_ORDER, ORIGIN_LABEL, RECORDINGS_HELP, STATUS_LABEL } from '../copy';
import { fmtDate } from '../lib/dates';
import { figureHasData } from '../lib/figures';
import { useLoad } from '../lib/hooks';
import { groupByRec, groupRefs, lineName, recLabel, recUrl } from '../lib/labels';
import { estimateMinutes } from '../lib/lessonStats';
import { fetchLesson } from '../lib/lessons';
import { answerIndex, isUndecided, mockExams, openAnswer, questionsOfLesson } from '../lib/questions';
import { loc, navigate } from '../lib/router';
import { norm } from '../lib/text';
import { courseBySlug, lessonIndex, online, positions, savePosition, setStatus, statusOf, unitById, unitsByCourse } from '../state';
import { type Block, type ListenBlock, type Recording, type SectionBlock } from '../types';
import { Empty, ErrorBox, L, Link, Loading, T } from '../ui/basics';
import { Callout, Compare, Concepts, Definition, Example, KeyPoint, OriginBadge, Remember } from '../ui/blocks';
import { ExamBadges, ExamKicker, OpenKeyNote } from '../ui/exam';
import { MockLinks } from '../ui/ExamLinks';
import { FigureView } from '../ui/figures';
import { Icon } from '../ui/icons';
import { Md, MdInline } from '../ui/Md';
import { ReportSheet, takeSelection, type ReportTarget } from '../ui/ReportSheet';
import { Ring } from '../ui/Ring';
import { Page } from '../ui/Shell';
import { Sheet } from '../ui/Sheet';
import { StatusPicker } from '../ui/StatusPicker';
import { MaterialRow } from './Course';

/** The course's recordings (table `recordings`), for turning a recording id of the lesson into a link. */
const Recordings = createContext<Recording[]>([]);

const HEB = 'אבגדהוזחטי';
const optLetter = (i: number) => HEB[i] || String(i + 1);

/** A section without a number is a sub-section, unless `level` says otherwise. */
const isSub = (b: SectionBlock) => (b.level != null ? b.level === 2 : b.n == null);
/** A sources note longer than this is folded away under the header. */
const LONG_NOTE = 180;

interface TocItem {
  id: string;
  n: SectionBlock['n'];
  title: string;
  subs: { id: string; title: string }[];
}

export function Lesson({ slug, unitId }: { slug: string; unitId: string }) {
  const unit = unitById.value[unitId];
  const course = courseBySlug.value[slug];
  const { data, error, loading, reload } = useLoad(() => fetchLesson(unitId), [unitId]);
  const changelog = useLoad(() => api.listChangelog(unitId).catch(() => []), [unitId]);
  const mats = useLoad(() => api.listMaterials(slug).then((m) => m.filter((x) => x.unit_id === unitId)).catch(() => []), [slug, unitId]);
  const recordings = useLoad(() => api.listRecordings(slug).catch(() => [] as Recording[]), [slug]);
  const [report, setReport] = useState<ReportTarget | null>(null);
  const [tocOpen, setTocOpen] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const [reading, setReading] = useState(false);

  // Reading in full screen: the app's own bars go away, and where the browser allows it (not on iPhone) so do the browser's.
  const enterReading = () => {
    setReading(true);
    const el = document.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> };
    try {
      el.requestFullscreen?.().catch(() => {});
    } catch {
      /* reading mode without the browser's full screen */
    }
  };
  const exitReading = () => {
    setReading(false);
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  };
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('is-reading', reading);
    if (!reading) return;
    const onFs = () => {
      if (!document.fullscreenElement) setReading(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement && !root.classList.contains('sheet-open')) setReading(false);
    };
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('keydown', onKey);
      root.classList.remove('is-reading');
    };
  }, [reading]);
  useEffect(
    () => () => {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    },
    [],
  );
  const startPos = useRef(positions.peek()[unitId]?.block_id || null);
  const lesson = data?.lesson || null;
  const blocks = lesson?.blocks || [];
  const back = `/c/${slug}`;
  const [panel, setPanel] = useState<'files' | 'terms' | 'status' | null>(null);
  const [term, setTerm] = useState<LessonTerm | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const terms = useMemo(() => (lesson ? termsOf(lesson.blocks) : []), [lesson]);
  const files = mats.data || [];
  const recs = useMemo(() => {
    const rows = blocks.flatMap((b) => (b?.type === 'listen' ? groupByRec(b.rows) : []));
    return rows.map((g) => ({ label: recLabel(g.rec) || 'הקלטה', url: recUrl(recordings.data || [], g.rec, g.url) })).filter((r): r is { label: string; url: string } => !!r.url);
  }, [lesson, recordings.data]);

  // a term of this lesson's glossary, where the text sets it in bold, opens its definition on the spot
  useEffect(() => {
    if (!lesson || !bodyRef.current || !terms.length) return;
    const byName = new Map(terms.flatMap((t) => t.names.map((n) => [n, t] as const)));
    const seen = new Set<LessonTerm>();
    for (const el of bodyRef.current.querySelectorAll<HTMLElement>('.blk-section .md strong, .blk-text .md strong')) {
      const t = byName.get(norm((el.textContent || '').replace(/[.,:;?]+$/, '')));
      if (!t || seen.has(t) || el.closest('a, button, mark')) continue;
      seen.add(t);
      el.classList.add('term');
      el.dataset.gloss = String(terms.indexOf(t));
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-haspopup', 'dialog');
    }
  }, [lesson, terms]);
  const onTerm = (e: Event) => {
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-gloss]') : null;
    if (!el) return;
    e.preventDefault();
    setTerm(terms[Number(el.dataset.gloss)] || null);
  };

  // numbered sections, each with the sub-sections that follow it
  const toc = useMemo(() => {
    const out: TocItem[] = [];
    for (const b of blocks) {
      if (b.type !== 'section') continue;
      if (isSub(b) && out.length) out[out.length - 1].subs.push({ id: b.id, title: b.title });
      else out.push({ id: b.id, n: b.n, title: b.title, subs: [] });
    }
    return out;
  }, [lesson]);
  const hasMocks = useMemo(() => !!lesson && mockExams(lesson).length > 0, [lesson]);
  const qCount = useMemo(() => (lesson ? questionsOfLesson(lesson).length : 0), [lesson]);
  const minutes = useMemo(() => (lesson ? Number(lesson.meta?.est_minutes) || estimateMinutes(lesson.blocks) : 0), [lesson]);
  const siblings = unitsByCourse.value[slug] || [];
  const idx = siblings.findIndex((u) => u.id === unitId);
  const nextStop = idx >= 0 ? siblings.slice(idx + 1).find((u) => lessonIndex.value[u.id]) : null;

  // deep link to a block (#id), once the blocks are on the page
  useEffect(() => {
    if (!lesson) return;
    const h = loc.value.hash;
    if (!h) return;
    setResumeDismissed(true);
    return showTarget(h, loc.value.query.get('term'));
  }, [lesson, loc.value.hash, loc.value.query.get('term')]);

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

  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = endRef.current;
    const root = document.documentElement;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => root.classList.toggle('lesson-end-seen', e.isIntersecting), { rootMargin: '0px 0px -120px 0px' });
    io.observe(el);
    return () => {
      io.disconnect();
      root.classList.remove('lesson-end-seen');
    };
  }, [lesson]);

  const openReport = (b: Block | null, label: string) =>
    lesson && setReport({ unitId, blockId: b?.id || null, lessonVersion: lesson.version, selectedText: takeSelection(b?.id || null), label });

  const title = lesson?.meta?.title || unit?.title || 'שיעור';
  const sourcesNote = typeof lesson?.meta?.sources_note === 'string' ? lesson.meta.sources_note.trim() : '';
  const resumeBlock = startPos.current && blocks.findIndex((b) => b.id === startPos.current) > 1 ? blocks.find((b) => b.id === startPos.current) : null;
  const currentTitle = toc.flatMap((t) => [t, ...t.subs]).find((t) => t.id === current)?.title;

  const jump = (id: string) => {
    setTocOpen(false);
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 80);
  };

  return (
    <Page
      title={unit ? unit.title : 'שיעור'}
      back={back}
      inner
      wide
      accent={`var(--c-${slug})`}
      backLabel={`חזרה לקו ${lineName(course)}`}
      footer={
        unit && lesson ? (
          <div class="lesson-bar">
            {(files.length > 0 || recs.length > 0) && <button onClick={() => setPanel('files')}>חומרים</button>}
            {terms.length > 0 && <button onClick={() => setPanel('terms')}>מושגים</button>}
            <button onClick={() => setPanel('status')} aria-label={`הסטטוס שלי: ${STATUS_LABEL[statusOf(unitId)]}. שינוי`}>
              <Ring status={statusOf(unitId)} size={20} /> {STATUS_LABEL[statusOf(unitId)]}
            </button>
          </div>
        ) : undefined
      }
      actions={
        lesson && (
          <>
            <button class="iconbtn" onClick={enterReading} aria-label="קריאה במסך מלא" title="קריאה במסך מלא">
              <Icon name="expand" />
            </button>
            <button class="iconbtn" onClick={() => openReport(null, 'השיעור כולו')} aria-label="דיווח על טעות בשיעור">
              <Icon name="flag" />
            </button>
          </>
        )
      }
    >
      {(unit || lesson) && !(error && !data) && (
        <div class="cover">
          <div class="cover-in">
            <div class="cover-top">
              {unit && (
                <span class="roundel roundel-inv roundel-big" data-head-stop aria-hidden="true">
                  <L>{unit.n}</L>
                </span>
              )}
              <h2 class="lesson-title">{title}</h2>
            </div>
            {lesson?.meta?.subtitle && (
              <p class="lesson-sub">
                <T>{String(lesson.meta.subtitle)}</T>
              </p>
            )}
            {lesson && (
              <>
                <p class="glance">
                  כ-<L>{minutes}</L> דקות קריאה, <L>{qCount}</L> שאלות. עודכן ב-<L>{fmtDate(lesson.updated_at)}</L>
                </p>
                <div class="cover-actions">
                  {resumeBlock && !resumeDismissed ? (
                    <button
                      class="cover-start"
                      onClick={() => {
                        setResumeDismissed(true);
                        jump(resumeBlock.id);
                      }}
                    >
                      להמשיך מאיפה שעצרת
                    </button>
                  ) : (
                    blocks.length > 0 && (
                      <button class="cover-start" onClick={() => jump(blocks[0].id)}>
                        להתחיל לקרוא
                      </button>
                    )
                  )}
                  <button class="read-toggle" onClick={reading ? exitReading : enterReading} aria-pressed={reading}>
                    {reading ? 'יציאה ממסך מלא' : 'מסך מלא'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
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

      {lesson && reading && (
        <button class="read-exit" onClick={exitReading} aria-label="יציאה ממסך מלא" title="יציאה ממסך מלא">
          <Icon name="shrink" />
        </button>
      )}
      {lesson && (
        <article class="lesson">
          <header class="lesson-head">
            <div class="lesson-status">
              <div class="ladder-track" aria-hidden="true">
                {LESSON_STATUS_ORDER.map((_, i) => (
                  <span class={i <= LESSON_STATUS_ORDER.indexOf(lesson.status) ? 'is-on' : ''} />
                ))}
              </div>
              <ol class="ladder" aria-label="מצב הבדיקה של השיעור">
                {LESSON_STATUS_ORDER.map((st, i) => {
                  const cur = LESSON_STATUS_ORDER.indexOf(lesson.status);
                  return (
                    <li class={i < cur ? 'is-done' : i === cur ? 'is-cur' : ''} aria-current={i === cur ? 'step' : undefined}>
                      {LESSON_STATUS_LABEL[st]}
                    </li>
                  );
                })}
              </ol>
              <p class="lesson-meta">{LESSON_STATUS_HELP[lesson.status]}</p>
            </div>
            {data?.saved && (
              <p class="note">
                <Icon name="offline" size={18} /> מוצג העותק שנשמר במכשיר. ייתכן שיש גרסה חדשה יותר.
              </p>
            )}
            {sourcesNote &&
              (sourcesNote.length > LONG_NOTE ? (
                <details class="fold src-note-fold">
                  <summary>על המקורות של השיעור</summary>
                  <Md src={sourcesNote} class="src-note-md" />
                </details>
              ) : (
                <p class="src-note">
                  <Icon name="info" size={18} />
                  <span>
                    <strong>על המקורות: </strong>
                    <MdInline src={sourcesNote} />
                  </span>
                </p>
              ))}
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

          {hasMocks && (
            <section class="lesson-exams" aria-label="מבחנים לדוגמה">
              <MockLinks lesson={lesson} />
              <p class="fine">כאן למטה מופיעות אותן שאלות. כדאי לפתור קודם את המבחן, ורק אחר כך לקרוא אותן.</p>
            </section>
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
                      {t.subs.length > 0 && (
                        <ol class="toc-sub">
                          {t.subs.map((s) => (
                            <li>
                              <a href={'#' + s.id} class={current === s.id ? 'is-on' : ''} onClick={(e) => (e.preventDefault(), jump(s.id))}>
                                {s.title}
                              </a>
                            </li>
                          ))}
                        </ol>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
              <Sheet open={tocOpen} onClose={() => setTocOpen(false)} title="תוכן השיעור">
                <ol class="toc-list">
                  {toc.map((t) => (
                    <li>
                      <button class={current === t.id ? 'is-on' : ''} onClick={() => jump(t.id)}>
                        <span class="toc-n">{t.n != null && <L>{t.n}</L>}</span>
                        <span>{t.title}</span>
                      </button>
                      {t.subs.length > 0 && (
                        <ol class="toc-sub">
                          {t.subs.map((s) => (
                            <li>
                              <button class={current === s.id ? 'is-on' : ''} onClick={() => jump(s.id)}>
                                <span class="toc-n" />
                                <span>{s.title}</span>
                              </button>
                            </li>
                          ))}
                        </ol>
                      )}
                    </li>
                  ))}
                </ol>
              </Sheet>
            </>
          )}

          <Recordings.Provider value={recordings.data || []}>
            <div class="lesson-body" onClick={onTerm} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onTerm(e)} ref={bodyRef}>
              <div class="train-track" aria-hidden="true">
                <span class="train" />
              </div>
              {blocks.map((b) => (
                <BlockView b={b} key={b.id} onReport={() => openReport(b, blockLabel(b))} />
              ))}
            </div>
          </Recordings.Provider>

          <footer class="lesson-end">
            <h3 class="end-h">סוף השיעור</h3>
            {toc.length > 0 && (
              <section class="end-part" aria-labelledby="end-recap-h">
                <h4 class="end-label" id="end-recap-h">
                  מה היה בשיעור
                </h4>
                <ol class="recap">
                  {toc.map((t) => (
                    <li>
                      <span class="recap-n">{t.n != null && <L>{t.n}</L>}</span>
                      <span>{t.title}</span>
                    </li>
                  ))}
                </ol>
                <p class="end-hint">אם על כל שורה אפשר להגיד משפט בלי להציץ בשיעור, היחידה נלמדה.</p>
              </section>
            )}
            {unit && (
              <section class="end-part" aria-labelledby="end-status-h" ref={endRef}>
                <h4 class="end-label" id="end-status-h">
                  איפה אני עם היחידה הזאת
                </h4>
                <StatusPicker unitId={unitId} />
              </section>
            )}
            <div class="end-next">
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
              <button
                class="next-stop"
                onClick={() => {
                  if (statusOf(unitId) === 'not_started') setStatus(unitId, 'learned');
                  // the position decides where the train is, so it is saved even after a short visit
                  if (blocks.length) savePosition(unitId, blocks[blocks.length - 1].id);
                  navigate(back);
                }}
              >
                <strong>{nextStop ? 'סיימתי, לתחנה הבאה' : 'סיימתי, חזרה לקו'}</strong>
                {nextStop && (
                  <span>
                    <L>{nextStop.n}</L>. {nextStop.title}
                  </span>
                )}
              </button>
            </div>
            {(mats.data?.length || 0) > 0 && (
              <section class="end-part" aria-labelledby="lm-h">
                <h4 class="end-label" id="lm-h">
                  חומרי היחידה
                </h4>
                <ul class="ruled files">
                  {mats.data!.map((m) => (
                    <li>
                      <MaterialRow m={m} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </footer>
        </article>
      )}
      <Sheet open={panel === 'files'} onClose={() => setPanel(null)} title="חומרים לשיעור">
        {files.length > 0 && (
          <ul class="ruled files">
            {files.map((m) => (
              <li>
                <MaterialRow m={m} />
              </li>
            ))}
          </ul>
        )}
        {recs.length > 0 && (
          <>
            <h3 class="h-cat">הקלטות</h3>
            <ul class="ruled files">
              {recs.map((r) => (
                <li>
                  <a class="file" {...recLinkProps(r.url, r.label)}>
                    <Icon name="headphones" />
                    <span class="file-title">{r.label}</span>
                    <Icon name="external" size={18} />
                  </a>
                </li>
              ))}
            </ul>
            <p class="rec-help">{RECORDINGS_HELP}</p>
          </>
        )}
      </Sheet>
      <Sheet open={panel === 'status'} onClose={() => setPanel(null)} title="איפה אני עם השיעור">
        <StatusPicker unitId={unitId} onPicked={() => setTimeout(() => setPanel(null), 160)} />
      </Sheet>
      <Sheet open={panel === 'terms'} onClose={() => setPanel(null)} title="מושגים בשיעור">
        <dl class="term-list">
          {terms.map((t) => (
            <div>
              <dt>
                <T>{t.term}</T>
              </dt>
              <dd>
                <MdInline src={t.def} />
              </dd>
            </div>
          ))}
        </dl>
      </Sheet>
      <Sheet open={!!term} onClose={() => setTerm(null)} title={term?.term || ''}>
        {term && <Md src={term.def} class="term-def" />}
      </Sheet>
      <ReportSheet target={report} onClose={() => setReport(null)} />
    </Page>
  );
}

/**
 * Brings the block of a link into view and marks it for a moment. `term`: a row of the glossary inside it.
 * Done twice, because fonts, formulas and figures above it can still move the page; not when the reader moved it.
 */
function showTarget(id: string, term: string | null): (() => void) | void {
  const block = document.getElementById(id);
  if (!block) return;
  const fold = block.querySelector<HTMLDetailsElement>(':scope > details.fold');
  if (fold) fold.open = true;
  const row = term ? Array.from(block.querySelectorAll<HTMLElement>('[data-term]')).find((x) => x.dataset.term === norm(term)) : null;
  const el = row || block;
  let moved = false;
  const onMove = () => (moved = true);
  const events = ['wheel', 'touchstart', 'keydown'] as const;
  events.forEach((e) => window.addEventListener(e, onMove, { passive: true, once: true }));
  const show = () => !moved && el.scrollIntoView({ block: row ? 'center' : 'start' });
  const timers = [
    setTimeout(() => {
      show();
      el.classList.add('is-target');
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
    }, 50),
    setTimeout(show, 500),
    setTimeout(() => el.classList.remove('is-target'), 2600),
  ];
  return () => {
    timers.forEach(clearTimeout);
    events.forEach((e) => window.removeEventListener(e, onMove));
    el.classList.remove('is-target');
  };
}

interface LessonTerm {
  term: string;
  def: string;
  names: string[];
}
/** The glossary of a lesson: its definitions first, then the rows of its concept tables; each term once. */
function termsOf(blocks: Block[]): LessonTerm[] {
  const out: LessonTerm[] = [];
  const add = (term: unknown, def: unknown, aliases?: unknown) => {
    if (typeof term !== 'string' || typeof def !== 'string' || !term || !def || out.some((x) => x.names[0] === norm(term))) return;
    out.push({ term, def, names: [term, ...(Array.isArray(aliases) ? aliases.filter((x): x is string => typeof x === 'string') : [])].map(norm).filter(Boolean) });
  };
  for (const b of blocks) if (b?.type === 'definition') add(b.term, b.text, b.aliases);
  for (const b of blocks) if (b?.type === 'concepts' && Array.isArray(b.rows)) b.rows.forEach((r) => r && add(r.term, r.def, r.aliases));
  return out;
}

/** A question of a mock exam says so, and does not offer its answer as if it were practice. */
const inMock = (b: { exam?: number | null; exam_n?: number | null }) => (b.exam != null && b.exam_n != null ? `מבחן לדוגמה ${b.exam}, שאלה ${b.exam_n}` : null);

function blockLabel(b: Block): string {
  switch (b.type) {
    case 'section':
      return b.title;
    case 'text':
      return 'פסקה';
    case 'summary':
      return 'תקציר';
    case 'sources':
      return 'טבלת המקורות';
    case 'listen':
      return 'הקלטות לשיעור';
    case 'callout':
      return CALLOUT_LABEL[b.kind] || 'הערה';
    case 'key_point':
      return BOX_LABEL.key_point;
    case 'definition':
      return `${BOX_LABEL.definition}: ${b.term}`;
    case 'example':
      return b.title || BOX_LABEL.example;
    case 'remember':
      return BOX_LABEL.remember;
    case 'compare':
      return b.caption || 'השוואה';
    case 'figure':
      return b.caption || 'תרשים';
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

/** A link that leaves the site for a recording. */
const recLinkProps = (url: string, label: string) => ({ href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${label}, לצפייה בהקלטה (נפתח בלשונית חדשה)` });

/**
 * Which recording a section comes from. The date only: students are not sent to a minute.
 * It is a link when the lesson gives one for this recording, or when the course's recordings have that day.
 */
function FromRec({ rec, own }: { rec?: string | null; own?: string | null }) {
  const list = useContext(Recordings);
  const label = recLabel(rec);
  if (!label) return null;
  const url = recUrl(list, rec, own);
  const inner = (
    <span class="chip-face">
      <Icon name="headphones" size={16} />
      <span>מתוך {label}</span>
      {url && <Icon name="external" size={14} />}
    </span>
  );
  return url ? (
    <a class="listen-chip is-link" {...recLinkProps(url, label)}>
      {inner}
    </a>
  ) : (
    <span class="listen-chip">{inner}</span>
  );
}

/**
 * References as small chips: one per recording (a link when it resolves to one), slides as "שקף N".
 * `skipRec`: the recording that the section already names under its heading is not repeated here.
 */
function Refs({ refs, skipRec }: { refs?: unknown; skipRec?: string | null }) {
  const list = useContext(Recordings);
  const g = groupRefs(refs);
  const recs = g.recs.filter((r) => !skipRec || r.rec !== skipRec);
  if (!recs.length && !g.slides.length && !g.texts.length) return null;
  return (
    <ul class="refs" aria-label="הפניות למקורות">
      {recs.map((r) => {
        const label = recLabel(r.rec) || 'הקלטה';
        const url = recUrl(list, r.rec, r.url);
        const inner = (
          <span class="chip-face">
            <Icon name="headphones" size={14} />
            <span>{label}</span>
            {url && <Icon name="external" size={14} />}
          </span>
        );
        return (
          <li>
            {url ? (
              <a class="rchip rchip-link" {...recLinkProps(url, label)}>
                {inner}
              </a>
            ) : (
              <span class="rchip">{inner}</span>
            )}
          </li>
        );
      })}
      {g.slides.map((n) => (
        <li>
          <span class="rchip">
            <span class="chip-face">
              <Icon name="slides" size={14} />
              <span>שקף {n}</span>
            </span>
          </span>
        </li>
      ))}
      {g.texts.map((t) => (
        <li>
          <span class="rchip rchip-text">
            <span class="chip-face">
              <T>{t}</T>
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The recordings of the lesson: one entry per recording, with its date, a link, and what to listen for. */
function Listen({ b }: { b: ListenBlock }) {
  const list = useContext(Recordings);
  const groups = groupByRec(b.rows);
  const links = groups.map((g) => recUrl(list, g.rec, g.url));
  return (
    <>
      <h3 class="blk-h">
        <Icon name="headphones" size={18} /> הקלטות לשיעור הזה
      </h3>
      {b.note && <Md src={b.note} class="listen-note" />}
      <ul class="recs">
        {groups.map((g, i) => {
          const label = recLabel(g.rec);
          const url = links[i];
          return (
            <li class="rec">
              {(label || url) && (
                <p class="rec-head">
                  <span class="rec-name">{label || 'הקלטה'}</span>
                  {url && (
                    <a class="btn btn-small rec-link" href={url} target="_blank" rel="noopener noreferrer">
                      לצפייה בהקלטה <Icon name="external" size={16} />
                    </a>
                  )}
                </p>
              )}
              <ul class="rec-topics">
                {g.rows.map((r) => (
                  <li>
                    <span class={'req' + (r.required ? ' is-req' : '')}>{r.required ? 'חובה' : 'רשות'}</span>
                    <span class="listen-topic">
                      <T>{r.topic}</T>
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      {links.some(Boolean) && <p class="rec-help">{RECORDINGS_HELP}</p>}
    </>
  );
}

const cell = (v: string | ComponentChildren) => (typeof v === 'string' ? <MdInline src={v} /> : v);

/** Table that turns into stacked cards under 600px (CSS, using data-label). Cells take inline markdown. */
function DataTable({ caption, cols, rows }: { caption?: string | null; cols: string[]; rows: (string | ComponentChildren)[][] }) {
  return (
    <div class="tbl-wrap">
      <table class="tbl">
        {caption && (
          <caption>
            <T>{caption}</T>
          </caption>
        )}
        <thead>
          <tr>
            {cols.map((c) => (
              <th scope="col">
                <T>{c}</T>
              </th>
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

function Options({ options }: { options: string[] }) {
  return (
    <ol class="opts">
      {options.map((o, i) => (
        <li>
          <span class="opt-l">{optLetter(i)}</span>
          <span>
            <T>{o}</T>
          </span>
        </li>
      ))}
    </ol>
  );
}
/** The decided answer of a choice question, shown once the student opens it. */
function AnswerMain({ letter, text }: { letter: string; text: string }) {
  return (
    <p class="answer-main">
      <Icon name="check" size={18} />
      <span>
        התשובה: {letter}. <T>{text}</T>
      </span>
    </p>
  );
}
function MustInclude({ items }: { items?: string[] | null }) {
  if (!items?.length) return null;
  return (
    <>
      <p class="answer-h">מה חייב להופיע בתשובה</p>
      <ul class="must">
        {items.map((m) => (
          <li>
            <T>{m}</T>
          </li>
        ))}
      </ul>
    </>
  );
}
function QKicker({ icon, children }: { icon: 'practice' | 'edit'; children: ComponentChildren }) {
  return (
    <p class="q-kicker">
      <Icon name={icon} size={16} />
      <span>{children}</span>
    </p>
  );
}

/** A block whose data cannot be drawn is left out; the rest of the lesson stays readable. */
function BlockView(props: { b: Block; onReport: () => void }) {
  const [failed] = useErrorBoundary();
  return failed ? null : <BlockBody {...props} />;
}
function BlockBody({ b, onReport }: { b: Block; onReport: () => void }) {
  const body = renderBlock(b);
  if (!body) return null;
  const sub = b.type === 'section' && isSub(b);
  return (
    <section class={`blk blk-${b.type}` + (sub ? ' blk-sub' : '')} id={b.id} data-block={b.id}>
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
        <div class="abstract">
          <p class="abstract-h">{BOX_LABEL.summary}</p>
          <p class="lead">
            <MdInline src={b.text} />
          </p>
          {b.exam_relevance && (
            <div class="exam-rel">
              <p class="exam-rel-h">
                <Icon name="target" size={18} /> {BOX_LABEL.exam_relevance}
              </p>
              <p>
                <MdInline src={b.exam_relevance} />
              </p>
            </div>
          )}
        </div>
      );
    case 'sources':
      return (
        <details class="fold">
          <summary>על מה השיעור מבוסס ({b.rows.length} מקורות)</summary>
          <DataTable cols={['מקור', 'מה נלקח ממנו', 'סימון בשיעור']} rows={b.rows.map((r) => [r.src, r.gives, r.marked_as || ''])} />
        </details>
      );
    case 'listen':
      return <Listen b={b} />;
    case 'section': {
      const sub = isSub(b);
      const H = sub ? 'h4' : 'h3';
      // the link written in the lesson for this recording, if any (it wins over the course's list)
      const own = b.rec ? groupRefs(b.refs).recs.find((r) => r.rec === b.rec)?.url : null;
      return (
        <>
          <H class={'sec-h' + (sub ? ' sec-h-sub' : '')}>
            {!sub && b.n != null && (
              <span class="sec-n" aria-hidden="true">
                <L>{b.n}</L>
              </span>
            )}
            <T>{b.title}</T>
          </H>
          <p class="sec-meta">
            <OriginBadge origin={b.origin} />
            <FromRec rec={b.rec} own={own} />
          </p>
          <Md src={b.body_md} />
          <Refs refs={b.refs} skipRec={b.rec} />
        </>
      );
    }
    case 'text':
      return (
        <>
          {b.origin && ORIGIN_LABEL[b.origin] && (
            <p class="sec-meta">
              <OriginBadge origin={b.origin} />
            </p>
          )}
          <Md src={b.body_md} />
          <Refs refs={b.refs} />
        </>
      );
    case 'callout':
      return <Callout b={b} />;
    case 'key_point':
      return b.text ? <KeyPoint b={b} /> : null;
    case 'definition':
      return b.term && b.text ? <Definition b={b} /> : null;
    case 'example':
      return b.text ? <Example b={b} /> : null;
    case 'remember':
      return b.items?.length ? <Remember b={b} /> : null;
    case 'compare':
      return b.items?.length ? <Compare b={b} /> : null;
    case 'figure':
      return figureHasData(b) ? <FigureView fig={b} /> : null;
    case 'table':
      return <DataTable caption={b.caption} cols={b.cols || []} rows={b.rows || []} />;
    case 'concepts':
      return <Concepts b={b} />;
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
      const choice = b.kind === 'mcq' && !!b.options?.length;
      const correct = choice ? answerIndex(b.options!, b.answer) : -1;
      const undecided = isUndecided(b);
      const model = openAnswer(b);
      return (
        <div class="q q-exam">
          <div class="q-top">
            <ExamKicker qid={b.qid} alsoIn={b.also_in} />
            <ExamBadges official={!!b.official_key} confidence={b.confidence} />
          </div>
          <p class="q-stem">
            <T>{b.stem}</T>
          </p>
          {!choice && b.limit != null && b.limit !== '' && (
            <p class="q-limit">
              היקף: <T>{String(b.limit)}</T>
            </p>
          )}
          {choice && <Options options={b.options!} />}
          <details class="answer">
            <summary>{undecided ? 'הצגת ההסבר' : choice ? 'הצגת התשובה' : 'הצגת תשובה לדוגמה'}</summary>
            {undecided ? (
              <OpenKeyNote />
            ) : choice ? (
              <AnswerMain letter={optLetter(correct)} text={b.options![correct]} />
            ) : (
              <>
                {model && <Md src={model} class="answer-model" />}
                <MustInclude items={b.must_include} />
              </>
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
        <div class="q q-practice">
          <div class="q-top">
            <QKicker icon="practice">{inMock(b) || 'שאלת תרגול'}{!inMock(b) && b.tags?.length ? ` · ${b.tags.join(', ')}` : ''}</QKicker>
          </div>
          <p class="q-stem">
            <T>{b.stem}</T>
          </p>
          <Options options={b.options || []} />
          <details class="answer">
            <summary>{inMock(b) ? 'הצגת התשובה (עדיף אחרי המבחן)' : 'הצגת התשובה'}</summary>
            {correct >= 0 && <AnswerMain letter={optLetter(correct)} text={b.options[correct]} />}
            {b.explanation && <Md src={b.explanation} />}
          </details>
        </div>
      );
    }
    case 'written':
      return (
        <div class="q q-written">
          <div class="q-top">
            <QKicker icon="edit">{inMock(b) || 'שאלה פתוחה'}{b.limit ? ` · ${b.limit}` : ''}</QKicker>
          </div>
          <p class="q-stem">
            <T>{b.stem}</T>
          </p>
          <details class="answer">
            <summary>{inMock(b) ? 'הצגת תשובה לדוגמה (עדיף אחרי המבחן)' : 'הצגת תשובה לדוגמה'}</summary>
            <Md src={b.model_answer} class="answer-model" />
            <MustInclude items={b.must_include} />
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
