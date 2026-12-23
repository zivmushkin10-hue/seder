import { useState } from 'preact/hooks';
import { api } from '../api';
import { COLLEGE_NOTE, SITE_NAME } from '../config';
import { ERROR_TEXT, REPORT_CATEGORY_LABEL, REPORT_STATUS_LABEL } from '../copy';
import { fmtDate } from '../lib/dates';
import { useLoad } from '../lib/hooks';
import { installed, installEvent, isIOS } from '../lib/install';
import { applyTheme, errText, hideCountdown, isAdmin, member, session, signOutEverywhere, themePref, toast, unitById } from '../state';
import { L, Link } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Page } from '../ui/Shell';
import { radioKeys } from '../ui/radio';

export function Profile() {
  const m = member.value;
  const [name, setName] = useState(m?.display_name || '');
  const [busy, setBusy] = useState(false);
  const reports = useLoad(() => api.listMyErrorReports().catch(() => []), []);
  const [pw, setPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');

  async function saveName(e: Event) {
    e.preventDefault();
    const v = name.trim();
    if (v.length < 2 || v === m?.display_name) return;
    setBusy(true);
    try {
      await api.updateMyDisplayName(v);
      member.value = { ...m!, display_name: v };
      toast('השם נשמר.', 'ok');
    } catch (err) {
      toast(errText(err, ERROR_TEXT), 'error');
    } finally {
      setBusy(false);
    }
  }
  async function changePw(e: Event) {
    e.preventDefault();
    setPwMsg('');
    if (pw.length < 8) return setPwMsg(ERROR_TEXT.weak_password);
    setPwBusy(true);
    try {
      await api.changeMyPassword(pw);
      setPw('');
      toast('הסיסמה הוחלפה.', 'ok');
    } catch (err) {
      setPwMsg(errText(err, ERROR_TEXT));
    } finally {
      setPwBusy(false);
    }
  }
  const deleteMsg = `שלום, אני מבקש/ת למחוק את החשבון שלי באתר ${SITE_NAME}. המייל שלי: ${session.value?.email || ''}`;

  return (
    <Page title="הפרופיל שלי" back="/">
      <section class="card-sec" aria-labelledby="p-name">
        <h2 class="h-sec" id="p-name">
          השם שלי
        </h2>
        <form class="form inline-form" onSubmit={saveName}>
          <label class="field">
            <span>שם להצגה</span>
            <input value={name} minLength={2} maxLength={40} autocomplete="name" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
            <small>מופיע ליד סיכומים שהעליתם (אם בחרתם להציג שם) ובדיווחים שלכם למנהל האתר.</small>
          </label>
          <button class="btn" disabled={busy || name.trim().length < 2 || name.trim() === m?.display_name}>
            שמירת השם
          </button>
        </form>
        <p class="muted">
          המייל של החשבון: <L>{session.value?.email}</L>
        </p>
      </section>

      <section class="card-sec" aria-labelledby="p-view">
        <h2 class="h-sec" id="p-view">
          תצוגה
        </h2>
        <div class="field">
          <span id="theme-l">מצב תצוגה</span>
          <div class="seg" role="radiogroup" aria-labelledby="theme-l" onKeyDown={radioKeys}>
            {(
              [
                ['system', 'לפי המכשיר'],
                ['light', 'בהיר'],
                ['dark', 'כהה'],
              ] as const
            ).map(([v, label]) => (
              <button
                type="button"
                role="radio"
                aria-checked={themePref.s.value === v}
                class={themePref.s.value === v ? 'is-on' : ''}
                onClick={() => {
                  themePref.set(v);
                  applyTheme();
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label class="check">
          <input type="checkbox" checked={hideCountdown.s.value === '1'} onChange={(e) => hideCountdown.set((e.target as HTMLInputElement).checked ? '1' : '0')} />
          <span>
            להסתיר את ספירת הימים למבחן
            <small>התאריכים עדיין יוצגו, בלי "בעוד X ימים".</small>
          </span>
        </label>
      </section>

      <section class="card-sec" aria-labelledby="p-install">
        <h2 class="h-sec" id="p-install">
          התקנה במסך הבית
        </h2>
        {installed.value ? (
          <p class="muted">האתר כבר מותקן במכשיר הזה.</p>
        ) : installEvent.value ? (
          <>
            <p class="muted">אחרי ההתקנה האתר נפתח כמו אפליקציה, בלי שורת הכתובת.</p>
            <button
              class="btn btn-primary"
              onClick={async () => {
                const ev = installEvent.value!;
                await ev.prompt();
                if ((await ev.userChoice).outcome === 'accepted') installEvent.value = null;
              }}
            >
              <Icon name="phone" size={18} /> התקנה
            </button>
          </>
        ) : isIOS ? (
          <ol class="steps">
            <li>פתחו את האתר בספארי.</li>
            <li>לחצו על כפתור השיתוף (ריבוע עם חץ למעלה).</li>
            <li>בחרו "הוסף למסך הבית", ואז "הוסף".</li>
          </ol>
        ) : (
          <ul class="steps steps-any">
            <li>באנדרואיד: פתחו את תפריט שלוש הנקודות בכרום ובחרו "התקנת האפליקציה" או "הוספה למסך הבית".</li>
            <li>במחשב: לחצו על סמל ההתקנה בקצה שורת הכתובת בכרום או באדג'.</li>
          </ul>
        )}
      </section>

      <Link to="/help" class="rowlink rowlink-solo profile-help">
        <Icon name="help" />
        <span class="rowlink-main">
          <span class="rowlink-title">איך משתמשים באתר</span>
          <span class="rowlink-sub">שיעורים, תרגול, מבחנים, מעקב ופרטיות</span>
        </span>
        <Icon name="forward" />
      </Link>

      <section class="card-sec" aria-labelledby="p-rep">
        <h2 class="h-sec" id="p-rep">
          הדיווחים שלי
        </h2>
        {reports.data && reports.data.length === 0 && <p class="muted">עוד לא דיווחתם על טעויות. אפשר לדווח מכל חלק בשיעור.</p>}
        <ul class="ruled">
          {(reports.data || []).map((r) => (
            <li class="myrep">
              <span class="myrep-top">
                <span class={'badge badge-' + r.status}>{REPORT_STATUS_LABEL[r.status]}</span>
                <span>{REPORT_CATEGORY_LABEL[r.category]}</span>
                <L>{fmtDate(r.created_at)}</L>
              </span>
              <span class="myrep-msg">{r.message || r.selected_text}</span>
              {unitById.value[r.unit_id] && (
                <Link to={`/c/${unitById.value[r.unit_id].course_slug}/u/${r.unit_id}${r.block_id ? '#' + r.block_id : ''}`} class="more">
                  {unitById.value[r.unit_id].title}
                </Link>
              )}
              {r.reply && <span class="myrep-reply">תשובה: {r.reply}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section class="card-sec" aria-labelledby="p-acc">
        <h2 class="h-sec" id="p-acc">
          החשבון
        </h2>
        <details class="fold">
          <summary>החלפת סיסמה</summary>
          <form class="form" onSubmit={changePw}>
            {/* hidden username field helps password managers update the right entry */}
            <input type="email" name="username" autocomplete="username" value={session.value?.email || ''} readOnly hidden />
            <label class="field">
              <span>סיסמה חדשה</span>
              <input type="password" name="new-password" dir="ltr" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck={false} minLength={8} value={pw} onInput={(e) => setPw((e.target as HTMLInputElement).value)} />
              <small>לפחות 8 תווים.</small>
            </label>
            {pwMsg && (
              <p class="form-error" role="alert">
                {pwMsg}
              </p>
            )}
            <button class="btn" disabled={pwBusy || pw.length < 8}>
              החלפת הסיסמה
            </button>
          </form>
        </details>
        {isAdmin.value && (
          <Link to="/admin" class="btn">
            <Icon name="shield" size={18} /> אזור הניהול
          </Link>
        )}
        <button class="btn" onClick={() => signOutEverywhere()}>
          <Icon name="logout" size={18} /> יציאה מהחשבון
        </button>
        <details class="fold">
          <summary>מחיקת החשבון שלי</summary>
          <p>
            כרגע אין מחיקה אוטומטית. המחיקה נעשית ידנית על ידי מנהל האתר: שלחו לו את ההודעה הבאה בקבוצת המחזור או בפרטי, והוא ימחק את החשבון, את המעקב ואת הדיווחים שלכם. סיכומים שהעליתם אפשר למחוק בעצמכם כבר עכשיו מעמוד הסיכומים.
          </p>
          <blockquote class="quote">
            <span>{deleteMsg}</span>
          </blockquote>
          <button
            class="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(deleteMsg);
                toast('ההודעה הועתקה.', 'ok');
              } catch {
                toast('ההעתקה לא הצליחה. סמנו את הטקסט והעתיקו ידנית.', 'error');
              }
            }}
          >
            העתקת ההודעה
          </button>
        </details>
      </section>
      <p class="fine page-foot">{COLLEGE_NOTE}</p>
    </Page>
  );
}
