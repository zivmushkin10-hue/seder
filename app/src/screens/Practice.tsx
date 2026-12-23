import { useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { ERROR_TEXT, STATUS_LABEL } from '../copy';
import { mistakesOf, parseAttempt } from '../lib/examRun';
import { nextLesson } from '../lib/here';
import { useLoad } from '../lib/hooks';
import { questionsWord } from '../lib/labels';
import { fetchLessons } from '../lib/lessons';
import { openPool, outsideMocks, questionsOfLesson, SOURCE_LABEL, type Question } from '../lib/questions';
import { courseRound, freshIn, newRound, packRound, unpackRound, type RoundState } from '../lib/round';
import { goBack, loc } from '../lib/router';
import { courseBySlug, practice, readMine, savePractice, setStatus, statusOf, unitById, unitsByCourse, writeMine } from '../state';
import type { PracticeResult } from '../types';
import { Ask, explainTarget, ExplainLink, type Shown } from '../ui/ask';
import { Empty, ErrorBox, L, Link, Loading, T } from '../ui/basics';
import { ExamBadges, ExamKicker } from '../ui/exam';
import { Icon } from '../ui/icons';
import { ReportSheet, type ReportTarget } from '../ui/ReportSheet';
import { Page } from '../ui/Shell';

const SET_LABEL: Record<string, string> = { wrong: 'רק מה שטעיתי בו', past: 'שאלות ממבחני עבר', new: 'שאלות שעוד לא תרגלתי', open: 'שאלות פתוחות' };

/** Rounds that were finished, by the history entry they were shown in: coming back from a lesson shows the summary again. */
const ended = new Map<string, RoundState>();

export function Practice({ slug, unitId }: { slug: string; unitId?: string }) {
  const course = courseBySlug.value[slug];
  const unit = unitId ? unitById.value[unitId] : null;
  const set = loc.value.query.get('set') || '';
  // ?ex=1 / ?ex=quick: what went wrong in the exam that was just handed in
  const ex = loc.value.query.get('ex');
  const back = ex ? (unitId ? `/exam/${unitId}/${ex}?go=1` : `/c/${slug}/exam?go=1`) : unitId ? `/c/${slug}/u/${unitId}` : `/c/${slug}?tab=practice`;
  const ids = unitId ? [unitId] : (unitsByCourse.value[slug] || []).map((u) => u.id);
  const { data, error, loading, reload } = useLoad(() => fetchLessons(ids), [slug, unitId]);
  /** a whole course is practised in short mixed rounds; one lesson, and the mistakes of an exam, from start to end */
  const mixed = !unitId && !ex;

  const attempt = useMemo(() => (ex ? parseAttempt(readMine(unitId ? `exam.mock.${unitId}.${ex}` : `exam.quick.${slug}`)) : null), [ex]);
  const lessons = useMemo(() => {
    const order = new Map(ids.map((id, i) => [id, i]));
    return (data || []).slice().sort((a, b) => (order.get(a.unit_id) ?? 0) - (order.get(b.unit_id) ?? 0));
  }, [data]);
  const all = useMemo(() => lessons.flatMap(questionsOfLesson), [lessons]);
  /** what this round can draw from, by the results as they are now */
  const pool = (): Question[] => {
    if (ex) return attempt ? mistakesOf(attempt, attempt.qids.map((id) => all.find((q) => q.qid === id)).filter((q): q is Question => !!q)) : [];
    if (set === 'open') return openPool(lessons);
    const r = practice.peek();
    const qs = !unitId && set !== 'wrong' ? outsideMocks(all) : all;
    if (set === 'wrong') return qs.filter((q) => r[q.qid] === 'wrong' || r[q.qid] === 'partial');
    if (set === 'past') return qs.filter((q) => q.source === 'past_exam');
    if (set === 'new') return qs.filter((q) => !r[q.qid]);
    return qs;
  };

  // the questions are fixed when the round starts, so answering does not reshuffle it. The place in it is kept on this device.
  const name = `round.${unitId || slug}.${ex ? 'ex' + ex : set || 'all'}`;
  const tag = attempt ? String(attempt.submittedAt) : '';
  const [round, setRound] = useState<(RoundState & { name: string }) | null>(null);
  const [resumed, setResumed] = useState(false);
  const [report, setReport] = useState<ReportTarget | null>(null);
  const put = (r: RoundState) => {
    setRound({ ...r, name });
    writeMine(name, packRound(r, tag));
    if (r.at >= r.qs.length) ended.set(loc.peek().key, r);
  };
  const start = (only?: Question[]) => {
    setResumed(false);
    ended.delete(loc.peek().key);
    put(newRound(only || (mixed ? courseRound(pool(), practice.peek()) : pool()), !!only));
    window.scrollTo(0, 0);
  };
  useLayoutEffect(() => {
    if (!data) return;
    const saved = ended.get(loc.peek().key) || unpackRound(readMine(name), tag, all);
    setResumed(!!saved && !!(saved.at || saved.shown));
    setRound({ ...(saved || newRound(mixed ? courseRound(pool(), practice.peek()) : pool())), name });
  }, [data, name]);

  const run = round?.name === name ? round : null; // another set was opened: the old round is not shown for a moment
  const title = unit ? `תרגול: ${unit.title}` : `תרגול: ${course?.title || ''}`;
  const done = !!run && run.qs.length > 0 && run.at >= run.qs.length;
  const q = run?.qs[run.at];
  const last = !!run && run.at === run.qs.length - 1;
  const tagText = run?.again ? 'חזרה על הטעויות' : ex ? 'הטעויות מהמבחן' : SET_LABEL[set];
  const record = (res: PracticeResult) => {
    if (!run || !q) return;
    savePractice(q.qid, res);
    // the answer is on the screen by now; both changes of one tap go into the same round
    setRound((r) => {
      const next = { ...r!, results: { ...r!.results, [q.qid]: res } };
      writeMine(name, packRound(next, tag));
      return next;
    });
  };
  const shown = (s: Shown) =>
    setRound((r) => {
      const next = { ...r!, shown: s };
      writeMine(name, packRound(next, tag));
      return next;
    });
  // a question that the student grades can be left without a verdict
  const open = !!q && q.kind === 'self' && !run!.results[q.qid];

  return (
    <Page
      title={title}
      back={back}
      inner
      accent={`var(--c-${slug})`}
      footer={
        q && run!.shown ? (
          <div class="practice-foot">
            <button
              class={'btn btn-block ' + (open ? 'btn-later' : 'btn-primary')}
              onClick={() => {
                setResumed(false);
                put({ ...run!, at: run!.at + 1, shown: null });
                window.scrollTo(0, 0);
              }}
            >
              {open ? 'להמשיך בלי לסמן' : last ? 'לסיכום התרגול' : 'לשאלה הבאה'}
            </button>
          </div>
        ) : undefined
      }
    >
      {loading && !data && <Loading label="טוען שאלות…" />}
      {error && !data && <ErrorBox text={ERROR_TEXT[error as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={reload} />}
      {run && run.qs.length === 0 && (
        <Empty icon="practice" title={set === 'wrong' || ex ? 'אין שאלות לחזרה' : 'אין כאן שאלות עדיין'} action={<Link to={back} class="btn">חזרה</Link>}>
          {ex ? 'אין מבחן שהוגש במכשיר הזה, או שלא היו בו טעויות.' : set === 'wrong' ? 'לא סימנתם טעויות בשאלות האלה.' : 'שאלות יופיעו כשיתפרסמו שיעורים עם שאלות.'}
        </Empty>
      )}

      {run && q && (
        <div class="practice">
          <div class="practice-top">
            <span class="practice-count" aria-live="polite">
              שאלה {run.at + 1} מתוך {run.qs.length}
            </span>
            {tagText && <span class="tag">{tagText}</span>}
            <progress class="bar" max={run.qs.length} value={run.at} aria-label="התקדמות בתרגול" />
            {resumed && (
              <p class="practice-resumed">
                ממשיכים מאיפה שעצרתם.{' '}
                <button class="linkbtn" onClick={() => start()}>
                  להתחיל מחדש
                </button>
              </p>
            )}
          </div>
          <div class="qcard" key={q.qid + ':' + run.at + run.again}>
            <Head q={q} showUnit={!unitId} />
            <Ask q={q} name="q" heading start={run.shown} graded={run.results[q.qid]} onShown={shown} onResult={record}>
              <ExplainLink q={q} />
              <button class="linkbtn practice-report" onClick={() => setReport({ unitId: q.unitId, blockId: q.blockId, lessonVersion: q.lessonVersion, selectedText: null, label: 'שאלה: ' + q.stem.slice(0, 60) })}>
                <Icon name="flag" size={16} /> דיווח על טעות בשאלה
              </button>
            </Ask>
          </div>
        </div>
      )}

      {done && <EndScreen run={run} slug={slug} unitId={unitId} mixed={mixed} left={mixed ? freshIn(pool(), practice.value) : 0} more={!mixed || pool().length > 0} set={set} back={back} onRetryWrong={(w) => start(w)} onAgain={() => start()} />}
      <ReportSheet target={report} onClose={() => setReport(null)} />
    </Page>
  );
}

function Head({ q, showUnit }: { q: Question; showUnit: boolean }) {
  const unit = showUnit ? unitById.value[q.unitId] : null;
  if (q.source === 'past_exam')
    return (
      <>
        <ExamKicker qid={q.examId} alsoIn={q.alsoIn} extra={unit?.title} />
        <ExamBadges official={!q.unofficial} confidence={q.confidence} />
      </>
    );
  return (
    <p class="q-kicker">
      {SOURCE_LABEL[q.source]}
      {unit ? ` · ${unit.title}` : ''}
    </p>
  );
}

interface EndProps {
  run: RoundState;
  slug: string;
  unitId?: string;
  mixed: boolean;
  /** questions of the course that were not practised yet */
  left: number;
  /** there is something to draw another round from */
  more: boolean;
  set: string;
  back: string;
  onRetryWrong: (w: Question[]) => void;
  onAgain: () => void;
}
function EndScreen({ run, slug, unitId, mixed, left, more, set, back, onRetryWrong, onAgain }: EndProps) {
  const { qs, results } = run;
  const right = qs.filter((q) => results[q.qid] === 'right').length;
  const partial = qs.filter((q) => results[q.qid] === 'partial').length;
  const wrongQs = qs.filter((q) => results[q.qid] === 'wrong' || results[q.qid] === 'partial');
  const wrong = wrongQs.length - partial;
  const skipped = qs.length - right - partial - wrong;
  const next = unitId ? nextLesson(slug, unitId) : null;
  const st = unitId ? statusOf(unitId) : null;
  // asked once, when the screen opens; after a tap it says what was set
  const [ask] = useState(st === 'not_started' || st === 'learned');
  return (
    <div class="practice-end" role="status">
      <h2 class="end-title">{mixed && !run.again ? 'סיימתם את הסבב' : 'סיימתם את התרגול'}</h2>
      <ul class="end-counts">
        <li class="is-right">
          <strong>{right}</strong> נכונות
        </li>
        {partial > 0 && (
          <li class="is-partial">
            <strong>{partial}</strong> חלקיות
          </li>
        )}
        <li class="is-wrong">
          <strong>{wrong}</strong> לא נכונות
        </li>
        {skipped > 0 && (
          <li>
            <strong>{skipped}</strong> בלי ציון
          </li>
        )}
      </ul>
      {mixed && more && set !== 'wrong' && (
        <p class="muted">{left > 0 ? `עוד לא תרגלתם ${questionsWord(left)}. הן יופיעו ראשונות בסבב הבא.` : 'כבר תרגלתם את כל השאלות האלה. בסבב הבא יופיעו קודם הטעויות.'}</p>
      )}
      {mixed && more && (
        <button class="btn btn-primary btn-block" onClick={onAgain}>
          עוד סבב
        </button>
      )}
      {wrongQs.length > 0 && (
        <button class={'btn btn-block' + (mixed && more ? '' : ' btn-primary')} onClick={() => onRetryWrong(wrongQs)}>
          תרגול חוזר של הטעויות ({wrongQs.length})
        </button>
      )}
      {unitId && ask && (
        <button class="btn btn-block" disabled={st === 'practiced'} onClick={() => setStatus(unitId, 'practiced')}>
          {st === 'practiced' ? (
            <>
              <Icon name="check" size={18} /> סומן: {STATUS_LABEL.practiced}
            </>
          ) : (
            `לסמן: ${STATUS_LABEL.practiced}`
          )}
        </button>
      )}
      {next && (
        <Link to={`/c/${slug}/u/${next.id}`} class="next-stop">
          <strong>לתחנה הבאה</strong>
          <span>
            <L>{next.n}</L>. {next.title}
          </span>
        </Link>
      )}
      {wrongQs.length > 0 ? (
        <section>
          <h3 class="h-sec">מה כדאי לחזור עליו</h3>
          <ul class="ruled">
            {wrongQs.map((q) => {
              const t = explainTarget(q);
              return (
                <li>
                  <Link to={t.to} class="rowlink">
                    <span class="rowlink-main">
                      <span class="rowlink-title clamp-3">
                        <T>{q.stem}</T>
                      </span>
                      <span class="rowlink-sub">
                        {t.label}: {t.far || unitById.value[q.unitId]?.title}
                      </span>
                    </span>
                    <Icon name="forward" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <p class="muted">אין טעויות לחזור עליהן.</p>
      )}
      <div class="end-actions">
        {!mixed && (
          <button class="btn" onClick={onAgain}>
            לתרגל שוב מההתחלה
          </button>
        )}
        <button class="btn btn-quiet" onClick={() => goBack(back)}>
          חזרה
        </button>
      </div>
    </div>
  );
}
