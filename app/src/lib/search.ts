// What happens to the rows of rpc search_site before they are shown: excerpts are cleaned, repeats are
// dropped and the rows are grouped. Pure, so scripts/unit.test.mjs can load this file directly.
import type { SearchRow } from '../types';
import { hasWord, norm, queryWords } from './text.ts';

export const MIN_LETTERS = 2;
/** Excerpts shorter than this are taken as whole texts; longer ones were cut and may start or end inside a word. */
const CUT_AT = 60;

/** `"a", "b"` (what is left of a JSON list of aliases) -> `(a, b)` */
const aliasText = (inner: string) => {
  const names = inner.split(',').map((x) => x.replace(/["\\]/g, '').trim()).filter(Boolean);
  return names.length ? ` (${names.join(', ')}) ` : ' ';
};

/** Raw excerpt -> one readable line of at most about `max` characters around the first match. */
export function cleanSnippet(raw: string | null | undefined, words: string[], max = 150): string {
  let s = String(raw ?? '')
    .replace(/\\[ntr]/g, ' ')
    .replace(/\$\$/g, ' ')
    .replace(/\[([^[\]]*)\]\([^)\s]*\)/g, '$1')
    .replace(/\[([^[\]]*)\]/g, (_, inner: string) => (inner.includes('"') || !inner.trim() ? aliasText(inner) : inner));
  // a list of aliases that the excerpt cut in the middle: keep it only when it holds the match
  s = s.replace(/^[^[\]]{0,60}"\s*\]/, (m) => (hasWord(m, words) ? m.replace(/["\]]/g, '') : ' '));
  s = s.replace(/\[\s*"[^\]]*$/, (m) => (hasWord(m, words) ? m.replace(/[["]/g, '') : ' '));
  s = s
    .replace(/[[\]]/g, ' ')
    .replace(/\*\*|==|`|__/g, '')
    .replace(/(^|\s)(?:#{1,5}|>|\||:?-{2,}:?)(?=\s|$)/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.;:!?)\-–·"]+/, '')
    .trim();
  let before = false;
  let after = false;
  if (s.length >= CUT_AT) {
    // a list of aliases stands at the very start of a definition, so nothing was cut before it
    before = !/^\s*\[/.test(String(raw));
    const first = s.slice(0, s.indexOf(' '));
    if (before && first && !hasWord(first, words)) s = s.slice(first.length + 1);
    if (!/[.?!:)"״]$/.test(s)) {
      const last = s.slice(s.lastIndexOf(' ') + 1);
      if (!hasWord(last, words)) s = s.slice(0, s.length - last.length).trim();
      after = true;
    }
  }
  if (s.length > max) {
    const low = norm(s).length === s.length ? norm(s) : s.toLowerCase();
    const at = Math.max(0, Math.min(...words.map((w) => low.indexOf(w)).filter((i) => i >= 0), s.length));
    let from = at === s.length ? 0 : Math.max(0, at - 50);
    if (from > 0) from = s.indexOf(' ', from) + 1 || from;
    if (from > at) from = at;
    let to = Math.min(s.length, from + max);
    if (to < s.length) to = Math.max(s.lastIndexOf(' ', to), Math.min(to, at + 1));
    before ||= from > 0;
    after ||= to < s.length;
    s = s.slice(from, to).trim();
  }
  s = s.replace(/^[,.;:)\-–·]+\s*/, '');
  return s ? (before ? '…' : '') + s + (after ? '…' : '') : '';
}

export type GroupId = 'exact' | 'term' | 'unit' | 'text' | 'question' | 'file';
export const GROUP_ORDER: GroupId[] = ['exact', 'term', 'unit', 'text', 'question', 'file'];
export interface Hit {
  key: string;
  kind: SearchRow['kind'];
  course: string;
  unitId: string | null;
  blockId: string | null;
  refId: string | null;
  title: string;
  snippet: string;
}
export interface HitGroup {
  id: GroupId;
  hits: Hit[];
}

/** Is this row the definition of exactly what was typed (by name or by one of the aliases)? */
function isExact(r: SearchRow, q: string): boolean {
  if (r.kind !== 'term') return false;
  if (norm(cleanTitle(r.title)) === q) return true;
  const lists = String(r.snippet ?? '').match(/\[[^[\]]*\]/g) || [];
  return lists.some((l) => l.split(',').some((a) => norm(a.replace(/[[\]"\\]/g, '')) === q));
}
const cleanTitle = (t: string | null | undefined) =>
  String(t ?? '')
    .replace(/\[[^[\]]*\]/g, ' ')
    .replace(/\*\*|==|`/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** The key under which a repeated row is dropped; the first (best) one stays. */
function dedupeKey(r: SearchRow): string {
  switch (r.kind) {
    case 'unit':
      return `unit|${r.unit_id}`;
    case 'term':
      return `term|${r.unit_id}|${norm(cleanTitle(r.title))}`;
    case 'file':
      return `file|${r.ref_id}`;
    default:
      return `${r.kind}|${r.unit_id}|${r.block_id}`;
  }
}

/** Rows (best first) -> hits without repeats, in the same order, each with its group. */
export function toHits(rows: SearchRow[], query: string): (Hit & { group: GroupId })[] {
  const q = norm(query);
  const words = queryWords(query);
  const seen = new Set<string>();
  const out: (Hit & { group: GroupId })[] = [];
  for (const r of rows) {
    if (!r || !GROUP_ORDER.includes(r.kind)) continue;
    if (r.kind === 'file' ? !r.ref_id : !r.unit_id) continue; // nowhere to go
    const key = dedupeKey(r);
    if (seen.has(key)) continue;
    seen.add(key);
    const title = cleanTitle(r.title);
    let snippet = cleanSnippet(r.snippet, words);
    if (norm(snippet.replace(/…/g, '')) === norm(title)) snippet = '';
    out.push({ key, kind: r.kind, course: r.course_slug || '', unitId: r.unit_id, blockId: r.block_id, refId: r.ref_id, title, snippet, group: isExact(r, q) ? 'exact' : r.kind });
  }
  return out;
}

export function groupHits(hits: (Hit & { group: GroupId })[], course?: string | null): HitGroup[] {
  const shown = course ? hits.filter((h) => h.course === course) : hits;
  return GROUP_ORDER.map((id) => ({ id, hits: shown.filter((h) => h.group === id) })).filter((g) => g.hits.length);
}

export const MAX_RECENT = 8;
/** Newest first, one entry per query. */
export function addRecent(list: string[], q: string): string[] {
  const v = q.replace(/\s+/g, ' ').trim();
  if (!v) return list;
  return [v, ...list.filter((x) => norm(x) !== norm(v))].slice(0, MAX_RECENT);
}
