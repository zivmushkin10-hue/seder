// Hebrew text with an inline formula or an English phrase can come out visually reordered:
// "(x²-9)/(x-3)" inside an RTL sentence is drawn as "(x-3)/(x²-9)". Runs that look like
// formulas, ranges, times or multi-word Latin phrases are therefore isolated as LTR.
const START = 'A-Za-z0-9(√∞';
const MID = "A-Za-z0-9 ()+\\-−–*/^=<>≤≥≠±×÷·.,:'²³√∞%_|";
const END = 'A-Za-z0-9)²³%∞!';
const RUN = new RegExp(`[${START}][${MID}]*[${END}]`, 'g');
// worth isolating only if the run has something that can be reordered
const NEEDS = /[()+\-−–*/^=<>≤≥≠±×÷:]|[A-Za-z] +[A-Za-z0-9]|[A-Za-z0-9] +[A-Za-z]/;
// a phrase in brackets: "(proxy war)". See peelBrackets().
const PHRASE = /[A-Za-z]{2}/;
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

/**
 * "(proxy war)" inside a Hebrew sentence: the brackets belong to the Hebrew sentence, only the words
 * between them are left to right. If the brackets were isolated together with the words, a line break
 * inside the phrase would leave "(proxy" with its bracket on the left and "war)" with its bracket on the right.
 * Outside the isolate the page's direction mirrors them, so both lines are right. Formulas, years and
 * numbers in brackets ("(1)", "(x²-9)/(x-3)") stay as they are.
 * Returns how many characters to leave out at each end (0 or 1).
 */
function peelBrackets(run: string): 0 | 1 {
  if (run[0] !== '(' || run[run.length - 1] !== ')' || !PHRASE.test(run)) return 0;
  let depth = 0;
  for (let i = 0; i < run.length; i++) {
    if (run[i] === '(') depth++;
    else if (run[i] === ')' && --depth === 0) return i === run.length - 1 ? 1 : 0;
  }
  return 0;
}

export function splitBidi(text: string): Piece[] {
  if (!text) return [{ text, ltr: false }];
  // a cell that holds only a range ("17–24") would be drawn as "24–17"
  if (!HEBREW.test(text)) return [{ text, ltr: /\d\s*[–−-]\s*\d/.test(text) && !/[A-Za-z]/.test(text) }];
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(RUN)) {
    for (const [a, b] of balancedParts(m[0])) {
      const whole = m[0].slice(a, b);
      if (!NEEDS.test(whole)) continue;
      const peel = peelBrackets(whole);
      const run = peel ? whole.slice(1, -1) : whole;
      const i = m.index! + a + peel;
      if (i > last) out.push({ text: text.slice(last, i), ltr: false });
      out.push({ text: run, ltr: true });
      last = i + run.length;
    }
  }
  if (last < text.length) out.push({ text: text.slice(last), ltr: false });
  return out;
}
