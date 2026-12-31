// A question that is answered on the spot: the same one in a lesson, in its short checks and in Practice.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { GRADE_LABEL } from '../copy';
import { secTarget } from '../lib/lessonPlan';
import type { Question } from '../lib/questions';
import { lessonIndex, practice, saveWritten, unitById, writtenFor } from '../state';
import type { PracticeResult } from '../types';
import { Link, T } from './basics';
import { OpenKeyNote } from './exam';
import { Icon } from './icons';
import { Md } from './Md';
import { optLetter, QFigure } from './question';
import { radioKeys } from './radio';

export interface Shown {
  /** the option that was chosen; null when the answer was only looked at, or is not a choice */
  pick: number | null;
}

interface AskProps {
  q: Question;
  /** unique on the page: the same question can stand in a lesson twice */
  name: string;
  onResult: (r: PracticeResult) => void;
  /** the answer is on the screen now */
  onShown?: (s: Shown) => void;
  /** opens with the answer shown, as it was left */
  start?: Shown | null;
  /** the verdict that was given before, on a question the student grades */
  graded?: PracticeResult;
  /** offers the answer without choosing one; nothing is recorded */
  peek?: boolean;
  revealLabel?: string;
  /** without the list of what the answer has to include */
  brief?: boolean;
  /** the question is the heading of the screen */
  heading?: boolean;
  /** after the explanation */
  children?: ComponentChildren;
}

export function Ask({ q, name, onResult, onShown, start, graded, peek, revealLabel, brief, heading, children }: AskProps) {
  const [pick, setPick] = useState<number | null>(start?.pick ?? null);
  const [shown, setShown] = useState(!!start);
  const [grade, setGrade] = useState<PracticeResult | undefined>(graded);
  const box = useRef<HTMLDivElement>(null);
  const opened = useRef(!!start);
  useEffect(() => {
    const el = box.current;
    if (!shown || opened.current || !el) return;
    el.focus({ preventScroll: true });
    // the verdict and the start of the explanation come into view; a long one is not scrolled to its end
    const r = el.getBoundingClientRect();
    const by = Math.min(r.bottom - (innerHeight - 100), r.top - innerHeight * 0.45);
    if (by > 0) window.scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [shown]);
  const show = (p: number | null) => {
    setPick(p);
    setShown(true);
    onShown?.({ pick: p });
  };
  // the short checks of a summary have an answer of a few words; there is nothing to write
  const canWrite = q.kind === 'self' && q.source !== 'quick_check';
  const [wrote, setWrote] = useState(() => canWrite && !!start && !!writtenFor(q.qid).trim());
  const Stem = heading ? 'h2' : 'p';
  const stem = (
    <Stem class="q-stem" id={`${name}-stem`}>
      <T>{q.stem}</T>
    </Stem>
  );

  if (q.kind === 'choice') {
    // an ungraded question has no key: the pick is kept on screen but is never marked right or wrong
    const right = q.ungraded ? -1 : (q.correct ?? -1);
    const verdict = right < 0 || pick == null ? '' : pick === right ? ' is-right' : ' is-wrong';
    return (
      <>
        {stem}
        <QFigure figure={q.figure} />
        <div class="choices" role="radiogroup" aria-labelledby={`${name}-stem`} onKeyDown={radioKeys}>
          {q.options!.map((o, i) => {
            const state = !shown || right < 0 ? (pick === i ? ' is-picked' : '') : i === right ? ' is-right' : pick === i ? ' is-wrong' : '';
            return (
              <button type="button" role="radio" aria-checked={pick === i} disabled={shown} class={'choice' + state} onClick={() => setPick(i)}>
                <span class="choice-l">{optLetter(i)}</span>
                <span class="choice-t">
                  <T>{o}</T>
                </span>
                {shown && right >= 0 && i === right && <Icon name="check" />}
                {shown && right >= 0 && pick === i && i !== right && <Icon name="x" />}
              </button>
            );
          })}
        </div>
        {!shown ? (
          <div class="ask-go">
            <button
              type="button"
              class="btn btn-primary btn-block ask-check"
              disabled={pick == null && !q.ungraded}
              onClick={() => {
                show(pick);
                if (right >= 0) onResult(pick === right ? 'right' : 'wrong');
              }}
            >
              {q.ungraded ? 'הצגת ההסבר' : 'בדיקה'}
            </button>
            {peek && !q.ungraded && (
              <button type="button" class="linkbtn ask-peek" onClick={() => show(null)}>
                לראות בלי לענות
              </button>
            )}
          </div>
        ) : (
          <div class={'feedback' + (verdict || ' is-open')} tabIndex={-1} ref={box} role="status">
            {q.ungraded ? (
              <OpenKeyNote />
            ) : (
              <p class="feedback-h">{right < 0 ? 'לשאלה הזאת אין תשובה מסומנת' : pick == null ? `התשובה: ${optLetter(right)}` : pick === right ? 'נכון' : `לא נכון. התשובה: ${optLetter(right)}`}</p>
            )}
            {q.explanation && <Md src={q.explanation} />}
            {children}
          </div>
        )}
      </>
    );
  }

  // graded by the student: written questions, open past-exam questions, quick checks
  return (
    <>
      {stem}
      {q.limit && (
        <p class="q-limit">
          היקף: <T>{q.limit}</T>
        </p>
      )}
      <QFigure figure={q.figure} />
      {canWrite && (!shown || wrote) && <WriteBox qid={q.qid} shown={shown} />}
      {!shown ? (
        <div class="ask-go">
          {!canWrite && <p class="muted">ענו בראש או על דף, ואז השוו לתשובה.</p>}
          <button
            type="button"
            class="btn btn-primary btn-block ask-check"
            onClick={() => {
              setWrote(canWrite && !!writtenFor(q.qid).trim());
              show(null);
            }}
          >
            {revealLabel || 'הצגת התשובה'}
          </button>
        </div>
      ) : (
        <div class="feedback" tabIndex={-1} ref={box}>
          <p class="feedback-h">{q.source === 'quick_check' ? 'התשובה' : 'תשובה לדוגמה'}</p>
          <Md src={q.modelAnswer} />
          {q.explanation && <Md src={q.explanation} />}
          <SelfGrade
            must={(!brief && q.mustInclude) || []}
            grade={grade}
            onGrade={(r) => {
              setGrade(r);
              onResult(r);
            }}
          />
          {children}
        </div>
      )}
    </>
  );
}

/** A place to write the answer. It stays above the model answer, so the two can be compared. */
function WriteBox({ qid, shown }: { qid: string; shown: boolean }) {
  const text = writtenFor(qid);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  // as tall as the text, so that all of it is seen next to the model answer
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.blockSize = 'auto';
    if (text) el.style.blockSize = el.scrollHeight + 4 + 'px';
  }, [text]);
  return (
    <label class="field write-box">
      <span>התשובה שלי</span>
      <textarea ref={box} data-saved rows={shown ? 2 : 5} maxLength={6000} value={text} onInput={(e) => setFailed(!saveWritten(qid, (e.target as HTMLTextAreaElement).value))} />
      {failed ? (
        <small role="alert">לא הצלחנו לשמור במכשיר הזה. התשובה תישאר כאן עד שתסגרו את האתר.</small>
      ) : (
        !shown && <small>אפשר לכתוב כאן ואז להשוות לתשובה לדוגמה. נשמר במכשיר הזה בלבד.</small>
      )}
    </label>
  );
}

/** What the answer had to include, and the student's own verdict. */
function SelfGrade({ must, grade, onGrade }: { must: string[]; grade?: PracticeResult; onGrade: (r: PracticeResult) => void }) {
  const [ticks, setTicks] = useState<boolean[]>([]);
  const hit = ticks.filter(Boolean).length;
  const suggest: PracticeResult | null = must.length ? (hit === must.length ? 'right' : hit === 0 ? 'wrong' : 'partial') : null;
  return (
    <>
      {must.length > 0 && (
        <fieldset class="must-check">
          <legend>סמנו מה הופיע בתשובה שלכם</legend>
          {must.map((m, k) => (
            <label class="check">
              <input type="checkbox" checked={!!ticks[k]} onChange={(e) => setTicks(must.map((_, j) => (j === k ? (e.target as HTMLInputElement).checked : !!ticks[j])))} />
              <span>
                <T>{m}</T>
              </span>
            </label>
          ))}
          <p class="muted" aria-live="polite">
            סימנתם {hit} מתוך {must.length}.
          </p>
        </fieldset>
      )}
      <div class="grade" role="group" aria-label="איך הלך?">
        <p class="grade-h">איך הלך?</p>
        {(Object.keys(GRADE_LABEL) as PracticeResult[]).map((r) => (
          <button type="button" class={'grade-btn grade-' + r + (grade === r ? ' is-on' : '') + (!grade && suggest === r ? ' is-suggest' : '')} aria-pressed={grade === r} onClick={() => onGrade(r)}>
            {GRADE_LABEL[r]}
          </button>
        ))}
      </div>
    </>
  );
}

/** Where the answer is explained: its section, or the question itself when that is not known (or not open yet). */
export function explainTarget(q: Question): { to: string; label: string; far: string | null } {
  const at = q.sec ? secTarget(q.sec, q.unitId) : null;
  const unit = at && unitById.value[at.unitId];
  if (at && unit && lessonIndex.value[at.unitId]) return { to: `/c/${unit.course_slug}/u/${unit.id}#${at.blockId}`, label: 'להסבר בשיעור', far: at.unitId !== q.unitId ? unit.title : null };
  return { to: `/c/${unitById.value[q.unitId]?.course_slug}/u/${q.unitId}#${q.blockId.split('#')[0]}`, label: 'לשאלה בשיעור', far: null };
}
/** `inLesson`: the question already stands in its lesson, so only a link to the explanation is worth a line. */
export function ExplainLink({ q, inLesson }: { q: Question; inLesson?: boolean }) {
  const t = explainTarget(q);
  if (inLesson && t.label !== 'להסבר בשיעור') return null;
  return (
    <Link to={t.to} class="more explain">
      {t.label}
      {t.far && (
        <>
          : <T>{t.far}</T>
        </>
      )}
    </Link>
  );
}

const DONE: Record<PracticeResult, string> = { right: 'עניתם נכון', wrong: 'עניתם לא נכון', partial: 'עניתם חלקית' };
const DONE_SELF: Record<PracticeResult, string> = { right: 'ידעתם', wrong: 'לא ידעתם', partial: 'ידעתם חלקית' };
export const doneLabel = (q: Question, r: PracticeResult) => (q.kind === 'choice' ? DONE : DONE_SELF)[r];
/** Says that a question was already answered, here or anywhere else on the site. */
export function DoneMark({ q }: { q: Question }) {
  const r = practice.value[q.qid];
  if (!r) return null;
  return (
    <span class={'done-mark is-' + r}>
      <Icon name={r === 'right' ? 'check' : r === 'wrong' ? 'x' : 'more'} size={14} />
      {doneLabel(q, r)}
    </span>
  );
}
