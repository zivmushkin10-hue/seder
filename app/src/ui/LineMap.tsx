// The home map: one line per course, from today to its exam. A tall map on phones, a wide one on large screens.
import { useEffect, useState } from 'preact/hooks';
import { todayIL } from '../lib/dates';
import { examRows, type ExamRow } from '../lib/exams';
import { hereNow } from '../lib/here';
import { lineName, shortTitle } from '../lib/labels';
import { courses, hideCountdown, lessonIndex, unitsByCourse } from '../state';
import { L, Link } from './basics';

/** d.m, the way a date is said */
export const shortDay = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d}.${m}`;
};

const WIDE = '(min-width: 900px)';
export function useWide(): boolean {
  const [wide, set] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const q = matchMedia(WIDE);
    const f = () => set(q.matches);
    q.addEventListener('change', f);
    return () => q.removeEventListener('change', f);
  }, []);
  return wide;
}

// the lines are drawn in once, when the site is opened
let drawn = false;

export function LineMap() {
  const wide = useWide();
  const [draw, setDraw] = useState(() => !drawn);
  useEffect(() => {
    drawn = true;
    const t = setTimeout(() => setDraw(false), 2200);
    return () => clearTimeout(t);
  }, []);
  const rows = examRows('exam_a');
  const here = hereNow(courses.value.map((c) => c.slug));
  const props = { rows, draw, here: here && { slug: here.unit.course_slug, at: (here.index + 0.5) / here.count } };
  if (!rows.length) return null;
  return wide ? <WideMap {...props} /> : <TallMap {...props} />;
}

interface MapProps {
  rows: ExamRow[];
  draw: boolean;
  here: { slug: string; at: number } | null;
}

const vars = (slug: string, i: number) => ({ '--accent': `var(--c-${slug})`, '--block': `var(--b-${slug})`, '--i': String(i) });

/** The roundel at the end of a line: days to the exam, or its date for those who hide the countdown. */
function Roundel({ r }: { r: ExamRow }) {
  const hide = hideCountdown.s.value === '1';
  const text = r.days < 0 ? '✓' : hide ? shortDay(r.date) : String(r.days);
  return (
    <span class={'roundel' + (text.length > 2 ? ' is-long' : '')} data-stop aria-hidden="true">
      <L>{text}</L>
    </span>
  );
}
function Label({ r, wide }: { r: ExamRow; wide?: boolean }) {
  const hide = hideCountdown.s.value === '1';
  return (
    <span class="map-label">
      <strong>{wide ? shortTitle(r.course.title) : lineName(r.course)}</strong>
      <span>
        {r.days < 0 ? 'המבחן עבר' : r.days === 0 ? 'המבחן היום' : <>מבחן ב-<L>{shortDay(r.date)}</L></>}
        {!hide && r.days > 0 && <span class="sr-only">, בעוד {r.days} ימים</span>}
      </span>
    </span>
  );
}

const ROW = innerHeight < 780 ? 70 : 80; // height of a row
const TOP = 46; // where the lines leave the "today" sign

function TallMap({ rows, draw, here }: MapProps) {
  const n = rows.length;
  const small = innerWidth < 390;
  const GAP = innerWidth < 350 ? 17 : small ? 19 : 24; // between two lines
  const w = 26 + (n - 1) * GAP + 7 + (small ? 40 : 58);
  const x = (i: number) => w - 26 - 7 - (n - 1 - i) * GAP; // the first exam is the innermost line
  const y = (i: number) => TOP + 34 + i * ROW + ROW / 2 - 18;
  const h = y(n - 1) + ROW / 2;
  const hereI = here ? rows.findIndex((r) => r.course.slug === here.slug) : -1;
  return (
    <div class={'map map-tall' + (draw ? ' is-drawing' : '')} style={{ blockSize: `${h}px`, '--map-w': `${w}px` }}>
      <svg class="map-lines" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        {rows.map((r, i) => (
          <path class={r.days < 0 ? 'is-past' : ''} style={vars(r.course.slug, i)} pathLength={1} d={`M${x(i)} ${TOP - 10} V${y(i) - 22} Q${x(i)} ${y(i)} ${x(i) - 22} ${y(i)} H0`} />
        ))}
      </svg>
      <p class="map-today" style={{ inlineSize: `${(n - 1) * GAP + (small ? 48 : 44)}px` }}>
        היום, <L>{shortDay(todayIL())}</L>
      </p>
      {hideCountdown.s.value !== '1' && <p class="map-key" style={{ insetInlineStart: `${(n - 1) * GAP + (small ? 60 : 64)}px` }}>בעיגול: ימים עד המבחן</p>}
      {hereI >= 0 && (
        <span
          class="train map-train"
          aria-hidden="true"
          style={{ insetInlineStart: `${w - x(hereI) - 13}px`, insetBlockStart: `${TOP + 8 + here!.at * Math.max(0, y(hereI) - 22 - TOP - 56)}px` }}
        />
      )}
      <ul>
        {rows.map((r, i) => (
          <li style={{ ...vars(r.course.slug, i), insetBlockStart: `${y(i) - ROW / 2}px`, blockSize: `${ROW}px` }} class={r.days < 0 ? 'is-past' : ''}>
            <Link to={`/c/${r.course.slug}`} class="map-stop">
              <Roundel r={r} />
              <Label r={r} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WideMap({ rows, draw, here }: MapProps) {
  const max = Math.max(14, ...rows.map((r) => r.days));
  return (
    <div class={'map map-wide' + (draw ? ' is-drawing' : '')}>
      <div class="map-key-row">
        <p class="map-now">
          היום, <L>{shortDay(todayIL())}</L>
        </p>
        <p>{hideCountdown.s.value !== '1' && 'בעיגול: ימים עד המבחן. '}כל נקודה היא שיעור, ונקודה ריקה היא שיעור שעוד לא נכתב.</p>
      </div>
      <ul>
        {rows.map((r, i) => {
          const units = unitsByCourse.value[r.course.slug] || [];
          const f = r.days < 0 ? 0.12 : Math.max(0.14, r.days / max);
          return (
            <li style={{ ...vars(r.course.slug, i), '--f': String(f) }} class={r.days < 0 ? 'is-past' : ''}>
              <Link to={`/c/${r.course.slug}`} class="map-stop">
                <span class="map-bar" aria-hidden="true">
                  {units.length > 0 && f >= 0.2 && units.map((u) => <i class={lessonIndex.value[u.id] || r.course.mode === 'materials' ? '' : 'is-open'} />)}
                  {here?.slug === r.course.slug && <span class="train map-train" style={{ insetInlineStart: `calc(${(here.at * 100).toFixed(1)}% - 24px)` }} />}
                </span>
                <Roundel r={r} />
                <Label r={r} wide />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

