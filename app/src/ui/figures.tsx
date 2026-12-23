// Lesson figures, drawn as inline SVG from data. All positions and line breaks come from
// lib/figures.ts; this file only measures the width it has, measures text, and draws.
// Colours come from CSS variables (styles/lesson.css, ".fig"), so both themes and the course accent apply.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  LINE,
  estimateWidth,
  figureAlt,
  figureHasData,
  isLtrText,
  layoutBars,
  layoutCurve,
  layoutFlow,
  layoutLevels,
  layoutMatrix,
  layoutSpectrum,
  layoutTimeline,
  payoffs,
  switchGain,
  type Arrow,
  type Measure,
  type TextBlock,
} from '../lib/figures';
import type { BarsFigure, CurveFigure, Figure, FigureBlock, FigureKind, FlowFigure, LevelsFigure, MatrixFigure, SpectrumFigure, TimelineFigure } from '../types';
import { T } from './basics';

const FONT = "'IBM Plex Sans Hebrew', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif";
let ctx: CanvasRenderingContext2D | null | undefined;
/** Real text widths from the browser; the estimate of lib/figures.ts when there is no canvas. */
const measure: Measure = (text, size, bold) => {
  if (ctx === undefined) {
    try {
      ctx = document.createElement('canvas').getContext('2d');
    } catch {
      ctx = null;
    }
  }
  if (!ctx) return estimateWidth(text, size, bold);
  ctx.font = `${bold ? 700 : 400} ${size}px ${FONT}`;
  return ctx.measureText(text).width * 1.03 + 1;
};

/** Widest a figure of each kind is drawn; wider than this the drawing gains nothing. */
const MAX_W: Record<FigureKind, number> = { levels: 560, flow: 700, matrix: 520, spectrum: 700, timeline: 600, bars: 620, curve: 540 };

/** Width of the element in px, kept up to date; a sensible guess before the first measurement. */
function useWidth(): [{ current: HTMLDivElement | null }, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(() => (typeof window === 'undefined' ? 320 : Math.min(640, Math.max(240, window.innerWidth - (window.innerWidth >= 900 ? 420 : 72)))));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const v = Math.floor(el.clientWidth);
      if (v > 0) setW((old) => (Math.abs(old - v) >= 1 ? v : old));
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
/** Counts up once the web fonts are in, so text is measured again with the real font. */
function useFontsReady(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    const fonts = document.fonts;
    if (!fonts) return;
    // ask for both weights by name: text inside a drawing may be the first on the page to need one of them
    Promise.all([fonts.load(`400 14px 'IBM Plex Sans Hebrew'`, 'אa1'), fonts.load(`700 14px 'IBM Plex Sans Hebrew'`, 'אa1'), fonts.ready]).then(() => live && setN(1), () => {});
    return () => {
      live = false;
    };
  }, []);
  return n;
}

// ---------------------------------------------------------------- drawing helpers
/** Wrapped text. Lines with Hebrew run right to left; numbers and formulas left to right, as typed. */
function Txt({ b, class: cls }: { b: TextBlock | null; class?: string }) {
  if (!b || !b.lines.length) return null;
  const lh = b.size * LINE;
  return (
    <>
      {b.lines.map((line, i) => {
        const ltr = isLtrText(line);
        // text-anchor counts from the start of the line's own direction
        const anchor = b.align === 'middle' ? 'middle' : (b.align === 'right') === ltr ? 'end' : 'start';
        const wide = measure(line, b.size, b.bold) > b.maxW + 0.5;
        return (
          <text
            class={`ft ft-${b.tone || 'ink'}` + (b.bold ? ' ft-b' : '') + (cls ? ' ' + cls : '')}
            x={b.x}
            y={Math.round((b.y + i * lh + lh / 2 + b.size * 0.34) * 10) / 10}
            font-size={b.size}
            text-anchor={anchor}
            style={{ direction: ltr ? 'ltr' : 'rtl', unicodeBidi: 'isolate' }}
            textLength={wide ? Math.max(8, b.maxW) : undefined}
            lengthAdjust={wide ? 'spacingAndGlyphs' : undefined}
          >
            {line}
          </text>
        );
      })}
    </>
  );
}
function Badge({ cx, cy, r, n }: { cx: number; cy: number; r: number; n: number }) {
  return (
    <>
      <circle class="fg-badge" cx={cx} cy={cy} r={r} />
      <text class="ft ft-on ft-b" x={cx} y={cy + r * 0.42} font-size={r * 1.2} text-anchor="middle" style={{ direction: 'ltr' }}>
        {n}
      </text>
    </>
  );
}
/** A polyline with an arrowhead at its last point. */
function ArrowLine({ a }: { a: Arrow }) {
  const p = a.points;
  const [x2, y2] = p[p.length - 1];
  const [x1, y1] = p[p.length - 2];
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const s = 7;
  const head = [
    [x2, y2],
    [x2 - ux * s - uy * s * 0.6, y2 - uy * s + ux * s * 0.6],
    [x2 - ux * s + uy * s * 0.6, y2 - uy * s - ux * s * 0.6],
  ];
  return (
    <>
      <polyline class={'fg-arrow' + (a.dashed ? ' is-dashed' : '')} points={p.map((q) => q.join(',')).join(' ')} />
      <polygon class="fg-arrowhead" points={head.map((q) => q.map((v) => Math.round(v * 10) / 10).join(',')).join(' ')} />
    </>
  );
}

// ---------------------------------------------------------------- the seven kinds
function Levels({ fig, w }: { fig: LevelsFigure; w: number }) {
  const L = layoutLevels(fig, w, measure);
  return (
    <Svg w={L.width} h={L.height} label={fig.caption}>
      {L.bands.map((b, i) => (
        <g>
          <rect class="fg-band" x={b.rect.x + 0.5} y={b.rect.y + 0.5} width={b.rect.w - 1} height={b.rect.h - 1} rx="6" style={{ '--t': `${Math.max(4, 13 - i * 4)}%` }} />
          <Badge {...b.badge} n={b.n} />
          {b.text.map((t) => (
            <Txt b={t} />
          ))}
        </g>
      ))}
    </Svg>
  );
}

function Flow({ fig, w }: { fig: FlowFigure; w: number }) {
  const L = layoutFlow(fig, w, measure);
  return (
    <Svg w={L.width} h={L.height} label={fig.caption}>
      {L.arrows.map((a) => (
        <ArrowLine a={a} />
      ))}
      {L.boxes.map((b) => (
        <g>
          <rect class="fg-box" x={b.rect.x + 0.5} y={b.rect.y + 0.5} width={b.rect.w - 1} height={b.rect.h - 1} rx="6" />
          <Badge {...b.badge} n={b.n} />
          {b.text.map((t) => (
            <Txt b={t} />
          ))}
        </g>
      ))}
    </Svg>
  );
}

function Matrix({ fig, w }: { fig: MatrixFigure; w: number }) {
  const L = layoutMatrix(fig, w, measure);
  const top = L.corner.y;
  return (
    <Svg w={L.width} h={L.height} label={fig.caption}>
      <Txt b={L.colTitle} />
      {L.colHeads.map((h) => (
        <g>
          <rect class="fg-head" x={h.rect.x} y={h.rect.y} width={h.rect.w} height={h.rect.h} />
          <Txt b={h.text} />
        </g>
      ))}
      {L.rowHeads.map((h) => (
        <g>
          <rect class="fg-head" x={h.rect.x} y={h.rect.y} width={h.rect.w} height={h.rect.h} />
          <Txt b={h.text} />
        </g>
      ))}
      <Txt b={L.rowTitle} />
      {L.cells.map((c) => (
        <g>
          <rect class={'fg-cell' + (c.on ? ' is-on' : '')} x={c.rect.x} y={c.rect.y} width={c.rect.w} height={c.rect.h} />
          <Txt b={c.text} />
        </g>
      ))}
      {/* highlighted cells: a heavier frame and a corner mark, so the cue is not colour alone */}
      {L.cells
        .filter((c) => c.on)
        .map((c) => (
          <g>
            <rect class="fg-cell-on" x={c.rect.x + 1.5} y={c.rect.y + 1.5} width={c.rect.w - 3} height={c.rect.h - 3} />
            <polygon class="fg-mark" points={`${c.rect.x + c.rect.w - 2},${c.rect.y + 2} ${c.rect.x + c.rect.w - 15},${c.rect.y + 2} ${c.rect.x + c.rect.w - 2},${c.rect.y + 15}`} />
          </g>
        ))}
      <rect class="fg-frame" x="0.5" y={top + 0.5} width={L.width - 1} height={L.height - top - 1} />
    </Svg>
  );
}

/** Cells of a game that can be tapped: does either side gain by moving out of this cell alone? */
function GameCells({ fig, w }: { fig: MatrixFigure & { exam?: number | null }; w: number }) {
  const p = useMemo(() => payoffs(fig), [fig]);
  const [at, setAt] = useState<[number, number] | null>(null);
  if (!p) return null;
  const L = layoutMatrix(fig, w, measure);
  const [a, b] = [fig.row_title?.trim() || 'מי שבוחר שורה', fig.col_title?.trim() || 'מי שבוחר עמודה'];
  const say = (who: 0 | 1, r: number, c: number) => {
    const g = switchGain(p, r, c, who);
    const now = p.v[r][c][who];
    const then = who === 0 ? p.v[1 - r][c][0] : p.v[r][1 - c][1];
    const to = who === 0 ? fig.rows[1 - r] : fig.cols[1 - c];
    return `${who === 0 ? a : b}: מעבר לבד ל"${to}" ישנה ${now} ל-${then}, ${g > 0 ? 'וזה כדאי' : g < 0 ? 'וזה לא כדאי' : 'וזה לא משנה'}.`;
  };
  const stable = at && switchGain(p, at[0], at[1], 0) <= 0 && switchGain(p, at[0], at[1], 1) <= 0;
  return (
    <>
      <div class="game" style={{ inlineSize: `${L.width}px`, blockSize: `${L.height}px` }}>
        {L.cells.map((c) => {
          const on = !!at && at[0] === c.r && at[1] === c.c;
          return (
            <button
              type="button"
              class={'game-cell' + (on ? ' is-on' : '')}
              aria-pressed={on}
              aria-label={`${fig.rows[c.r]}, ${fig.cols[c.c]}: ${fig.cells[c.r][c.c]}`}
              style={{ left: `${c.rect.x}px`, top: `${c.rect.y}px`, width: `${c.rect.w}px`, height: `${c.rect.h}px` }}
              onClick={() => setAt([c.r, c.c])}
            />
          );
        })}
      </div>
      <div class="game-say" aria-live="polite">
        {at ? (
          <>
            <strong>{stable ? 'יציב: לאף אחד לא כדאי לזוז לבד.' : 'לא יציב: יש מי שכדאי לו לזוז.'}</strong>
            <span>{say(0, at[0], at[1])}</span>
            <span>{say(1, at[0], at[1])}</span>
          </>
        ) : (
          <span>לחצו על משבצת כדי לבדוק אם היא יציבה.</span>
        )}
      </div>
    </>
  );
}

function Spectrum({ fig, w }: { fig: SpectrumFigure; w: number }) {
  const L = layoutSpectrum(fig, w, measure);
  const { x1, x2, y } = L.axis;
  return (
    <Svg w={L.width} h={L.height} label={fig.caption}>
      <ArrowLine a={{ points: [[(x1 + x2) / 2, y], [x1 - 9, y]] }} />
      <ArrowLine a={{ points: [[(x1 + x2) / 2, y], [x2 + 9, y]] }} />
      {L.points.map((p) => (
        <g>
          <line class="fg-leader" x1={p.x} x2={p.x} y1={p.leader[0]} y2={p.leader[1]} />
          {/* a label that was moved sideways to stay inside the figure keeps a line to its point */}
          {Math.abs(p.box.x + p.box.w / 2 - p.x) > 1 && <line class="fg-leader" x1={p.box.x + p.box.w / 2} x2={p.x} y1={p.leader[0]} y2={p.leader[0]} />}
          <circle class="fg-dot" cx={p.x} cy={y} r="6" />
          {p.text.map((t) => (
            <Txt b={t} />
          ))}
        </g>
      ))}
      <Txt b={L.ends.left} />
      <Txt b={L.ends.right} />
    </Svg>
  );
}

function Timeline({ fig, w }: { fig: TimelineFigure; w: number }) {
  const L = layoutTimeline(fig, w, measure);
  return (
    <Svg w={L.width} h={L.height} label={fig.caption}>
      <line class="fg-rail" x1={L.line.x} x2={L.line.x} y1={L.line.y1} y2={L.line.y2} />
      {L.events.map((e) => (
        <g>
          <circle class="fg-ring" cx={e.dot.cx} cy={e.dot.cy} r="5.5" />
          <Txt b={e.date} />
          {e.text.map((t) => (
            <Txt b={t} />
          ))}
        </g>
      ))}
    </Svg>
  );
}

function Bars({ fig, w }: { fig: BarsFigure; w: number }) {
  const L = layoutBars(fig, w, measure);
  return (
    <Svg w={L.width} h={L.height} label={fig.caption}>
      {L.bars.map((b) => (
        <g>
          <Txt b={b.label} />
          <rect class="fg-bar" x={b.rect.x} y={b.rect.y} width={b.rect.w} height={b.rect.h} rx="2" />
          <Txt b={b.value} />
        </g>
      ))}
      {L.base.y2 > L.base.y1 && <line class="fg-axis" x1={L.base.x} x2={L.base.x} y1={L.base.y1} y2={L.base.y2} />}
    </Svg>
  );
}

function Curve({ fig, w }: { fig: CurveFigure; w: number }) {
  const L = layoutCurve(fig, w, measure);
  const p = L.plot;
  const bottom = p.y + p.h;
  return (
    <>
      <Svg w={L.width} h={L.height} label={fig.caption}>
        {L.yTicks.map((t) => (
          <g>
            {t.y < bottom - 0.5 && <line class="fg-grid" x1={p.x} x2={p.x + p.w} y1={t.y} y2={t.y} />}
            <text class="ft ft-soft" x={p.x - 6} y={t.y + 4} font-size="12" text-anchor="end" style={{ direction: 'ltr' }}>
              {t.label}
            </text>
          </g>
        ))}
        {L.xTicks.map((t) => (
          <g>
            <line class="fg-axis" x1={t.x} x2={t.x} y1={bottom} y2={bottom + 4} />
            <text class="ft ft-soft" x={t.x} y={bottom + 17} font-size="12" text-anchor="middle" style={{ direction: 'ltr' }}>
              {t.label}
            </text>
          </g>
        ))}
        <polyline class="fg-axis" points={`${p.x},${p.y - 4} ${p.x},${bottom} ${p.x + p.w + 4},${bottom}`} />
        {L.marks.map((m) => (
          <polyline class="fg-guide" points={`${p.x},${m.y} ${m.x},${m.y} ${m.x},${bottom}`} />
        ))}
        {L.series.map((s, i) => (
          <path class={`fg-s fg-s${i}`} d={s.d} />
        ))}
        {L.series.map((s) => (
          <Txt b={s.tag} class="ft-halo" />
        ))}
        {L.marks.map((m) => (
          <g>
            <circle class="fg-pt" cx={m.x} cy={m.y} r="4.5" />
            <Txt b={m.label} class="ft-halo" />
          </g>
        ))}
        <Txt b={L.yLabel} />
        <Txt b={L.xLabel} />
      </Svg>
      {L.series.length > 1 && (
        <ul class="fig-legend" aria-hidden="true">
          {L.series.map((s, i) => (
            <li>
              <svg width="30" height="10" viewBox="0 0 30 10" focusable="false">
                <path class={`fg-s fg-s${i}`} d="M1 5 L29 5" />
              </svg>
              <T>{s.label}</T>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Svg({ w, h, label, children }: { w: number; h: number; label: string; children: ComponentChildren }) {
  const H = Math.max(1, Math.ceil(h));
  return (
    <svg class="fig-svg" width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={label?.trim() || 'תרשים'} focusable="false">
      {children}
    </svg>
  );
}

function draw(fig: Figure, w: number): ComponentChildren {
  switch (fig.kind) {
    case 'levels':
      return <Levels fig={fig} w={w} />;
    case 'flow':
      return <Flow fig={fig} w={w} />;
    case 'matrix':
      return <Matrix fig={fig} w={w} />;
    case 'spectrum':
      return <Spectrum fig={fig} w={w} />;
    case 'timeline':
      return <Timeline fig={fig} w={w} />;
    case 'bars':
      return <Bars fig={fig} w={w} />;
    case 'curve':
      return <Curve fig={fig} w={w} />;
    default:
      return null;
  }
}

/** One figure: the drawing, its caption under it, and the same content as a list for screen readers. */
export function FigureView({ fig }: { fig: FigureBlock }) {
  const [ref, measured] = useWidth();
  const fonts = useFontsReady();
  const w = Math.min(measured, MAX_W[fig.kind] || 600);
  const alt = useMemo(() => figureAlt(fig), [fig]);
  // `fonts` is read so the drawing is laid out again when the web font has replaced the fallback
  const body = useMemo(() => draw(fig, w), [fig, w, fonts]);
  if (!figureHasData(fig)) return null;
  return (
    <figure class={`fig fig-${fig.kind}`}>
      <div class="fig-canvas" ref={ref}>
        {body}
        {fig.kind === 'matrix' && <GameCells fig={fig} w={w} key={fonts} />}
      </div>
      {fig.caption && (
        <figcaption class="fig-cap">
          <T>{fig.caption}</T>
        </figcaption>
      )}
      {alt.length > 0 && (
        <ul class="sr-only">
          {alt.map((line) => (
            <li>{line}</li>
          ))}
        </ul>
      )}
    </figure>
  );
}
