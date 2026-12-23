// Student-facing labels for the ids that lesson data carries, and the normal form of `refs`.
// Pure functions with no runtime imports, so scripts/unit.test.mjs can load this file directly.
import type { Ref } from '../types';

const MOED: Record<string, string> = { A: 'א', B: 'ב' };

/** "ir-2025A-9" -> "2025 מועד א, שאלה 9"; "ir-2025B" -> "2025 מועד ב". Anything else is returned as it is. */
export function examLabel(id: string | null | undefined): string {
  const raw = String(id ?? '').trim();
  const m = /^[a-z]+-(\d{4})([AB])(?:-(\d+))?$/i.exec(raw);
  if (!m) return raw;
  return `${m[1]} מועד ${MOED[m[2].toUpperCase()]}` + (m[3] ? `, שאלה ${Number(m[3])}` : '');
}

const REC_KIND = { lec: 'lecture', tut: 'tutorial' } as const;
const REC_WORD = { lecture: 'הרצאה', tutorial: 'תרגול' } as const;
/** A recording id of a lesson: "lec-2026-11-03" is the lecture of that day, "tut-2026-11-03" the tutorial. */
export function parseRecId(rec: string | null | undefined): { kind: 'lecture' | 'tutorial'; date: string } | null {
  const m = /^(lec|tut)-(\d{4})-(\d{2})-(\d{2})$/i.exec(String(rec ?? '').trim());
  if (!m) return null;
  return { kind: REC_KIND[m[1].toLowerCase() as keyof typeof REC_KIND], date: `${m[2]}-${m[3]}-${m[4]}` };
}

/** "lec-2026-11-03" -> "הרצאה 3.11.26", "tut-2026-11-03" -> "תרגול 3.11.26". Anything else is returned as it is. */
export function recLabel(rec: string | null | undefined): string {
  const raw = String(rec ?? '').trim();
  const p = parseRecId(raw);
  if (!p) return raw;
  const [y, m, d] = p.date.split('-');
  return `${REC_WORD[p.kind]} ${Number(d)}.${Number(m)}.${y.slice(2)}`;
}

/** Only http(s) links may become hrefs. */
export const httpUrl = (u: unknown): string | null => (typeof u === 'string' && /^https?:\/\//i.test(u.trim()) ? u.trim() : null);

/** The part of a row of the `recordings` table that matching needs. */
export interface RecRow {
  kind: string;
  rec_date: string | null;
  url: string | null;
}
/**
 * The row of the course's recordings that a lesson's recording id points to: same day, same kind.
 * Rows without a usable link are passed over; with several on one day the first wins.
 */
export function findRecording<R extends RecRow>(list: R[] | null | undefined, rec: string | null | undefined): R | null {
  const p = parseRecId(rec);
  if (!p || !Array.isArray(list)) return null;
  return list.find((r) => r && r.kind === p.kind && String(r.rec_date ?? '').slice(0, 10) === p.date && !!httpUrl(r.url)) || null;
}
/** Where a recording opens: the link written in the lesson when there is one, otherwise the course's row for that day. */
export function recUrl(list: RecRow[] | null | undefined, rec: string | null | undefined, own?: string | null): string | null {
  return httpUrl(own) || httpUrl(findRecording(list, rec)?.url);
}

export interface RefGroups {
  /** one entry per recording, in order of first appearance; `rec` is '' when only a link was given */
  recs: { rec: string; url: string | null }[];
  slides: number[];
  /** older data: free-text references */
  texts: string[];
}

/**
 * Sorts whatever is in `refs` into things that can be shown. Students are pointed to a recording,
 * not to a minute in it: `t` is ignored, and many refs to one recording become one entry.
 * Unknown shapes are dropped, never printed.
 */
export function groupRefs(refs: unknown): RefGroups {
  const out: RefGroups = { recs: [], slides: [], texts: [] };
  if (!Array.isArray(refs)) return out;
  for (const r of refs as (Ref | string | null)[]) {
    if (typeof r === 'string') {
      if (r.trim() && !out.texts.includes(r.trim())) out.texts.push(r.trim());
      continue;
    }
    if (!r || typeof r !== 'object') continue;
    const o = r as { rec?: unknown; url?: unknown; slide?: unknown };
    if (typeof o.slide === 'number' && isFinite(o.slide)) {
      if (!out.slides.includes(o.slide)) out.slides.push(o.slide);
      continue;
    }
    const rec = typeof o.rec === 'string' ? o.rec.trim() : '';
    const url = httpUrl(o.url);
    if (!rec && !url) continue;
    const seen = out.recs.find((x) => (rec ? x.rec === rec : !x.rec && x.url === url));
    if (!seen) out.recs.push({ rec, url });
    else if (!seen.url) seen.url = url;
  }
  return out;
}

export interface RecGroup<R> {
  rec: string;
  url: string | null;
  rows: R[];
}
/** Rows of a `listen` block, one group per recording, in order of first appearance. */
export function groupByRec<R extends { rec?: string | null; url?: string | null }>(rows: R[] | null | undefined): RecGroup<R>[] {
  const out: RecGroup<R>[] = [];
  for (const r of rows || []) {
    if (!r || typeof r !== 'object') continue;
    const rec = typeof r.rec === 'string' ? r.rec.trim() : '';
    let g = out.find((x) => x.rec === rec);
    if (!g) out.push((g = { rec, url: null, rows: [] }));
    g.url ||= httpUrl(r.url);
    g.rows.push(r);
  }
  return out;
}

/** "שאלה אחת", "8 שאלות" */
export const questionsWord = (n: number) => (n === 1 ? 'שאלה אחת' : `${n} שאלות`);

/** Drops "מבוא ל" so chips stay short: "מבוא למיקרו כלכלה" -> "מיקרו כלכלה". */
export function shortTitle(t: string) {
  return t.replace(/^מבוא ל/, '').replace(/ מתקדמים א$/, '');
}

/** The name of a course as a line on the map. */
const LINE_NAME: Record<string, string> = { micro: 'מיקרו', stat: 'הסתברות', math: 'מתמטיקה', ir: 'יחב"ל', phil: 'פילוסופיה' };
export const lineName = (c: { slug: string; title: string } | null | undefined) => (c ? LINE_NAME[c.slug] || shortTitle(c.title) : '');
