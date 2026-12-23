// Flashcards of a course: the terms and definitions of its published lessons, in Leitner boxes kept on this device.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ERROR_TEXT } from '../copy';
import { answerCard, BOX_DAYS, capBoxes, CARD_ROUND, cardsFor, cardsOfLesson, countCards, dayNumber, isDue, lastDayOf, nextQueue, parseBoxes, type Boxes, type Card, type CardMode } from '../lib/cards';
import { examRows } from '../lib/exams';
import { useLoad } from '../lib/hooks';
import { fetchLessons } from '../lib/lessons';
import { loc, navigate } from '../lib/router';
import { courseBySlug, readMine, unitById, unitsByCourse, writeMine } from '../state';
import { Empty, ErrorBox, L, Link, Loading, T } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Md } from '../ui/Md';
import { Page } from '../ui/Shell';

const cardsWord = (n: number) => (n === 1 ? 'כרטיסייה אחת' : `${n} כרטיסיות`);

export function Cards({ slug }: { slug: string }) {
  const course = courseBySlug.value[slug];
  const unitList = unitsByCourse.value[slug] || [];
  const ids = unitList.map((u) => u.id);
  const { data, error, loading, reload } = useLoad(() => fetchLessons(ids), [slug]);
  const cards = useMemo(() => {
    const order = new Map(ids.map((id, i) => [id, i]));
    return (data || [])
      .filter((l) => l.published)
      .sort((a, b) => (order.get(a.unit_id) ?? 0) - (order.get(b.unit_id) ?? 0))
      .flatMap(cardsOfLesson);
  }, [data]);
  const query = loc.value.query;
  const unit = cards.some((c) => c.unitId === query.get('unit')) ? query.get('unit') : null;
  const go = query.get('go') as CardMode | null;
  const path = `/c/${slug}/cards`;
  const today = dayNumber(new Date());
  // no card waits for a day after the next exam of the course
  const lastDay = lastDayOf([...examRows('exam_a'), ...examRows('exam_b')].filter((r) => r.course.slug === slug).map((r) => r.date), today);
  const [stored, setBoxes] = useState<Boxes>(() => parseBoxes(readMine(`cards.${slug}`)));
  const boxes = useMemo(() => capBoxes(stored, lastDay), [stored, lastDay]);
  const inUnit = unit ? cards.filter((c) => c.unitId === unit) : cards;
  const accent = `var(--c-${slug})`;

  const answer = (c: Card, known: boolean) => {
    // from the storage, so that a round in another tab is not undone
    const now = { ...stored, ...parseBoxes(readMine(`cards.${slug}`)) };
    const next = { ...now, [c.id]: answerCard(capBoxes(now, lastDay)[c.id], known, today, lastDay) };
    setBoxes(next);
    writeMine(`cards.${slug}`, next);
  };

  if (cards.length && (go === 'due' || go === 'new' || go === 'all'))
    return <Round key={`${unit}|${go}`} cards={inUnit} boxes={boxes} today={today} mode={go} accent={accent} back={path + (unit ? `?unit=${unit}` : '')} slug={slug} onAnswer={answer} />;

  const units = unitList.map((u) => ({ u, c: countCards(cards.filter((x) => x.unitId === u.id), boxes, today) })).filter((x) => x.c.total);
  const n = countCards(inUnit, boxes, today);
  const to = (mode: CardMode) => `${path}?${unit ? `unit=${unit}&` : ''}go=${mode}`;
  return (
    <Page title="כרטיסיות" back={`/c/${slug}?tab=practice`} inner accent={accent}>
      {loading && !data && <Loading label="טוען כרטיסיות…" />}
      {error && !data && <ErrorBox text={ERROR_TEXT[error as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={reload} />}
      {data && !cards.length && (
        <Empty icon="cards" title="עוד אין כרטיסיות בקורס הזה" action={<Link to={`/c/${slug}`} class="btn">לעמוד הקורס</Link>}>
          הן נבנות מהמושגים ומההגדרות של השיעורים, ויופיעו כשיתפרסמו שיעורים עם מושגים.
        </Empty>
      )}
      {cards.length > 0 && (
        <div class="cards-start">
          <div>
            <h2 class="end-title">כרטיסיות</h2>
            <p class="muted">{course?.title}</p>
          </div>
          <label class="field">
            <span>מאיזה שיעור</span>
            <select value={unit || ''} onChange={(e) => navigate(path + ((e.target as HTMLSelectElement).value ? `?unit=${(e.target as HTMLSelectElement).value}` : ''), { replace: true, keepScroll: true })}>
              <option value="">כל השיעורים ({cards.length})</option>
              {units.map(({ u, c }) => (
                <option value={u.id}>
                  {u.n}. {u.title} ({c.total})
                </option>
              ))}
            </select>
          </label>
          <ul class="end-counts">
            <li>
              <strong>{n.due}</strong> לחזרה היום
            </li>
            <li>
              <strong>{n.fresh}</strong> חדשות
            </li>
            <li class="is-right">
              <strong>{n.strong}</strong> זכורות היטב
            </li>
          </ul>
          {n.due > 0 && (
            <Link to={to('due')} class="btn btn-primary btn-block">
              חזרה, {cardsWord(Math.min(n.due, CARD_ROUND))}
            </Link>
          )}
          {n.fresh > 0 && (
            <Link to={to('new')} class={'btn btn-block' + (n.due ? '' : ' btn-primary')}>
              ללמוד חדשות, {cardsWord(Math.min(n.fresh, CARD_ROUND))}
            </Link>
          )}
          {n.due === 0 && n.fresh < n.total && (
            <p class="note" role="status">
              <Icon name="check" size={18} /> אין כרטיסיות לחזרה היום.
            </p>
          )}
          {n.fresh < n.total && (
            <Link to={to('all')} class="btn btn-quiet">
              לעבור על כולן
            </Link>
          )}
          <p class="fine">
            כרטיסייה שידעתם חוזרת אחרי יום, ואחר כך אחרי {BOX_DAYS[3]}, {BOX_DAYS[4]} ו-{BOX_DAYS[5]} ימים, ותמיד לפני המבחן. מה שלא ידעתם חוזר באותו סבב. ההתקדמות נשמרת במכשיר הזה בלבד. אותו מושג יכול להופיע בשני שיעורים, כי לפעמים המשמעות שלו משתנה.
          </p>
        </div>
      )}
    </Page>
  );
}

function Round({ cards, boxes, today, mode, accent, back, slug, onAnswer }: { cards: Card[]; boxes: Boxes; today: number; mode: CardMode; accent: string; back: string; slug: string; onAnswer: (c: Card, known: boolean) => void }) {
  // the round is fixed when it starts; answering only moves cards inside it
  const gone = useRef(new Set<string>()); // the cards of the rounds before this one, in one sitting
  const draw = () => cardsFor(mode, cards, boxes, today, gone.current);
  const [start, setStart] = useState(() => draw().slice(0, CARD_ROUND).map((c) => c.id));
  const [queue, setQueue] = useState(start);
  const [open, setOpen] = useState(false);
  const [known, setKnown] = useState(0);
  const [again, setAgain] = useState(0);
  const [step, setStep] = useState(0);
  const flip = useRef<HTMLButtonElement>(null);
  const yes = useRef<HTMLButtonElement>(null);
  const card = cards.find((c) => c.id === queue[0]);

  const answer = (ok: boolean) => {
    if (!card || !open) return;
    onAnswer(card, ok);
    if (ok) setKnown(known + 1);
    else setAgain(again + 1);
    setQueue(nextQueue(queue, ok));
    setOpen(false);
    setStep(step + 1);
    window.scrollTo(0, 0);
  };
  const more = card ? [] : (start.forEach((id) => gone.current.add(id)), draw());
  const another = () => {
    const ids = more.slice(0, CARD_ROUND).map((c) => c.id);
    setStart(ids);
    setQueue(ids);
    setKnown(0);
    setAgain(0);
    setStep(step + 1);
    window.scrollTo(0, 0);
  };
  // the focus follows the card: the card itself, then the answer buttons
  useEffect(() => {
    if (step || open) (open ? yes : flip).current?.focus({ preventScroll: true });
  }, [step, open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '1') answer(true);
      else if (e.key === '2') answer(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const unit = card ? unitById.value[card.unitId] : null;
  return (
    <Page
      title="כרטיסיות"
      back={back}
      inner
      accent={accent}
      footer={
        card && (
          <div class="card-foot">
            {open ? (
              <>
                <button class="btn card-yes" ref={yes} onClick={() => answer(true)}>
                  <Icon name="check" size={18} /> ידעתי
                </button>
                <button class="btn card-no" onClick={() => answer(false)}>
                  <Icon name="refresh" size={18} /> עוד פעם
                </button>
              </>
            ) : (
              <button class="btn btn-primary" ref={flip} onClick={() => setOpen(true)}>
                הצגת ההגדרה
              </button>
            )}
          </div>
        )
      }
    >
      {card ? (
        <>
          <div class="practice-top">
            <span class="practice-count" role="status">
              {queue.length === 1 ? 'נשארה כרטיסייה אחת' : `נשארו ${queue.length}`} · ידעתי {known}
            </span>
            <progress class="bar" max={start.length} value={start.length - queue.length} aria-label="התקדמות בסבב" />
          </div>
          <article class={'fcard' + (open ? ' is-open' : '')} key={step} onClick={() => !open && setOpen(true)}>
            <p class="fcard-kicker">
              {unit && (
                <>
                  <span class="dot" aria-hidden="true" />
                  <T>{unit.title}</T>
                </>
              )}
            </p>
            <h2 class="fcard-term">
              <T>{card.term}</T>
            </h2>
            {open ? (
              <div class="fcard-back">
                {card.aliases.length > 0 && (
                  <p class="fcard-alias">
                    {card.aliases.map((a) => (
                      <span class="alias">
                        <L>{a}</L>
                      </span>
                    ))}
                  </p>
                )}
                <Md src={card.def} class="fcard-def" />
                {card.by && (
                  <p class="concept-by">
                    <T>{card.by}</T>
                  </p>
                )}
                <Link to={`/c/${slug}/u/${card.unitId}?term=${encodeURIComponent(card.term)}#${card.blockId}`} class="more">
                  למקום בשיעור
                </Link>
              </div>
            ) : (
              <p class="fcard-hint">נסו להגיד את ההגדרה בקול, ואז הציגו אותה.</p>
            )}
          </article>
          <p class="fine fcard-keys">במקלדת: אנטר מציג את ההגדרה, 1 ידעתי, 2 עוד פעם.</p>
        </>
      ) : (
        <div class="practice-end">
          <h2 class="end-title">סיימתם את הסבב</h2>
          <ul class="end-counts">
            <li class="is-right">
              <strong>{known}</strong> ידעתם
            </li>
            <li>
              <strong>{again}</strong> פעמים "עוד פעם"
            </li>
          </ul>
          <p class="muted">{countLine(cards, boxes, today)}</p>
          {more.length > 0 && (
            <button class="btn btn-primary btn-block" onClick={another}>
              עוד סבב, {cardsWord(Math.min(more.length, CARD_ROUND))}
            </button>
          )}
          <div class="end-actions">
            <Link to={back} replace class={'btn' + (more.length ? '' : ' btn-primary')}>
              לכל הכרטיסיות
            </Link>
            <Link to={`/c/${slug}`} class="btn btn-quiet">
              לעמוד הקורס
            </Link>
          </div>
        </div>
      )}
    </Page>
  );
}
function countLine(cards: Card[], boxes: Boxes, today: number): string {
  const tomorrow = cards.filter((c) => isDue(boxes[c.id], today + 1)).length;
  return tomorrow ? `מחר יחכו לכם ${cardsWord(tomorrow)}.` : 'מחר אין כרטיסיות לחזרה.';
}
