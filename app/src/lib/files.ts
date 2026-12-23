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
  webp: 'image/webp',
  gif: 'image/gif',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  txt: 'text/plain',
};
/** The extension comes first: phones report types such as image/jpg or application/x-pdf, which the storage refuses. */
export const mimeFor = (file: { name: string; type: string }) => MIME_BY_EXT[extOf(file.name)] || file.type || 'application/octet-stream';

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

// Whole Hebrew words: "מלא" must not match inside another word, and \b does not work on Hebrew
// letters. `word` also accepts one-letter prefixes (ה, ב, ל, ו, מ, ש, כ); `exact` does not.
const exact = (alt: string) => `(?<![א-ת])(?:${alt})(?![א-ת])`;
const word = (alt: string) => `(?<![א-ת])[הבלומשכ]{0,2}(?:${alt})(?![א-ת])`;

const SYLLABUS = /סילבוס|syllabus/i;
const FORMULA = new RegExp(`דף סיכום|דפי סיכום|נוסחאות|נוסחאון|formula|${word('חוקי')}`, 'i');
/** "מרווח" marks a worksheet with space left for writing: an exercise, even when its name says "פתרון". */
const SPACED = /מרווח/;
const SOLUTION = new RegExp(`פתרו[ןנ]|פתור|solution|${word('מלא|מלאה|מלאים|מלאות')}`, 'i');
const PAST_EXAM = new RegExp(`מבח[ןנ]|בחינה|בחינות|exam|${word('מועד')}`, 'i');
const SLIDES = /מצגת|מצגות|שקפים|שקף|\.(?:pptx?|key|odp)$|slides?/i;
const EXERCISE = /תרגול|תרגיל|עבוד(?:ות|ת) בית|שיעורי בית|חוברת|exercise|homework/i;
// thinkers of the philosophy and ethics courses; "יום" (Hume) is also the word "day", so day names are excluded
const THINKERS = 'דקארט|שפינוזה|לייבניץ|קאנט|אריסטו|אנוך|אנסלם|מיל|יום(?! (?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת|עיון|פתוח|אחד|[א-ו])(?![א-ת]))';
const TEXT = new RegExp(`טקסט|מאמר|קריאה|reading|${exact(THINKERS)}`, 'i');

/** Tested in this order on one path segment (a file name or a folder name). First match wins. */
const SEGMENT_RULES: [MaterialCategory, RegExp][] = [
  ['solution', SOLUTION],
  ['syllabus', SYLLABUS],
  ['formula', FORMULA],
  ['past_exam', PAST_EXAM],
  ['slides', SLIDES],
  ['exercise', EXERCISE],
  ['text', TEXT],
];

/**
 * Category of an uploaded file, guessed from its path. Pure; see scripts/unit.test.mjs.
 * 1. The file name says what the file is when it names a syllabus or a formula sheet.
 * 2. "מרווח" anywhere in the path: a worksheet to fill in (exercise).
 * 3. "מלא" / "פתרון" anywhere in the path: the solved version (solution), even when the file is called "תרגול".
 * 4. Otherwise the file name, then its folders from the nearest outwards, against SEGMENT_RULES.
 */
export function guessCategory(relPath: string): MaterialCategory {
  const parts = relPath.split('/').filter(Boolean);
  const file = parts[parts.length - 1] || '';
  if (SYLLABUS.test(file)) return 'syllabus';
  if (FORMULA.test(file)) return 'formula';
  if (parts.some((p) => SPACED.test(p))) return 'exercise';
  if (parts.some((p) => SOLUTION.test(p))) return 'solution';
  for (let i = parts.length - 1; i >= 0; i--) {
    for (const [category, re] of SEGMENT_RULES) if (re.test(parts[i])) return category;
  }
  return 'other';
}

/** Only http(s) links may be rendered as hrefs. */
export const safeUrl = (u: string | null | undefined): string | null => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : null);
