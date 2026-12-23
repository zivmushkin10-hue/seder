// Comparing and marking text the way a person reads it: case, vowel points and the kind of quotation
// mark do not matter. Pure, no runtime imports.

const QUOTES: Record<string, string> = { '״': '"', '“': '"', '”': '"', '„': '"', '׳': "'", '’': "'", '‘': "'", '־': '-', '–': '-' };
/** Same length as the input, so positions found in the folded text are positions in the original. */
function fold(s: string): string {
  const out = s.replace(/[״“”„׳’‘־–]/g, (c) => QUOTES[c]).toLowerCase();
  return out.length === s.length ? out : s;
}

/** Direction marks and other invisible characters, which come along when text is copied from a PDF or a chat. */
export const visible = (s: string) => s.replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '');

/** The form in which two terms are compared. */
export function norm(s: string | null | undefined): string {
  return fold(visible(String(s ?? '')).normalize('NFC').replace(/[\u0591-\u05BD\u05BF-\u05C7]/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

/** The words of a query, longest first, without repeats. */
export function queryWords(q: string): string[] {
  return [...new Set(norm(q).split(' ').filter((w) => /[\p{L}\p{N}]/u.test(w)))].sort((a, b) => b.length - a.length);
}
/** How many letters and digits a query has; the search needs at least two. */
export const letterCount = (q: string) => (q.match(/[\p{L}\p{N}]/gu) || []).length;

export interface Mark {
  text: string;
  hit: boolean;
}
/** Cuts a text into matching and other pieces. Joined together the pieces give the text back. */
export function markParts(text: string, words: string[]): Mark[] {
  const low = fold(text);
  const on = new Array<boolean>(text.length).fill(false);
  for (const w of words) {
    if (!w) continue;
    for (let i = low.indexOf(w); i >= 0; i = low.indexOf(w, i + 1)) on.fill(true, i, i + w.length);
  }
  const out: Mark[] = [];
  for (let i = 0; i < text.length; ) {
    let j = i;
    while (j < text.length && on[j] === on[i]) j++;
    out.push({ text: text.slice(i, j), hit: on[i] });
    i = j;
  }
  return out;
}
export const hasWord = (text: string, words: string[]) => {
  const low = fold(text);
  return words.some((w) => low.includes(w));
};

const SOURCE_NOTE = /הרצא|מצגת|שק[ףפ]|ידע כללי|נוסח|סיכום|Claude|תמלול|הקלט|שנה קודמת|בשיעור|כפי ש|לבדיקה|אומת|נאמר|נשמע/;
/** The author line of a definition ("מיל, עמ' 12"). Notes about where our text was taken from are not shown. */
export const authorBy = (by: unknown): string | null => (typeof by === 'string' && by.trim() && !SOURCE_NOTE.test(by) ? by.trim() : null);
