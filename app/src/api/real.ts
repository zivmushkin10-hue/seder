// Real implementation: supabase-js v2 against the names in CONTRACT.md.
// Kept deliberately thin: one call per method, no client-side joins of private data.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { BACKEND_CONFIGURED, SIGNED_URL_SECONDS, SUPABASE_KEY, SUPABASE_URL } from '../config';
import { mimeFor, safeName } from '../lib/files';
import { classify, isExpiredAnswer, patience } from '../lib/net';
import { ApiError, type ApiErrorCode, type Session } from '../types';
import type { Api } from './types';

const AUTH_KEY = 'seder.auth';
let client: SupabaseClient | null = null;
function sb(): SupabaseClient {
  if (!BACKEND_CONFIGURED) throw new ApiError('not_configured');
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: AUTH_KEY },
      global: { fetch: siteFetch },
    });
  }
  return client;
}

/** fetch with a time limit. The error is an AbortError, which supabase-js does not try again on its own. */
async function timed(input: RequestInfo | URL, init: RequestInit | undefined, ms: number): Promise<Response> {
  if (!ms || init?.signal) return fetch(input, init);
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(input, { ...init, signal: c.signal });
  } finally {
    clearTimeout(t);
  }
}
/**
 * The fetch of the whole client. When the server says that the token expired although this device thinks it is
 * still good (a phone whose clock is wrong), the token is refreshed and the request is sent once more.
 */
async function siteFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = input instanceof Request ? input.url : String(input);
  const ms = patience(url, (init?.method || 'GET').toUpperCase());
  const res = await timed(input, init, ms);
  if (url.includes('/auth/v1/') || !(await isExpiredAnswer(res, url))) return res;
  const { data } = await sb().auth.refreshSession();
  if (!data.session) return res;
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${data.session.access_token}`);
  return timed(input, { ...init, headers }, ms);
}

interface StoredSession {
  user?: { id?: string; email?: string };
  expires_at?: number;
}
/** The session as it is kept on this device, also when it cannot be refreshed right now. */
function stored(): StoredSession | null {
  try {
    const s = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null') as StoredSession | null;
    return s?.user?.id ? s : null;
  } catch {
    return null;
  }
}
const isExpired = (s: StoredSession | null) => !!s && (s.expires_at || 0) * 1000 < Date.now();

function fail(e: unknown, status = 0): never {
  if (e instanceof ApiError) throw e;
  let { code, refused } = classify(e, status);
  // signed in, but the token could not be refreshed for now: the request went out without it
  if (code === 'forbidden' && isExpired(stored())) code = 'network';
  throw new ApiError(code, (e as { message?: string } | null)?.message || '', refused);
}

/** Unwraps a PostgREST / storage response. */
async function q<T>(p: PromiseLike<{ data: T | null; error: unknown; status?: number }>): Promise<T> {
  let r: { data: T | null; error: unknown; status?: number };
  try {
    r = await p;
  } catch (e) {
    fail(e);
  }
  if (r.error) fail(r.error, r.status);
  return r.data as T;
}

async function uid(): Promise<string> {
  const id = stored()?.user?.id || (await sb().auth.getSession()).data.session?.user.id;
  if (!id) throw new ApiError('forbidden');
  return id;
}

/** Calls an Edge Function and maps {error: code} bodies (2xx or not) to ApiError. */
async function fn(name: string, body: unknown): Promise<void> {
  let res: { data: unknown; error: unknown };
  try {
    res = await sb().functions.invoke(name, { body: body as Record<string, unknown> });
  } catch (e) {
    fail(e);
  }
  let payload = res.data as { error?: string; ok?: boolean } | null;
  if (res.error) {
    const ctx = (res.error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      try {
        payload = await ctx.clone().json();
      } catch {
        payload = null;
      }
      if (!payload?.error) {
        if (ctx.status === 401 || ctx.status === 403) throw new ApiError('forbidden');
        if (ctx.status === 429) throw new ApiError('throttled');
        throw new ApiError('unknown', 'HTTP ' + ctx.status);
      }
    } else {
      throw new ApiError('network', (res.error as Error).message);
    }
  }
  if (payload?.error) {
    const known = ['bad_code', 'full', 'exists', 'weak_password', 'throttled', 'invalid_input', 'server_error', 'not_found', 'forbidden'];
    const code = payload.error === 'unauthorized' ? 'forbidden' : payload.error;
    throw new ApiError((known.includes(code) ? code : 'unknown') as ApiErrorCode, payload.error);
  }
}

const toSession = (s: { user: { id: string; email?: string } } | null): Session | null =>
  s ? { userId: s.user.id, email: s.user.email || '' } : null;

export const realApi: Api = {
  async getSession() {
    if (!BACKEND_CONFIGURED) return null;
    // What is stored counts, not whether it can be refreshed now: without a connection auth.getSession() answers
    // "no session" once the hourly token has expired, and only after half a minute of trying.
    const s = stored();
    if (s) return { userId: s.user!.id!, email: s.user!.email || '' };
    const { data } = await sb().auth.getSession();
    return toSession(data.session);
  },
  onAuthChange(cb) {
    if (!BACKEND_CONFIGURED) return () => {};
    const { data } = sb().auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') cb(toSession(s));
    });
    return () => data.subscription.unsubscribe();
  },
  async signIn(email, password) {
    let r;
    try {
      r = await sb().auth.signInWithPassword({ email, password });
    } catch (e) {
      fail(e);
    }
    if (r.error) {
      if (r.error.status === 400 || /invalid login/i.test(r.error.message)) throw new ApiError('bad_login');
      if (r.error.status === 429) throw new ApiError('throttled');
      fail(r.error);
    }
  },
  join(input) {
    return fn('join', input);
  },
  async signOut() {
    // an expired session would first be refreshed, which without a connection takes half a minute
    if (isExpired(stored())) {
      localStorage.removeItem(AUTH_KEY);
      return;
    }
    // the session is removed from the device before the server is told
    const told = sb().auth.signOut({ scope: 'local' }).then(() => {}, () => {});
    await Promise.race([told, new Promise((r) => setTimeout(r, 3000))]);
  },

  async changeMyPassword(newPassword) {
    let r;
    try {
      r = await sb().auth.updateUser({ password: newPassword });
    } catch (e) {
      fail(e);
    }
    if (r.error) {
      if (/password/i.test(r.error.message)) throw new ApiError('weak_password', r.error.message);
      fail(r.error);
    }
  },

  async getMyMember() {
    const id = await uid();
    return q(sb().from('members').select('user_id,display_name,role,status,consent_at,created_at').eq('user_id', id).maybeSingle());
  },
  async updateMyDisplayName(name) {
    const id = await uid();
    await q(sb().from('members').update({ display_name: name }).eq('user_id', id));
  },

  listCourses: () => q(sb().from('courses').select('*').order('sort')),
  listUnits: () => q(sb().from('units').select('*').order('sort')),
  listLessonIndex: () => q(sb().from('lessons').select('unit_id,status,published,version,updated_at,published_at,est_minutes:meta->est_minutes')),
  getLesson: (unitId) => q(sb().from('lessons').select('*').eq('unit_id', unitId).maybeSingle()),
  listLessons: (unitIds) => (unitIds.length ? q(sb().from('lessons').select('*').in('unit_id', unitIds)) : Promise.resolve([])),
  listChangelog: (unitId) =>
    q(sb().from('lesson_changelog').select('*').eq('unit_id', unitId).order('created_at', { ascending: false })),
  listRecentChangelog: (since) =>
    q(sb().from('lesson_changelog').select('*').gte('created_at', since).order('created_at', { ascending: false }).limit(200)),
  search: async (query) => ((await q(sb().rpc('search_site', { q: query }))) as never[]) || [],
  listMaterials: (courseSlug) => {
    let s = sb().from('materials').select('*');
    if (courseSlug) s = s.eq('course_slug', courseSlug);
    return q(s.order('sort').order('title'));
  },
  getMaterial: (id) => q(sb().from('materials').select('*').eq('id', id).maybeSingle()),
  listRecordings: (courseSlug) =>
    q(sb().from('recordings').select('id,course_slug,kind,rec_date,title,url,minutes,note').eq('course_slug', courseSlug).order('rec_date', { ascending: true, nullsFirst: false })),
  listContacts: () => q(sb().from('contacts').select('id,course_slug,name,role,email,phone,note').order('sort').order('id')),
  listExamEvents: () => q(sb().from('exam_events').select('*').order('date')),
  listAnnouncements: () => q(sb().from('announcements').select('*').order('created_at', { ascending: false }).limit(20)),
  async signedUrl(bucket, path) {
    const d = await q(sb().storage.from(bucket).createSignedUrl(path, SIGNED_URL_SECONDS));
    return (d as { signedUrl: string }).signedUrl;
  },

  listProgress: () => q(sb().from('progress').select('unit_id,status,updated_at')),
  // user_id defaults to auth.uid() and updated_at is set by the server (contract v1.1)
  async setProgress(unitId, status) {
    await q(sb().from('progress').upsert({ unit_id: unitId, status }, { onConflict: 'user_id,unit_id' }));
  },
  listReadingPositions: () => q(sb().from('reading_position').select('unit_id,block_id,updated_at')),
  async setReadingPosition(unitId, blockId) {
    await q(sb().from('reading_position').upsert({ unit_id: unitId, block_id: blockId }, { onConflict: 'user_id,unit_id' }));
  },
  listPracticeResults: () => q(sb().from('practice_results').select('qid,result,updated_at')),
  async savePracticeResults(rows) {
    if (rows.length) await q(sb().from('practice_results').upsert(rows, { onConflict: 'user_id,qid' }));
  },

  // summaries are read only through the rpc: the uploader column is never selectable
  async listSummaries(courseSlug, unitId) {
    const rows = await q(sb().rpc('list_summaries', { p_course: courseSlug, p_unit: unitId }));
    return (rows as never[]) || [];
  },
  async uploadSummary(input, file) {
    // the path must not contain the user id (it is visible to every member)
    const path = `${input.course_slug}/${crypto.randomUUID()}-${safeName(file.name)}`;
    const mime = mimeFor(file);
    await q(sb().storage.from('summaries').upload(path, file, { contentType: mime, upsert: false }));
    try {
      // `uploader` defaults to auth.uid(); no .select() after the insert
      await q(sb().from('summaries').insert({ ...input, storage_path: path, mime, size_bytes: file.size }));
    } catch (e) {
      if (e instanceof ApiError && (!e.refused || e.code === 'duplicate')) {
        // the answer may have been lost on the way after the row was written; then the file must stay
        let row: unknown;
        try {
          row = await q(sb().from('summaries').select('id').eq('storage_path', path).maybeSingle());
        } catch {
          throw e; // unknown: a file without a row does less harm than a row without a file
        }
        if (row) return;
      }
      // do not leave an orphan file behind
      await sb().storage.from('summaries').remove([path]).catch(() => {});
      throw e;
    }
  },
  async getMySummarySettings(id) {
    try {
      return await q(sb().from('summaries').select('show_name,allow_lesson_use').eq('id', id).maybeSingle());
    } catch {
      return null;
    }
  },
  async updateSummary(id, patch) {
    await q(sb().from('summaries').update(patch).eq('id', id));
  },
  async deleteSummary(id, storagePath) {
    await q(sb().from('summaries').delete().eq('id', id));
    await sb().storage.from('summaries').remove([storagePath]).catch(() => {});
  },
  async setHelpful(summaryId, on) {
    if (on) {
      try {
        await q(sb().from('summary_helpful').insert({ summary_id: summaryId }));
      } catch (e) {
        if (!(e instanceof ApiError) || e.code !== 'duplicate') throw e; // already marked
      }
    } else {
      const user_id = await uid();
      await q(sb().from('summary_helpful').delete().eq('summary_id', summaryId).eq('user_id', user_id));
    }
  },
  async reportSummary(summaryId, reason) {
    await q(sb().from('summary_reports').insert({ summary_id: summaryId, reason }));
  },

  async createErrorReport(input) {
    await q(sb().from('error_reports').insert(input)); // reporter defaults to auth.uid()
  },
  async listMyErrorReports() {
    const reporter = await uid();
    return q(sb().from('error_reports').select('*').eq('reporter', reporter).order('created_at', { ascending: false }));
  },

  admin: {
    listErrorReports: () => q(sb().from('error_reports').select('*').order('created_at', { ascending: false })),
    async updateErrorReport(id, patch) {
      await q(sb().from('error_reports').update(patch).eq('id', id));
    },
    // for an admin the rpc also returns hidden rows
    listSummaries: async () => ((await q(sb().rpc('list_summaries', { p_course: null, p_unit: null }))) as never[]) || [],
    listSummaryReports: () =>
      q(sb().from('summary_reports').select('id,summary_id,reason,created_at').order('created_at', { ascending: false })),
    async setSummaryHidden(id, hidden) {
      await q(sb().from('summaries').update({ hidden }).eq('id', id));
    },
    async deleteSummary(id, storagePath) {
      await q(sb().from('summaries').delete().eq('id', id));
      await sb().storage.from('summaries').remove([storagePath]).catch(() => {});
    },
    listMembers: async () => ((await q(sb().rpc('admin_list_members'))) as never[]) || [],
    async setMemberStatus(userId, status) {
      await q(sb().from('members').update({ status }).eq('user_id', userId));
    },
    resetPassword: (userId, newPassword) => fn('admin-reset', { user_id: userId, new_password: newPassword }),
    async createAnnouncement(title, body) {
      await q(sb().from('announcements').insert({ title, body }));
    },
    async deleteAnnouncement(id) {
      await q(sb().from('announcements').delete().eq('id', id));
    },
    async uploadMaterialFile(path, file) {
      await q(sb().storage.from('materials').upload(path, file, { contentType: mimeFor(file), upsert: false }));
    },
    insertMaterial: (row) => q(sb().from('materials').insert(row).select('*').single()),
    async updateMaterial(id, patch) {
      await q(sb().from('materials').update(patch).eq('id', id));
    },
    async deleteMaterial(id, storagePath) {
      await q(sb().from('materials').delete().eq('id', id));
      if (storagePath) await sb().storage.from('materials').remove([storagePath]).catch(() => {});
    },
    async readTable(table, onRows) {
      if (table === 'summaries') {
        const rows = ((await q(sb().rpc('list_summaries', { p_course: null, p_unit: null }))) as unknown[]) || [];
        onRows?.(rows.length);
        return rows;
      }
      // in pages: the server caps a single answer, and lessons are large
      const size = table === 'lessons' ? 25 : 500;
      const key = table === 'courses' ? 'slug' : table === 'lessons' ? 'unit_id' : 'id';
      const out: unknown[] = [];
      for (;;) {
        const page = (await q(sb().from(table).select('*').order(key).range(out.length, out.length + size - 1))) as unknown[];
        out.push(...page);
        onRows?.(out.length);
        if (page.length < size) return out;
      }
    },
  },
};
export const impl = realApi;
