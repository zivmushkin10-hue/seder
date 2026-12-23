// Behaviour that only shows over time: reloads, two tabs, a lost connection, a new version, signing out.
// On the mock build:  BASE_URL=http://localhost:4173 node scripts/logic-flows.mjs
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE_URL || 'http://localhost:4173';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && extra !== '' ? '  — ' + extra : ''}`);
};
const click = (page, sel, text = '') => page.evaluate((sel, text) => { const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.includes(text)); if (!el) throw new Error(`missing ${sel} ${text}`); el.click(); }, sel, text);
const text = (page, sel) => page.evaluate((sel) => document.querySelector(sel)?.innerText || '', sel);
const stored = (page, k) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), k);
async function open(path, { signedIn = true, ua, ctx } = {}) {
  ctx ||= await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  if (ua) await page.setUserAgent({ userAgent: ua });
  if (signedIn) await page.evaluateOnNewDocument(() => { if (!localStorage.getItem('t.once')) { localStorage.setItem('t.once', '1'); localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 's@example.org' })); } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + path, { waitUntil: 'networkidle0' });
  await sleep(700);
  return { ctx, page, errors };
}
const section = async (name, run) => {
  try {
    await run();
  } catch (e) {
    ok(name, false, e.message);
  }
};

await section('addresses', async () => {
  const { ctx, page, errors } = await open('/c/ir/u/ir-04#100%');
  ok('a broken #anchor does not stop the app', !!(await page.$('.lesson')) && !errors.length, errors.join());
  await page.goto(BASE + '/?p=' + encodeURIComponent('c/ir/u/%D7'), { waitUntil: 'networkidle0' });
  await sleep(500);
  ok('nor does a broken path', !!(await page.$('#main')) && !errors.length, errors.join());
  await ctx.close();
});

await section('history and scroll', async () => {
  const { ctx, page, errors } = await open('/');
  await click(page, 'a[href="/c/ir"]');
  await sleep(700);
  const was = await page.evaluate(() => (window.scrollTo(0, 260), scrollY)); // the line may be shorter than that
  await click(page, 'a[href="/c/ir/u/ir-04"]');
  await sleep(900);
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.goBack();
  await sleep(900);
  ok('back: the line is where it was', Math.abs((await page.evaluate(() => scrollY)) - was) < 5 && was > 100, await page.evaluate(() => scrollY));
  await page.goForward();
  await sleep(1200);
  ok('forward: the lesson is where it was', Math.abs((await page.evaluate(() => scrollY)) - 900) < 40, await page.evaluate(() => scrollY));
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(1500);
  ok('reload: still there', Math.abs((await page.evaluate(() => scrollY)) - 900) < 40, await page.evaluate(() => scrollY));
  const n = await page.evaluate(() => history.length);
  await click(page, '.top-back, .top .iconbtn');
  await sleep(900);
  ok('the back button of the app still goes back after a reload', page.url().endsWith('/c/ir') && (await page.evaluate(() => history.length)) === n);
  // a sheet that was open during a reload leaves nothing behind
  await page.goForward();
  await sleep(800);
  await click(page, '.lesson-bar button', 'מושגים');
  await sleep(400);
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(900);
  await page.goBack();
  await sleep(800);
  ok('one step back after a reload with an open sheet', page.url().endsWith('/c/ir'), page.url());
  ok('no page errors (history)', !errors.length, errors.join());
  await ctx.close();
});

await section('offline changes', async () => {
  const { ctx, page, errors } = await open('/c/ir/u/ir-04');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await sleep(1500);
  await page.setOfflineMode(true);
  await sleep(200);
  await click(page, '.lesson-bar button', 'לא התחלתי');
  await sleep(300);
  await click(page, '.sheet .status-opt', 'מוכן');
  await sleep(500);
  ok('the change waits under the account', (await stored(page, 'seder.u.me.q.progress'))?.['ir-04']?.v === 'ready');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(1800);
  ok('it is still shown and still waiting after a reload', (await text(page, '.lesson-bar')).includes('מוכן') && (await stored(page, 'seder.u.me.q.progress'))?.['ir-04']?.v === 'ready');
  await page.setOfflineMode(false);
  await sleep(2500);
  ok('sent when the connection is back, and not undone by the reading', (await stored(page, 'seder.u.me.q.progress')) === null && (await text(page, '.lesson-bar')).includes('מוכן'));
  // practice from the saved copies
  await page.goto(BASE + '/c/ir/u/ir-04/practice', { waitUntil: 'networkidle0' });
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(1800);
  ok('practice works without a connection for a lesson that was opened', !!(await page.$('.qcard')), await text(page, '#main'));
  ok('no page errors (offline)', !errors.length, errors.join());
  await ctx.close();
});

await section('exam in two tabs', async () => {
  const { ctx, page } = await open('/exam/ir-08/1');
  await click(page, '.btn-primary', 'להתחיל');
  await sleep(600);
  await click(page, '.choice');
  await sleep(200);
  const { page: two } = await open('/exam/ir-08/1?go=1', { ctx });
  ok('the second tab continues the same exam', !!(await two.$('.choice.is-picked, .choice[aria-checked=true]')));
  await click(two, '.exam-nav-grid');
  await sleep(300);
  await click(two, '.sheet-foot .btn-primary');
  await sleep(200);
  await click(two, '.sheet-foot .btn-primary', 'הגשה');
  await sleep(600);
  const at = (await stored(two, 'seder.u.me.exam.mock.ir-08.1')).submittedAt;
  await page.bringToFront();
  await sleep(500);
  ok('handed in once: the first tab shows the result', !!at && !!(await page.$('.exam-result')) && (await stored(page, 'seder.u.me.exam.mock.ir-08.1')).submittedAt === at);
  await ctx.close();
});

await section('session ends', async () => {
  const { ctx, page, errors } = await open('/exam/ir-08/1');
  await click(page, '.btn-primary', 'להתחיל');
  await sleep(600);
  await click(page, '.choice');
  await sleep(200);
  // the mock has no expiry of its own; signing out in another tab arrives the same way, so the event is played here
  const { page: two } = await open('/me', { ctx });
  await two.evaluate(() => { localStorage.setItem('seder.u.other.exam.x', '1'); });
  await click(two, 'button', 'יציאה מהחשבון');
  await sleep(1500);
  const left = await two.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('seder', 1); q.onsuccess = () => r(q.result); });
    const n = db.objectStoreNames.contains('lessons') ? await new Promise((r) => { const q = db.transaction('lessons').objectStore('lessons').count(); q.onsuccess = () => r(q.result); }) : 0;
    db.close();
    return { n, keys: Object.keys(localStorage).filter((k) => /^seder\.(u\.me|cache|auth|mock\.session)/.test(k)) };
  });
  ok('signing out leaves no lessons, exam answers or saved data', left.n === 0 && !left.keys.some((k) => /exam|search|cache|session|auth/.test(k)), JSON.stringify(left));
  ok('and shows the sign-in', !!(await two.$('.auth')));
  ok('no page errors (sign-out)', !errors.length, errors.join());
  await ctx.close();
});

await section('another account on the same device', async () => {
  const { ctx, page } = await open('/');
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('seder.cache.v1'));
    localStorage.setItem('seder.cache.v1', JSON.stringify({ ...c, userId: 'someone-else' }));
    localStorage.setItem('seder.progressQueue.v1', JSON.stringify({ 'ir-05': 'ready' })); // left by the first version
  });
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(900);
  const c = await stored(page, 'seder.cache.v1');
  ok('changes of the previous account are not written into this one', c.userId === 'me' && c.progress['ir-05'] !== 'ready' && (await stored(page, 'seder.progressQueue.v1')) === null, JSON.stringify(c.progress));
  await ctx.close();
});

await section('a missing part of the site', async () => {
  const { ctx, page } = await open('/', {});
  await page.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); });
  await page.setBypassServiceWorker?.(true);
  let block = true;
  let hits = 0;
  await page.setRequestInterception(true);
  page.on('request', (r) => (block && /assets\/Lesson-/.test(r.url()) ? (hits++, r.respond({ status: 404, body: 'gone' })) : r.continue()));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(900);
  await click(page, 'a[href="/c/ir"]');
  await sleep(600);
  await click(page, 'a[href="/c/ir/u/ir-04"]');
  await sleep(4500);
  ok('it tries once by itself and then explains, instead of an empty page', hits >= 2 && hits < 8 && (await text(page, '.errbox')).includes('גרסה חדשה'), `${hits} ${await text(page, 'body')}`);
  block = false;
  await click(page, '.errbox .btn');
  await sleep(3500);
  ok('and the button brings the lesson', !!(await page.$('.lesson')), await text(page, 'body'));
  await ctx.close();
});

await section('files', async () => {
  const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const { ctx, page } = await open('/c/ir?tab=materials', { ua: ios });
  const pdf = await page.evaluate(() => [...document.querySelectorAll('a.file')].find((a) => /PDF/.test(a.textContent) && a.getAttribute('href').startsWith('/file/'))?.getAttribute('href'));
  await page.goto(BASE + pdf, { waitUntil: 'networkidle0' });
  await sleep(700);
  ok('iPhone: a PDF opens in the system viewer and not in a one-page frame', !(await page.$('object')) && !!(await page.$('.viewer .btn-primary[target=_blank]')));
  await ctx.close();
});

await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
