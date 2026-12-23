import { api } from '../api';
import { ERROR_TEXT } from '../copy';
import { extOf, formatBytes, isImage, isPdf, safeUrl, typeLabel } from '../lib/files';
import { useLoad } from '../lib/hooks';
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
      return { title: m.title, url: await api.signedUrl('materials', m.storage_path), mime: m.mime, path: m.storage_path, size: m.size_bytes, back: `/c/${m.course_slug}?tab=materials` };
    }
    const s = (await api.listSummaries(null, null)).find((x) => x.id === id);
    if (!s) return null;
    return { title: s.title, url: await api.signedUrl('summaries', s.storage_path), mime: s.mime, path: s.storage_path, size: s.size_bytes, back: '/summaries' };
  }, [kind, id]);

  const f = data;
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
          <a class="iconbtn" href={downloadHref(f.url, name)} download={name} aria-label="הורדת הקובץ">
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
            <a href={f.url} target="_blank" rel="noopener noreferrer" class="more">
              פתיחה בלשונית חדשה
            </a>
          </p>
          {pdf ? (
            <object class="viewer-frame" data={f.url} type="application/pdf" aria-label={f.title}>
              <FallbackDownload url={downloadHref(f.url, name)} name={name} text="הדפדפן הזה לא מציג PDF בתוך האתר." />
            </object>
          ) : img ? (
            <img class="viewer-img" src={f.url} alt={f.title} />
          ) : f.mime === 'external' ? (
            <FallbackDownload url={f.url} name="" text="זה קישור לאתר אחר." external />
          ) : (
            <FallbackDownload url={downloadHref(f.url, name)} name={name} text="אי אפשר להציג קובץ מהסוג הזה בתוך האתר. הורידו אותו ופתחו במכשיר." />
          )}
          {pdf && <p class="fine">באייפון ייתכן שיוצג רק העמוד הראשון. במקרה כזה פתחו את הקובץ בלשונית חדשה.</p>}
        </div>
      )}
    </Page>
  );
}

function FallbackDownload({ url, name, text, external }: { url: string; name: string; text: string; external?: boolean }) {
  return (
    <div class="empty">
      <Icon name={external ? 'external' : 'file'} size={28} />
      <p class="empty-title">{text}</p>
      {external ? (
        <a class="btn btn-primary" href={url} target="_blank" rel="noopener noreferrer">
          פתיחת הקישור
        </a>
      ) : (
        <a class="btn btn-primary" href={url} download={name}>
          <Icon name="download" size={18} /> הורדה
        </a>
      )}
    </div>
  );
}
