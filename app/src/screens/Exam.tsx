// Exam mode: a mock exam of a lesson (/exam/:unitId/:n) and a quick exam of a course (/c/:slug/exam).
// The address without ?go=1 is the opening page; with it, the exam itself and then its result. The attempt
// lives in localStorage (lib/examRun has its rules), so a reload or a locked phone changes nothing.
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ERROR_TEXT, EXAM_RULES, UNOFFICIAL_SCORE } from '../copy';
import {
  addUsed,
  byQid,
  clockNotice,
  drawQuestions,
  fmtClock,
  isAnswered,
  matchAttempt,
  mistakesOf,
  MOCK_MINUTES,
  newAttempt,
  outcome,
  parseAttempt,
  QUICK_SIZES,
  quickMinutes,
  remainingMs,
  resultRows,
  saveOver,
  scoreOf,
  suggestGrade,
  type Attempt,
  type Outcome,
} from '../lib/examRun';
import { useLoad } from '../lib/hooks';
import { fetchLesson, fetchLessonSet } from '../lib/lessons';
import { saveLesson } from '../lib/offline';
import { MIN_QUICK, mockExams, openPool, questionsOfLesson, quickExamPool, type Question } from '../lib/questions';
import { loc, navigate } from '../lib/router';
import { courseBySlug, readMine, savePractice, savePracticeAll, toast, unitById, unitsByCourse, watchMine, writeMine } from '../state';
import type { PracticeResult } from '../types';
import { ExplainLink } from '../ui/ask';
import { Chips, Empty, ErrorBox, L, Link, Loading, T } from '../ui/basics';
import { ExamBadges, ExamKicker } from '../ui/exam';
import { Icon, type IconName } from '../ui/icons';
import { Md } from '../ui/Md';
import { Choices, optLetter, QFigure } from '../ui/question';
import { Page } from '../ui/Shell';
import { Sheet } from '../ui/Sheet';

const errOf = (code: string) => ERROR_TEXT[code as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown;
const questionsWord = (n: number) => (n === 1 ? 'שאלה אחת' : `${n} שאלות`);
const minutesWord = (n: number) => (n === 120 ? 'שעתיים' : n === 60 ? 'שעה' : n === 1 ? 'דקה אחת' : `${n} דקות`);

/** The saved attempt of one exam, and a way to change it. */
function useAttempt(name: string) {
  const [attempt, set] = useState<Attempt | null>(() => parseAttempt(readMine(name)));
  const warned = useRef(false);
  // the exam may be open in two tabs: this one follows what the other one saved
  useEffect(() => watchMine(name, () => set(parseAttempt(readMine(name)))), [name]);
  /** Returns what is kept, which is not `next` when the exam was already handed in elsewhere. */
  const save = (next: Attempt | null): Attempt | null => {
    const a = next && saveOver(parseAttempt(readMine(name)), next);
    set(a);
    if (!writeMine(name, a) && !warned.current) {
      warned.current = true;
      toast('אין מקום פנוי בדפדפן, ולכן התשובות לא נשמרות. אל תסגרו את העמוד עד ההגשה.', 'error', { sticky: true });
    }
    return a;
  };
  return [attempt, save] as const;
}

export function MockExam({ unitId, n }: { unitId: string; n: number }) {
  const unit = unitById.value[unitId];
  const slug = unit?.course_slug || '';
  const { data, error, loading, reload } = useLoad(() => fetchLesson(unitId), [unitId]);
  const [attempt, save] = useAttempt(`exam.mock.${unitId}.${n}`);
  const lesson = data?.lesson || null;
  const qs = useMemo(() => (lesson ? mockExams(lesson).find((x) => x.n === n)?.questions || [] : []), [lesson, n]);
  const title = `מבחן לדוגמה ${n}`;
  return (
    <ExamFlow
      title={title}
      sub={unit?.title}
      slug={slug}
      path={`/exam/${unitId}/${n}`}
      back={unit ? `/c/${slug}/u/${unitId}` : '/courses'}
      practice={`/c/${slug}/u/${unitId}/practice?ex=${n}`}
      load={{ loading: loading && !data, error: data ? null : error, reload }}
      qs={qs}
      version={lesson?.version || 0}
      addNew
      attempt={attempt}
      save={save}
      empty={<Empty icon="practice" title="המבחן הזה לא נמצא" action={<Link to={unit ? `/c/${slug}?tab=practice` : '/courses'} class="btn">לתרגול של הקורס</Link>}>ייתכן שהוא עוד לא פורסם.</Empty>}
      onStart={() => save(newAttempt(qs, MOCK_MINUTES, lesson?.version || 0, Date.now()))}
      minutes={MOCK_MINUTES}
      count={qs.length}
    />
  );
}

export function QuickExam({ slug }: { slug: string }) {
  const course = courseBySlug.value[slug];
  const ids = (unitsByCourse.value[slug] || []).map((u) => u.id);
  const { data, error, loading, reload } = useLoad(() => fetchLessonSet(ids), [slug]);
  const [attempt, save] = useAttempt(`exam.quick.${slug}`);
  const lessons = useMemo(() => (data?.lessons || []).filter((l) => l.published), [data]);
  const all = useMemo(() => lessons.flatMap(questionsOfLesson), [lessons]);
  // without an answer from the server some questions may be missing here; they must not be dropped from the exam
  const partial = !!data?.saved && !!attempt && attempt.qids.some((id) => !all.some((q) => q.qid === id));
  const pool = useMemo(() => quickExamPool(lessons), [lessons]);
  const [size, setSize] = useState<string>(String(QUICK_SIZES[0]));
  const [clock, setClock] = useState<'on' | 'off'>('on');
  const enough = pool.length >= MIN_QUICK || !!attempt;
  const count = enough ? Math.min(Number(size), pool.length) : 0;
  const written = useMemo(() => openPool(lessons).length, [lessons]);
  const start = () => {
    const used = readMine(`exam.used.${slug}`);
    const recent = Array.isArray(used) ? used.filter((x): x is string => typeof x === 'string') : [];
    const picked = drawQuestions(pool, count, recent);
    writeMine(`exam.used.${slug}`, addUsed(recent, picked.map((q) => q.qid)));
    save(newAttempt(picked, clock === 'on' ? quickMinutes(picked.length) : null, 0, Date.now()));
    // so that a reload without a connection finds the questions
    for (const l of lessons) if (picked.some((q) => q.unitId === l.unit_id)) void saveLesson(l);
  };
  return (
    <ExamFlow
      title="מבחן מהיר"
      sub={course?.title}
      slug={slug}
      path={`/c/${slug}/exam`}
      back={`/c/${slug}?tab=practice`}
      practice={`/c/${slug}/practice?ex=quick`}
      load={{ loading: loading && !data, error: partial ? 'network' : data ? null : error, reload }}
      qs={all}
      version={0}
      attempt={attempt}
      save={save}
      empty={
        <Empty
          icon="practice"
          title="עוד אין מספיק שאלות למבחן מהיר"
          action={
            written ? (
              <Link to={`/c/${slug}/practice?set=open`} replace class="btn btn-primary">
                לתרגל שאלות פתוחות
              </Link>
            ) : (
              <Link to={`/c/${slug}`} class="btn">
                לעמוד הקורס
              </Link>
            )
          }
        >
          {written ? `מבחן מהיר מורכב משאלות אמריקאיות. בקורס הזה יש ${questionsWord(written)} פתוחות, עם תשובות לדוגמה.` : 'מבחן מהיר מורכב משאלות אמריקאיות של השיעורים. הוא ייפתח כשיתפרסמו בקורס עשר שאלות כאלה.'}
        </Empty>
      }
      onStart={start}
      minutes={clock === 'on' ? quickMinutes(count) : null}
      count={count}
      settings={
        <div class="exam-set">
          <h3 class="h-cat">כמה שאלות</h3>
          <Chips label="כמה שאלות" value={size} onChange={(v) => v && setSize(v)} options={QUICK_SIZES.map((s) => ({ value: String(s), label: `${s} שאלות` }))} />
          {pool.length < Number(size) && <p class="note">בקורס הזה יש כרגע רק {questionsWord(pool.length)} מתאימות, ולכן המבחן יהיה קצר יותר.</p>}
          <h3 class="h-cat">שעון</h3>
          <Chips label="שעון" value={clock} onChange={(v) => v && setClock(v)} options={[{ value: 'on', label: 'עם שעון' }, { value: 'off', label: 'בלי שעון' }]} />
        </div>
      }
    />
  );
}

interface FlowProps {
  title: string;
  sub?: string;
  slug: string;
  path: string;
  back: string;
  practice: string;
  load: { loading: boolean; error: string | null; reload: () => void };
  /** every question the attempt may point to */
  qs: Question[];
  version: number;
  /** questions that were added to the exam since the attempt started join it */
  addNew?: boolean;
  attempt: Attempt | null;
  save: (a: Attempt | null) => Attempt | null;
  empty: ComponentChildren;
  onStart: () => void;
  minutes: number | null;
  count: number;
  settings?: ComponentChildren;
}

function ExamFlow(p: FlowProps) {
  const { attempt, qs, save } = p;
  const go = loc.value.query.get('go') === '1';
  const ready = !p.load.loading && !p.load.error;
  const [changed, setChanged] = useState(0);
  const [ask, setAsk] = useState(false);

  // the lesson may have been corrected since the attempt was saved
  useEffect(() => {
    if (!ready || !qs.length || !attempt) return;
    const m = matchAttempt(attempt, qs, p.version, !!p.addNew);
    if (m.attempt !== attempt) save(m.attempt);
    if (m.changed && attempt.submittedAt == null) setChanged(m.changed);
  }, [ready, qs]);

  const list = useMemo(() => {
    const by = byQid(qs);
    return (attempt?.qids || []).map((id) => by.get(id)).filter((q): q is Question => !!q);
  }, [attempt?.qids, qs]);
  const has = !!attempt && list.length > 0;
  const accent = `var(--c-${p.slug})`;

  if (!ready || p.count === 0 || !go || !has) {
    const active = has && attempt.submittedAt == null;
    const left = active ? remainingMs(attempt, Date.now()) : null;
    const begin = () => {
      setChanged(0);
      p.onStart();
      navigate(p.path + '?go=1');
    };
    const open = list.filter((q) => q.kind === 'self').length || qs.filter((q) => q.kind === 'self' && q.exam != null).length;
    return (
      <Page title={p.title} back={p.back} inner accent={accent}>
        {p.load.loading && <Loading label="טוען את המבחן…" />}
        {p.load.error && <ErrorBox text={errOf(p.load.error)} onRetry={p.load.reload} />}
        {ready && p.count === 0 && p.empty}
        {ready && p.count > 0 && (
          <div class="exam-start">
            <div class="exam-start-head">
              <h2 class="end-title">{p.title}</h2>
              {p.sub && (
                <p class="muted">
                  <T>{p.sub}</T>
                </p>
              )}
              <p class="exam-facts">
                <span>
                  <Icon name="practice" size={18} /> {questionsWord(p.count)}
                  {!p.settings && open > 0 && `, מהן ${open} פתוחות`}
                </span>
                <span>
                  <Icon name="clock" size={18} /> {p.minutes == null ? 'בלי שעון' : minutesWord(p.minutes)}
                </span>
              </p>
            </div>

            {active && (
              <div class="notice exam-active">
                <h3>יש מבחן שהתחלתם ולא הגשתם</h3>
                <p class="muted">
                  {list.filter((q) => isAnswered(attempt, q)).length} מתוך {list.length} שאלות נענו.{' '}
                  {left === 0 ? 'הזמן נגמר, אבל אפשר עדיין לסיים ולהגיש.' : left != null && <>נשארו <L>{fmtClock(left)}</L>.</>}
                </p>
                <div class="form-actions">
                  <button class="btn btn-primary" onClick={() => navigate(p.path + '?go=1')}>
                    להמשיך במבחן
                  </button>
                  <button class="btn btn-quiet" onClick={() => setAsk(true)}>
                    להתחיל מחדש
                  </button>
                </div>
              </div>
            )}
            {has && attempt.submittedAt != null && (
              <Link to={p.path + '?go=1'} class="rowlink rowlink-solo">
                <Icon name="checklist" />
                <span class="rowlink-main">
                  <span class="rowlink-title">התוצאה של המבחן האחרון</span>
                  <span class="rowlink-sub">
                    {scoreOf(attempt, list).right} מתוך {scoreOf(attempt, list).choices} נכונות, עם ההסברים
                  </span>
                </span>
                <Icon name="forward" />
              </Link>
            )}

            {!active && p.settings}
            <ul class="exam-rules">
              <li>{EXAM_RULES.noNotes}</li>
              <li>{EXAM_RULES.noFeedback}</li>
              {p.minutes == null ? (
                <li>{EXAM_RULES.noClock}</li>
              ) : (
                <>
                  <li>{EXAM_RULES.clock}</li>
                  <li>{EXAM_RULES.resume}</li>
                  <li>{EXAM_RULES.timeUp}</li>
                </>
              )}
            </ul>
            {!active && (
              <button class="btn btn-primary btn-block" onClick={begin}>
                להתחיל
              </button>
            )}
            <p class="fine">{EXAM_RULES.source}</p>
            <Sheet
              open={ask}
              onClose={() => setAsk(false)}
              title="להתחיל מחדש?"
              footer={
                <>
                  <button
                    class="btn btn-danger"
                    onClick={() => {
                      save(null);
                      setAsk(false);
                    }}
                  >
                    למחוק את התשובות
                  </button>
                  <button class="btn btn-quiet" onClick={() => setAsk(false)}>
                    ביטול
                  </button>
                </>
              }
            >
              <p>התשובות של המבחן שהתחלתם יימחקו מהמכשיר, ואי אפשר יהיה לשחזר אותן.</p>
            </Sheet>
          </div>
        )}
      </Page>
    );
  }

  if (attempt.submittedAt != null)
    return (
      <Result
        {...p}
        attempt={attempt}
        list={list}
        accent={accent}
        onAgain={() => navigate(p.path, { replace: true })}
      />
    );
  return (
    <Run
      title={p.title}
      back={p.path}
      accent={accent}
      attempt={attempt}
      list={list}
      changed={changed}
      save={save}
      onSubmit={() => {
        const done = { ...attempt, submittedAt: Date.now() };
        if (save(done) === done) savePracticeAll(resultRows(attempt, list));
        window.scrollTo(0, 0);
      }}
    />
  );
}

// ---------- the exam itself

/** Time left, read again from the stored start every second and whenever the page comes back to the screen. */
function Clock({ attempt, onUp }: { attempt: Attempt; onUp: () => void }) {
  const [left, setLeft] = useState(() => remainingMs(attempt, Date.now()) ?? 0);
  const [say, setSay] = useState('');
  const last = useRef(left);
  useEffect(() => {
    const read = () => {
      const now = remainingMs(attempt, Date.now()) ?? 0;
      const n = clockNotice(last.current, now);
      if (n) setSay(n === 1 ? 'נשארה דקה אחת' : `נשארו ${n} דקות`);
      if (now === 0) onUp();
      last.current = now;
      setLeft(now);
    };
    read();
    const t = setInterval(read, 1000);
    document.addEventListener('visibilitychange', read);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', read);
    };
  }, [attempt.startedAt, attempt.minutes]);
  return (
    <>
      <span class={'exam-clock' + (left === 0 ? ' is-up' : left <= 600_000 ? ' is-low' : '')} role="timer" aria-label="הזמן שנשאר">
        <Icon name="clock" size={18} />
        <L>{fmtClock(left)}</L>
      </span>
      <span class="sr-only" role="status">
        {say}
      </span>
    </>
  );
}

function Run({ title, back, accent, attempt, list, changed, save, onSubmit }: { title: string; back: string; accent: string; attempt: Attempt; list: Question[]; changed: number; save: (a: Attempt) => void; onSubmit: () => void }) {
  const [sheet, setSheet] = useState<null | 'grid' | 'confirm'>(null);
  const [up, setUp] = useState(remainingMs(attempt, Date.now()) === 0);
  const [note, setNote] = useState(changed);
  useEffect(() => setNote(changed), [changed]);
  const at = Math.min(attempt.at, list.length - 1);
  const q = list[at];
  const stem = useRef<HTMLHeadingElement>(null);
  const confirmRef = useRef<HTMLParagraphElement>(null);
  const firstShow = useRef(true);
  useEffect(() => {
    if (firstShow.current) {
      firstShow.current = false;
      return;
    }
    window.scrollTo(0, 0);
    stem.current?.focus({ preventScroll: true });
  }, [at]);
  useEffect(() => {
    if (sheet === 'confirm') confirmRef.current?.focus();
  }, [sheet]);

  const goTo = (i: number) => save({ ...attempt, at: Math.max(0, Math.min(list.length - 1, i)) });
  const answered = list.filter((x) => isAnswered(attempt, x)).length;
  const blank = list.length - answered;
  const marked = list.filter((x) => attempt.marked[x.qid]).length;
  const isMarked = !!attempt.marked[q.qid];
  const value = attempt.answers[q.qid];
  const setAnswer = (v: number | string | null) => {
    const answers = { ...attempt.answers };
    if (v == null) delete answers[q.qid];
    else answers[q.qid] = v;
    save({ ...attempt, answers });
  };

  return (
    <Page
      title={title}
      back={back}
      inner
      accent={accent}
      actions={attempt.minutes != null && <Clock attempt={attempt} onUp={() => setUp(true)} />}
      footer={
        <div class="exam-nav">
          <button class="btn" disabled={at === 0} onClick={() => goTo(at - 1)}>
            <Icon name="back" size={18} /> הקודמת
          </button>
          <button class="btn exam-nav-grid" onClick={() => setSheet('grid')} aria-haspopup="dialog" aria-label={`כל השאלות, ${answered} מתוך ${list.length} נענו`}>
            <Icon name="grid" size={18} />
            <L>
              {answered}/{list.length}
            </L>
          </button>
          {at < list.length - 1 ? (
            <button class="btn btn-primary" onClick={() => goTo(at + 1)}>
              הבאה <Icon name="back" size={18} class="flip" />
            </button>
          ) : (
            <button class="btn btn-primary" onClick={() => setSheet('confirm')}>
              לסיום
            </button>
          )}
        </div>
      }
    >
      {up && (
        <div class="note note-warn exam-up" role="alert">
          <Icon name="clock" size={18} />
          <span>
            <strong>הזמן נגמר.</strong> התשובות נשמרו. אפשר להגיש עכשיו, או לסיים קודם את מה שנשאר.
          </span>
          <button class="btn btn-small" onClick={() => setSheet('confirm')}>
            להגשה
          </button>
        </div>
      )}
      {note > 0 && (
        <div class="note" role="status">
          <Icon name="info" size={18} />
          <span class="note-grow">המבחן עודכן מאז שהתחלתם. {note === 1 ? 'שאלה אחת השתנתה' : `${note} שאלות השתנו`}, ולכן בדקו שלכל השאלות יש תשובה.</span>
          <button class="linkbtn" onClick={() => setNote(0)}>
            הבנתי
          </button>
        </div>
      )}
      <div class="practice-top">
        <span class="practice-count">
          שאלה {at + 1} מתוך {list.length}
        </span>
        <button class={'pill exam-mark' + (isMarked ? ' is-on' : '')} aria-pressed={isMarked} onClick={() => save({ ...attempt, marked: { ...attempt.marked, [q.qid]: !isMarked } })}>
          <Icon name="flag" size={18} /> {isMarked ? 'מסומנת לחזרה' : 'סימון לחזרה'}
        </button>
        <progress class="bar" max={list.length} value={answered} aria-label="שאלות שנענו" />
      </div>
      <div class="qcard" key={q.qid}>
        <h2 class="q-stem" id="q-stem" tabIndex={-1} ref={stem}>
          <span class="sr-only">שאלה {at + 1}: </span>
          <T>{q.stem}</T>
        </h2>
        {q.limit && (
          <p class="muted">
            היקף: <T>{q.limit}</T>
          </p>
        )}
        <QFigure figure={q.figure} />
        {q.kind === 'choice' ? (
          <Choices options={q.options!} picked={typeof value === 'number' ? value : null} onPick={setAnswer} labelledBy="q-stem" />
        ) : (
          <>
            <label class="field">
              <span>התשובה שלי</span>
              <textarea rows={7} maxLength={6000} value={typeof value === 'string' ? value : ''} onInput={(e) => setAnswer((e.target as HTMLTextAreaElement).value)} />
              <small>התשובה נשמרת במכשיר הזה בלבד. אחרי ההגשה תשוו אותה לתשובה לדוגמה.</small>
            </label>
            <label class="check">
              <input type="checkbox" checked={!!attempt.paper[q.qid]} onChange={(e) => save({ ...attempt, paper: { ...attempt.paper, [q.qid]: (e.target as HTMLInputElement).checked } })} />
              <span>עניתי על דף</span>
            </label>
          </>
        )}
        <div class="exam-clear">
          {q.kind === 'choice' && typeof value === 'number' && (
            <button class="linkbtn" onClick={() => (setAnswer(null), stem.current?.focus({ preventScroll: true }))}>
              ניקוי התשובה
            </button>
          )}
        </div>
      </div>

      <Sheet
        open={!!sheet}
        onClose={() => setSheet(null)}
        title={sheet === 'confirm' ? 'להגיש את המבחן?' : 'כל השאלות'}
        footer={
          sheet === 'confirm' ? (
            <>
              <button
                class="btn btn-primary"
                onClick={() => {
                  setSheet(null);
                  onSubmit();
                }}
              >
                הגשה
              </button>
              <button class="btn btn-quiet" onClick={() => setSheet(null)}>
                חזרה למבחן
              </button>
            </>
          ) : (
            <button class="btn btn-primary" onClick={() => setSheet('confirm')}>
              לסיום ולהגשה
            </button>
          )
        }
      >
        {sheet === 'confirm' ? (
          <div class="exam-confirm">
            <p tabIndex={-1} ref={confirmRef} class={blank ? 'exam-blank' : ''}>
              {blank === 0 ? 'עניתם על כל השאלות.' : blank === 1 ? 'שאלה אחת נשארה בלי תשובה.' : `${blank} שאלות נשארו בלי תשובה.`}
            </p>
            {marked > 0 && <p>{marked === 1 ? 'שאלה אחת מסומנת לחזרה.' : `${marked} שאלות מסומנות לחזרה.`}</p>}
            <p class="muted">אחרי ההגשה אי אפשר לשנות תשובות. תראו את התוצאה ואת ההסברים, והתוצאות יישמרו בתרגול שלכם.</p>
          </div>
        ) : (
          <>
            <ul class="qgrid">
              {list.map((x, i) => {
                const a = isAnswered(attempt, x);
                const m = !!attempt.marked[x.qid];
                return (
                  <li>
                    <button
                      class={'qgrid-b' + (a ? ' is-done' : '') + (m ? ' is-marked' : '') + (i === at ? ' is-cur' : '')}
                      aria-current={i === at ? 'true' : undefined}
                      aria-label={`שאלה ${i + 1}, ${a ? 'נענתה' : 'בלי תשובה'}${m ? ', מסומנת לחזרה' : ''}`}
                      {...(i === at ? { 'data-autofocus': true } : {})}
                      onClick={() => {
                        setSheet(null);
                        goTo(i);
                      }}
                    >
                      {i + 1}
                      {m && <Icon name="flag" size={14} />}
                    </button>
                  </li>
                );
              })}
            </ul>
            <p class="legend">
              <span>
                <i class="qgrid-key is-done" /> נענתה
              </span>
              <span>
                <i class="qgrid-key" /> בלי תשובה
              </span>
              <span>
                <Icon name="flag" size={14} /> לחזרה
              </span>
            </p>
          </>
        )}
      </Sheet>
    </Page>
  );
}

// ---------- the result

const OUT_ICON: Record<Outcome, IconName> = { right: 'check', wrong: 'x', blank: 'more', partial: 'more', unchecked: 'edit' };
const OUT_LABEL: Record<Outcome, string> = { right: 'נכון', wrong: 'לא נכון', blank: 'בלי תשובה', partial: 'חלקית', unchecked: 'מחכה לבדיקה שלכם' };
const GRADES: [PracticeResult, string][] = [
  ['right', 'ידעתי'],
  ['partial', 'חלקית'],
  ['wrong', 'לא ידעתי'],
];

function Result({ title, sub, slug, back, practice, attempt, save, list, accent, onAgain }: FlowProps & { attempt: Attempt; list: Question[]; accent: string; onAgain: () => void }) {
  const [only, setOnly] = useState<'miss' | 'marked' | null>(null);
  const s = scoreOf(attempt, list);
  const miss = mistakesOf(attempt, list);
  const num = new Map(list.map((q, i) => [q.qid, i + 1]));
  const open = list.filter((q) => q.kind === 'self');
  const choices = list.filter((q) => q.kind === 'choice');
  const missed = choices.filter((q) => outcome(attempt, q) !== 'right');
  const marked = choices.filter((q) => attempt.marked[q.qid]);
  // the lessons to go back to, weakest first; an exam of one lesson has nothing to tell here
  const units = [...new Set(choices.map((q) => q.unitId))].map((id) => {
    const mine = choices.filter((q) => q.unitId === id);
    return { id, total: mine.length, right: mine.filter((q) => outcome(attempt, q) === 'right').length };
  });
  const weak = units.length > 1 ? units.filter((x) => x.right < x.total).sort((a, b) => b.total - b.right - (a.total - a.right)) : [];
  const shown = only === 'miss' ? missed : only === 'marked' ? marked : choices;
  const took = Math.max(1, Math.round((attempt.submittedAt! - attempt.startedAt) / 60_000));
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus({ preventScroll: true }), []);

  return (
    <Page title={title} docTitle={`${title}, תוצאה`} back={back} inner accent={accent}>
      <div class="practice-end exam-result">
        <div>
          <h2 class="end-title" tabIndex={-1} ref={head}>
            התוצאה
          </h2>
          {sub && (
            <p class="muted">
              <T>{sub}</T>
            </p>
          )}
        </div>
        {s.choices > 0 && (
          <div class="exam-score">
            <p class="exam-score-n">
              <strong>{s.right}</strong> מתוך {s.choices} שאלות אמריקאיות
            </p>
            <progress class="bar" max={s.choices} value={s.right} aria-label="תשובות נכונות" />
            <p class="exam-score-sub">
              <span>
                <L>{s.percent}%</L> נכונות
              </span>
              <span class="badge badge-warn">{UNOFFICIAL_SCORE}</span>
            </p>
            <p class="muted">
              {s.wrong > 0 && `${s.wrong} לא נכונות. `}
              {s.blank > 0 && `${s.blank} בלי תשובה, והן נחשבות כאן כלא נכונות. `}
              {attempt.minutes != null && (took > attempt.minutes ? 'ההגשה הייתה אחרי שהזמן נגמר.' : `זמן: ${minutesWord(took)} מתוך ${minutesWord(attempt.minutes)}.`)}
            </p>
          </div>
        )}
        {miss.length > 0 ? (
          <Link to={practice} class="btn btn-primary btn-block">
            לתרגל את הטעויות ({miss.length})
          </Link>
        ) : (
          s.open === s.openChecked && <p class="note">אין טעויות לחזור עליהן.</p>
        )}

        {weak.length > 0 && (
          <section aria-labelledby="ex-units">
            <h3 class="h-sec" id="ex-units">
              איפה היו הטעויות
            </h3>
            <ul class="ruled">
              {weak.map((x) => (
                <li key={x.id}>
                  <Link to={`/c/${slug}/u/${x.id}`} class="rowlink">
                    <span class="rowlink-main">
                      <span class="rowlink-title">{unitById.value[x.id]?.title}</span>
                      <span class="rowlink-sub">
                        {x.right} מתוך {x.total} נכונות
                      </span>
                    </span>
                    <Icon name="forward" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {open.length > 0 && (
          <section aria-labelledby="ex-open">
            <h3 class="h-sec" id="ex-open">
              שאלות פתוחות, לבדיקה עצמית
            </h3>
            <p class="muted">השוו את מה שכתבתם לתשובה לדוגמה וסמנו מה הופיע אצלכם. הבדיקה הזאת לא נכנסת לתוצאה שלמעלה.</p>
            <p class="muted" role="status">
              נבדקו {s.openChecked} מתוך {s.open}.
            </p>
            <ul class="revs">
              {open.map((q) => (
                <Review key={q.qid} q={q} n={num.get(q.qid)!} a={attempt}>
                  <OpenCheck q={q} a={attempt} save={save} />
                </Review>
              ))}
            </ul>
          </section>
        )}

        {choices.length > 0 && (
          <section aria-labelledby="ex-rev">
            <h3 class="h-sec" id="ex-rev">
              כל השאלות, עם ההסברים
            </h3>
            <Chips
              label="אילו שאלות להציג"
              value={only}
              onChange={setOnly}
              allowNone
              options={[
                { value: 'miss', label: 'רק הטעויות', count: missed.length },
                ...(marked.length ? [{ value: 'marked' as const, label: 'שסימנתי לחזרה', count: marked.length }] : []),
              ]}
            />
            {shown.length === 0 && <p class="muted">אין שאלות כאלה.</p>}
            <ul class="revs">
              {shown.map((q) => (
                <Review key={q.qid} q={q} n={num.get(q.qid)!} a={attempt}>
                  <ReviewOptions q={q} picked={attempt.answers[q.qid]} />
                  {q.explanation && <Md src={q.explanation} />}
                </Review>
              ))}
            </ul>
          </section>
        )}
        <div class="end-actions">
          <button class="btn" onClick={onAgain}>
            מבחן נוסף
          </button>
          <Link to={`/c/${slug}`} class="btn btn-quiet">
            לעמוד הקורס
          </Link>
        </div>
      </div>
    </Page>
  );
}

function Review({ q, n, a, children }: { q: Question; n: number; a: Attempt; children: ComponentChildren }) {
  const o = outcome(a, q);
  const unit = unitById.value[q.unitId];
  return (
    <li>
      <details class={`rev rev-${o}`}>
        <summary>
          <span class="rev-n" aria-hidden="true">
            {n}
          </span>
          <span class="rev-main">
            <span class="rev-stem">
              <T>{q.stem}</T>
            </span>
            <span class="rev-out">
              <Icon name={OUT_ICON[o]} size={16} /> {OUT_LABEL[o]}
            </span>
          </span>
          <Icon name="down" size={18} />
        </summary>
        <div class="rev-body qcard">
          {q.source === 'past_exam' && (
            <div>
              <ExamKicker qid={q.examId} alsoIn={q.alsoIn} />
              <ExamBadges official={!q.unofficial} confidence={q.confidence} />
            </div>
          )}
          <QFigure figure={q.figure} />
          {children}
          {unit && <ExplainLink q={q} />}
        </div>
      </details>
    </li>
  );
}

function ReviewOptions({ q, picked }: { q: Question; picked: number | string | undefined }) {
  return (
    <ul class="choices">
      {q.options!.map((o, i) => {
        const right = i === q.correct;
        const mine = i === picked;
        return (
          <li class={'choice' + (right ? ' is-right' : mine ? ' is-wrong' : '')}>
            <span class="choice-l">{optLetter(i)}</span>
            <span class="choice-t">
              <T>{o}</T>
              {(right || mine) && <small class="choice-note">{right && mine ? 'התשובה שלכם, והיא נכונה' : right ? 'התשובה הנכונה' : 'התשובה שלכם'}</small>}
            </span>
            {(right || mine) && <Icon name={right ? 'check' : 'x'} />}
          </li>
        );
      })}
    </ul>
  );
}

function OpenCheck({ q, a, save }: { q: Question; a: Attempt; save: (a: Attempt) => void }) {
  const must = q.mustInclude || [];
  const ticks = a.checks[q.qid] || [];
  const grade = a.grades[q.qid];
  const suggest = ticks.length ? suggestGrade(ticks, must.length) : null;
  const own = a.answers[q.qid];
  return (
    <>
      <div>
        <p class="answer-h">מה שכתבתם</p>
        {typeof own === 'string' && own.trim() ? <p class="exam-own">{own}</p> : <p class="muted">{a.paper[q.qid] ? 'עניתם על דף.' : 'לא נכתבה תשובה.'}</p>}
      </div>
      <div>
        <p class="answer-h">תשובה לדוגמה</p>
        <Md src={q.modelAnswer} />
      </div>
      {must.length > 0 && (
        <fieldset class="must-check">
          <legend>סמנו מה הופיע בתשובה שלכם</legend>
          {must.map((m, k) => (
            <label class="check">
              <input type="checkbox" checked={!!ticks[k]} onChange={(e) => save({ ...a, checks: { ...a.checks, [q.qid]: must.map((_, j) => (j === k ? (e.target as HTMLInputElement).checked : !!ticks[j])) } })} />
              <span>
                <T>{m}</T>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div class="grade" role="group" aria-label="איך הלך?">
        <p class="grade-h">איך הלך?</p>
        {GRADES.map(([r, label]) => (
          <button
            class={'grade-btn grade-' + r + (grade === r ? ' is-on' : '') + (!grade && suggest === r ? ' is-suggest' : '')}
            aria-pressed={grade === r}
            onClick={() => {
              save({ ...a, grades: { ...a.grades, [q.qid]: r } });
              savePractice(q.qid, r);
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
