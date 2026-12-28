// In-memory mock (VITE_MOCK=1). State lives for the page lifetime; the "session" is kept in
// localStorage so reloads and screenshots stay signed in.
// Test hooks: any password signs in; class code "FULL" / "BAD" / "SLOW" produce join errors;
// localStorage['seder.mock.role'] = 'student' hides the admin area; ['seder.mock.new'] = '1' is a member who did nothing yet.
// A lesson file can be shown without being part of the build: see devLessons() below.
import { ApiError, type Lesson, type Material, type Member, type SearchRow, type Session, type SummaryListItem, type Unit } from '../types';
import * as fx from './fixtures';
import type { Api } from './types';
import { norm, queryWords } from '../lib/text';

const KEY = 'seder.mock.session';
const wait = (ms = 180) => new Promise((r) => setTimeout(r, ms));
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

const isNew = localStorage.getItem('seder.mock.new') === '1';
const db = {
  progress: isNew ? [] : clone(fx.progress),
  positions: isNew ? [] : clone(fx.readingPositions),
  practice: isNew ? [] : clone(fx.practiceResults),
  summaries: clone(fx.summaries),
  summaryReports: clone(fx.summaryReports),
  materials: clone(fx.materials),
  members: clone(fx.members),
  announcements: clone(fx.announcements),
  errorReports: clone(fx.errorReports),
  myReports: new Set<string>(),
};
const listeners = new Set<(s: Session | null) => void>();

function session(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
}
function setSession(s: Session | null) {
  if (s) localStorage.setItem(KEY, JSON.stringify(s));
  else localStorage.removeItem(KEY);
  listeners.forEach((l) => l(s));
}
function me(): Member {
  const m = db.members[0];
  const role = localStorage.getItem('seder.mock.role');
  return { ...m, role: role === 'student' ? 'student' : 'admin' };
}
async function net() {
  await wait();
  if (!navigator.onLine) throw new ApiError('network');
}

/**
 * Lessons handed to the mock at run time, never bundled: a test script (scripts/lesson-shots.mjs)
 * or the dev server (VITE_DEV_LESSON_PATH, see vite.config.ts) sets window.__SEDER_DEV_LESSONS__
 * before the app starts. Each entry is a lesson file: { unit_id, meta, blocks, status?, ... }.
 * They replace the sample lesson of the same unit.
 */
function devLessons(): Lesson[] {
  const raw = (globalThis as { __SEDER_DEV_LESSONS__?: unknown }).__SEDER_DEV_LESSONS__;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((l): l is Partial<Lesson> & { unit_id: string } => !!l && typeof l === 'object' && typeof (l as Lesson).unit_id === 'string')
    .map((l) => ({ status: 'draft', version: 1, updated_at: new Date().toISOString(), meta: null, ...l, blocks: Array.isArray(l.blocks) ? l.blocks : [], published: true }));
}
function allLessons(): Lesson[] {
  const dev = devLessons();
  return [...fx.lessons.filter((l) => !dev.some((d) => d.unit_id === l.unit_id)), ...dev];
}
/** Units, with the title of a run-time lesson taken from its meta (and the unit added when the samples lack it). */
function allUnits(): Unit[] {
  const units = clone(fx.units);
  for (const l of devLessons()) {
    const title = typeof l.meta?.title === 'string' ? l.meta.title : null;
    const u = units.find((x) => x.id === l.unit_id);
    if (u) u.title = title || u.title;
    else {
      const course = typeof l.meta?.course === 'string' ? l.meta.course : l.unit_id.split('-')[0];
      const n = Number(l.unit_id.split('-')[1]) || 99;
      units.push({ id: l.unit_id, course_slug: course, n, title: title || l.unit_id, kind: 'content', state: 'ready', need_to_know: null, sort: n });
    }
  }
  return units;
}

/** A rough stand-in for rpc search_site, with the same kind of rough excerpts: lower-cased, cut anywhere, `["alias"]` left in. */
function searchRows(query: string): SearchRow[] {
  const words = queryWords(query);
  if (query.trim().length < 2 || !words.length) return [];
  const rows: SearchRow[] = [];
  const has = (s: string) => words.every((w) => norm(s).includes(w));
  const cut = (s: string) => {
    const low = s.toLowerCase();
    const at = Math.max(0, norm(low).indexOf(words[0]));
    return low.slice(Math.max(0, at - 71), at + 90);
  };
  const add = (r: Partial<SearchRow>) => rows.push({ kind: 'text', course_slug: null, unit_id: null, block_id: null, ref_id: null, title: null, snippet: null, score: 0, ...r });
  for (const u of allUnits()) if (has(u.title)) add({ kind: 'unit', course_slug: u.course_slug, unit_id: u.id, title: u.title, score: 8 });
  for (const l of allLessons()) {
    const course_slug = allUnits().find((u) => u.id === l.unit_id)?.course_slug || null;
    const at = { course_slug, unit_id: l.unit_id };
    for (const b of l.blocks) {
      const where = { ...at, block_id: b.id };
      const term = (t: string, def: string, aliases?: string[] | null) => {
        const text = `${JSON.stringify(aliases || [])} ${def}`;
        if (has(`${t} ${text}`)) add({ ...where, kind: 'term', title: t, snippet: cut(text), score: norm(t) === norm(query) ? 20 : 10 });
      };
      if (b.type === 'definition') term(b.term, b.text, b.aliases);
      else if (b.type === 'concepts') b.rows.forEach((r) => term(r.term, r.def, r.aliases));
      else if (b.type === 'section' && has(`${b.title} ${b.body_md}`)) add({ ...where, title: b.title, snippet: cut(b.body_md), score: 5 });
      else if ((b.type === 'key_point' || b.type === 'callout') && has(b.text)) add({ ...where, title: null, snippet: cut(b.text), score: 4 });
      else if ((b.type === 'mcq' || b.type === 'past_exam' || b.type === 'written') && has(b.stem)) add({ ...where, kind: 'question', title: null, snippet: cut(b.stem + ' ' + ('options' in b ? JSON.stringify(b.options) : '')), score: 3 });
    }
  }
  for (const m of db.materials) if (has(m.title)) add({ kind: 'file', course_slug: m.course_slug, unit_id: m.unit_id, ref_id: m.id, title: m.title, score: 2 });
  return rows.sort((a, b) => b.score - a.score).slice(0, 60);
}

function samplePdf(title: string): Blob {
  // A minimal one-page PDF so the in-app viewer has something real to show.
  const text = `Sample file (mock): ${title.replace(/[^\x20-\x7e]/g, '').trim() || 'document'}`;
  const stream = `BT /F1 18 Tf 60 760 Td (${text.replace(/[()\\]/g, '')}) Tj ET`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export const mockApi: Api = {
  async getSession() {
    return session();
  },
  onAuthChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  async signIn(email, password) {
    await net();
    if (password === 'wrongwrong') throw new ApiError('bad_login');
    setSession({ userId: 'me', email });
  },
  async join(input) {
    await net();
    const code = input.code.trim().toUpperCase();
    if (code === 'BAD') throw new ApiError('bad_code');
    if (code === 'FULL') throw new ApiError('full');
    if (code === 'SLOW') throw new ApiError('throttled');
    if (input.email.startsWith('exists')) throw new ApiError('exists');
    if (input.password.length < 8) throw new ApiError('weak_password');
    db.members[0].display_name = input.display_name;
  },
  async signOut() {
    setSession(null);
  },

  async changeMyPassword(newPassword) {
    await net();
    if (newPassword.length < 8) throw new ApiError('weak_password');
  },

  async getMyMember() {
    await net();
    return clone(me());
  },
  async updateMyDisplayName(name) {
    await net();
    db.members[0].display_name = name;
  },

  async listCourses() {
    await net();
    return clone(fx.courses);
  },
  async listUnits() {
    await net();
    return allUnits();
  },
  async listLessonIndex() {
    await net();
    return allLessons().map(({ unit_id, status, published, version, updated_at, published_at, meta }) => ({ unit_id, status, published, version, updated_at, published_at, est_minutes: meta?.est_minutes }));
  },
  async getLesson(unitId) {
    await net();
    return clone(allLessons().find((l) => l.unit_id === unitId) || null);
  },
  async listLessons(unitIds) {
    await net();
    return clone(allLessons().filter((l) => unitIds.includes(l.unit_id)));
  },
  async listChangelog(unitId) {
    await net();
    return clone(fx.changelog.filter((c) => c.unit_id === unitId));
  },
  async listRecentChangelog(since) {
    await net();
    return clone(fx.changelog.filter((c) => c.created_at >= since)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  // test hooks: a query with "תקלה" fails, one with "איטי" takes three seconds, and a query of two or
  // three letters answers later than a longer one (so a late answer can be seen to be ignored)
  async search(query) {
    await wait(/איטי/.test(query) ? 3000 : query.trim().length < 4 ? 900 : 220);
    if (!navigator.onLine || /תקלה/.test(query)) throw new ApiError('network');
    return searchRows(query);
  },
  async listMaterials(courseSlug) {
    await net();
    return clone(db.materials.filter((m) => !courseSlug || m.course_slug === courseSlug));
  },
  async getMaterial(id) {
    await net();
    return clone(db.materials.find((m) => m.id === id) || null);
  },
  async listRecordings(courseSlug) {
    await net();
    return clone(fx.recordings.filter((r) => r.course_slug === courseSlug)).sort((a, b) => String(a.rec_date || '9').localeCompare(String(b.rec_date || '9')));
  },
  async listContacts() {
    await net();
    return clone(fx.contacts);
  },
  async listExamEvents() {
    await net();
    return clone(fx.examEvents);
  },
  async listAnnouncements() {
    await net();
    return clone(db.announcements);
  },
  async signedUrl(_bucket, path) {
    await net();
    return URL.createObjectURL(samplePdf(path));
  },

  async listProgress() {
    await net();
    return clone(db.progress);
  },
  async setProgress(unitId, status) {
    await net();
    db.progress = db.progress.filter((p) => p.unit_id !== unitId);
    db.progress.push({ unit_id: unitId, status, updated_at: new Date().toISOString() });
  },
  async listReadingPositions() {
    await net();
    return clone(db.positions);
  },
  async setReadingPosition(unitId, blockId) {
    await net();
    db.positions = db.positions.filter((p) => p.unit_id !== unitId);
    db.positions.push({ unit_id: unitId, block_id: blockId, updated_at: new Date().toISOString() });
  },
  async listPracticeResults() {
    await net();
    return clone(db.practice);
  },
  async savePracticeResults(rows) {
    await net();
    db.practice = db.practice.filter((p) => !rows.some((r) => r.qid === p.qid));
    db.practice.push(...rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
  },

  async listSummaries(courseSlug, unitId) {
    await net();
    return clone(
      db.summaries
        .filter((s) => (!s.hidden || s.is_mine || me().role === 'admin') && (!courseSlug || s.course_slug === courseSlug) && (!unitId || s.unit_id === unitId))
        .map(({ show_name: _s, allow_lesson_use: _a, ...rest }): SummaryListItem => rest),
    );
  },
  async uploadSummary(input, file) {
    await wait(700);
    if (!navigator.onLine) throw new ApiError('network');
    db.summaries.unshift({
      id: 's-' + Math.random().toString(36).slice(2, 8),
      ...input,
      storage_path: `${input.course_slug}/${crypto.randomUUID()}-file.pdf`,
      mime: file.type,
      size_bytes: file.size,
      created_at: new Date().toISOString(),
      uploader_name: input.show_name ? me().display_name : null,
      is_mine: true,
      helpful_count: 0,
      i_marked: false,
      hidden: false,
    });
  },
  async getMySummarySettings(id) {
    await net();
    const s = db.summaries.find((x) => x.id === id);
    return s ? { show_name: s.show_name ?? !!s.uploader_name, allow_lesson_use: s.allow_lesson_use ?? false } : null;
  },
  async updateSummary(id, patch) {
    await net();
    const s = db.summaries.find((x) => x.id === id);
    if (s) Object.assign(s, patch, patch.show_name === undefined ? {} : { uploader_name: patch.show_name ? me().display_name : null });
  },
  async deleteSummary(id) {
    await net();
    db.summaries = db.summaries.filter((s) => s.id !== id);
  },
  async setHelpful(summaryId, on) {
    await net();
    const s = db.summaries.find((x) => x.id === summaryId);
    if (s && s.i_marked !== on) {
      s.i_marked = on;
      s.helpful_count += on ? 1 : -1;
    }
  },
  async reportSummary(summaryId, reason) {
    await net();
    if (db.myReports.has(summaryId)) throw new ApiError('duplicate');
    db.myReports.add(summaryId);
    db.summaryReports.unshift({ id: Date.now(), summary_id: summaryId, reason, created_at: new Date().toISOString() });
  },

  async createErrorReport(input) {
    await net();
    db.errorReports.unshift({ ...input, id: Date.now(), reporter: 'me', status: 'received', reply: null, created_at: new Date().toISOString() });
  },
  async listMyErrorReports() {
    await net();
    return clone(db.errorReports.filter((r) => r.reporter === 'me'));
  },

  admin: {
    async listErrorReports() {
      await net();
      return clone(db.errorReports);
    },
    async updateErrorReport(id, patch) {
      await net();
      const r = db.errorReports.find((x) => x.id === id);
      if (r) Object.assign(r, patch);
    },
    async listSummaries() {
      await net();
      return db.summaries.map(({ id, course_slug, unit_id, kind, title, storage_path, mime, size_bytes, hidden, created_at }) => ({ id, course_slug, unit_id, kind, title, storage_path, mime, size_bytes, hidden, created_at }));
    },
    async listSummaryReports() {
      await net();
      return clone(db.summaryReports);
    },
    async setSummaryHidden(id, hidden) {
      await net();
      const s = db.summaries.find((x) => x.id === id);
      if (s) s.hidden = hidden;
    },
    async deleteSummary(id) {
      await net();
      db.summaries = db.summaries.filter((s) => s.id !== id);
    },
    async listMembers() {
      await net();
      return clone(db.members);
    },
    async setMemberStatus(userId, status) {
      await net();
      const m = db.members.find((x) => x.user_id === userId);
      if (m) m.status = status;
    },
    async resetPassword(_userId, newPassword) {
      await net();
      if (newPassword.length < 8) throw new ApiError('weak_password');
    },
    async createAnnouncement(title, body) {
      await net();
      db.announcements.unshift({ id: Date.now(), title, body, created_at: new Date().toISOString() });
    },
    async deleteAnnouncement(id) {
      await net();
      db.announcements = db.announcements.filter((a) => a.id !== id);
    },
    async uploadMaterialFile(_path, file) {
      await wait(250 + Math.min(1200, file.size / 4000));
      if (!navigator.onLine) throw new ApiError('network');
      if (/fail/i.test(file.name)) throw new ApiError('network');
    },
    async insertMaterial(row) {
      await wait(60);
      const m: Material = { ...row, id: crypto.randomUUID(), created_at: new Date().toISOString() };
      db.materials.push(m);
      return clone(m);
    },
    async updateMaterial(id, patch) {
      await net();
      const m = db.materials.find((x) => x.id === id);
      if (m) Object.assign(m, patch);
    },
    async deleteMaterial(id) {
      await net();
      db.materials = db.materials.filter((m) => m.id !== id);
    },
    // test hook: localStorage['seder.mock.backup'] = 'fail' breaks the third table
    async readTable(table, onRows) {
      await wait(350);
      if (!navigator.onLine || (table === 'lessons' && localStorage.getItem('seder.mock.backup') === 'fail')) throw new ApiError('network');
      const rows = { courses: fx.courses, units: allUnits(), lessons: allLessons(), materials: db.materials, recordings: fx.recordings, contacts: fx.contacts, exam_events: fx.examEvents, announcements: db.announcements, lesson_changelog: fx.changelog, summaries: db.summaries }[table] as unknown[];
      onRows?.(rows.length);
      return clone(rows);
    },
  },
};
export const impl = mockApi;
