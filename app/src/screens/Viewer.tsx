import { useEffect, useState } from 'preact/hooks';
import { api, type Bucket } from '../api';
import { SIGNED_URL_SECONDS } from '../config';
import { ERROR_TEXT } from '../copy';
import { extOf, formatBytes, isImage, isPdf, safeUrl, typeLabel } from '../lib/files';
import { useLoad } from '../lib/hooks';
import { isIOS } from '../lib/install';
import { Empty, ErrorBox, L, Link, Loading } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Page } from '../ui/Shell';

interface FileInfo {
  title: string;
  url: string;
  mime: string | null;
  path: string;
  size: number | null;
  back: string;
  bucket?: Bucket;
}

/**
 * A signed address stops working after an hour. While the file stays on the screen its links get a new one in
 * time; the frame keeps the address it was opened with, so the reader does not lose the page.
 */
function useLiveUrl(f: FileInfo | null | undefined): string {
  const [fresh, setFresh] = useState<{ of: string; url: string } | null>(null);
  useEffect(() => {
    if (!f?.bucket) return;
    let at = Date.now();
    let busy = false;
    let live = true;
    const renew = async () => {
      if (busy || document.hidden || Date.now() - at < SIGNED_URL_SECONDS * 750) return;
      busy = true;
      try {
        const url = await api.signedUrl(f.bucket!, f.path);
        at = Date.now();
        if (live) setFresh({ of: f.url, url });
      } catch {
        /* tried again soon */
      }
      busy = false;
    };
    const t = setInterval(renew, 30_000);
    document.addEventListener('visibilitychange', renew);
    return () => {
      live = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', renew);
    };
  }, [f]);
  return f ? (fresh?.of === f.url ? fresh.url : f.url) : '';
}

/** Signed URLs can force a download with ?download=<name>; blob URLs (mock) use the attribute. */
function downloadHref(url: string, name: string) {
  return url.startsWith('blob:') ? url : url + (url.includes('?') ? '&' : '?') + 'download=' + encodeURIComponent(name);
}

/** In-app file viewer with its own back bar. kind 'm' = materials row, 's' = summary. */
export function Viewer({ kind, id }: { kind: string; id: string }) {
  const { data, error, loading, reload } = useLoad<FileInfo | null>(async () => {
    if (kind === 'm') {
      const m = await api.getMaterial(id);
      if (!m) return null;
      if (!m.storage_path) return safeUrl(m.external_url) ? { title: m.title, url: safeUrl(m.external_url)!, mime: 'external', path: '', size: null, back: `/c/${m.course_slug}?tab=materials` } : null;
      return { title: m.title, url: await api.signedUrl('materials', m.storage_path), mime: m.mime, path: m.storage_path, size: m.size_bytes, back: `/c/${m.course_slug}?tab=materials`, bucket: 'materials' };
    }
    const s = (await api.listSummaries(null, null)).find((x) => x.id === id);
    if (!s) return null;
    return { title: s.title, url: await api.signedUrl('summaries', s.storage_path), mime: s.mime, path: s.storage_path, size: s.size_bytes, back: '/summaries', bucket: 'summaries' };
  }, [kind, id]);

  const f = data;
  const url = useLiveUrl(f);
  const name = f ? f.title.replace(/[\\/:*?"<>|]/g, ' ').trim() + (extOf(f.path) ? '.' + extOf(f.path) : '') : '';
  const pdf = f && isPdf(f.mime, f.path);
  const img = f && isImage(f.mime, f.path);

  return (
    <Page
      title={f?.title || 'קובץ'}
      back={f?.back || (kind === 's' ? '/summaries' : '/courses')}
      inner
      wide
      actions={
        f && f.mime !== 'external' ? (
          <a class="iconbtn" href={downloadHref(url, name)} download={name} aria-label="הורדת הקובץ">
            <Icon name="download" />
          </a>
        ) : undefined
      }
    >
      {loading && !data && <Loading label="פותח את הקובץ…" />}
      {error && <ErrorBox text={ERROR_TEXT[error as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={reload} />}
      {!loading && !error && !f && <Empty icon="file" title="הקובץ לא נמצא" action={<Link to={kind === 's' ? '/summaries' : '/'} class="btn">{kind === 's' ? 'לסיכומים' : 'למפה'}</Link>}>ייתכן שהוא הוסר.</Empty>}
      {f && (
        <div class="viewer">
          <p class="viewer-meta">
            <span class="file-type">{f.mime === 'external' ? 'קישור' : typeLabel(f.mime, f.path)}</span>
            {f.size ? <L>{formatBytes(f.size)}</L> : null}
            <a href={url} target="_blank" rel="noopener noreferrer" class="more">
              פתיחה בלשונית חדשה
            </a>
          </p>
          {pdf && isIOS ? (
            // a frame on iPhone and iPad shows only the first page, so the file opens in the system's own viewer
            <FallbackDownload url={url} name="" text="באייפון ובאייפד הקובץ נפתח בחלון נפרד, עם כל העמודים." action="פתיחת הקובץ" external />
          ) : pdf ? (
            <object class="viewer-frame" data={f.url} type="application/pdf" aria-label={f.title}>
              <FallbackDownload url={downloadHref(url, name)} name={name} text="הדפדפן הזה לא מציג PDF בתוך האתר." />
            </object>
          ) : img ? (
            <img class="viewer-img" src={f.url} alt={f.title} />
          ) : f.mime === 'external' ? (
            <FallbackDownload url={f.url} name="" text="זה קישור לאתר אחר." external />
          ) : (
            <FallbackDownload url={downloadHref(url, name)} name={name} text="אי אפשר להציג קובץ מהסוג הזה בתוך האתר. הורידו אותו ופתחו במכשיר." />
          )}
        </div>
      )}
    </Page>
  );
}

function FallbackDownload({ url, name, text, external, action = 'פתיחת הקישור' }: { url: string; name: string; text: string; external?: boolean; action?: string }) {
  return (
    <div class="empty">
      <Icon name={external ? 'external' : 'file'} size={28} />
      <p class="empty-title">{text}</p>
      {external ? (
        <a class="btn btn-primary" href={url} target="_blank" rel="noopener noreferrer">
          {action}
        </a>
      ) : (
        <a class="btn btn-primary" href={url} download={name}>
          <Icon name="download" size={18} /> הורדה
        </a>
      )}
    </div>
  );
}
