// Pieces of a question that the exam screens share.
import { useRef } from 'preact/hooks';
import type { FigureBlock } from '../types';
import { T } from './basics';
import { FigureView } from './figures';

const HEB = 'אבגדהוזחטי';
export const optLetter = (i: number) => HEB[i] || String(i + 1);

/** Options of a question whose answer is not shown. One tab stop; the up and down arrows move and choose. */
export function Choices({ options, picked, onPick, labelledBy }: { options: string[]; picked: number | null; onPick: (i: number) => void; labelledBy: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + options.length) % options.length;
    onPick(next);
    ref.current?.querySelectorAll<HTMLElement>('[role=radio]')[next]?.focus();
  };
  return (
    <div class="choices" role="radiogroup" aria-labelledby={labelledBy} ref={ref}>
      {options.map((o, i) => (
        <button type="button" role="radio" aria-checked={picked === i} tabIndex={(picked ?? 0) === i ? 0 : -1} class={'choice' + (picked === i ? ' is-picked' : '')} onClick={() => onPick(i)} onKeyDown={(e) => move(e, i)}>
          <span class="choice-l">{optLetter(i)}</span>
          <span class="choice-t">
            <T>{o}</T>
          </span>
        </button>
      ))}
    </div>
  );
}

/** The figure that belongs to a question. */
export function QFigure({ figure }: { figure?: FigureBlock }) {
  if (!figure) return null;
  return (
    <div class="q-figure">
      <FigureView fig={figure} />
    </div>
  );
}
