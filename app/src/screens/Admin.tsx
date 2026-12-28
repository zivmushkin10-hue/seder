// Admin area (lazy-loaded). RLS is what actually protects the data; this UI is only shown
// to members.role = 'admin'.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { MAX_MATERIAL_BYTES } from '../config';
import { CATEGORY_LABEL, CATEGORY_ORDER, ERROR_TEXT, REPORT_CATEGORY_LABEL, REPORT_STATUS_LABEL, SUMMARY_KIND_LABEL } from '../copy';
import { BACKUP_TABLES, backupName, backupRows, buildBackup, type BackupTable } from '../lib/backup';
import { ago, fmtDate, todayIL } from '../lib/dates';
import { formatBytes, guessCategory, guessCourse, mimeFor, safeName, stripExt } from '../lib/files';
import { useLoad } from '../lib/hooks';
import { downloadBlob } from '../lib/ics';
import { announcements, courseBySlug, courses, errText, toast, unitById, unitsByCourse } from '../state';
import type { ErrorReport, Material, MaterialCategory, Member, ReportStatus } from '../types';
import { Chips, Empty, ErrorBox, L, Link, Loading } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Page } from '../ui/Shell';
import { Sheet } from '../ui/Sheet';

const TABS = [
  { id: 'reports', label: 'דיווחים' },
  { id: 'materials', label: 'חומרים' },
  { id: 'summaries', label: 'סיכומים' },
  { id: 'members', label: 'חברים' },
  { id: 'news', label: 'הודעות' },
  { id: 'backup', label: 'גיבוי' },
] as const;
type TabId = (typeof TABS)[number]['id'];
const errOf = (code: string | null) => ERROR_TEXT[(code || 'unknown') as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown;

export default function Admin({ tab }: { tab?: string }) {
  const cur: TabId = TABS.some((t) => t.id === tab) ? (tab as TabId) : 'reports';
  const tabs = useRef<HTMLElement>(null);
  // on a phone the last tabs are outside the strip
  useEffect(() => tabs.current?.querySelector('.is-on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), [cur]);
  return (
    <Page title="ניהול" back="/me" wide>
      <nav class="tabs" aria-label="אזורי הניהול" ref={tabs}>
        {TABS.map((t) => (
          <Link to={`/admin/${t.id}`} replace class={'tabs-item' + (cur === t.id ? ' is-on' : '')} aria-current={cur === t.id ? 'page' : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>
      {cur === 'reports' && <Reports />}
      {cur === 'materials' && <Materials />}
      {cur === 'summaries' && <SummariesAdmin />}
      {cur === 'members' && <Members />}
      {cur === 'news' && <News />}
      {cur === 'backup' && <Backup />}
    </Page>
  );
}

// ---------------- error reports inbox

function Reports() {
  const { data, error, loading, reload } = useLoad(() => api.admin.listErrorReports(), []);
  const members = useLoad(() => api.admin.listMembers().catch(() => [] as Member[]), []);
  const [filter, setFilter] = useState<ReportStatus | null>('received');
  const nameOf = (id?: string) => members.data?.find((m) => m.user_id === id)?.display_name || '';
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox text={errOf(error)} onRetry={reload} />;
  const all = data || [];
  const shown = all.filter((r) => !filter || r.status === filter);
  return (
    <>
      <Chips label="סינון לפי מצב" value={filter} onChange={setFilter} allowNone options={(['received', 'checking', 'fixed', 'declined'] as ReportStatus[]).map((s) => ({ value: s, label: REPORT_STATUS_LABEL[s], count: all.filter((r) => r.status === s).length }))} />
      {shown.length === 0 && <Empty icon="flag" title="אין דיווחים במצב הזה" />}
      <ul class="adm-list">
        {shown.map((r) => (
          <ReportItem r={r} key={r.id} by={nameOf(r.reporter)} onSaved={reload} />
        ))}
      </ul>
    </>
  );
}

function ReportItem({ r, by, onSaved }: { r: ErrorReport; by: string; onSaved: () => void }) {
  const [status, setStatus] = useState(r.status);
  const [reply, setReply] = useState(r.reply || '');
  const [busy, setBusy] = useState(false);
  const u = unitById.value[r.unit_id];
  const dirty = status !== r.status || reply !== (r.reply || '');
  return (
    <li class="adm-item">
      <p class="adm-meta">
        <span class={'badge badge-' + r.status}>{REPORT_STATUS_LABEL[r.status]}</span>
        <span>{REPORT_CATEGORY_LABEL[r.category]}</span>
        <span>{by || 'חבר/ה'}</span>
        <span>
          <L>{fmtDate(r.created_at)}</L>
        </span>
        <span>
          גרסה <L>{r.lesson_version}</L>
        </span>
      </p>
      <p class="adm-where">
        {u ? (
          <Link to={`/c/${u.course_slug}/u/${u.id}${r.block_id ? '#' + r.block_id : ''}`}>
            {courseBySlug.value[u.course_slug]?.title} · {u.title}
          </Link>
        ) : (
          <L>{r.unit_id}</L>
        )}
        {r.block_id && (
          <>
            {' '}
            · בלוק <L>{r.block_id}</L>
          </>
        )}
      </p>
      {r.selected_text && <blockquote class="quote"><span>{r.selected_text}</span></blockquote>}
      {r.message && <p class="adm-msg">{r.message}</p>}
      <div class="adm-edit">
        <label class="field">
          <span>מצב</span>
          <select value={status} onChange={(e) => setStatus((e.target as HTMLSelectElement).value as ReportStatus)}>
            {(['received', 'checking', 'fixed', 'declined'] as ReportStatus[]).map((s) => (
              <option value={s}>{REPORT_STATUS_LABEL[s]}</option>
            ))}
          </select>
        </label>
        <label class="field field-grow">
          <span>תשובה למדווח/ת</span>
          <textarea rows={2} value={reply} onInput={(e) => setReply((e.target as HTMLTextAreaElement).value)} />
        </label>
        <button
          class="btn btn-primary"
          disabled={!dirty || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api.admin.updateErrorReport(r.id, { status, reply: reply.trim() || null });
              toast('הדיווח עודכן.', 'ok');
              onSaved();
            } catch (e) {
              toast(errText(e, ERROR_TEXT), 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          שמירה
        </button>
      </div>
    </li>
  );
}

// ---------------- summaries moderation

function SummariesAdmin() {
  const { data, error, loading, reload } = useLoad(() => Promise.all([api.admin.listSummaries(), api.admin.listSummaryReports()]), []);
  const [del, setDel] = useState<{ id: string; title: string; path: string } | null>(null);
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox text={errOf(error)} onRetry={reload} />;
  const [rows, reports] = data!;
  const act = async (fn: () => Promise<void>, ok: string) => {
    try {
      await fn();
      toast(ok, 'ok');
      reload();
    } catch (e) {
      toast(errText(e, ERROR_TEXT), 'error');
    }
  };
  if (!rows.length) return <Empty icon="notes" title="עוד לא הועלו סיכומים" />;
  const sorted = rows.slice().sort((a, b) => reports.filter((r) => r.summary_id === b.id).length - reports.filter((r) => r.summary_id === a.id).length);
  return (
    <>
      <ul class="adm-list">
        {sorted.map((s) => {
          const reps = reports.filter((r) => r.summary_id === s.id);
          return (
            <li class={'adm-item' + (s.hidden ? ' is-dim' : '')}>
              <p class="adm-meta">
                {s.hidden && <span class="badge badge-warn">מוסתר</span>}
                {reps.length > 0 && <span class="badge badge-received">{reps.length} דיווחים</span>}
                <span>{courseBySlug.value[s.course_slug]?.title}</span>
                <span>{SUMMARY_KIND_LABEL[s.kind]}</span>
                <span>{ago(s.created_at)}</span>
                <L>{formatBytes(s.size_bytes)}</L>
              </p>
              <p class="adm-title">
                <Link to={`/file/s/${s.id}`}>{s.title}</Link>
              </p>
              {reps.map((r) => (
                <p class="adm-msg">דיווח: {r.reason}</p>
              ))}
              <div class="adm-actions">
                <button class="btn btn-small" onClick={() => act(() => api.admin.setSummaryHidden(s.id, !s.hidden), s.hidden ? 'הסיכום מוצג שוב.' : 'הסיכום הוסתר.')}>
                  <Icon name={s.hidden ? 'eye' : 'eyeOff'} size={18} /> {s.hidden ? 'הצגה מחדש' : 'הסתרה'}
                </button>
                <button class="btn btn-small btn-danger-quiet" onClick={() => setDel({ id: s.id, title: s.title, path: s.storage_path })}>
                  <Icon name="trash" size={18} /> מחיקה
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <ConfirmSheet open={!!del} title="למחוק את הסיכום?" text={`"${del?.title}" יימחק לצמיתות, כולל הקובץ.`} confirm="מחיקה" onClose={() => setDel(null)} onConfirm={() => act(() => api.admin.deleteSummary(del!.id, del!.path), 'הסיכום נמחק.')} />
    </>
  );
}

function ConfirmSheet({ open, title, text, confirm, onClose, onConfirm }: { open: boolean; title: string; text: string; confirm: string; onClose: () => void; onConfirm: () => void }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button
            class="btn btn-danger"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirm}
          </button>
          <button class="btn btn-quiet" onClick={onClose}>
            ביטול
          </button>
        </>
      }
    >
      <p>{text}</p>
    </Sheet>
  );
}

// ---------------- members

function Members() {
  const { data, error, loading, reload } = useLoad(() => api.admin.listMembers(), []);
  const [reset, setReset] = useState<Member | null>(null);
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox text={errOf(error)} onRetry={reload} />;
  const list = data || [];
  return (
    <>
      <p class="muted">
        {list.filter((m) => m.status === 'active').length} חברים פעילים מתוך {list.length}. המעקב האישי של החברים לא גלוי כאן, וגם לא בשום מקום אחר.
      </p>
      <ul class="adm-list">
        {list.map((m) => (
          <li class={'adm-item adm-member' + (m.status === 'disabled' ? ' is-dim' : '')}>
            <div>
              <p class="adm-title">
                {m.display_name} {m.role === 'admin' && <span class="badge">מנהל</span>} {m.status === 'disabled' && <span class="badge badge-warn">מושבת</span>}
              </p>
              <p class="adm-meta">
                <span>
                  הצטרף/ה <L>{fmtDate(m.created_at)}</L>
                </span>
              </p>
            </div>
            <div class="adm-actions">
              <button
                class="btn btn-small"
                onClick={() => {
                  setPw('');
                  setReset(m);
                }}
              >
                <Icon name="lock" size={18} /> איפוס סיסמה
              </button>
              {m.role !== 'admin' && (
                <button
                  class="btn btn-small"
                  onClick={async () => {
                    try {
                      await api.admin.setMemberStatus(m.user_id, m.status === 'active' ? 'disabled' : 'active');
                      toast(m.status === 'active' ? 'החשבון הושבת.' : 'החשבון הופעל מחדש.', 'ok');
                      reload();
                    } catch (e) {
                      toast(errText(e, ERROR_TEXT), 'error');
                    }
                  }}
                >
                  {m.status === 'active' ? 'השבתה' : 'הפעלה מחדש'}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <Sheet
        open={!!reset}
        onClose={() => setReset(null)}
        title={`איפוס סיסמה: ${reset?.display_name || ''}`}
        footer={
          <>
            <button
              class="btn btn-primary"
              disabled={busy || pw.length < 8}
              onClick={async () => {
                setBusy(true);
                try {
                  await api.admin.resetPassword(reset!.user_id, pw);
                  toast('הסיסמה הוחלפה. מסרו אותה לחבר/ה בפרטי.', 'ok');
                  setReset(null);
                } catch (e) {
                  toast(errText(e, ERROR_TEXT), 'error');
                } finally {
                  setBusy(false);
                }
              }}
            >
              קביעת הסיסמה
            </button>
            <button class="btn btn-quiet" onClick={() => setReset(null)}>
              ביטול
            </button>
          </>
        }
      >
        <form class="form" onSubmit={(e) => e.preventDefault()} autocomplete="off">
          <label class="field">
            <span>סיסמה זמנית חדשה</span>
            <input type="text" dir="ltr" name="temp-password" autocomplete="off" autocapitalize="none" spellcheck={false} minLength={8} value={pw} onInput={(e) => setPw((e.target as HTMLInputElement).value)} />
            <small>לפחות 8 תווים. בקשו מהחבר/ה להחליף אותה בעמוד הפרופיל אחרי הכניסה.</small>
          </label>
        </form>
      </Sheet>
    </>
  );
}

// ---------------- announcements

function News() {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, reload } = useLoad(() => api.listAnnouncements(), []);
  const refresh = async () => {
    reload();
    announcements.value = await api.listAnnouncements().catch(() => announcements.value);
  };
  return (
    <>
      <form
        class="form adm-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (title.trim().length < 3) return;
          setBusy(true);
          try {
            await api.admin.createAnnouncement(title.trim(), body.trim());
            setTitle('');
            setBody('');
            toast('ההודעה פורסמה.', 'ok');
            await refresh();
          } catch (err) {
            toast(errText(err, ERROR_TEXT), 'error');
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 class="h-sec">הודעה חדשה</h2>
        <label class="field">
          <span>כותרת</span>
          <input value={title} maxLength={120} required onInput={(e) => setTitle((e.target as HTMLInputElement).value)} />
        </label>
        <label class="field">
          <span>תוכן</span>
          <textarea rows={3} maxLength={1000} value={body} onInput={(e) => setBody((e.target as HTMLTextAreaElement).value)} />
        </label>
        <button class="btn btn-primary" disabled={busy || title.trim().length < 3}>
          פרסום ההודעה
        </button>
      </form>
      <h2 class="h-sec">הודעות שפורסמו</h2>
      {data && data.length === 0 && <p class="muted">עוד לא פורסמו הודעות.</p>}
      <ul class="adm-list">
        {(data || []).map((a) => (
          <li class="adm-item adm-member">
            <div>
              <p class="adm-title">{a.title}</p>
              <p class="adm-msg">{a.body}</p>
              <p class="adm-meta">
                <L>{fmtDate(a.created_at)}</L>
              </p>
            </div>
            <button
              class="iconbtn"
              aria-label={`מחיקת ההודעה ${a.title}`}
              onClick={async () => {
                try {
                  await api.admin.deleteAnnouncement(a.id);
                  toast('ההודעה נמחקה.', 'ok');
                  await refresh();
                } catch (err) {
                  toast(errText(err, ERROR_TEXT), 'error');
                }
              }}
            >
              <Icon name="trash" />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

// ---------------- materials: bulk uploader + table

type ItemState = 'ready' | 'uploading' | 'done' | 'error' | 'skipped';
interface Item {
  key: string;
  file: File;
  relPath: string; // saved to materials.orig_path exactly as received
  course: string;
  category: MaterialCategory;
  title: string;
  state: ItemState;
  message?: string;
}
const JUNK = /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini|~\$[^/]*|\.[^/]+)$/i;
/** File types the `materials` bucket accepts (contract v1.1). */
const BUCKET_TYPES = /\.(pdf|pptx|docx|xlsx|jpe?g|png|webp|gif)$/i;

/** Walks dropped folders (DataTransferItem entries) and returns files with their relative paths. */
async function filesFromDrop(dt: DataTransfer): Promise<{ file: File; relPath: string }[]> {
  const out: { file: File; relPath: string }[] = [];
  const entries = Array.from(dt.items || [])
    .map((i) => (i.kind === 'file' && 'webkitGetAsEntry' in i ? i.webkitGetAsEntry() : null))
    .filter((e): e is FileSystemEntry => !!e);
  if (!entries.length) return Array.from(dt.files || []).map((file) => ({ file, relPath: file.name }));
  const walk = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej));
      out.push({ file, relPath: entry.fullPath.replace(/^\//, '') });
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
        if (!batch.length) break;
        for (const e of batch) await walk(e);
      }
    }
  };
  for (const e of entries) await walk(e);
  return out;
}

function Materials() {
  const [items, setItems] = useState<Item[]>([]);
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const [junk, setJunk] = useState(0);
  const stop = useRef(false);
  const table = useLoad(() => api.listMaterials(), []);
  const patch = (key: string, p: Partial<Item>) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...p } : it)));

  function add(list: { file: File; relPath: string }[]) {
    let skippedJunk = 0;
    const next: Item[] = [];
    for (const { file, relPath } of list) {
      if (JUNK.test(relPath) || file.size === 0) {
        skippedJunk++;
        continue;
      }
      const big = file.size > MAX_MATERIAL_BYTES;
      const badType = !BUCKET_TYPES.test(file.name);
      next.push({
        key: relPath + ':' + file.size + ':' + file.lastModified,
        file,
        relPath,
        course: guessCourse(relPath) || '',
        category: guessCategory(relPath),
        title: stripExt(file.name),
        state: big || badType ? 'skipped' : 'ready',
        message: badType
          ? 'האחסון מקבל רק קובצי PDF, פאוורפוינט (pptx), וורד (docx), אקסל (xlsx) ותמונות. אפשר להמיר את הקובץ ל-PDF, או להוסיף במקומו קישור חיצוני.'
          : big
            ? 'הקובץ גדול מ-50 מגה ולכן לא יועלה. אפשר לכווץ אותו, או להוסיף במקומו קישור חיצוני.'
            : undefined,
      });
    }
    setJunk((j) => j + skippedJunk);
    setItems((cur) => {
      const have = new Set(cur.map((c) => c.key));
      return [...cur, ...next.filter((n) => !have.has(n.key))].sort((a, b) => a.relPath.localeCompare(b.relPath, 'he', { numeric: true }));
    });
  }
  const fromInput = (e: Event) => {
    const input = e.target as HTMLInputElement;
    add(Array.from(input.files || []).map((file) => ({ file, relPath: file.webkitRelativePath || file.name })));
    input.value = '';
  };

  async function run(onlyErrors = false) {
    stop.current = false;
    setRunning(true);
    // read the latest list through the setter so retries see current choices
    let queue: Item[] = [];
    setItems((cur) => {
      queue = cur.filter((it) => (onlyErrors ? it.state === 'error' : it.state === 'ready' || it.state === 'error') && it.course);
      return cur;
    });
    await Promise.resolve();
    let order = (table.data || []).reduce((m, x) => Math.max(m, x.sort || 0), 0);
    for (const it of queue) {
      if (stop.current) break;
      patch(it.key, { state: 'uploading', message: undefined });
      const path = `${it.course}/${crypto.randomUUID()}-${safeName(it.file.name)}`;
      try {
        await api.admin.uploadMaterialFile(path, it.file);
        await api.admin.insertMaterial({ course_slug: it.course, unit_id: null, category: it.category, title: it.title.trim() || stripExt(it.file.name), storage_path: path, external_url: null, mime: mimeFor(it.file), size_bytes: it.file.size, orig_path: it.relPath, sort: ++order });
        patch(it.key, { state: 'done' });
      } catch (e) {
        patch(it.key, { state: 'error', message: errText(e, ERROR_TEXT) });
      }
    }
    setRunning(false);
    table.reload();
  }

  const counts = useMemo(() => {
    const c = { ready: 0, uploading: 0, done: 0, error: 0, skipped: 0, noCourse: 0, bytes: 0, doneBytes: 0 };
    for (const it of items) {
      c[it.state]++;
      if (it.state !== 'skipped') c.bytes += it.file.size;
      if (it.state === 'done') c.doneBytes += it.file.size;
      if (!it.course && (it.state === 'ready' || it.state === 'error')) c.noCourse++;
    }
    return c;
  }, [items]);
  const pending = counts.ready + counts.error;

  return (
    <div class="adm-mat">
      <section aria-labelledby="up-h">
        <h2 class="h-sec" id="up-h">
          העלאת חומרים
        </h2>
        <p class="muted">אפשר לבחור את כל תיקיית הסמסטר בבת אחת. הקורס והקטגוריה מנוחשים משמות התיקיות והקבצים, ואפשר לתקן לפני ההעלאה וגם אחריה. הנתיב המקורי של כל קובץ נשמר.</p>
        <div
          class={'dropzone' + (over ? ' is-over' : '')}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={async (e) => {
            e.preventDefault();
            setOver(false);
            if (e.dataTransfer) add(await filesFromDrop(e.dataTransfer));
          }}
        >
          <Icon name="folder" size={28} />
          <p>גררו לכאן תיקיות או קבצים</p>
          <div class="dropzone-btns">
            <label class="btn btn-primary">
              <input type="file" multiple {...{ webkitdirectory: true, directory: true }} onChange={fromInput} class="sr-only" />
              בחירת תיקייה
            </label>
            <label class="btn">
              <input type="file" multiple onChange={fromInput} class="sr-only" />
              בחירת קבצים
            </label>
          </div>
        </div>

        {items.length > 0 && (
          <>
            <div class="up-summary" role="status" aria-live="polite">
              <p>
                {items.length} קבצים · <L>{formatBytes(counts.bytes)}</L> · {counts.done} עלו
                {counts.error > 0 && ` · ${counts.error} נכשלו`}
                {counts.skipped > 0 && ` · ${counts.skipped} דולגו (גודל או סוג קובץ)`}
                {junk > 0 && (junk === 1 ? ' · קובץ מערכת אחד לא נוסף' : ` · ${junk} קבצי מערכת או קבצים ריקים לא נוספו`)}
              </p>
              <progress class="bar" max={Math.max(1, counts.bytes)} value={counts.doneBytes} aria-label="התקדמות ההעלאה" />
              {counts.noCourse > 0 && <p class="form-error">{counts.noCourse === 1 ? 'לקובץ אחד לא זוהה קורס. בחרו קורס בשורה שלו, אחרת הוא לא יועלה.' : `לא זוהה קורס עבור ${counts.noCourse} קבצים. בחרו קורס בשורות שלהם, אחרת הם לא יועלו.`}</p>}
            </div>
            <div class="up-actions">
              {!running ? (
                <button class="btn btn-primary" disabled={pending - counts.noCourse <= 0} onClick={() => run(false)}>
                  <Icon name="upload" size={18} /> {pending - counts.noCourse <= 0 ? 'אין קבצים להעלאה' : pending - counts.noCourse === 1 ? 'העלאת קובץ אחד' : `העלאת ${pending - counts.noCourse} קבצים`}
                </button>
              ) : (
                <button class="btn" onClick={() => (stop.current = true)}>
                  עצירה אחרי הקובץ הנוכחי
                </button>
              )}
              {!running && counts.error > 0 && (
                <button class="btn" onClick={() => run(true)}>
                  <Icon name="refresh" size={18} /> ניסיון חוזר לקבצים שנכשלו
                </button>
              )}
              {!running && (
                <button class="btn btn-quiet" onClick={() => (setItems(items.filter((i) => i.state !== 'done')), setJunk(0))} disabled={!counts.done}>
                  ניקוי מה שעלה
                </button>
              )}
              {!running && (
                <button class="btn btn-quiet" onClick={() => (setItems([]), setJunk(0))}>
                  ניקוי הרשימה
                </button>
              )}
            </div>
            <ul class="up-list">
              {items.map((it) => (
                <li class={'up-item is-' + it.state} key={it.key}>
                  <p class="up-path">
                    <bdi>{it.relPath}</bdi>
                    <span class="up-size">
                      <L>{formatBytes(it.file.size)}</L>
                    </span>
                  </p>
                  <div class="up-fields">
                    <label class="field">
                      <span class="sr-only">קורס עבור {it.file.name}</span>
                      <select value={it.course} disabled={running || it.state === 'done' || it.state === 'skipped'} onChange={(e) => patch(it.key, { course: (e.target as HTMLSelectElement).value })} class={!it.course && it.state !== 'skipped' ? 'is-missing' : ''}>
                        <option value="">בחירת קורס</option>
                        {courses.value.map((c) => (
                          <option value={c.slug}>{c.title}</option>
                        ))}
                      </select>
                    </label>
                    <label class="field">
                      <span class="sr-only">קטגוריה עבור {it.file.name}</span>
                      <select value={it.category} disabled={running || it.state === 'done' || it.state === 'skipped'} onChange={(e) => patch(it.key, { category: (e.target as HTMLSelectElement).value as MaterialCategory })}>
                        {CATEGORY_ORDER.map((c) => (
                          <option value={c}>{CATEGORY_LABEL[c]}</option>
                        ))}
                      </select>
                    </label>
                    <span class={'up-state up-' + it.state}>
                      {it.state === 'ready' && 'ממתין'}
                      {it.state === 'uploading' && 'עולה…'}
                      {it.state === 'done' && (
                        <>
                          <Icon name="check" size={16} /> עלה
                        </>
                      )}
                      {it.state === 'error' && 'נכשל'}
                      {it.state === 'skipped' && 'דולג'}
                    </span>
                    {!running && it.state !== 'done' && (
                      <button class="iconbtn" aria-label={`הסרת ${it.file.name} מהרשימה`} onClick={() => setItems(items.filter((x) => x.key !== it.key))}>
                        <Icon name="x" size={18} />
                      </button>
                    )}
                  </div>
                  {it.message && <p class="up-msg">{it.message}</p>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <MaterialsTable data={table.data} loading={table.loading} error={table.error} reload={table.reload} />
    </div>
  );
}

function MaterialsTable({ data, loading, error, reload }: { data: Material[] | undefined; loading: boolean; error: string | null; reload: () => void }) {
  const [course, setCourse] = useState('');
  const [del, setDel] = useState<Material | null>(null);
  const [link, setLink] = useState(false);
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox text={errOf(error)} onRetry={reload} />;
  const rows = (data || []).filter((m) => !course || m.course_slug === course).sort((a, b) => a.course_slug.localeCompare(b.course_slug) || a.sort - b.sort);
  const save = async (m: Material, p: Partial<Material>) => {
    try {
      await api.admin.updateMaterial(m.id, p);
      toast('נשמר.', 'ok');
      reload();
    } catch (e) {
      toast(errText(e, ERROR_TEXT), 'error');
    }
  };
  return (
    <section aria-labelledby="mt-h">
      <div class="h-row">
        <h2 class="h-sec" id="mt-h">
          כל החומרים ({(data || []).length})
        </h2>
        <button class="btn btn-small" onClick={() => setLink(true)}>
          <Icon name="plus" size={18} /> קישור חיצוני
        </button>
      </div>
      <label class="field field-inline">
        <span>הצגת קורס</span>
        <select value={course} onChange={(e) => setCourse((e.target as HTMLSelectElement).value)}>
          <option value="">כל הקורסים</option>
          {courses.value.map((c) => (
            <option value={c.slug}>{c.title}</option>
          ))}
        </select>
      </label>
      {rows.length === 0 ? (
        <Empty icon="folder" title="אין חומרים להצגה" />
      ) : (
        <div class="mt-wrap">
          <table class="mt">
            <thead>
              <tr>
                <th scope="col">כותרת</th>
                <th scope="col">קורס</th>
                <th scope="col">יחידה</th>
                <th scope="col">קטגוריה</th>
                <th scope="col">סדר</th>
                <th scope="col">
                  <span class="sr-only">פעולות</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td data-label="כותרת">
                    <input
                      aria-label="כותרת"
                      defaultValue={m.title}
                      onBlur={(e) => {
                        const v = (e.target as HTMLInputElement).value.trim();
                        if (v && v !== m.title) void save(m, { title: v });
                      }}
                    />
                    <small class="mt-path">
                      <bdi>{m.orig_path || m.external_url || ''}</bdi> {m.size_bytes ? <L>{formatBytes(m.size_bytes)}</L> : null}
                    </small>
                  </td>
                  <td data-label="קורס">
                    <select aria-label="קורס" value={m.course_slug} onChange={(e) => save(m, { course_slug: (e.target as HTMLSelectElement).value, unit_id: null })}>
                      {courses.value.map((c) => (
                        <option value={c.slug}>{c.title}</option>
                      ))}
                    </select>
                  </td>
                  <td data-label="יחידה">
                    <select aria-label="יחידה" value={m.unit_id || ''} onChange={(e) => save(m, { unit_id: (e.target as HTMLSelectElement).value || null })}>
                      <option value="">כללי לקורס</option>
                      {(unitsByCourse.value[m.course_slug] || []).map((u) => (
                        <option value={u.id}>
                          {u.n}. {u.title}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td data-label="קטגוריה">
                    <select aria-label="קטגוריה" value={m.category} onChange={(e) => save(m, { category: (e.target as HTMLSelectElement).value as MaterialCategory })}>
                      {CATEGORY_ORDER.map((c) => (
                        <option value={c}>{CATEGORY_LABEL[c]}</option>
                      ))}
                    </select>
                  </td>
                  <td data-label="סדר">
                    <input
                      aria-label="סדר"
                      type="number"
                      inputMode="numeric"
                      dir="ltr"
                      class="mt-num"
                      defaultValue={String(m.sort)}
                      onBlur={(e) => {
                        const v = Number((e.target as HTMLInputElement).value);
                        if (Number.isFinite(v) && v !== m.sort) void save(m, { sort: v });
                      }}
                    />
                  </td>
                  <td class="mt-act">
                    <Link to={`/file/m/${m.id}`} class="iconbtn" aria-label={`פתיחת ${m.title}`}>
                      <Icon name="eye" />
                    </Link>
                    <button class="iconbtn" aria-label={`מחיקת ${m.title}`} onClick={() => setDel(m)}>
                      <Icon name="trash" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmSheet
        open={!!del}
        title="למחוק את החומר?"
        text={`"${del?.title}" יימחק מהאתר, כולל הקובץ עצמו.`}
        confirm="מחיקה"
        onClose={() => setDel(null)}
        onConfirm={async () => {
          try {
            await api.admin.deleteMaterial(del!.id, del!.storage_path);
            toast('החומר נמחק.', 'ok');
            reload();
          } catch (e) {
            toast(errText(e, ERROR_TEXT), 'error');
          }
        }}
      />
      <LinkSheet open={link} onClose={() => setLink(false)} onSaved={reload} nextSort={(data || []).reduce((m, x) => Math.max(m, x.sort || 0), 0) + 1} />
    </section>
  );
}

function LinkSheet({ open, onClose, onSaved, nextSort }: { open: boolean; onClose: () => void; onSaved: () => void; nextSort: number }) {
  const [f, setF] = useState({ course: '', category: 'other' as MaterialCategory, title: '', url: '' });
  const ok = f.course && f.title.trim().length > 1 && /^https:\/\/\S+$/.test(f.url.trim());
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="הוספת קישור חיצוני"
      footer={
        <>
          <button
            class="btn btn-primary"
            disabled={!ok}
            onClick={async () => {
              try {
                await api.admin.insertMaterial({ course_slug: f.course, unit_id: null, category: f.category, title: f.title.trim(), storage_path: null, external_url: f.url.trim(), mime: null, size_bytes: null, orig_path: null, sort: nextSort });
                toast('הקישור נוסף.', 'ok');
                setF({ course: '', category: 'other', title: '', url: '' });
                onSaved();
                onClose();
              } catch (e) {
                toast(errText(e, ERROR_TEXT), 'error');
              }
            }}
          >
            הוספת הקישור
          </button>
          <button class="btn btn-quiet" onClick={onClose}>
            ביטול
          </button>
        </>
      }
    >
      <div class="form">
        <label class="field">
          <span>קורס</span>
          <select value={f.course} onChange={(e) => setF({ ...f, course: (e.target as HTMLSelectElement).value })}>
            <option value="">בחירת קורס</option>
            {courses.value.map((c) => (
              <option value={c.slug}>{c.title}</option>
            ))}
          </select>
        </label>
        <label class="field">
          <span>קטגוריה</span>
          <select value={f.category} onChange={(e) => setF({ ...f, category: (e.target as HTMLSelectElement).value as MaterialCategory })}>
            {CATEGORY_ORDER.map((c) => (
              <option value={c}>{CATEGORY_LABEL[c]}</option>
            ))}
          </select>
        </label>
        <label class="field">
          <span>כותרת</span>
          <input value={f.title} maxLength={120} onInput={(e) => setF({ ...f, title: (e.target as HTMLInputElement).value })} />
        </label>
        <label class="field">
          <span>כתובת</span>
          <input type="url" dir="ltr" inputMode="url" placeholder="https://" value={f.url} onInput={(e) => setF({ ...f, url: (e.target as HTMLInputElement).value })} />
          <small>רק כתובות שמתחילות ב-https</small>
        </label>
      </div>
    </Sheet>
  );
}

// ---------------- backup

const BACKUP_LABEL: Record<BackupTable, string> = {
  courses: 'קורסים',
  units: 'יחידות',
  lessons: 'שיעורים, כולל טיוטות',
  materials: 'רשימת החומרים',
  recordings: 'קישורים להקלטות',
  contacts: 'פרטי קשר',
  exam_events: 'מועדי מבחנים ותגבורים',
  announcements: 'הודעות',
  lesson_changelog: 'תיקונים בשיעורים',
  summaries: 'רשימת הסיכומים, בלי שמות המעלים',
};

/** One JSON file with the content rows. Nothing is downloaded unless every table was read. */
function Backup() {
  const [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState<Partial<Record<BackupTable, number>>>({});
  const [done, setDone] = useState<BackupTable[]>([]);
  const [failed, setFailed] = useState<{ table: BackupTable; text: string } | null>(null);
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);

  async function run() {
    setBusy(true);
    setFailed(null);
    setFile(null);
    setCounts({});
    setDone([]);
    const tables: Record<string, unknown[]> = {};
    for (const t of BACKUP_TABLES) {
      try {
        tables[t] = backupRows(t, await api.admin.readTable(t, (n) => setCounts((c) => ({ ...c, [t]: n }))));
        setDone((d) => [...d, t]);
      } catch (e) {
        setFailed({ table: t, text: errText(e, ERROR_TEXT) });
        setBusy(false);
        return;
      }
    }
    const blob = new Blob([buildBackup(tables, new Date())], { type: 'application/json' });
    const name = backupName(todayIL());
    downloadBlob(blob, name);
    setFile({ name, size: blob.size });
    setBusy(false);
  }
  const started = busy || failed || file;

  return (
    <div class="adm-form">
      <h2 class="h-sec">גיבוי של תוכן האתר</h2>
      <p>קובץ JSON אחד עם כל מה שכתוב באתר: קורסים, יחידות, שיעורים, רשימות של חומרים, הקלטות, מועדים, הודעות, תיקונים וסיכומים.</p>
      <p class="note note-warn">
        <Icon name="alert" size={18} />
        <span>
          <strong>הקבצים עצמם לא נכללים.</strong> מצגות, מבחנים וסיכומים שהועלו מופיעים בגיבוי רק כשורה עם שם ונתיב. כדי לשמור אותם צריך להוריד אותם בנפרד.
        </span>
      </p>
      <p class="muted">גם פרטים של חברים, כתובות מייל, מעקב אישי ותוצאות תרגול לא נכללים. הקובץ מכיל את תוכן השיעורים, ולכן אל תפרסמו אותו.</p>
      <button class="btn btn-primary" onClick={run} disabled={busy}>
        <Icon name="download" size={18} /> {busy ? 'מכין את הגיבוי…' : file ? 'הורדת גיבוי נוסף' : 'הורדת גיבוי'}
      </button>
      {started && (
        <ul class="backup-list" aria-label="מה נכנס לגיבוי">
          {BACKUP_TABLES.map((t) => {
            const ok = done.includes(t);
            const bad = failed?.table === t;
            return (
              <li class={ok ? 'is-ok' : bad ? 'is-bad' : ''}>
                <Icon name={ok ? 'check' : bad ? 'x' : 'more'} size={18} />
                <span>{BACKUP_LABEL[t]}</span>
                {counts[t] != null && <L>{counts[t]}</L>}
              </li>
            );
          })}
        </ul>
      )}
      <div role="status">
        {busy && (
          <p class="muted">
            {done.length} מתוך {BACKUP_TABLES.length}
          </p>
        )}
        {file && (
          <p class="note">
            <Icon name="check" size={18} />
            <span>
              הגיבוי מוכן: <L>{file.name}</L> (<L>{formatBytes(file.size)}</L>). הוא נשמר בתיקיית ההורדות.
            </span>
          </p>
        )}
      </div>
      {failed && <ErrorBox text={`הגיבוי נעצר ב"${BACKUP_LABEL[failed.table]}" ולא ירד קובץ. ${failed.text}`} onRetry={run} />}
    </div>
  );
}
