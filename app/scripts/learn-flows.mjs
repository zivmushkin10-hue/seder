// Behaviour checks of studying inside a lesson, rounds of practice, card rounds and the review page, on the mock build.
//   BASE_URL=http://localhost:4173 node scripts/learn-flows.mjs
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE_URL || 'http://localhost:4173';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && extra !== '' ? '  - ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''}`);
};
/** `date`: the day the site thinks it is. */
async function fresh({ vp = { width: 390, height: 664, isMobile: true, hasTouch: true }, date, signedIn = true, before } = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(vp);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (signedIn) await page.evaluateOnNewDocument(() => { if (!localStorage.getItem('t.once')) { localStorage.setItem('t.once', '1'); localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 's@example.org' })); } });
  if (date)
    await page.evaluateOnNewDocument((d) => {
      const Real = Date;
      const off = new Real(d).getTime() - Real.now();
      globalThis.Date = class extends Real {
        constructor(...a) { a.length ? super(...a) : super(Real.now() + off); }
        static now() { return Real.now() + off; }
      };
    }, date);
  if (before) await page.evaluateOnNewDocument(before);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  return { ctx, page, errors };
}
const open = async (page, path) => {
  await page.goto(BASE + path, { waitUntil: 'networkidle0' });
  await sleep(500);
};
const click = async (page, sel, text = '') => {
  await page.evaluate((sel, text) => { const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.includes(text)); if (!el) throw new Error(`missing ${sel} ${text}`); el.click(); }, sel, text);
  await sleep(300);
};
const text = (page, sel) => page.evaluate((s) => document.querySelector(s)?.innerText || '', sel);
const has = async (page, sel) => !!(await page.$(sel));
const practiceOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('seder.cache.v1')).practice);
const stored = (page, name) => page.evaluate((n) => JSON.parse(localStorage.getItem('seder.u.me.' + n)), name);
const path = (page) => page.evaluate(() => location.pathname + location.search + location.hash);
const section = async (name, run) => {
  try {
    await run();
  } catch (e) {
    ok(name, false, e.message);
  }
};
const id = (s) => `[id="${s}"]`;

await section('short checks in a lesson', async () => {
  const { ctx, page, errors } = await fresh();
  await open(page, '/c/micro/u/micro-02');
  const at = await page.evaluate(() => [...document.querySelectorAll('.check-in')].map((c) => `${c.previousElementSibling.id}|${c.nextElementSibling.id}`));
  ok('lesson: checks stand after a section with its sub-sections, two sections apart', at.join() === 'micro-02.s2|micro-02.s3,micro-02.s4|micro-02.s5,micro-02.s6|micro-02.s7', at);
  ok('lesson: what to know is at its top', (await text(page, '.lesson-head .need')).includes('מה צריך לדעת'));
  await click(page, '.check-in .choice', 'הראשונה');
  await click(page, '.check-in .ask-check');
  ok('check: feedback and explanation in place, recorded as practice', (await text(page, '.check-in .feedback')).includes('לא נכון. התשובה: ב') && (await text(page, '.check-in .feedback')).includes('הסבר לדוגמה') && (await practiceOf(page))['micro-02.q2'] === 'wrong');
  ok('check: the question at the end stays and says it was answered', (await text(page, id('micro-02.q2'))).includes('עניתם לא נכון') && !(await has(page, `${id('micro-02.q2')} .feedback`)));
  await click(page, '.check-in:nth-of-type(1) .check-toggle').catch(() => {});
  await page.evaluate(() => document.querySelectorAll('.check-in')[1].querySelector('.check-toggle').click());
  await sleep(200);
  ok('check: can be skipped, and nothing is recorded', await page.evaluate(() => { const c = document.querySelectorAll('.check-in')[1]; return c.innerText.includes('דילגתם') && !c.querySelector('.choices'); }) && !('micro-02.q3' in (await practiceOf(page))));
  // the questions at the end
  await click(page, `${id('micro-02.q6')} .choice`, 'השנייה');
  await click(page, `${id('micro-02.q6')} .ask-check`);
  ok('lesson: a question at its end is answered in place, with a link to another lesson', (await practiceOf(page))['micro-02.q6'] === 'right' && (await page.$eval(`${id('micro-02.q6')} .explain`, (a) => a.getAttribute('href'))) === '/c/micro/u/micro-03#micro-03.s1');
  await click(page, `${id('micro-02.q4')} .ask-peek`);
  ok('lesson: the answer can be read without answering, and that is not recorded', (await text(page, `${id('micro-02.q4')} .feedback-h`)) === 'התשובה: ב' && !('micro-02.q4' in (await practiceOf(page))));
  await click(page, `${id('micro-02.q4')} .explain`);
  await sleep(900);
  const top = await page.evaluate(() => document.getElementById('micro-02.s6').getBoundingClientRect().top);
  ok('lesson: to the explanation', (await path(page)).endsWith('#micro-02.s6') && top > 0 && top < 300, top);
  await page.goBack();
  await sleep(900);
  ok('lesson: and back to the question, still open', await page.evaluate(() => { const r = document.getElementById('micro-02.q4').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 && !!document.getElementById('micro-02.q4').querySelector('.feedback'); }));
  await click(page, '.lesson-bar a', 'תרגול');
  await page.goBack();
  await sleep(900);
  ok('check: on the next visit an answered one is a single line', await page.evaluate(() => { const c = document.querySelector('.check-in'); return c.innerText.includes('עניתם לא נכון') && !c.querySelector('.choices'); }));
  // contents and bar
  await click(page, '.toc-bar');
  ok('contents: the parts after the sections', (await page.evaluate(() => [...document.querySelectorAll('.sheet .toc-tail')].map((x) => x.innerText.trim()).join())) === 'לזכור למבחן,מושגים,שאלות');
  await click(page, '.sheet .toc-tail button', 'שאלות');
  await sleep(1200);
  ok('contents: the bar names the part that is read', (await text(page, '.toc-bar')).includes('שאלות'), await text(page, '.toc-bar'));
  ok('lesson: the number of questions is a link', (await page.$eval('.glance a', (a) => a.getAttribute('href'))) === '/c/micro/u/micro-02/practice');
  await click(page, '.lesson-bar a', 'תרגול');
  await sleep(500);
  ok('lesson: practice from the bar', (await path(page)) === '/c/micro/u/micro-02/practice');
  // a lesson without choice questions
  await open(page, '/c/phil/u/phil-02');
  ok('check: a written question where there are no choice questions', (await page.$$('.check-in')).length === 2);
  await click(page, '.check-in .ask-check', 'הצגת התשובה');
  await click(page, '.check-in .grade-btn', 'חלקית');
  ok('check: the model answer and the own verdict', (await text(page, '.check-in .feedback')).includes('פסקה לדוגמה') && (await practiceOf(page))['phil-02.w1'] === 'partial' && (await text(page, id('phil-02.w1'))).includes('ידעתם חלקית'));
  ok('no page errors (lesson)', !errors.length, errors);
  await ctx.close();
});

await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
