// Pieces shared by the lesson reader and the practice screen for past-exam questions.
import { DISPUTED_LABEL, HIGH_CONFIDENCE_LABEL, OPEN_KEY_LABEL, UNOFFICIAL_LABEL } from '../copy';
import { examLabel } from '../lib/labels';
import type { Confidence } from '../types';
import { Icon } from './icons';

/** What is known about a past-exam answer. Always says so when there is no official key. */
export function ExamBadges({ official, confidence }: { official: boolean; confidence?: Confidence | null }) {
  if (official && confidence !== 'disputed') return null;
  return (
    <p class="badges">
      {!official && <span class="badge badge-warn">{UNOFFICIAL_LABEL}</span>}
      {confidence === 'disputed' && <span class="badge badge-danger">{DISPUTED_LABEL}</span>}
      {!official && confidence === 'high' && <span class="badge">{HIGH_CONFIDENCE_LABEL}</span>}
    </p>
  );
}
/** Shown in place of a graded answer when nobody knows the key. */
export function OpenKeyNote() {
  return (
    <p class="open-key">
      <Icon name="help" size={18} />
      <span>{OPEN_KEY_LABEL}</span>
    </p>
  );
}
/** "ממבחן עבר · 2025 מועד א, שאלה 9 · הופיעה גם ב: ..." with the ids turned into labels. */
export function ExamKicker({ qid, alsoIn, extra }: { qid?: string | null; alsoIn?: string[] | null; extra?: string | null }) {
  const main = examLabel(qid);
  return (
    <p class="q-kicker">
      <Icon name="target" size={16} />
      <span>
        ממבחן עבר
        {main ? ` · ${main}` : ''}
        {extra ? ` · ${extra}` : ''}
        {alsoIn?.length ? ` · הופיעה גם ב: ${alsoIn.map(examLabel).join('; ')}` : ''}
      </span>
    </p>
  );
}
