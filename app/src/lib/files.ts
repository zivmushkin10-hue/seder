import type { MaterialCategory } from '../types';

/** Storage keys must be ASCII. Keeps the extension, replaces everything else. */
export function safeName(name: string): string {
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) : '';
  const stem = (dot > 0 ? name.slice(0, dot) : name)
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 60);
  return (stem || 'file') + (ext ? '.' + ext : '');
}

export function stripExt(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}
export function extOf(name: string | null | undefined): string {
  if (!name) return '';
  const clean = name.split('?')[0];
  const dot = clean.lastIndexOf('.');
  return dot >= 0 ? clean.slice(dot + 1).toLowerCase() : '';
}

export function formatBytes(n: number | null | undefined): string {
  if (n == null) return '';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
  return (n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0) + ' MB';
}

/** Short label for a file type badge. */
export function typeLabel(mime: string | null | undefined, path?: string | null): string {
  const ext = extOf(path);
  if (mime === 'application/pdf' || ext === 'pdf') return 'PDF';
  if (/presentation|powerpoint/.test(mime || '') || ext === 'pptx' || ext === 'ppt') return 'PPT';
  if (/wordprocessing|msword/.test(mime || '') || ext === 'docx' || ext === 'doc') return 'DOC';
  if (/spreadsheet|excel/.test(mime || '') || ext === 'xlsx' || ext === 'xls') return 'XLS';
  if ((mime || '').startsWith('image/')) return 'תמונה';
  if ((mime || '').startsWith('audio/')) return 'שמע';
  if ((mime || '').startsWith('video/')) return 'וידאו';
  return ext ? ext.toUpperCase().slice(0, 4) : 'קובץ';
}
export const isPdf = (mime: string | null | undefined, path?: string | null) =>
  mime === 'application/pdf' || extOf(path) === 'pdf';
export const isImage = (mime: string | null | undefined, path?: string | null) =>
  (mime || '').startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(extOf(path));

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ppt: 'application/vnd.ms-powerpoint',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  txt: 'text/plain',
};
export const mimeFor = (file: { name: string; type: string }) => file.type || MIME_BY_EXT[extOf(file.name)] || 'application/octet-stream';

// ---- guesses for the admin bulk uploader

const FOLDER_TO_COURSE: [RegExp, string][] = [
  [/מתמטיקה/, 'math'],
  [/מיקרו/, 'micro'],
  [/הסתברות|סטטיסטיקה/, 'stat'],
  [/פילוסופיה/, 'phil'],
  [/אתיקה/, 'ethics'],
  [/יחסים בינלאומיים|יחב.?ל/, 'ir'],
];

/** Course from the path, top-level folder first (the semester folder itself is skipped naturally). */
export function guessCourse(relPath: string): string | null {
  const parts = relPath.split('/').filter(Boolean);
  for (const part of parts.slice(0, -1)) {
    for (const [re, slug] of FOLDER_TO_COURSE) if (re.test(part)) return slug;
  }
  const file = parts[parts.length - 1] || '';
  for (const [re, slug] of FOLDER_TO_COURSE) if (re.test(file)) return slug;
  return null;
}

/** Category from the file name first, then from its folders (nearest first). Order of tests matters. */
export function guessCategory(relPath: string): MaterialCategory {
  const parts = relPath.split('/').filter(Boolean);
  const file = parts[parts.length - 1] || '';
  const test = (s: string): MaterialCategory | null => {
    if (/פתרו[ןנ]|פתור|solution/i.test(s)) return 'solution';
    if (/סילבוס|syllabus/i.test(s)) return 'syllabus';
    if (/דף סיכום|דפי סיכום|נוסחאות|נוסחאון|formula/i.test(s)) return 'formula';
    if (/מבח[ןנ]|בחינ|מועד [אב]|exam/i.test(s)) return 'past_exam';
    if (/מצגת|מצגות|\.pptx?$|slides?/i.test(s)) return 'slides';
    if (/תרגול|תרגיל|עבודות? בית|עבודה \d|exercise/i.test(s)) return 'exercise';
    if (/טקסט|מאמר|קריאה|reading/i.test(s)) return 'text';
    return null;
  };
  const fromFile = test(file);
  if (fromFile) return fromFile;
  for (let i = parts.length - 2; i >= 0; i--) {
    const c = test(parts[i]);
    if (c) return c;
  }
  return 'other';
}

/** Only http(s) links may be rendered as hrefs. */
export const safeUrl = (u: string | null | undefined): string | null => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : null);
