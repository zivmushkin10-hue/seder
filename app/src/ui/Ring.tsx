// The progress glyph: a ring that fills in thirds. Shape carries the meaning, colour only helps.
import { STATUS_LABEL } from '../copy';
import type { ProgressStatus } from '../types';

const FILL: Record<ProgressStatus, number> = { not_started: 0, learned: 1 / 3, practiced: 2 / 3, ready: 1 };

export function Ring({ status, size = 22, label = false }: { status: ProgressStatus; size?: number; label?: boolean }) {
  const f = FILL[status];
  const r = 9;
  // pie slice starting at 12 o'clock, clockwise
  const a = f * 2 * Math.PI;
  const x = 12 + r * Math.sin(a);
  const y = 12 - r * Math.cos(a);
  const slice = f > 0 && f < 1 ? `M12 12 L12 ${12 - r} A${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z` : '';
  return (
    <svg class={`ring ring-${status}`} width={size} height={size} viewBox="0 0 24 24" role={label ? 'img' : undefined} aria-label={label ? STATUS_LABEL[status] : undefined} aria-hidden={label ? undefined : 'true'}>
      {f === 1 ? <circle cx="12" cy="12" r="10" class="ring-full" /> : <circle cx="12" cy="12" r="10" class="ring-track" />}
      {slice && <path d={slice} class="ring-slice" />}
      {f === 1 && <path d="M7.500 12.300l3 3 6-6.300" class="ring-check" />}
    </svg>
  );
}
