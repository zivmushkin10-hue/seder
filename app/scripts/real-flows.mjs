// The real API layer (src/api/real.ts) against a stand-in for Supabase that lives in this script; nothing leaves
// the machine. Needs a normal build (not the mock one):  BASE_URL=http://localhost:4173 node scripts/real-flows.mjs
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE_URL || 'http://localhost:4173';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && extra !== '' ? '  — ' + extra : ''}`);
};
const UID = '11111111-2222-4333-8444-555555555555';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (id, exp) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, exp, role: 'authenticated', jti: id })}.sig`;
const session = (id, secs) => {
  const exp = Math.floor(Date.now() / 1000) + secs;
  return { access_token: token(id, exp), refresh_token: 'r-' + id, token_type: 'bearer', expires_in: secs, expires_at: exp, user: { id: UID, email: 's@example.org', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } };
};
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const rows = {
  members: [{ user_id: UID, display_name: 'בדיקה', role: 'student', status: 'active', consent_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z' }],
  courses: [{ slug: 'ir', title: 'קורס לבדיקה', lecturer: null, mode: 'lessons', exam_a: '2027-02-01', exam_b: null, exam_format: null, grade_rules: null, accent_light: '#224466', accent_dark: '#88aacc', sort: 1 }],
  units: [{ id: 'ir-01', course_slug: 'ir', n: 1, title: 'יחידה לבדיקה', kind: 'content', state: 'ready', need_to_know: null, sort: 1 }],
};
const lesson = { unit_id: 'ir-01', status: 'checked', published: true, version: 1, updated_at: '2026-12-01T00:00:00Z', published_at: '2026-12-01T00:00:00Z', meta: {}, blocks: [{ id: 's1', type: 'section', n: 1, title: 'פרק', body_md: 'טקסט לבדיקה' }] };

/** `srv`: how the stand-in behaves; `srv.log`: what it was asked. */
async function open(srv, start) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  srv.log = [];
  srv.progress ||= [];
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!u.hostname.endsWith('.supabase.co')) return r.continue();
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: cors });
    const json = (status, body) => r.respond({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    srv.log.push(`${r.method()} ${u.pathname}`);
    if (srv.off) return r.abort('internetdisconnected');
    if (u.pathname === '/auth/v1/token') {
      if (srv.revoked) return json(400, { code: 'refresh_token_not_found', error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' });
      srv.good = 'fresh';
      return json(200, session('fresh', 3600));
    }
    if (u.pathname.startsWith('/auth/')) return json(200, {});
    const jti = (() => { try { return JSON.parse(Buffer.from((r.headers().authorization || '').split('.')[1], 'base64url')).jti; } catch { return null; } })();
    if (jti !== srv.good) return json(401, { code: jti ? 'PGRST303' : '42501', message: jti ? 'JWT expired' : 'permission denied', details: null, hint: null });
    const table = u.pathname.split('/').pop();
    if (table === 'progress' && r.method() === 'POST') {
      if (srv.sick) return json(500, { message: 'internal' });
      srv.progress = [{ ...JSON.parse(r.postData()), updated_at: new Date().toISOString() }];
      return json(201, null);
    }
    if (table === 'progress') return json(200, srv.progress);
    if (table === 'lessons') return json(200, u.searchParams.get('select') === '*' ? [lesson] : [{ ...lesson, blocks: undefined, meta: undefined }]);
    if (table === 'members') return json(200, rows.members);
    return json(200, rows[table] || []);
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.evaluateOnNewDocument((s) => { if (!localStorage.getItem('t.once')) { localStorage.setItem('t.once', '1'); localStorage.setItem('seder.auth', JSON.stringify(s)); } }, start);
  const load = async () => { await page.goto(BASE + '/c/ir/u/ir-01', { waitUntil: 'domcontentloaded' }); await sleep(2500); };
  await load();
  return { ctx, page, errors, load };
}
const get = (page, k) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), k);
const has = (page, sel) => page.evaluate((sel) => !!document.querySelector(sel), sel);
const setStatus = async (page, label) => {
  await page.evaluate(() => [...document.querySelectorAll('.lesson-bar button')].pop().click());
  await sleep(350);
  await page.evaluate((label) => [...document.querySelectorAll('.sheet .status-opt')].find((e) => e.textContent.includes(label)).click(), label);
  await sleep(700);
};

// 1. the hourly token expired and there is no connection
{
  const srv = { good: 'a' };
  const { ctx, page, load, errors } = await open(srv, session('a', 3600));
  ok('signed in: the lesson opens', await has(page, '.lesson'), await page.evaluate(() => document.body.innerText.slice(0, 200)));
  srv.off = true;
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('seder.auth')); s.expires_at -= 7200; localStorage.setItem('seder.auth', JSON.stringify(s)); });
  await load();
  ok('expired token, a server that does not answer: the app opens', !(await has(page, '.auth')) && (await has(page, '#main')));
  await sleep(5000);
  ok('and the saved lesson comes after a few seconds', await has(page, '.lesson'));
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await page.setOfflineMode(true);
  await load();
  ok('expired token, no connection: the saved lesson and not the sign-in form', (await has(page, '.lesson')) && !(await has(page, '.auth')));
  await setStatus(page, 'למדתי');
  ok('a change is kept', (await get(page, `seder.u.${UID}.q.progress`))?.['ir-01']?.v === 'learned');
  await page.evaluate(() => { history.pushState({ key: 'x', depth: 1 }, '', '/me'); dispatchEvent(new PopStateEvent('popstate', { state: { key: 'x', depth: 1 } })); });
  await sleep(500);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('יציאה מהחשבון')).click());
  await sleep(3600);
  ok('signing out works at once without a connection', (await has(page, '.auth')) && (await get(page, 'seder.auth')) === null && (await get(page, 'seder.cache.v1')) === null);
  ok('no page errors (1)', !errors.length, errors.join());
  await ctx.close();
}
// 2. the server says "expired" while the device thinks the token is good (a wrong clock)
{
  const srv = { good: 'other' };
  const { ctx, page, errors } = await open(srv, session('a', 3600));
  ok('a refused token is refreshed and the requests are sent again', (await has(page, '.lesson')) && srv.log.filter((x) => x.includes('/token')).length === 1, srv.log.join(' | ').slice(0, 400));
  srv.sick = true;
  await setStatus(page, 'מוכן');
  ok('a server error does not lose the change', (await get(page, `seder.u.${UID}.q.progress`))?.['ir-01']?.v === 'ready');
  srv.sick = false;
  await page.evaluate(() => dispatchEvent(new Event('online')));
  await sleep(1200);
  ok('it is sent when the server is well', (await get(page, `seder.u.${UID}.q.progress`)) === null && srv.progress[0]?.status === 'ready');
  ok('no page errors (2)', !errors.length, errors.join());
  await ctx.close();
}
// 3. the session was closed on the server
{
  const srv = { good: 'a' };
  const { ctx, page, load, errors } = await open(srv, session('a', 3600));
  await page.evaluate((uid) => { localStorage.setItem(`seder.u.${uid}.exam.quick.ir`, '{"v":1}'); const s = JSON.parse(localStorage.getItem('seder.auth')); s.expires_at -= 7200; localStorage.setItem('seder.auth', JSON.stringify(s)); }, UID);
  srv.revoked = true;
  await load();
  ok('a session that is over leads to the sign-in, with a reason', (await has(page, '.auth')) && (await page.evaluate(() => document.querySelector('.toasts')?.innerText.includes('היכנסו שוב'))));
  ok('the address and the exam answers stay', page.url().endsWith('/c/ir/u/ir-01') && (await get(page, `seder.u.${UID}.exam.quick.ir`))?.v === 1);
  srv.revoked = false;
  srv.good = 'fresh';
  await page.type('input[name=email]', 's@example.org');
  await page.type('input[name=password]', 'a-good-password');
  await page.evaluate(() => document.querySelector('button[type=submit]').click());
  await sleep(2500);
  ok('after signing in the same lesson opens', await has(page, '.lesson'), await page.evaluate(() => document.body.innerText.slice(0, 300)));
  ok('no page errors (3)', !errors.length, errors.join());
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
