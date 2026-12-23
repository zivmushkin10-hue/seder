// Hebrew text with an inline formula or an English phrase can come out visually reordered:
// "(x²-9)/(x-3)" inside an RTL sentence is drawn as "(x-3)/(x²-9)". Runs that look like
// formulas, ranges, times or multi-word Latin phrases are therefore isolated as LTR.
const START = 'A-Za-z0-9(√∞';
const MID = "A-Za-z0-9 ()+\\-−–*/^=<>≤≥≠±×÷·.,:'²³√∞%_|";
const END = 'A-Za-z0-9)²³%∞!';
const RUN = new RegExp(`[${START}][${MID}]*[${END}]`, 'g');
// worth isolating only if the run has something that can be reordered
const NEEDS = /[()+\-−–*/^=<>≤≥≠±×÷:]|[A-Za-z] +[A-Za-z0-9]|[A-Za-z0-9] +[A-Za-z]/;
const HEBREW = /[\u0590-\u05FF]/;

export interface Piece {
  text: string;
  ltr: boolean;
}
export function splitBidi(text: string): Piece[] {
  if (!text || !HEBREW.test(text)) return [{ text, ltr: false }];
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(RUN)) {
    const run = m[0];
    if (!NEEDS.test(run)) continue;
    const i = m.index!;
    if (i > last) out.push({ text: text.slice(last, i), ltr: false });
    out.push({ text: run, ltr: true });
    last = i + run.length;
  }
  if (last < text.length) out.push({ text: text.slice(last), ltr: false });
  return out;
}
