// Photos -> one PDF. Each photo is scaled so its long edge is at most 1600px and re-encoded
// as JPEG (quality 0.7) before it is embedded. pdf-lib is loaded only when this runs.
import { ApiError } from '../types';

const LONG_EDGE = 1600;
const QUALITY = 0.7;

async function toJpeg(file: File): Promise<{ bytes: Uint8Array; w: number; h: number }> {
  let src: ImageBitmap | HTMLImageElement;
  let url = '';
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    src = await new Promise<HTMLImageElement>((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => rej(new ApiError('bad_type'));
      img.src = url = URL.createObjectURL(file);
    });
  }
  const scale = Math.min(1, LONG_EDGE / Math.max(src.width, src.height));
  const w = Math.max(1, Math.round(src.width * scale));
  const h = Math.max(1, Math.round(src.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src, 0, 0, w, h);
  if ('close' in src) src.close();
  if (url) URL.revokeObjectURL(url);
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', QUALITY));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w, h };
}

export async function imagesToPdf(files: File[], name: string, onStep?: (done: number, total: number) => void): Promise<File> {
  // not kept for offline use, so after a new version was published the old address may be gone
  const { PDFDocument } = await import('pdf-lib').catch(() => {
    throw new ApiError(navigator.onLine ? 'old_version' : 'network');
  });
  const pdf = await PDFDocument.create();
  let i = 0;
  for (const f of files) {
    const { bytes, w, h } = await toJpeg(f);
    const img = await pdf.embedJpg(bytes);
    // 150 dpi equivalent: a 1600px long edge becomes roughly an A4 page
    const pw = (w * 72) / 150;
    const ph = (h * 72) / 150;
    pdf.addPage([pw, ph]).drawImage(img, { x: 0, y: 0, width: pw, height: ph });
    onStep?.(++i, files.length);
  }
  const out = await pdf.save();
  return new File([out as BlobPart], name.replace(/\.pdf$/i, '') + '.pdf', { type: 'application/pdf' });
}
