import { STATUS_LABEL, STATUS_ORDER } from '../copy';
import { pendingProgress, setStatus, statusOf } from '../state';
import type { ProgressStatus } from '../types';
import { Ring } from './Ring';
import { radioKeys } from './radio';

/** Four-option status control. One tap sets; saved optimistically with a retry queue. */
export function StatusPicker({ unitId, compact, onPicked }: { unitId: string; compact?: boolean; onPicked?: (s: ProgressStatus) => void }) {
  const cur = statusOf(unitId);
  const waiting = unitId in pendingProgress.value;
  return (
    <div class={'status-picker' + (compact ? ' is-compact' : '')} role="radiogroup" aria-label="הסטטוס שלי ביחידה" onKeyDown={radioKeys}>
      {STATUS_ORDER.map((s) => (
        <button
          type="button"
          role="radio"
          aria-checked={cur === s}
          class={'status-opt' + (cur === s ? ' is-on' : '')}
          onClick={() => {
            if (cur !== s) setStatus(unitId, s);
            onPicked?.(s);
          }}
        >
          <Ring status={s} size={compact ? 18 : 20} />
          <span>{STATUS_LABEL[s]}</span>
        </button>
      ))}
      {waiting && (
        <span class="status-wait" role="status">
          נשמר במכשיר, יסונכרן כשיהיה חיבור
        </span>
      )}
    </div>
  );
}
