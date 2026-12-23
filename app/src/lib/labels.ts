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

/** "lec-2026-11-03" -> "הרצאה 3.11.26". Anything else is returned as it is. */
export function recLabel(rec: string | null | undefined): string {
  const raw = String(rec ?? '').trim();
  const m = /^lec-(\d{4})-(\d{2})-(\d{2})$/i.exec(raw);
  if (!m) return raw;
  return `הרצאה ${Number(m[3])}.${Number(m[2])}.${m[1].slice(2)}`;
}

/** Only http(s) links may become hrefs. */
export const httpUrl = (u: unknown): string | null => (typeof u === 'string' && /^https?:\/\//i.test(u.trim()) ? u.trim() : null);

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
