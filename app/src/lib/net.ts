// What the API layer needs to know about failures. Pure, no runtime imports, so the unit tests load it directly.
import type { ApiErrorCode } from '../types';

export interface RawError {
  message?: string;
  status?: number;
  statusCode?: string | number;
  code?: string;
  name?: string;
}

/** Any error of supabase-js -> a code of the app. `refused`: sending the same request again can never work. */
export function classify(e: unknown, status = 0): { code: ApiErrorCode; refused: boolean } {
  const x = (e || {}) as RawError;
  const msg = x.message || '';
  const http = status || Number(x.statusCode) || x.status || 0;
  const pg = x.code || '';
  const is = (code: ApiErrorCode, refused = false) => ({ code, refused });
  if (pg === '23505') return is('duplicate', true);
  if (/failed to fetch|networkerror|load failed|network request failed|network connection was lost|AbortError|TimeoutError|timed out/i.test(msg) || /AuthRetryableFetchError|AbortError|TimeoutError/.test(x.name || '')) return is('network');
  if (http === 413 || /exceeded the maximum allowed size|too large/i.test(msg)) return is('too_large', true);
  if (/mime type .* not supported|invalid mime/i.test(msg)) return is('bad_type', true);
  if (http === 401 || http === 403 || pg === '42501' || /^PGRST30/.test(pg) || /row-level security|permission denied|jwt expired|"exp" claim/i.test(msg)) return is('forbidden');
  if (http === 429) return is('throttled');
  if (http >= 500 || /^(?:53|57|58|08)/.test(pg) || /^PGRST00/.test(pg)) return is('server_error');
  // a value that the database rejects (a broken rule, a row that points to something that was removed)
  return is('unknown', /^2[23]/.test(pg));
}

/** An answer that says "your token is no longer good", though the client believed that it was. */
export async function isExpiredAnswer(res: Response, url: string): Promise<boolean> {
  if (res.status !== 401 && !(res.status === 400 && url.includes('/storage/'))) return false;
  try {
    const b = (await res.clone().json()) as RawError & { error?: string };
    return /^PGRST30[1-3]$/.test(b.code || '') || /jwt expired|"exp" claim|invalid jwt|invalid claim/i.test(b.message || '');
  } catch {
    return false;
  }
}

/** Milliseconds before a request is given up; 0: it may take as long as it needs (files). */
export function patience(url: string, method: string): number {
  if (/\/storage\/v1\/object\/(?!sign\/)/.test(url)) return 0;
  return method === 'GET' ? 20_000 : 30_000;
}
