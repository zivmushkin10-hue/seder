// Layout of lesson figures: pure functions from (data, width in px) to boxes, lines and wrapped text.
// No DOM and no runtime imports, so scripts/unit.test.mjs loads this file directly.
// The components in ui/figures.tsx only draw what is computed here.
//
// Coordinates are SVG user units = CSS px (the figure is laid out for the width it really has, so text
// keeps its size on a phone). x grows to the right as in every SVG; "start" below means the right
// edge, because the page is right-to-left.
import type {
  BarsFigure,
  CurveFigure,
  Figure,
  FlowFigure,
  LevelsFigure,
  MatrixFigure,
  SpectrumFigure,
  TimelineFigure,
} from '../types';

/** Width of `text` at `size` px. The default is an estimate; the browser passes a measured one. */
export type Measure = (text: string, size: number, bold?: boolean) => number;

const NARROW = new Set([...'יוןז\'"`.,:;!|־()[]{}-–־ilI1jtf']);
const WIDE = new Set([...'שמםצץאטסהחתmwMW@%']);
/** Estimated advance widths for the interface font. Errs on the wide side, so text wraps a little early. */
export const estimateWidth: Measure = (text, size, bold) => {
  let em = 0;
  for (const ch of String(text)) {
    const c = ch.codePointAt(0)!;
    if (ch === ' ' || ch === '\u00a0') em += 0.27;
    else if (c >= 0x0591 && c <= 0x05c7) em += 0; // Hebrew points sit on the letter before them
    else if (NARROW.has(ch)) em += 0.34;
    else if (WIDE.has(ch)) em += 0.68;
    else if (c >= 0x05d0 && c <= 0x05ea) em += 0.57;
    else if (c >= 0x30 && c <= 0x39) em += 0.58;
    else if (c >= 0x41 && c <= 0x5a) em += 0.68;
    else if (c >= 0x61 && c <= 0x7a) em += 0.56;
    else em += 0.62;
  }
  return em * size * (bold ? 1.06 : 1);
};

const HEBREW = /[\u0590-\u05FF]/;
/** Text with no Hebrew letter (numbers, "3 , 3", a formula) is drawn left to right, exactly as typed. */
export const isLtrText = (s: string) => !HEBREW.test(String(s));

const str = (v: unknown): string => (v == null ? '' : String(v)).trim();
const arr = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : []);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Greedy word wrap. Never drops text: a word wider than the line stays whole on a line of its own
 * (the drawing code squeezes that one line to fit). An empty string gives no lines.
 */
export function wrapLines(text: unknown, maxWidth: number, size: number, measure: Measure = estimateWidth, bold = false): string[] {
  const words = str(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (cur && measure(next, size, bold) > maxWidth) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** One run of wrapped text: where its first line starts, its lines, and how it is set. */
export interface TextBlock {
  /** the anchor: left edge, centre or right edge of every line, as `align` says */
  x: number;
  /** top of the first line */
  y: number;
  lines: string[];
  size: number;
  bold?: boolean;
  align: 'left' | 'middle' | 'right';
  /** widest line allowed; a line that is wider is squeezed to this */
  maxW: number;
  /** a class for the drawing code: 'ink' | 'soft' | 'faint' | 'accent' | 'on' */
  tone?: 'ink' | 'soft' | 'faint' | 'accent' | 'on';
}
export const LINE = 1.38;
export const blockHeight = (b: { lines: string[]; size: number }) => (b.lines.length ? Math.ceil(b.lines.length * b.size * LINE) : 0);

function block(text: unknown, x: number, y: number, maxW: number, size: number, measure: Measure, opt: Partial<TextBlock> = {}): TextBlock {
  return { x, y, maxW, size, align: 'right', lines: wrapLines(text, maxW, size, measure, opt.bold), ...opt };
}
/** Lays blocks under each other from `y`; returns the y after the last one. Empty blocks take no room. */
function stack(blocks: TextBlock[], y: number, gap = 3): number {
  for (const b of blocks) {
    if (!b.lines.length) continue;
    b.y = y;
    y += blockHeight(b) + gap;
  }
  return y - (blocks.some((b) => b.lines.length) ? gap : 0);
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
const F = 14; // label size
const FS = 12.5; // secondary text
const FB = 14.5; // titles inside a figure

// ---------------------------------------------------------------- levels
export interface LevelsLayout {
  width: number;
  height: number;
  bands: { rect: Rect; n: number; badge: { cx: number; cy: number; r: number }; text: TextBlock[] }[];
}
/** A stacked hierarchy: the first level is the widest; each next one steps in on the end side. */
export function layoutLevels(fig: Pick<LevelsFigure, 'levels'>, width: number, measure: Measure = estimateWidth): LevelsLayout {
  const levels = arr(fig.levels);
  const step = levels.length > 1 ? clamp(width * 0.05, 10, 26) : 0;
  const pad = 12;
  const r = 11;
  const gap = 6;
  let y = 0;
  const bands = levels.map((lv, i) => {
    const w = Math.max(width - i * step, width * 0.6);
    const x = width - w;
    const textW = w - pad * 2 - r * 2 - 10;
    const tx = width - pad - r * 2 - 10;
    const text = [
      block(lv?.title, tx, 0, textW, FB, measure, { bold: true }),
      block(lv?.desc, tx, 0, textW, FS + 1, measure, { tone: 'soft' }),
      block(arr(lv?.examples).length ? 'לדוגמה: ' + arr(lv.examples).map(str).filter(Boolean).join(', ') : '', tx, 0, textW, FS, measure, { tone: 'faint' }),
    ];
    const end = stack(text, y + pad);
    const h = Math.max(end - y + pad, r * 2 + pad * 2);
    const band = { rect: { x, y, w, h }, n: i + 1, badge: { cx: width - pad - r, cy: y + pad + r - 1, r }, text };
    y += h + gap;
    return band;
  });
  return { width, height: Math.max(0, y - gap), bands };
}

// ---------------------------------------------------------------- flow
export interface Arrow {
  /** polyline points; the arrowhead sits at the last one */
  points: [number, number][];
  dashed?: boolean;
}
export interface FlowLayout {
  width: number;
  height: number;
  dir: 'row' | 'column';
  boxes: { rect: Rect; n: number; badge: { cx: number; cy: number; r: number }; text: TextBlock[] }[];
  arrows: Arrow[];
}
/** Steps in order. Side by side (first step on the right) when there is room, otherwise top to bottom. */
export function layoutFlow(fig: Pick<FlowFigure, 'steps' | 'loop'>, width: number, measure: Measure = estimateWidth): FlowLayout {
  const steps = arr(fig.steps);
  const n = steps.length;
  const loop = !!fig.loop && n > 1;
  const pad = 10;
  const r = 10;
  if (!n) return { width, height: 0, dir: 'column', boxes: [], arrows: [] };
  const row = width >= 520 && n <= 4;
  const arrows: Arrow[] = [];

  if (row) {
    const gap = 26;
    const bw = (width - (n - 1) * gap) / n;
    const boxes = steps.map((s, i) => {
      const x = width - (i + 1) * bw - i * gap;
      const cx = x + bw / 2;
      const text = [block(s?.title, cx, 0, bw - pad * 2, F, measure, { bold: true, align: 'middle' }), block(s?.desc, cx, 0, bw - pad * 2, FS, measure, { tone: 'soft', align: 'middle' })];
      const end = stack(text, pad + r * 2 + 6);
      return { rect: { x, y: 0, w: bw, h: end + pad }, n: i + 1, badge: { cx, cy: pad + r, r }, text };
    });
    const h = Math.max(...boxes.map((b) => b.rect.h));
    boxes.forEach((b) => (b.rect.h = h));
    for (let i = 0; i < n - 1; i++) arrows.push({ points: [[boxes[i].rect.x - 3, h / 2], [boxes[i + 1].rect.x + bw + 4, h / 2]] });
    let height = h;
    if (loop) {
      const first = boxes[0].rect;
      const last = boxes[n - 1].rect;
      const y = h + 16;
      arrows.push({ points: [[last.x + bw / 2, h + 2], [last.x + bw / 2, y], [first.x + bw / 2, y], [first.x + bw / 2, h + 5]], dashed: true });
      height = y + 6;
    }
    return { width, height, dir: 'row', boxes, arrows };
  }

  const lane = loop ? 22 : 0; // room on the end (left) side for the arrow that goes back to the start
  const gap = 24;
  const x = lane;
  const w = width - lane;
  let y = 0;
  const boxes = steps.map((s, i) => {
    const tx = width - pad - r * 2 - 8;
    const textW = w - pad * 2 - r * 2 - 8;
    const text = [block(s?.title, tx, 0, textW, F, measure, { bold: true }), block(s?.desc, tx, 0, textW, FS, measure, { tone: 'soft' })];
    const end = stack(text, y + pad);
    const h = Math.max(end - y + pad, r * 2 + pad * 2);
    const b = { rect: { x, y, w, h }, n: i + 1, badge: { cx: width - pad - r, cy: y + pad + r - 1, r }, text };
    y += h + gap;
    return b;
  });
  for (let i = 0; i < n - 1; i++) {
    const a = boxes[i].rect;
    arrows.push({ points: [[x + w / 2, a.y + a.h + 3], [x + w / 2, boxes[i + 1].rect.y - 4]] });
  }
  if (loop) {
    const first = boxes[0].rect;
    const last = boxes[n - 1].rect;
    arrows.push({ points: [[x - 2, last.y + last.h / 2], [7, last.y + last.h / 2], [7, first.y + first.h / 2], [x - 5, first.y + first.h / 2]], dashed: true });
  }
  return { width, height: y - gap, dir: 'column', boxes, arrows };
}

// ---------------------------------------------------------------- matrix
export interface MatrixLayout {
  width: number;
  height: number;
  colTitle: TextBlock | null;
  rowTitle: TextBlock | null;
  corner: Rect;
  colHeads: { rect: Rect; text: TextBlock }[];
  rowHeads: { rect: Rect; text: TextBlock }[];
  cells: { rect: Rect; text: TextBlock; r: number; c: number; on: boolean }[];
}
/** A labelled grid. Row titles are on the right, the first column is the one next to them. */
export function layoutMatrix(fig: Pick<MatrixFigure, 'rows' | 'cols' | 'cells' | 'row_title' | 'col_title' | 'highlight'>, width: number, measure: Measure = estimateWidth): MatrixLayout {
  const rows = arr(fig.rows).map(str);
  const cols = arr(fig.cols).map(str);
  const nc = Math.max(cols.length, 1);
  const pad = 8;
  const widestRow = Math.max(0, ...rows.map((r) => measure(r, F, true)), measure(str(fig.row_title), FS, false));
  const rh = rows.length ? clamp(widestRow + pad * 2, 56, Math.min(150, width * 0.3)) : 0;
  const cw = (width - rh) / nc;
  const colX = (c: number) => width - rh - (c + 1) * cw;
  const on = new Set(arr(fig.highlight).map((p) => (Array.isArray(p) ? `${p[0]},${p[1]}` : '')));

  let y = 0;
  let colTitle: TextBlock | null = null;
  if (str(fig.col_title)) {
    colTitle = block(fig.col_title, (width - rh) / 2, 0, width - rh - pad, FS, measure, { align: 'middle', tone: 'faint' });
    y = blockHeight(colTitle) + 4;
  }
  const headTexts = cols.map((c, j) => block(c, colX(j) + cw / 2, 0, cw - pad * 2, F, measure, { bold: true, align: 'middle' }));
  const rowTitle = str(fig.row_title) && rh ? block(fig.row_title, width - rh / 2, 0, rh - pad, FS, measure, { align: 'middle', tone: 'faint' }) : null;
  const headH = cols.length ? Math.max(30, ...headTexts.map((t) => blockHeight(t) + pad * 2), rowTitle ? blockHeight(rowTitle) + pad * 2 : 0) : 0;
  const corner: Rect = { x: width - rh, y, w: rh, h: headH };
  const colHeads = headTexts.map((t, j) => {
    t.y = y + (headH - blockHeight(t)) / 2;
    return { rect: { x: colX(j), y, w: cw, h: headH }, text: t };
  });
  if (rowTitle) rowTitle.y = y + (headH - blockHeight(rowTitle)) / 2;
  y += headH;

  const rowHeads: MatrixLayout['rowHeads'] = [];
  const cells: MatrixLayout['cells'] = [];
  const nRows = Math.max(rows.length, arr(fig.cells).length);
  for (let r = 0; r < nRows; r++) {
    const head = block(rows[r] || '', width - rh / 2, 0, rh - pad * 2, F, measure, { bold: true, align: 'middle' });
    const texts = Array.from({ length: nc }, (_, c) => block(arr(arr(fig.cells)[r])[c], colX(c) + cw / 2, 0, cw - pad * 2, F + 1, measure, { align: 'middle' }));
    const h = Math.max(44, blockHeight(head) + pad * 2, ...texts.map((t) => blockHeight(t) + pad * 2));
    head.y = y + (h - blockHeight(head)) / 2;
    if (rh) rowHeads.push({ rect: { x: width - rh, y, w: rh, h }, text: head });
    texts.forEach((t, c) => {
      t.y = y + (h - blockHeight(t)) / 2;
      cells.push({ rect: { x: colX(c), y, w: cw, h }, text: t, r, c, on: on.has(`${r},${c}`) });
    });
    y += h;
  }
  return { width, height: y, colTitle, rowTitle, corner, colHeads, rowHeads, cells };
}

// ---------------------------------------------------------------- spectrum
export interface SpectrumLayout {
  width: number;
  height: number;
  axis: { x1: number; x2: number; y: number };
  ends: { left: TextBlock; right: TextBlock };
  points: { x: number; lane: number; box: Rect; text: TextBlock[]; leader: [number, number] }[];
}
/**
 * Positions along one axis. `pos` is physical: 0 is the left end, 100 the right end.
 * Labels sit above the axis in lanes; a label that would touch another one moves one lane up.
 */
export function layoutSpectrum(fig: Pick<SpectrumFigure, 'left' | 'right' | 'points'>, width: number, measure: Measure = estimateWidth): SpectrumLayout {
  const inset = 10;
  const x1 = inset;
  const x2 = width - inset;
  const maxLabel = clamp(width * 0.34, 84, 150);
  const gapX = 8;
  const raw = arr(fig.points)
    .map((p) => ({ p, pos: clamp(Number(p?.pos) || 0, 0, 100) }))
    .sort((a, b) => a.pos - b.pos);
  // 1. size every label and choose its lane
  const lanes: { from: number; to: number }[][] = [];
  const items = raw.map(({ p, pos }) => {
    const x = x1 + ((x2 - x1) * pos) / 100;
    const title = block(p?.label, 0, 0, maxLabel, F, measure, { bold: true, align: 'middle' });
    const note = block(p?.note, 0, 0, maxLabel, FS, measure, { tone: 'soft', align: 'middle' });
    const w = Math.min(maxLabel, Math.max(...[...title.lines.map((l) => measure(l, F, true)), ...note.lines.map((l) => measure(l, FS)), 12])) + 6;
    const bx = clamp(x - w / 2, 0, width - w);
    const h = blockHeight(title) + (note.lines.length ? blockHeight(note) + 2 : 0);
    let lane = 0;
    while ((lanes[lane] ||= []).some((o) => bx < o.to + gapX && bx + w > o.from - gapX)) lane++;
    lanes[lane].push({ from: bx, to: bx + w });
    return { x, lane, bx, w, h, title, note };
  });
  // 2. lane heights, from the axis upwards
  const laneH = lanes.map((_, i) => Math.max(0, ...items.filter((it) => it.lane === i).map((it) => it.h)));
  const lead = 14;
  const top = laneH.reduce((s, h) => s + h + lead, 0);
  const axisY = top + 6;
  const points = items.map((it) => {
    let bottom = axisY - 6 - lead;
    for (let i = 0; i < it.lane; i++) bottom -= laneH[i] + lead;
    const box: Rect = { x: it.bx, y: bottom - it.h, w: it.w, h: it.h };
    const cx = it.bx + it.w / 2;
    it.title.x = it.note.x = cx;
    stack([it.title, it.note], box.y, 2);
    return { x: it.x, lane: it.lane, box, text: [it.title, it.note], leader: [bottom + 3, axisY - 7] as [number, number] };
  });
  const endW = (width - 16) / 2;
  const left = block(fig.left, 0, axisY + 14, endW, FS + 0.5, measure, { bold: true, align: 'left', tone: 'soft' });
  const right = block(fig.right, width, axisY + 14, endW, FS + 0.5, measure, { bold: true, align: 'right', tone: 'soft' });
  return { width, height: axisY + 14 + Math.max(blockHeight(left), blockHeight(right)) + 2, axis: { x1, x2, y: axisY }, ends: { left, right }, points };
}

// ---------------------------------------------------------------- timeline
export interface TimelineLayout {
  width: number;
  height: number;
  line: { x: number; y1: number; y2: number };
  events: { dot: { cx: number; cy: number }; date: TextBlock; text: TextBlock[] }[];
}
/** Dated events from top to bottom: the date on the right, a dot on the line, the event to its left. */
export function layoutTimeline(fig: Pick<TimelineFigure, 'events'>, width: number, measure: Measure = estimateWidth): TimelineLayout {
  const events = arr(fig.events);
  const dateMax = clamp(width * 0.26, 62, 120);
  const dateW = Math.min(dateMax, Math.max(34, ...events.map((e) => measure(str(e?.date), F, true)))) + 2;
  const lineX = width - dateW - 14;
  const textX = lineX - 16;
  const gap = 16;
  let y = 4;
  const out = events.map((e) => {
    const date = block(e?.date, width, y, dateW, F, measure, { bold: true, tone: 'accent' });
    const text = [block(e?.title, textX, 0, textX, FB, measure, { bold: true }), block(e?.desc, textX, 0, textX, FS + 1, measure, { tone: 'soft' })];
    const end = stack(text, y);
    const row = { dot: { cx: lineX, cy: y + (F * LINE) / 2 }, date, text };
    y = Math.max(end, y + blockHeight(date)) + gap;
    return row;
  });
  const height = Math.max(0, y - gap + 4);
  return { width, height, line: { x: lineX, y1: out.length ? out[0].dot.cy : 0, y2: out.length ? out[out.length - 1].dot.cy : 0 }, events: out };
}

// ---------------------------------------------------------------- numbers
/** "1,250", "0.5", "12.35": at most two decimals, no trailing zeros. */
export function fmtNum(v: number): string {
  if (!isFinite(v)) return '';
  const r = Math.round(v * 100) / 100;
  const [int, dec] = Math.abs(r).toString().split('.');
  return (r < 0 ? '-' : '') + int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (dec ? '.' + dec : '');
}
/** Round tick values that cover [min, max]: steps of 1, 2, 2.5 or 5 times a power of ten. */
export function niceTicks(min: number, max: number, target = 5): number[] {
  if (!isFinite(min) || !isFinite(max)) return [0, 1];
  if (min === max) {
    if (min === 0) return [0, 1];
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  const span = max - min;
  const rough = span / Math.max(1, target);
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough - 1e-12) || 10 * pow;
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 1e9) / 1e9);
  return out;
}

// ---------------------------------------------------------------- bars
export interface BarsLayout {
  width: number;
  height: number;
  stacked: boolean;
  base: { x: number; y1: number; y2: number };
  bars: { label: TextBlock; rect: Rect; value: TextBlock; v: number }[];
}
const withUnit = (v: number, unit?: string | null) => {
  const u = str(unit);
  return fmtNum(v) + (u ? (/^[%°]$/.test(u) ? u : ' ' + u) : '');
};
/** Horizontal bars that start on the right and grow to the left; every bar prints its value at its end. */
export function layoutBars(fig: Pick<BarsFigure, 'bars' | 'unit'>, width: number, measure: Measure = estimateWidth): BarsLayout {
  const bars = arr(fig.bars).map((b) => ({ label: str(b?.label), v: isFinite(Number(b?.value)) ? Number(b.value) : 0 }));
  const max = Math.max(0, ...bars.map((b) => b.v)) || 1;
  const values = bars.map((b) => withUnit(b.v, fig.unit));
  const valueW = Math.max(0, ...values.map((v) => measure(v, F, true))) + 8;
  const thick = 18;
  const stacked = width < 480;
  const labelW = stacked ? width : Math.min(width * 0.36, Math.max(40, ...bars.map((b) => measure(b.label, F))) + 4);
  const baseX = stacked ? width - 1 : width - labelW - 10;
  const room = Math.max(24, baseX - valueW);
  let y = 0;
  const out = bars.map((b, i) => {
    const label = block(b.label, width, y, labelW, F, measure);
    const lh = blockHeight(label);
    const barY = stacked ? y + lh + 4 : y + Math.max(0, (lh - thick) / 2);
    if (!stacked) label.y = y + Math.max(0, (thick - lh) / 2);
    const w = Math.max(b.v > 0 ? 2 : 0, (room * Math.max(0, b.v)) / max);
    const rect: Rect = { x: baseX - w, y: barY, w, h: thick };
    const value: TextBlock = { x: baseX - w - 6, y: barY + (thick - F * LINE) / 2, lines: [values[i]], size: F, bold: true, align: 'right', maxW: valueW };
    y = (stacked ? barY + thick : y + Math.max(lh, thick)) + (stacked ? 14 : 12);
    return { label, rect, value, v: b.v };
  });
  const height = Math.max(0, y - (stacked ? 14 : 12)) + 3;
  // side by side, one line joins the feet of the bars; stacked, it would run through the labels
  const base = { x: baseX, y1: out.length && !stacked ? out[0].rect.y - 3 : 0, y2: out.length && !stacked ? out[out.length - 1].rect.y + thick + 3 : 0 };
  return { width, height, stacked, base, bars: out };
}

// ---------------------------------------------------------------- curve
export type Pt = [number, number];
/** Points that are numbers, in the order given. */
export const cleanPoints = (pts: unknown): Pt[] =>
  arr(pts as unknown[])
    .filter((p): p is Pt => Array.isArray(p) && p.length >= 2 && isFinite(Number(p[0])) && isFinite(Number(p[1])))
    .map((p) => [Number(p[0]), Number(p[1])]);

const r1 = (v: number) => Math.round(v * 10) / 10;
/** Straight segments through the points. */
export function linePath(pts: Pt[]): string {
  return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`).join(' ');
}
/**
 * A smooth curve through the points that never overshoots them (monotone cubic, Fritsch-Carlson).
 * Needs x to grow from point to point; otherwise the straight path is returned.
 */
export function smoothPath(pts: Pt[]): string {
  const n = pts.length;
  if (n < 3) return linePath(pts);
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1][0] - pts[i][0]);
    if (dx[i] <= 0) return linePath(pts);
    slope.push((pts[i + 1][1] - pts[i][1]) / dx[i]);
  }
  const m: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) m.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  m.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / slope[i];
    const b = m[i + 1] / slope[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * slope[i];
      m[i + 1] = t * b * slope[i];
    }
  }
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${r1(pts[i][0] + h)} ${r1(pts[i][1] + m[i] * h)} ${r1(pts[i + 1][0] - h)} ${r1(pts[i + 1][1] - m[i + 1] * h)} ${r1(pts[i + 1][0])} ${r1(pts[i + 1][1])}`;
  }
  return d;
}

/** The heights at which a polyline passes between x0 and x1 (its corners there, and where it enters and leaves). */
export function ysWithin(pts: Pt[], x0: number, x1: number): number[] {
  const out: number[] = [];
  const at = (a: Pt, b: Pt, x: number) => (b[0] === a[0] ? a[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    if (a[0] >= x0 && a[0] <= x1) out.push(a[1]);
    const b = pts[i + 1];
    if (!b) continue;
    const lo = Math.min(a[0], b[0]);
    const hi = Math.max(a[0], b[0]);
    if (hi < x0 || lo > x1) continue;
    if (lo < x0) out.push(at(a, b, x0));
    if (hi > x1) out.push(at(a, b, x1));
  }
  return out;
}

export interface CurveLayout {
  width: number;
  height: number;
  plot: Rect;
  xTicks: { v: number; x: number; label: string }[];
  yTicks: { v: number; y: number; label: string }[];
  xLabel: TextBlock;
  yLabel: TextBlock;
  series: { label: string; d: string; pts: Pt[]; tag: TextBlock | null }[];
  marks: { x: number; y: number; label: TextBlock | null }[];
}
/** At most this many lines are drawn; more would not be readable on a phone. */
export const MAX_SERIES = 3;
/**
 * A line chart. Numbers on both axes grow as in every textbook (x to the right, y upwards), also on a
 * right-to-left page. An axis starts at 0 when all its values are positive.
 */
export function layoutCurve(fig: Pick<CurveFigure, 'x_label' | 'y_label' | 'series' | 'marks' | 'smooth'>, width: number, measure: Measure = estimateWidth): CurveLayout {
  const series = arr(fig.series)
    .slice(0, MAX_SERIES)
    .map((s) => ({ label: str(s?.label), pts: cleanPoints(s?.points) }))
    .filter((s) => s.pts.length);
  const marks = arr(fig.marks).filter((m) => m && isFinite(Number(m.x)) && isFinite(Number(m.y)));
  const all: Pt[] = [...series.flatMap((s) => s.pts), ...marks.map((m) => [Number(m.x), Number(m.y)] as Pt)];
  const dom = (i: 0 | 1) => {
    const vs = all.map((p) => p[i]);
    const lo = vs.length ? Math.min(...vs) : 0;
    const hi = vs.length ? Math.max(...vs) : 1;
    return niceTicks(lo >= 0 ? 0 : lo, hi <= 0 ? 0 : hi, i === 0 ? (width < 420 ? 4 : 6) : 5);
  };
  const xt = dom(0);
  const yt = dom(1);
  const tickSize = 12;
  const yTickW = Math.max(...yt.map((v) => measure(fmtNum(v), tickSize))) + 8;
  const yLabel = block(fig.y_label, 0, 0, width * 0.7, FS + 0.5, measure, { bold: true, align: 'left', tone: 'soft' });
  const xLabel = block(fig.x_label, 0, 0, width * 0.8, FS + 0.5, measure, { bold: true, align: 'middle', tone: 'soft' });
  const top = blockHeight(yLabel) + (yLabel.lines.length ? 8 : 6);
  const plotH = clamp(width * 0.62, 180, 320);
  const plot: Rect = { x: Math.ceil(yTickW), y: top, w: width - Math.ceil(yTickW) - 12, h: plotH };
  const sx = (v: number) => plot.x + ((v - xt[0]) / (xt[xt.length - 1] - xt[0] || 1)) * plot.w;
  const sy = (v: number) => plot.y + plot.h - ((v - yt[0]) / (yt[yt.length - 1] - yt[0] || 1)) * plot.h;
  xLabel.x = plot.x + plot.w / 2;
  xLabel.y = plot.y + plot.h + 24;

  const drawn = series.map((s) => {
    const pts = s.pts.map(([x, y]) => [sx(x), sy(y)] as Pt);
    return { label: s.label, pts, d: fig.smooth ? smoothPath(pts) : linePath(pts), tag: null as TextBlock | null };
  });
  // a name at the end of every line (its right-most point): beside the line, not on it, inside the plot,
  // and apart from the other names
  const tagH = FS * LINE;
  const tags = drawn
    .filter((s) => s.label)
    .map((s) => {
      const end = s.pts.reduce((a, b) => (b[0] >= a[0] ? b : a));
      const w = Math.min(measure(s.label, FS, true), plot.w * 0.6);
      const x = clamp(end[0] - 4, plot.x + w + 2, plot.x + plot.w);
      const ys = ysWithin(s.pts, x - w - 4, x + 2);
      const above = Math.min(end[1], ...ys) - tagH - 5;
      const y = above >= plot.y - 2 ? above : Math.max(end[1], ...ys) + 5;
      return { s, x, w, y: clamp(y, plot.y, plot.y + plot.h - tagH - 2) };
    })
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < tags.length; i++) if (tags[i].y < tags[i - 1].y + tagH + 2 && tags[i].x - tags[i].w < tags[i - 1].x && tags[i - 1].x - tags[i - 1].w < tags[i].x) tags[i].y = tags[i - 1].y + tagH + 2;
  for (const t of tags) t.s.tag = { x: t.x, y: t.y, lines: [t.s.label], size: FS, bold: true, align: 'right', maxW: t.w + 2 };
  const taken: Rect[] = tags.map((t) => ({ x: t.x - t.w, y: t.y, w: t.w, h: tagH }));

  // the label of a marked point goes where the fewest lines pass: above it, below it, or to a side
  const outMarks = marks.map((m) => {
    const x = sx(Number(m.x));
    const y = sy(Number(m.y));
    const text = str(m.label);
    if (!text) return { x, y, label: null };
    const maxW = clamp(plot.w * 0.5, 60, 140);
    const lines = wrapLines(text, maxW, FS, measure, true);
    const w = Math.min(maxW, Math.max(...lines.map((l) => measure(l, FS, true))));
    const h = Math.ceil(lines.length * FS * LINE);
    const spots: { bx: number; by: number; align: TextBlock['align'] }[] = [
      { bx: x - w / 2, by: y - h - 9, align: 'middle' },
      { bx: x + 9, by: y - h - 5, align: 'left' },
      { bx: x - 9 - w, by: y - h - 5, align: 'right' },
      { bx: x + 9, by: y + 6, align: 'left' },
      { bx: x - 9 - w, by: y + 6, align: 'right' },
      { bx: x - w / 2, by: y + 10, align: 'middle' },
      // a little further out: the free wedge beside a crossing of two lines
      { bx: x + 20, by: y - h / 2, align: 'left' },
      { bx: x - 20 - w, by: y - h / 2, align: 'right' },
      { bx: x - w / 2, by: y - h - 26, align: 'middle' },
    ];
    let best = spots[0];
    let bestScore = Infinity;
    spots.forEach((c, i) => {
      const bx = clamp(c.bx, plot.x + 2, plot.x + plot.w - w);
      const by = clamp(c.by, plot.y, plot.y + plot.h - h - 2);
      let score = i * 0.1 + (Math.abs(bx - c.bx) + Math.abs(by - c.by) > 0.5 ? 1.5 : 0);
      // how much of the label a line would run under: eight slices across it
      for (const sr of drawn) {
        let under = 0;
        for (let k = 0; k < 8; k++) if (ysWithin(sr.pts, bx - 2 + (k * (w + 4)) / 8, bx - 2 + ((k + 1) * (w + 4)) / 8).some((v) => v > by - 2 && v < by + h + 2)) under++;
        score += under / 4;
      }
      if (bx < x && bx + w > x && by + h > y) score += 0.7; // the guide that drops to the x axis
      if (by < y && by + h > y && bx < x) score += 0.7; // the guide that runs to the y axis
      if (bx < x && bx + w > x && by < y && by + h > y) score += 3; // on the point itself
      for (const t of taken) if (bx < t.x + t.w + 3 && bx + w > t.x - 3 && by < t.y + t.h + 2 && by + h > t.y - 2) score += 2;
      if (score < bestScore) {
        bestScore = score;
        best = { bx, by, align: c.align };
      }
    });
    taken.push({ x: best.bx, y: best.by, w, h });
    const label: TextBlock = { x: best.align === 'middle' ? best.bx + w / 2 : best.align === 'left' ? best.bx : best.bx + w, y: best.by, lines, size: FS, bold: true, align: best.align, maxW: w + 2 };
    return { x, y, label };
  });
  return {
    width,
    height: xLabel.y + blockHeight(xLabel) + 2,
    plot,
    xTicks: xt.map((v) => ({ v, x: sx(v), label: fmtNum(v) })),
    yTicks: yt.map((v) => ({ v, y: sy(v), label: fmtNum(v) })),
    xLabel,
    yLabel,
    series: drawn,
    marks: outMarks,
  };
}

// ---------------------------------------------------------------- text alternative
/** The figure as a list of sentences, for screen readers (and for anyone who cannot see the drawing). */
export function figureAlt(fig: Figure): string[] {
  const join = (...parts: unknown[]) => parts.map(str).filter(Boolean).join(': ');
  switch (fig.kind) {
    case 'levels':
      return arr(fig.levels).map((l, i) => `רמה ${i + 1}: ` + join(l?.title, l?.desc) + (arr(l?.examples).length ? ` (לדוגמה: ${arr(l.examples).join(', ')})` : ''));
    case 'flow':
      return [...arr(fig.steps).map((s, i) => `שלב ${i + 1}: ` + join(s?.title, s?.desc)), ...(fig.loop ? ['אחרי השלב האחרון חוזרים לשלב הראשון.'] : [])];
    case 'matrix': {
      const on = new Set(arr(fig.highlight).map((p) => (Array.isArray(p) ? `${p[0]},${p[1]}` : '')));
      return arr(fig.rows).flatMap((r, i) =>
        arr(fig.cols).map((c, j) => `${join(fig.row_title, r)}; ${join(fig.col_title, c)}: ${str(arr(arr(fig.cells)[i])[j])}${on.has(`${i},${j}`) ? ' (מודגש)' : ''}`),
      );
    }
    case 'spectrum':
      return [
        `הציר נמתח מ"${str(fig.left)}" (0) עד "${str(fig.right)}" (100).`,
        ...arr(fig.points)
          .slice()
          .sort((a, b) => (Number(a?.pos) || 0) - (Number(b?.pos) || 0))
          .map((p) => `${join(p?.label, p?.note)}, במקום ${fmtNum(clamp(Number(p?.pos) || 0, 0, 100))} מתוך 100`),
      ];
    case 'timeline':
      return arr(fig.events).map((e) => join(e?.date, e?.title, e?.desc));
    case 'bars':
      return arr(fig.bars).map((b) => `${str(b?.label)}: ${withUnit(Number(b?.value) || 0, fig.unit)}`);
    case 'curve':
      return [
        `ציר אופקי: ${str(fig.x_label)}. ציר אנכי: ${str(fig.y_label)}.`,
        ...arr(fig.series)
          .slice(0, MAX_SERIES)
          .map((s) => `${str(s?.label) || 'קו'}: ` + cleanPoints(s?.points).map(([x, y]) => `(${fmtNum(x)}, ${fmtNum(y)})`).join(', ')),
        ...arr(fig.marks).map((m) => `נקודה ${str(m?.label)}: (${fmtNum(Number(m?.x))}, ${fmtNum(Number(m?.y))})`),
      ];
    default:
      return [];
  }
}
/** True when the figure has something to draw; a figure without data is skipped, not drawn empty. */
export function figureHasData(fig: Figure): boolean {
  switch (fig?.kind) {
    case 'levels':
      return arr(fig.levels).length > 0;
    case 'flow':
      return arr(fig.steps).length > 0;
    case 'matrix':
      return arr(fig.rows).length > 0 && arr(fig.cols).length > 0;
    case 'spectrum':
      return arr(fig.points).length > 0;
    case 'timeline':
      return arr(fig.events).length > 0;
    case 'bars':
      return arr(fig.bars).length > 0;
    case 'curve':
      return arr(fig.series).some((s) => cleanPoints(s?.points).length > 1);
    default:
      return false;
  }
}

// ---------------------------------------------------------------- payoffs of a 2x2 game
export interface Payoffs {
  /** [row][column] = [who chooses the row, who chooses the column] */
  v: [number, number][][];
  /** true when a small number is the good one (years in prison) */
  low: boolean;
}
/**
 * The numbers of a 2x2 game, when the figure leaves no doubt how to read them: two numbers in every cell, and either
 * a caption that says which numbers are better or stars that mark the best responses. When there are stars they must
 * agree with the numbers. Anything else, and every figure of an exam question, gives null.
 */
export function payoffs(fig: Pick<MatrixFigure, 'cells' | 'rows' | 'cols' | 'caption'> & { exam?: number | null }): Payoffs | null {
  if (fig.exam != null || arr(fig.rows).length !== 2 || arr(fig.cols).length !== 2 || arr(fig.cells).length !== 2) return null;
  const stars: boolean[][][] = [];
  const v: Payoffs['v'] = [];
  for (const row of arr(fig.cells)) {
    if (arr(row).length !== 2) return null;
    v.push([]);
    stars.push([]);
    for (const c of arr(row)) {
      const m = /^(?:[א-תA-Z]\s*:\s*)?(-?\d+)(\*?)\s*,\s*(?:[א-תA-Z]\s*:\s*)?(-?\d+)(\*?)$/.exec(str(c).trim());
      if (!m) return null;
      v[v.length - 1].push([Number(m[1]), Number(m[3])]);
      stars[stars.length - 1].push([!!m[2], !!m[4]]);
    }
  }
  const cap = str(fig.caption);
  const low = /(קטן|נמוך) יותר טוב/.test(cap);
  const starred = stars.flat(2).some(Boolean);
  if (!low && !starred && !/(גדול|גבוה) (יותר )?טוב/.test(cap)) return null;
  const p: Payoffs = { v, low };
  if (starred) for (const r of [0, 1]) for (const c of [0, 1]) for (const who of [0, 1] as const) if (stars[r][c][who] !== (switchGain(p, r, c, who) <= 0)) return null;
  return p;
}
/** What the player gains by changing only their own choice; above 0 means it pays to switch. */
export function switchGain(p: Payoffs, r: number, c: number, who: 0 | 1): number {
  const now = p.v[r][c][who];
  const then = who === 0 ? p.v[1 - r][c][0] : p.v[r][1 - c][1];
  return p.low ? now - then : then - now;
}
