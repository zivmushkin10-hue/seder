// In-memory mock (VITE_MOCK=1). State lives for the page lifetime; the "session" is kept in
// localStorage so reloads and screenshots stay signed in.
// Test hooks: any password signs in; class code "FULL" / "BAD" / "SLOW" produce join errors;
// localStorage['seder.mock.role'] = 'student' hides the admin area.
// A lesson file can be shown without being part of the build: see devLessons() below.
import { ApiError, type Lesson, type Material, type Member, type Session, type SummaryListItem, type Unit } from '../types';
import * as fx from './fixtures';
import type { Api } from './types';

const KEY = 'seder.mock.session';
const wait = (ms = 180) => new Promise((r) => setTimeout(r, ms));
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

const db = {
  progress: clone(fx.progress),
  positions: clone(fx.readingPositions),
  practice: clone(fx.practiceResults),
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
    return allLessons().map(({ unit_id, status, published, version, updated_at }) => ({ unit_id, status, published, version, updated_at }));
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
  async savePracticeResult(qid, result) {
    await net();
    db.practice = db.practice.filter((p) => p.qid !== qid);
    db.practice.push({ qid, result, updated_at: new Date().toISOString() });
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
  },
};
export const impl = mockApi;
