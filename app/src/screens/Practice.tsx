import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ERROR_TEXT } from '../copy';
import { useLoad } from '../lib/hooks';
import { fetchLessons } from '../lib/lessons';
import { mistakesOf, parseAttempt } from '../lib/examRun';
import { outsideMocks, questionsOfLesson, SOURCE_LABEL, type Question } from '../lib/questions';
import { loc } from '../lib/router';
import { courseBySlug, practice, readMine, savePractice, unitById, unitsByCourse } from '../state';
import type { PracticeResult } from '../types';
import { Empty, ErrorBox, Link, Loading, T } from '../ui/basics';
import { ExamBadges, ExamKicker, OpenKeyNote } from '../ui/exam';
import { Icon } from '../ui/icons';
import { Md } from '../ui/Md';
import { QFigure } from '../ui/question';
import { ReportSheet, type ReportTarget } from '../ui/ReportSheet';
import { Page } from '../ui/Shell';
import { radioKeys } from '../ui/radio';

const HEB = 'אבגדהוזחטי';
const SET_LABEL: Record<string, string> = { wrong: 'רק מה שטעיתי בו', past: 'שאלות ממבחני עבר', new: 'שאלות שעוד לא תרגלתי' };

export function Practice({ slug, unitId }: { slug: string; unitId?: string }) {
  const course = courseBySlug.value[slug];
  const unit = unitId ? unitById.value[unitId] : null;
  const set = loc.value.query.get('set') || '';
  // ?ex=1 / ?ex=quick: what went wrong in the exam that was just handed in
  const ex = loc.value.query.get('ex');
  const back = ex ? (unitId ? `/exam/${unitId}/${ex}?go=1` : `/c/${slug}/exam?go=1`) : unitId ? `/c/${slug}/u/${unitId}` : `/c/${slug}?tab=practice`;
  const ids = unitId ? [unitId] : (unitsByCourse.value[slug] || []).map((u) => u.id);
  const { data, error, loading, reload } = useLoad(() => fetchLessons(ids), [slug, unitId]);

  // the bank is fixed when the round starts, so answering does not reshuffle it
  const startResults = useRef(practice.peek());
  const bank = useMemo(() => {
    const order = new Map(ids.map((id, i) => [id, i]));
    let qs = (data || []).slice().sort((a, b) => (order.get(a.unit_id) ?? 0) - (order.get(b.unit_id) ?? 0)).flatMap(questionsOfLesson);
    if (ex) {
      const a = parseAttempt(readMine(unitId ? `exam.mock.${unitId}.${ex}` : `exam.quick.${slug}`));
      return a ? mistakesOf(a, a.qids.map((id) => qs.find((q) => q.qid === id)).filter((q): q is Question => !!q)) : [];
    }
    const r = startResults.current;
    if (!unitId && set !== 'wrong') qs = outsideMocks(qs);
    if (set === 'wrong') qs = qs.filter((q) => r[q.qid] === 'wrong' || r[q.qid] === 'partial');
    if (set === 'past') qs = qs.filter((q) => q.source === 'past_exam');
    if (set === 'new') qs = qs.filter((q) => !r[q.qid]);
    return qs;
  }, [data, set, ex]);

  const [round, setRound] = useState<Question[] | null>(null);
  const qs = round || bank;
  const [i, setI] = useState(0);
  const [results, setResults] = useState<Record<string, PracticeResult>>({});
  const [report, setReport] = useState<ReportTarget | null>(null);
  useEffect(() => {
    setI(0);
    setResults({});
    setRound(null);
  }, [slug, unitId, set]);

  const title = unit ? `תרגול: ${unit.title}` : `תרגול: ${course?.title || ''}`;
  const done = qs.length > 0 && i >= qs.length;
  const q = qs[i];

  function record(res: PracticeResult) {
    setResults((r) => ({ ...r, [q.qid]: res }));
    savePractice(q.qid, res);
  }
  const restart = (only?: Question[]) => {
    setRound(only || null);
    setResults({});
    setI(0);
    window.scrollTo(0, 0);
  };

  return (
    <Page title={title} back={back} inner accent={`var(--c-${slug})`}>
      {loading && !data && <Loading label="טוען שאלות…" />}
      {error && !data && <ErrorBox text={ERROR_TEXT[error as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={reload} />}
      {data && qs.length === 0 && (
        <Empty icon="practice" title={set === 'wrong' || ex ? 'אין שאלות לחזרה' : 'אין כאן שאלות עדיין'} action={<Link to={back} class="btn">חזרה</Link>}>
          {ex ? 'אין מבחן שהוגש במכשיר הזה, או שלא היו בו טעויות.' : set === 'wrong' ? 'לא סימנתם טעויות בשאלות האלה.' : 'שאלות יופיעו כשיתפרסמו שיעורים עם שאלות.'}
        </Empty>
      )}

      {q && !done && (
        <div class="practice">
          <div class="practice-top">
            <span class="practice-count" aria-live="polite">
              שאלה {i + 1} מתוך {qs.length}
            </span>
            {(set || round || ex) && <span class="tag">{ex && !round ? 'הטעויות מהמבחן' : round ? 'חזרה על הטעויות' : SET_LABEL[set]}</span>}
            <progress class="bar" max={qs.length} value={i} aria-label="התקדמות בתרגול" />
          </div>
          <QuestionCard
            key={q.qid + ':' + i}
            q={q}
            showUnit={!unitId}
            onResult={record}
            answered={results[q.qid]}
            onNext={() => {
              setI(i + 1);
              window.scrollTo(0, 0);
            }}
            last={i === qs.length - 1}
            onReport={() => setReport({ unitId: q.unitId, blockId: q.blockId, lessonVersion: q.lessonVersion, selectedText: null, label: 'שאלה: ' + q.stem.slice(0, 60) })}
          />
        </div>
      )}

      {done && <EndScreen qs={qs} results={results} back={back} onRetryWrong={(w) => restart(w)} onAgain={() => restart()} />}
      <ReportSheet target={report} onClose={() => setReport(null)} />
    </Page>
  );
}

function QuestionCard({ q, onResult, onNext, answered, last, onReport, showUnit }: { q: Question; onResult: (r: PracticeResult) => void; onNext: () => void; answered?: PracticeResult; last: boolean; onReport: () => void; showUnit: boolean }) {
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [ticks, setTicks] = useState<boolean[]>([]);
  const fbRef = useRef<HTMLDivElement>(null);
  const unit = unitById.value[q.unitId];
  useEffect(() => {
    if (checked) fbRef.current?.focus({ preventScroll: false });
  }, [checked]);

  const unitTitle = showUnit && unit ? unit.title : null;
  const head =
    q.source === 'past_exam' ? (
      <>
        <ExamKicker qid={q.examId} alsoIn={q.alsoIn} extra={unitTitle} />
        <ExamBadges official={!q.unofficial} confidence={q.confidence} />
      </>
    ) : (
      <p class="q-kicker">
        {SOURCE_LABEL[q.source]}
        {unitTitle ? ` · ${unitTitle}` : ''}
      </p>
    );
  const nextBtn = (
    <button class="btn btn-primary btn-block" onClick={onNext}>
      {last ? 'לסיכום התרגול' : 'לשאלה הבאה'}
    </button>
  );
  const reportBtn = (
    <button class="linkbtn practice-report" onClick={onReport}>
      <Icon name="flag" size={16} /> דיווח על טעות בשאלה
    </button>
  );

  if (q.kind === 'choice') {
    // an ungraded question has no key: the pick is kept on screen but is never marked right or wrong
    const right = q.ungraded ? -1 : (q.correct ?? -1);
    return (
      <div class="qcard">
        {head}
        <h2 class="q-stem" id="q-stem">
          <T>{q.stem}</T>
        </h2>
        <QFigure figure={q.figure} />
        <div class="choices" role="radiogroup" aria-labelledby="q-stem" onKeyDown={radioKeys}>
          {q.options!.map((o, idx) => {
            const state = !checked || right < 0 ? (pick === idx ? ' is-picked' : '') : idx === right ? ' is-right' : pick === idx ? ' is-wrong' : '';
            return (
              <button type="button" role="radio" aria-checked={pick === idx} disabled={checked} class={'choice' + state} onClick={() => setPick(idx)}>
                <span class="choice-l">{HEB[idx]}</span>
                <span class="choice-t"><T>{o}</T></span>
                {checked && right >= 0 && idx === right && <Icon name="check" />}
                {checked && right >= 0 && pick === idx && idx !== right && <Icon name="x" />}
              </button>
            );
          })}
        </div>
        {!checked ? (
          <button
            class="btn btn-primary btn-block"
            disabled={pick == null && !q.ungraded}
            onClick={() => {
              setChecked(true);
              if (right >= 0) onResult(pick === right ? 'right' : 'wrong');
            }}
          >
            {q.ungraded ? 'הצגת ההסבר' : 'בדיקה'}
          </button>
        ) : (
          <div class={'feedback ' + (right < 0 ? 'is-open' : pick === right ? 'is-right' : 'is-wrong')} tabIndex={-1} ref={fbRef} role="status">
            {q.ungraded ? <OpenKeyNote /> : <p class="feedback-h">{right < 0 ? 'לשאלה הזאת אין תשובה מסומנת' : pick === right ? 'נכון' : `לא נכון. התשובה: ${HEB[right]}`}</p>}
            {q.explanation && <Md src={q.explanation} />}
            {nextBtn}
            {reportBtn}
          </div>
        )}
      </div>
    );
  }

  // self-graded: written, open past-exam questions, quick checks
  const must = q.mustInclude || [];
  const hit = ticks.filter(Boolean).length;
  const suggest: PracticeResult | null = must.length ? (hit === must.length ? 'right' : hit === 0 ? 'wrong' : 'partial') : null;
  return (
    <div class="qcard">
      {head}
      <h2 class="q-stem"><T>{q.stem}</T></h2>
      {q.limit && <p class="muted">היקף: {q.limit}</p>}
      <QFigure figure={q.figure} />
      {!checked ? (
        <>
          <p class="muted">ענו בראש או על דף, ואז השוו לתשובה.</p>
          <button class="btn btn-primary btn-block" onClick={() => setChecked(true)}>
            הצגת התשובה
          </button>
        </>
      ) : (
        <div class="feedback" tabIndex={-1} ref={fbRef}>
          <p class="feedback-h">{q.source === 'quick_check' ? 'התשובה' : 'תשובה לדוגמה'}</p>
          <Md src={q.modelAnswer} />
          {q.explanation && <Md src={q.explanation} />}
          {must.length > 0 && (
            <fieldset class="must-check">
              <legend>סמנו מה הופיע בתשובה שלכם</legend>
              {must.map((m, k) => (
                <label class="check">
                  <input
                    type="checkbox"
                    checked={!!ticks[k]}
                    onChange={(e) => {
                      const t = must.map((_, j) => !!ticks[j]);
                      t[k] = (e.target as HTMLInputElement).checked;
                      setTicks(t);
                    }}
                  />
                  <span><T>{m}</T></span>
                </label>
              ))}
              <p class="muted" aria-live="polite">
                סימנתם {hit} מתוך {must.length}.
              </p>
            </fieldset>
          )}
          <div class="grade" role="group" aria-label="איך הלך?">
            <p class="grade-h">איך הלך?</p>
            {(
              [
                ['right', 'ידעתי'],
                ['partial', 'חלקית'],
                ['wrong', 'לא ידעתי'],
              ] as [PracticeResult, string][]
            ).map(([r, label]) => (
              <button class={'grade-btn grade-' + r + (answered === r ? ' is-on' : '') + (!answered && suggest === r ? ' is-suggest' : '')} aria-pressed={answered === r} onClick={() => onResult(r)}>
                {label}
              </button>
            ))}
          </div>
          {answered && nextBtn}
          {reportBtn}
        </div>
      )}
    </div>
  );
}

function EndScreen({ qs, results, back, onRetryWrong, onAgain }: { qs: Question[]; results: Record<string, PracticeResult>; back: string; onRetryWrong: (w: Question[]) => void; onAgain: () => void }) {
  const right = qs.filter((q) => results[q.qid] === 'right').length;
  const partial = qs.filter((q) => results[q.qid] === 'partial').length;
  const wrongQs = qs.filter((q) => results[q.qid] === 'wrong' || results[q.qid] === 'partial');
  const wrong = wrongQs.length - partial;
  const skipped = qs.length - right - partial - wrong;
  return (
    <div class="practice-end" role="status">
      <h2 class="end-title">סיימתם את התרגול</h2>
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
      {wrongQs.length > 0 ? (
        <>
          <button class="btn btn-primary btn-block" onClick={() => onRetryWrong(wrongQs)}>
            תרגול חוזר של הטעויות ({wrongQs.length})
          </button>
          <h3 class="h-sec">מה כדאי לחזור עליו</h3>
          <ul class="ruled">
            {wrongQs.map((q) => (
              <li>
                <Link to={`/c/${unitById.value[q.unitId]?.course_slug}/u/${q.unitId}#${q.blockId.split('#')[0]}`} class="rowlink">
                  <span class="rowlink-main">
                    <span class="rowlink-title"><T>{q.stem}</T></span>
                    <span class="rowlink-sub">{unitById.value[q.unitId]?.title} · למקום בשיעור</span>
                  </span>
                  <Icon name="forward" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p class="muted">אין טעויות לחזור עליהן.</p>
      )}
      <div class="end-actions">
        <button class="btn" onClick={onAgain}>
          לתרגל שוב מההתחלה
        </button>
        <Link to={back} class="btn btn-quiet">
          חזרה
        </Link>
      </div>
    </div>
  );
}
