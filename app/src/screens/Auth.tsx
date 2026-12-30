import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { BACKEND_CONFIGURED, COLLEGE_NOTE, SITE_NAME, SITE_TAGLINE } from '../config';
import { CONSENT_LABEL, ERROR_TEXT, FIRST_RUN_NOTICE } from '../copy';
import { loc, navigate } from '../lib/router';
import { errText, online } from '../state';
import { ApiError } from '../types';
import { Icon } from '../ui/icons';

const LIKE_CODE = /^[A-Za-z0-9]{4}[-\s]?[A-Za-z0-9]{4}[-\s]?[A-Za-z0-9]{4}$/;
const looksLikeEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s);

/** Join + sign-in in one screen. Rendered in place of any route while signed out, so the
 *  URL (deep link and #anchor) is untouched and simply renders after sign-in. */
export function Auth({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [mode, setMode] = useState<'in' | 'join'>(loc.value.path === '/join' ? 'join' : 'in');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [badCode, setBadCode] = useState('');
  const codeRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ code: '', name: '', email: '', password: '', consent: false });
  const joined = useRef(''); // the address that already joined, when only the sign-in after it failed
  const [showPw, setShowPw] = useState(false);
  const up = (k: keyof typeof f) => (e: Event) => setF({ ...f, [k]: (e.target as HTMLInputElement).value });

  useEffect(() => {
    document.title = `${mode === 'join' ? 'הצטרפות' : 'כניסה'} · ${SITE_NAME}`;
    setError('');
    setBadCode('');
  }, [mode]);
  // the code is the first field and the button is far below it: the message goes to the field, and so does the reader
  useEffect(() => {
    if (!badCode) return;
    codeRef.current?.focus({ preventScroll: true });
    codeRef.current?.closest('.field')?.scrollIntoView({ block: 'center' });
  }, [badCode]);

  async function submit(e: Event) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBadCode('');
    const email = f.email.trim().toLowerCase();
    if (mode === 'join' && !f.code.trim()) return setBadCode('כתבו את קוד המחזור.');
    if (mode === 'join') {
      if (f.name.trim().length < 2) return setError('כתבו שם להצגה, לפחות שני תווים.');
      if (!looksLikeEmail(email)) return setError('כתובת המייל לא תקינה.');
      if (f.password.length < 8) return setError(ERROR_TEXT.weak_password);
      if (!f.consent) return setError('כדי להצטרף צריך לסמן שקראתם והסכמתם.');
    }
    if (mode === 'in' && !looksLikeEmail(email)) return setError('כתובת המייל לא תקינה.');
    if (mode === 'in' && !f.password) return setError('כתבו את הסיסמה שבחרתם בהצטרפות.');
    setBusy(true);
    try {
      if (mode === 'join' && joined.current !== email) {
        await api.join({ code: f.code.trim(), email, password: f.password, display_name: f.name.trim(), consent: true });
        joined.current = email;
      }
      await api.signIn(email, f.password);
      if (loc.value.path === '/join') navigate('/', { replace: true });
      await onSignedIn();
    } catch (err) {
      const code = err instanceof ApiError ? err.code : '';
      if (code === 'bad_code' || code === 'full') setBadCode(ERROR_TEXT[code]);
      // said only after the server refused: a real password can look exactly like a class code
      else if (mode === 'in' && code === 'bad_login' && LIKE_CODE.test(f.password.trim())) setError('המייל או הסיסמה לא נכונים. אם הקלדתם את קוד המחזור: הוא משמש רק בהצטרפות. בכניסה מקלידים את הסיסמה שבחרתם.');
      else setError(errText(err, ERROR_TEXT));
      setBusy(false);
    }
  }

  return (
    <div class="auth">
      <a class="skip" href="#main">
        דילוג לתוכן
      </a>
      <main id="main" class="auth-card">
        <div class="auth-brand">
          <span class="auth-logo" aria-hidden="true">
            {SITE_NAME}
          </span>
          <h1>{SITE_NAME}</h1>
          <p>{SITE_TAGLINE}</p>
        </div>

        <div class="seg" role="tablist" aria-label="כניסה או הצטרפות">
          <button role="tab" aria-selected={mode === 'in'} class={mode === 'in' ? 'is-on' : ''} onClick={() => setMode('in')} type="button">
            כניסה
          </button>
          <button role="tab" aria-selected={mode === 'join'} class={mode === 'join' ? 'is-on' : ''} onClick={() => setMode('join')} type="button">
            הצטרפות
          </button>
        </div>

        {mode === 'in' && (
          <p class="muted">
            פעם ראשונה כאן?{' '}
            <button type="button" class="linkbtn" onClick={() => setMode('join')}>
              הצטרפו עם קוד המחזור
            </button>
          </p>
        )}

        {!BACKEND_CONFIGURED && <p class="note note-warn">{ERROR_TEXT.not_configured}</p>}
        {!online.value && (
          <p class="note note-warn">
            <Icon name="offline" size={18} /> אין חיבור לאינטרנט. כניסה והצטרפות דורשות חיבור.
          </p>
        )}

        <form onSubmit={submit} noValidate class="form">
          {mode === 'join' && (
            <>
              <label class="field">
                <span>קוד המחזור</span>
                <input name="class-code" dir="ltr" required autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck={false} value={f.code} onInput={(e) => (setBadCode(''), up('code')(e))} ref={codeRef} aria-invalid={!!badCode} aria-describedby={badCode ? 'code-error' : 'code-help'} />
                {badCode && (
                  <span class="form-error" id="code-error" role="alert">
                    <Icon name="alert" size={18} /> {badCode}
                  </span>
                )}
                <small id="code-help">הקוד שנשלח בקבוצת המחזור.</small>
              </label>
              <label class="field">
                <span>שם להצגה</span>
                <input name="name" required minLength={2} maxLength={40} autocomplete="name" value={f.name} onInput={up('name')} aria-describedby="name-help" />
                <small id="name-help">כך תופיעו ליד סיכומים שתעלו. אפשר לשנות אחר כך.</small>
              </label>
            </>
          )}
          <label class="field">
            <span>מייל</span>
            <input name="email" type="email" dir="ltr" required inputMode="email" autocomplete={mode === 'join' ? 'email' : 'username'} autocapitalize="none" spellcheck={false} value={f.email} onInput={up('email')} />
          </label>
          <label class="field">
            <span>סיסמה</span>
            <span class="pw">
              <input name="password" type={(showPw ? 'text' : 'password') as 'password'} dir="ltr" required autocapitalize="none" autocorrect="off" spellcheck={false} minLength={mode === 'join' ? 8 : undefined} maxLength={72} autocomplete={mode === 'join' ? 'new-password' : 'current-password'} value={f.password} onInput={up('password')} aria-describedby={mode === 'join' ? 'pw-help' : undefined} />
              <button type="button" class="iconbtn" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'} aria-pressed={showPw}>
                <Icon name={showPw ? 'eyeOff' : 'eye'} />
              </button>
            </span>
            {mode === 'join' && <small id="pw-help">לפחות 8 תווים. לא נשלח מייל אימות.</small>}
          </label>

          {mode === 'join' && (
            <section class="notice" aria-labelledby="notice-h">
              <h2 id="notice-h">לפני שמצטרפים</h2>
              <ul>
                {FIRST_RUN_NOTICE.map((t) => (
                  <li>{t}</li>
                ))}
              </ul>
              <label class="check">
                <input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: (e.target as HTMLInputElement).checked })} required />
                <span>{CONSENT_LABEL}</span>
              </label>
            </section>
          )}

          {error && (
            <p class="form-error" role="alert">
              <Icon name="alert" size={18} /> {error}
            </p>
          )}

          <button class="btn btn-primary btn-block" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? 'רגע…' : mode === 'join' ? 'הצטרפות וכניסה' : 'כניסה'}
          </button>
        </form>

        {mode === 'in' && (
          <details class="forgot">
            <summary>שכחתי סיסמה</summary>
            <p>האתר לא שולח מיילים, ולכן אין איפוס אוטומטי. כתבו למנהל האתר בקבוצת המחזור, והוא יגדיר לכם סיסמה זמנית. אחרי הכניסה החליפו אותה לסיסמה משלכם בעמוד הפרופיל.</p>
          </details>
        )}
        <p class="auth-foot">{COLLEGE_NOTE}</p>
      </main>
    </div>
  );
}
