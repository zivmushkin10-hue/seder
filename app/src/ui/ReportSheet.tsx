import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { ERROR_TEXT, REPORT_CATEGORY_LABEL, REPORT_CATEGORY_ORDER } from '../copy';
import { errText, toast } from '../state';
import type { ReportCategory } from '../types';
import { Chips } from './basics';
import { Sheet } from './Sheet';

export interface ReportTarget {
  unitId: string;
  blockId: string | null;
  lessonVersion: number;
  selectedText: string | null;
  label: string; // what the user is reporting on, shown in the sheet
}

/** Remembers the last text selection so that tapping the report button (which clears the
 *  selection on phones) can still attach it. */
let lastSel: { text: string; blockId: string | null; at: number } | null = null;
if (typeof document !== 'undefined')
  document.addEventListener('selectionchange', () => {
    const s = document.getSelection();
    const text = s?.toString().trim() || '';
    if (!text || !s?.anchorNode) return;
    const el = (s.anchorNode.nodeType === 1 ? (s.anchorNode as Element) : s.anchorNode.parentElement)?.closest('[data-block]');
    lastSel = { text: text.slice(0, 500), blockId: el?.getAttribute('data-block') || null, at: Date.now() };
  });
export function takeSelection(blockId: string | null): string | null {
  if (!lastSel || Date.now() - lastSel.at > 20_000) return null;
  if (blockId && lastSel.blockId && lastSel.blockId !== blockId) return null;
  return lastSel.text;
}

export function ReportSheet({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) {
  const [cat, setCat] = useState<ReportCategory | null>(null);
  const [msg, setMsg] = useState('');
  const [quote, setQuote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (target) {
      setCat(null);
      setMsg('');
      setErr('');
      setQuote(target.selectedText);
    }
  }, [target]);

  async function send() {
    if (!target || !cat) return setErr('בחרו מה סוג הבעיה.');
    if (msg.trim().length < 3 && cat !== 'typo') return setErr('כתבו במשפט מה לא נכון, כדי שאפשר יהיה לתקן.');
    setBusy(true);
    setErr('');
    try {
      await api.createErrorReport({ unit_id: target.unitId, block_id: target.blockId, lesson_version: target.lessonVersion, category: cat, selected_text: quote, message: msg.trim() });
      toast('הדיווח נשלח. אפשר לעקוב אחריו בעמוד הפרופיל.', 'ok');
      onClose();
    } catch (e) {
      setErr(errText(e, ERROR_TEXT));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={!!target}
      onClose={onClose}
      title="דיווח על טעות"
      footer={
        <>
          <button class="btn btn-primary" onClick={send} disabled={busy}>
            {busy ? 'שולח…' : 'שליחת הדיווח'}
          </button>
          <button class="btn btn-quiet" onClick={onClose}>
            ביטול
          </button>
        </>
      }
    >
      {target && (
        <div class="form">
          <p class="muted">על: {target.label}</p>
          {quote && (
            <blockquote class="quote">
              <span>{quote}</span>
              <button class="linkbtn" onClick={() => setQuote(null)}>
                בלי הציטוט
              </button>
            </blockquote>
          )}
          <div class="field">
            <span id="rep-cat">מה הבעיה?</span>
            <Chips label="סוג הבעיה" value={cat} onChange={setCat} options={REPORT_CATEGORY_ORDER.map((c) => ({ value: c, label: REPORT_CATEGORY_LABEL[c] }))} />
          </div>
          <label class="field">
            <span>פירוט</span>
            <textarea rows={4} maxLength={1500} value={msg} onInput={(e) => setMsg((e.target as HTMLTextAreaElement).value)} placeholder="מה כתוב, ומה לדעתכם צריך להיות כתוב. אם זה מההרצאה, באיזה שיעור זה נאמר." />
          </label>
          {err && (
            <p class="form-error" role="alert">
              {err}
            </p>
          )}
          <p class="fine">הדיווח נשלח למנהל האתר יחד עם השם שלכם, מספר הגרסה של השיעור והמקום בשיעור.</p>
        </div>
      )}
    </Sheet>
  );
}
