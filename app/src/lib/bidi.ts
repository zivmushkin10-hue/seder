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

const START_RE = new RegExp(`[${START}]`);
const END_RE = new RegExp(`[${END}]`);

/**
 * A run may hold only balanced brackets. In "(עמוד 12):" the ")" closes a Hebrew phrase and must stay
 * in the right-to-left text; isolated together with "12" it would be drawn on the wrong side of the
 * number. The run is therefore cut at every bracket that has no partner inside it.
 * Returns [start, end) offsets inside `run`.
 */
function balancedParts(run: string): [number, number][] {
  const cuts: number[] = [];
  const open: number[] = [];
  for (let i = 0; i < run.length; i++) {
    if (run[i] === '(') open.push(i);
    else if (run[i] === ')' && open.pop() === undefined) cuts.push(i);
  }
  cuts.push(...open);
  cuts.sort((a, b) => a - b);
  const parts: [number, number][] = [];
  let from = 0;
  for (const c of [...cuts, run.length]) {
    let a = from;
    let b = c;
    while (a < b && !START_RE.test(run[a])) a++;
    while (b > a && !END_RE.test(run[b - 1])) b--;
    if (b > a) parts.push([a, b]);
    from = c + 1;
  }
  return parts;
}

export function splitBidi(text: string): Piece[] {
  if (!text || !HEBREW.test(text)) return [{ text, ltr: false }];
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(RUN)) {
    for (const [a, b] of balancedParts(m[0])) {
      const run = m[0].slice(a, b);
      if (!NEEDS.test(run)) continue;
      const i = m.index! + a;
      if (i > last) out.push({ text: text.slice(last, i), ltr: false });
      out.push({ text: run, ltr: true });
      last = i + run.length;
    }
  }
  if (last < text.length) out.push({ text: text.slice(last), ltr: false });
  return out;
}
