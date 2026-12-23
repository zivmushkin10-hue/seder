// Flashcards from the terms of a course, and the Leitner boxes that decide when a card comes back.
// Pure, no runtime imports except text.ts.
import type { Lesson } from '../types';
import { authorBy, norm } from './text.ts';

export interface Card {
  id: string;
  unitId: string;
  blockId: string;
  term: string;
  aliases: string[];
  /** Markdown */
  def: string;
  by: string | null;
}

/** One card per term of a lesson. A term that has both a definition box and a glossary row keeps the box: it is the exact wording. */
export function cardsOfLesson(l: Lesson): Card[] {
  const out = new Map<string, Card>();
  const add = (blockId: string, term: unknown, def: unknown, aliases: unknown, by: unknown) => {
    if (typeof term !== 'string' || typeof def !== 'string' || !term.trim() || !def.trim()) return;
    const key = norm(term);
    const names = (Array.isArray(aliases) ? aliases : []).filter((a): a is string => typeof a === 'string' && !!a.trim());
    const old = out.get(key);
    if (old) {
      for (const a of names) if (!old.aliases.some((x) => norm(x) === norm(a))) old.aliases.push(a);
      return;
    }
    out.set(key, { id: `${l.unit_id}|${key}`, unitId: l.unit_id, blockId, term: term.trim(), aliases: [...names], def, by: authorBy(by) });
  };
  for (const b of l.blocks || []) if (b.type === 'definition') add(b.id, b.term, b.text, b.aliases, b.by);
  for (const b of l.blocks || []) if (b.type === 'concepts') for (const r of b.rows || []) if (r) add(b.id, r.term, r.def, r.aliases, r.by);
  return [...out.values()];
}

export interface BoxState {
  /** 1 to BOXES */
  box: number;
  /** day number (see dayNumber) from which the card is due */
  due: number;
  /** the day it was last known: a card is not asked for twice in one day, also when it is due at once before an exam */
  seen?: number;
}
export type Boxes = Record<string, BoxState>;
/** Days until a card comes back after it was known, by the box it moved to. */
export const BOX_DAYS = [0, 0, 1, 3, 7, 14];
export const BOXES = 5;
/** Cards in a round. */
export const CARD_ROUND = 20;
const ilDay = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Jerusalem' });
/** The calendar day in Israel, as a running number, whatever the time zone of the device is. */
export const dayNumber = (d: Date) => Date.parse(ilDay.format(d) + 'T00:00:00Z') / 864e5;

/** The day before the next exam of a course (dates as yyyy-mm-dd): no card waits longer than that. Null when no exam is ahead. */
export function lastDayOf(exams: (string | null | undefined)[], today: number): number | null {
  const next = exams.map((d) => (d ? Date.parse(d.slice(0, 10) + 'T00:00:00Z') / 864e5 : NaN)).filter((d) => d > today);
  return next.length ? Math.min(...next) - 1 : null;
}
const cap = (due: number, last: number | null) => (last != null && due > last ? last : due);
/** Cards that were put away before the date of the exam was known, or moved, come back in time too. */
export const capBoxes = (boxes: Boxes, last: number | null): Boxes => Object.fromEntries(Object.entries(boxes).map(([id, s]) => [id, { ...s, due: cap(s.due, last) }]));

/** A card that was answered before and whose day has come. A card that was never seen is new, not due. */
export const isDue = (s: BoxState | undefined, today: number) => !!s && s.due <= today && s.seen !== today;

/** "ידעתי" moves a new or a due card one box up; "עוד פעם" sends it back to the first. Knowing a card before its day changes nothing. */
export function answerCard(s: BoxState | undefined, known: boolean, today: number, last: number | null = null): BoxState {
  if (!known) return { box: 1, due: today };
  if (s && !isDue(s, today)) return s;
  const box = Math.min(BOXES, (s?.box ?? 1) + 1);
  return { box, due: cap(today + BOX_DAYS[box], last), seen: today };
}

export interface CardCounts {
  total: number;
  /** never answered */
  fresh: number;
  /** answered before, and due today */
  due: number;
  /** in the two upper boxes */
  strong: number;
}
export function countCards(cards: Card[], boxes: Boxes, today: number): CardCounts {
  return {
    total: cards.length,
    fresh: cards.filter((c) => !boxes[c.id]).length,
    due: cards.filter((c) => isDue(boxes[c.id], today)).length,
    strong: cards.filter((c) => (boxes[c.id]?.box ?? 0) >= BOXES - 1).length,
  };
}
export type CardMode = 'due' | 'new' | 'all';
/** The cards that a round can be drawn from: new ones in the order of the lessons, the others weakest box first. */
export function cardsFor(mode: CardMode, cards: Card[], boxes: Boxes, today: number, skip?: Set<string>): Card[] {
  const list = cards.filter((c) => !skip?.has(c.id) && (mode === 'all' || (mode === 'new' ? !boxes[c.id] : isDue(boxes[c.id], today))));
  return list
    .map((c, i) => ({ c, i, box: boxes[c.id]?.box ?? 1 }))
    .sort((a, b) => a.box - b.box || a.i - b.i)
    .map((x) => x.c);
}
/** A card that was not known goes to the end of the round. */
export const nextQueue = (queue: string[], known: boolean) => (known ? queue.slice(1) : [...queue.slice(1), queue[0]]);
/** Whatever was in storage -> boxes; broken entries are dropped. */
export function parseBoxes(x: unknown): Boxes {
  const out: Boxes = {};
  if (x && typeof x === 'object')
    for (const [id, s] of Object.entries(x as Record<string, BoxState>)) if (s && typeof s.box === 'number' && typeof s.due === 'number') out[id] = { box: Math.min(BOXES, Math.max(1, Math.round(s.box))), due: s.due, ...(typeof s.seen === 'number' ? { seen: s.seen } : {}) };
  return out;
}
