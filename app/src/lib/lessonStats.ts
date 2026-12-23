// Numbers about a lesson that the header shows at a glance. Pure, no runtime imports.

/** Fields that hold ids, links and settings rather than text a student reads. */
const NOT_TEXT = new Set(['id', 'type', 'qid', 'rec', 'url', 'origin', 'kind', 'also_in', 'refs', 'tags', 'author', 'answer', 'confidence']);

/** Words a student reads in a lesson: every piece of text in every block, without ids and links. */
export function lessonWords(blocks: unknown): number {
  let n = 0;
  const walk = (v: unknown, key?: string) => {
    if (key && NOT_TEXT.has(key)) return;
    if (typeof v === 'string') n += v.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    else if (Array.isArray(v)) v.forEach((x) => walk(x));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk(blocks);
  return n;
}

/** Reading time in minutes, in steps of five, for a lesson whose author did not give one (about 120 words a minute for study reading). */
export function estimateMinutes(blocks: unknown): number {
  return Math.max(5, Math.round(lessonWords(blocks) / 120 / 5) * 5);
}
