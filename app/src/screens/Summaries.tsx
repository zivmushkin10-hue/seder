import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { MAX_SUMMARY_BYTES } from '../config';
import { ERROR_TEXT, SUMMARY_KIND_LABEL, SUMMARY_KIND_ORDER, UPLOAD_RULES } from '../copy';
import { ago } from '../lib/dates';
import { formatBytes, isImage, stripExt, typeLabel } from '../lib/files';
import { useLoad } from '../lib/hooks';
import { imagesToPdf } from '../lib/imagesToPdf';
import { goBack, loc, navigate } from '../lib/router';
import { courseBySlug, courses, errText, toast, unitById, unitsByCourse } from '../state';
import type { SummaryInput, SummaryKind, SummaryListItem } from '../types';
import { Empty, ErrorBox, L, Link, Loading } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Page } from '../ui/Shell';
import { Sheet } from '../ui/Sheet';

function CourseUnitSelect({ course, unit, onChange, required, allLabel }: { course: string; unit: string; onChange: (course: string, unit: string) => void; required?: boolean; allLabel?: string }) {
  const list = course ? unitsByCourse.value[course] || [] : [];
  return (
    <div class="pair">
      <label class="field">
        <span>קורס</span>
        <select value={course} required={required} onChange={(e) => onChange((e.target as HTMLSelectElement).value, '')}>
          <option value="">{allLabel || 'בחירת קורס'}</option>
          {courses.value.map((c) => (
            <option value={c.slug}>{c.title}</option>
          ))}
        </select>
      </label>
      <label class="field">
        <span>יחידה{required ? ' (לא חובה)' : ''}</span>
        <select value={unit} disabled={!course} onChange={(e) => onChange(course, (e.target as HTMLSelectElement).value)}>
          <option value="">{required ? 'כל הקורס' : 'כל היחידות'}</option>
          {list.map((u) => (
            <option value={u.id}>
              {u.n}. {u.title}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function Summaries() {
  const course = loc.value.query.get('course') || '';
  const unit = loc.value.query.get('unit') || '';
  const { data, error, loading, reload, set } = useLoad(() => api.listSummaries(course || null, unit || null), [course, unit]);
  const [edit, setEdit] = useState<SummaryListItem | null>(null);
  const [reportOn, setReportOn] = useState<SummaryListItem | null>(null);
  const [del, setDel] = useState<SummaryListItem | null>(null);
  const setFilter = (c: string, u: string) => navigate('/summaries' + (c ? `?course=${c}${u ? `&unit=${u}` : ''}` : ''), { replace: true, keepScroll: true });

  const marking = useRef(new Set<string>());
  async function toggle(s: SummaryListItem) {
    if (marking.current.has(s.id)) return; // two quick taps would race on the way
    marking.current.add(s.id);
    const on = !s.i_marked;
    set((data || []).map((x) => (x.id === s.id ? { ...x, i_marked: on, helpful_count: Math.max(0, x.helpful_count + (on ? 1 : -1)) } : x)));
    try {
      await api.setHelpful(s.id, on);
    } catch (e) {
      toast(errText(e, ERROR_TEXT), 'error');
      reload();
    } finally {
      marking.current.delete(s.id);
    }
  }

  return (
    <Page
      title="סיכומים"
      actions={
        <Link to={'/summaries/new' + (course ? `?course=${course}${unit ? `&unit=${unit}` : ''}` : '')} class="btn btn-primary btn-small">
          <Icon name="upload" size={18} /> העלאה
        </Link>
      }
    >
      <p class="muted">סיכומים שחברי המחזור כתבו ושיתפו. הם לא נבדקו, אז קראו אותם בעין ביקורתית.</p>
      <CourseUnitSelect course={course} unit={unit} onChange={setFilter} allLabel="כל הקורסים" />
      {loading && !data && <Loading />}
      {error && !data && <ErrorBox text={ERROR_TEXT[error as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={reload} />}
      {data && data.length === 0 && (
        <Empty icon="notes" title={course ? 'עוד אין סיכומים כאן' : 'עוד לא הועלו סיכומים'} action={<Link to="/summaries/new" class="btn btn-primary">העלאת הסיכום הראשון</Link>}>
          סיכום שלך יכול לעזור לכל המחזור.
        </Empty>
      )}
      {data && data.length > 0 && (
        <ul class="sums">
          {data.map((s) => (
            <li class="sum" style={{ '--accent': `var(--c-${s.course_slug})` }}>
              <Link to={`/file/s/${s.id}`} class="sum-main">
                <span class="sum-title">{s.title}</span>
                {s.hidden && <span class="badge badge-warn">מוסתר מהמחזור ע"י מנהל האתר</span>}
                <span class="sum-sub">
                  <span class="dot" aria-hidden="true" />
                  {courseBySlug.value[s.course_slug]?.title}
                  {s.unit_id && unitById.value[s.unit_id] ? ` · ${unitById.value[s.unit_id].title}` : ''}
                </span>
                <span class="sum-sub">
                  {SUMMARY_KIND_LABEL[s.kind] || 'סיכום'} · {s.is_mine ? 'שלי' : s.uploader_name || 'בלי שם'} · {ago(s.created_at)}
                </span>
                <span class="file-meta">
                  <span class="file-type">{typeLabel(s.mime, s.storage_path)}</span>
                  {s.size_bytes ? <L>{formatBytes(s.size_bytes)}</L> : null}
                </span>
              </Link>
              <div class="sum-actions">
                <button class={'pill' + (s.i_marked ? ' is-on' : '')} aria-pressed={s.i_marked} onClick={() => toggle(s)}>
                  <Icon name="thumb" size={18} /> עזר לי
                  {s.helpful_count > 0 && (
                    <span class="pill-n" aria-label={`${s.helpful_count} סימנו שעזר`}>
                      {s.helpful_count}
                    </span>
                  )}
                </button>
                {s.is_mine ? (
                  <>
                    <button class="iconbtn" aria-label={`עריכת ${s.title}`} onClick={() => setEdit(s)}>
                      <Icon name="edit" />
                    </button>
                    <button class="iconbtn" aria-label={`מחיקת ${s.title}`} onClick={() => setDel(s)}>
                      <Icon name="trash" />
                    </button>
                  </>
                ) : (
                  <button class="iconbtn" aria-label={`דיווח על ${s.title}`} onClick={() => setReportOn(s)}>
                    <Icon name="flag" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <EditSheet s={edit} onClose={() => setEdit(null)} onSaved={reload} />
      <ReportSummarySheet s={reportOn} onClose={() => setReportOn(null)} />
      <Sheet
        open={!!del}
        onClose={() => setDel(null)}
        title="למחוק את הסיכום?"
        footer={
          <>
            <button
              class="btn btn-danger"
              onClick={async () => {
                const s = del!;
                setDel(null);
                try {
                  await api.deleteSummary(s.id, s.storage_path);
                  toast('הסיכום נמחק.', 'ok');
                  reload();
                } catch (e) {
                  toast(errText(e, ERROR_TEXT), 'error');
                }
              }}
            >
              מחיקה
            </button>
            <button class="btn btn-quiet" onClick={() => setDel(null)}>
              ביטול
            </button>
          </>
        }
      >
        <p>"{del?.title}" יימחק לכל המחזור. אי אפשר לשחזר אותו.</p>
      </Sheet>
    </Page>
  );
}

function ReportSummarySheet({ s, onClose }: { s: SummaryListItem | null; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setReason(''), [s]);
  return (
    <Sheet
      open={!!s}
      onClose={onClose}
      title="דיווח על סיכום"
      footer={
        <>
          <button
            class="btn btn-primary"
            disabled={busy || reason.trim().length < 3}
            onClick={async () => {
              setBusy(true);
              try {
                await api.reportSummary(s!.id, reason.trim());
                toast('הדיווח נשלח למנהל האתר.', 'ok');
                onClose();
              } catch (e) {
                toast(errText(e, ERROR_TEXT), 'error');
              } finally {
                setBusy(false);
              }
            }}
          >
            שליחת הדיווח
          </button>
          <button class="btn btn-quiet" onClick={onClose}>
            ביטול
          </button>
        </>
      }
    >
      <div class="form">
        <p class="muted">על: {s?.title}</p>
        <label class="field">
          <span>מה הבעיה?</span>
          <textarea rows={3} maxLength={500} value={reason} onInput={(e) => setReason((e.target as HTMLTextAreaElement).value)} placeholder="למשל: זה לא סיכום של מי שהעלה, הקובץ לא נפתח, תוכן לא מתאים." />
        </label>
      </div>
    </Sheet>
  );
}

function EditSheet({ s, onClose, onSaved }: { s: SummaryListItem | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<SummaryInput | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!s) return setF(null);
    let live = true;
    // list_summaries does not return these two settings, so they are read for the own row
    api.getMySummarySettings(s.id).then((cur) => {
      if (live) setF({ course_slug: s.course_slug, unit_id: s.unit_id, kind: s.kind, title: s.title, show_name: cur?.show_name ?? !!s.uploader_name, allow_lesson_use: cur?.allow_lesson_use ?? false });
    });
    return () => {
      live = false;
    };
  }, [s]);
  return (
    <Sheet
      open={!!s}
      onClose={onClose}
      title="עריכת סיכום"
      footer={
        <>
          <button
            class="btn btn-primary"
            disabled={busy || !f || f.title.trim().length < 3}
            onClick={async () => {
              setBusy(true);
              try {
                await api.updateSummary(s!.id, { ...f!, title: f!.title.trim() });
                toast('השינויים נשמרו.', 'ok');
                onSaved();
                onClose();
              } catch (e) {
                toast(errText(e, ERROR_TEXT), 'error');
              } finally {
                setBusy(false);
              }
            }}
          >
            שמירת השינויים
          </button>
          <button class="btn btn-quiet" onClick={onClose}>
            ביטול
          </button>
        </>
      }
    >
      {f ? <SummaryFields f={f} setF={setF} /> : <Loading />}
    </Sheet>
  );
}

function SummaryFields({ f, setF }: { f: SummaryInput; setF: (f: SummaryInput) => void }) {
  return (
    <div class="form">
      <CourseUnitSelect course={f.course_slug} unit={f.unit_id || ''} required onChange={(c, u) => setF({ ...f, course_slug: c, unit_id: u || null })} />
      <label class="field">
        <span>סוג</span>
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: (e.target as HTMLSelectElement).value as SummaryKind })}>
          {SUMMARY_KIND_ORDER.map((k) => (
            <option value={k}>{SUMMARY_KIND_LABEL[k]}</option>
          ))}
        </select>
      </label>
      <label class="field">
        <span>כותרת</span>
        <input value={f.title} maxLength={100} required onInput={(e) => setF({ ...f, title: (e.target as HTMLInputElement).value })} placeholder="למשל: סיכום הרצאות 5-6" />
      </label>
      <label class="check">
        <input type="checkbox" checked={f.show_name} onChange={(e) => setF({ ...f, show_name: (e.target as HTMLInputElement).checked })} />
        <span>להציג את השם שלי ליד הסיכום</span>
      </label>
      <label class="check">
        <input type="checkbox" checked={f.allow_lesson_use} onChange={(e) => setF({ ...f, allow_lesson_use: (e.target as HTMLInputElement).checked })} />
        <span>
          מותר להיעזר בסיכום שלי כדי לשפר את שיעורי האתר
          <small>לא חובה. בלי הסימון, הסיכום רק מוצג למחזור.</small>
        </span>
      </label>
    </div>
  );
}

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.docx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const OK_EXT = /\.(pdf|jpe?g|png|docx)$/i;

export function SummaryUpload() {
  const q = loc.value.query;
  const [f, setF] = useState<SummaryInput>({ course_slug: q.get('course') || '', unit_id: q.get('unit') || null, kind: 'lecture', title: '', show_name: true, allow_lesson_use: false });
  const [files, setFiles] = useState<File[]>([]);
  const [mine, setMine] = useState(false);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  const allImages = files.length > 0 && files.every((x) => isImage(x.type, x.name));
  const rawSize = files.reduce((s, x) => s + x.size, 0);

  function pick(list: FileList | null) {
    setErr('');
    const arr = Array.from(list || []);
    if (!arr.length) return;
    if (arr.some((x) => !OK_EXT.test(x.name))) return setErr(ERROR_TEXT.bad_type);
    if (arr.length > 1 && !arr.every((x) => isImage(x.type, x.name))) return setErr('אפשר לבחור קובץ אחד, או כמה תמונות שיאוחדו ל-PDF אחד.');
    if (arr.length > 40) return setErr('אפשר לאחד עד 40 תמונות בסיכום אחד.');
    if (arr.some((x) => !x.size)) return setErr('הקובץ ריק. אם הוא נמצא בענן, הורידו אותו קודם למכשיר.');
    if (arr.length === 1 && !isImage(arr[0].type, arr[0].name) && arr[0].size > MAX_SUMMARY_BYTES) return setErr('הקובץ גדול מ-20 מגה. נסו קובץ קטן יותר.');
    setFiles(arr);
    if (!f.title) setF({ ...f, title: stripExt(arr[0].name).slice(0, 100) });
  }

  async function submit(e: Event) {
    e.preventDefault();
    if (busy) return;
    setErr('');
    if (!f.course_slug) return setErr('בחרו קורס.');
    if (f.title.trim().length < 3) return setErr('כתבו כותרת קצרה לסיכום.');
    if (!files.length) return setErr('בחרו קובץ או תמונות.');
    if (!mine) return setErr('אפשר להעלות רק סיכום שכתבתם בעצמכם. סמנו את התיבה כדי להמשיך.');
    try {
      let file = files[0];
      if (allImages) {
        setBusy('מכווץ את התמונות…');
        file = await imagesToPdf(files, f.title.trim(), (d, t) => setBusy(`מכין PDF: תמונה ${d} מתוך ${t}`));
      }
      if (file.size > MAX_SUMMARY_BYTES) {
        setBusy('');
        return setErr('הקובץ גדול מ-20 מגה. נסו פחות תמונות או קובץ קטן יותר.');
      }
      setBusy('מעלה…');
      await api.uploadSummary({ ...f, title: f.title.trim() }, file);
      toast('הסיכום עלה ומוצג למחזור. תודה!', 'ok');
      navigate(`/summaries?course=${f.course_slug}`, { replace: true });
    } catch (e2) {
      setErr(errText(e2, ERROR_TEXT));
      setBusy('');
    }
  }

  return (
    <Page title="העלאת סיכום" back="/summaries" inner>
      <form class="form" onSubmit={submit} noValidate>
        <section class="notice" aria-labelledby="rules-h">
          <h2 id="rules-h">לפני שמעלים</h2>
          <ul>
            {UPLOAD_RULES.map((r) => (
              <li>{r}</li>
            ))}
          </ul>
        </section>

        <div class="field">
          <span id="file-l">הקובץ</span>
          <label class="drop">
            <input type="file" accept={ACCEPT} multiple onChange={(e) => {
              const el = e.target as HTMLInputElement;
              pick(el.files);
              el.value = ''; // so that the same file can be chosen again after it was removed
            }} aria-labelledby="file-l" />
            <Icon name="upload" size={24} />
            <span>{files.length ? 'החלפת הקובץ' : 'בחירת קובץ או צילום דפים'}</span>
            <small>קובץ PDF, קובץ וורד או תמונות</small>
          </label>
          {files.length > 0 && (
            <p class="picked" role="status">
              {files.length === 1 ? files[0].name : `${files.length} תמונות`} · <L>{formatBytes(rawSize)}</L>
              {allImages && ' · התמונות יכווצו ויאוחדו לקובץ אחד'}
              <button type="button" class="linkbtn" onClick={() => setFiles([])}>
                הסרה
              </button>
            </p>
          )}
        </div>

        <SummaryFields f={f} setF={setF} />

        <label class="check check-strong">
          <input type="checkbox" checked={mine} onChange={(e) => setMine((e.target as HTMLInputElement).checked)} required />
          <span>כתבתי את זה בעצמי</span>
        </label>

        {err && (
          <p class="form-error" role="alert">
            <Icon name="alert" size={18} /> {err}
          </p>
        )}
        <div class="form-actions">
          <button class="btn btn-primary" type="submit" disabled={!!busy} aria-busy={!!busy}>
            {busy || 'העלאת הסיכום'}
          </button>
          <button class="btn btn-quiet" type="button" onClick={() => goBack('/summaries')} disabled={!!busy}>
            ביטול
          </button>
        </div>
      </form>
    </Page>
  );
}
