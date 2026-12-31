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
  await page.evaluate(() => document.getElementById('micro-02.q4').scrollIntoView());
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

await section('writing an answer', async () => {
  const { ctx, page, errors } = await fresh();
  await open(page, '/c/phil/u/phil-02');
  const own = `${id('phil-02.w1')} .write-box textarea`;
  ok('write: every open question has a place to write', await page.evaluate(() => [...document.querySelectorAll('.q-written')].every((q) => q.querySelector('.write-box textarea'))));
  await page.type(own, 'שורה ראשונה\n\nשורה שנייה');
  await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), own);
  await click(page, `${id('phil-02.w1')} .ask-check`);
  const both = await page.evaluate((s) => { const t = document.querySelector(s); const f = t.closest('.q-ask').querySelector('.feedback'); return { v: t.value, all: t.scrollHeight <= t.clientHeight + 1, above: t.getBoundingClientRect().bottom <= f.getBoundingClientRect().top, wide: document.documentElement.scrollWidth <= innerWidth }; }, own);
  ok('write: the answer stays above the model answer, all of it in sight', both.v.includes('שורה שנייה') && both.all && both.above && both.wide, both);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await open(page, '/c/phil/u/phil-02');
  ok('write: the text is there on the next visit', (await page.$eval(own, (t) => t.value)).startsWith('שורה ראשונה'));
  await open(page, '/c/phil/u/phil-02/practice');
  for (let i = 0; i < 12 && !(await page.evaluate(() => document.querySelector('.qcard .write-box textarea')?.value)); i++) {
    if (!(await has(page, '.qcard .ask-check'))) break;
    await click(page, '.qcard .ask-check');
    await click(page, '.practice-foot .btn');
  }
  ok('write: practice opens the same text', (await page.evaluate(() => document.querySelector('.qcard .write-box textarea')?.value || '')).includes('שורה שנייה'));
  await open(page, '/c/phil/u/phil-02');
  await page.evaluate((s) => { const t = document.querySelector(s); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); }, own);
  await click(page, `${id('phil-02.w1')} .ask-check`);
  ok('write: nothing written, nothing shown or kept', !(await has(page, own)) && (await stored(page, 'answer.phil-02.w1')) === null);
  ok('no page errors (writing)', !errors.length, errors);
  await ctx.close();
});

await section('what a lesson leaves out', async () => {
  const { ctx, page } = await fresh();
  await open(page, '/c/ir/u/ir-04');
  ok('lesson: no list of what is not in it', !(await has(page, '[id="b-nc"]')) && !(await page.evaluate(() => document.body.innerText.includes('לא נכלל'))));
  await ctx.close();
});

/** Answers the question on the screen: a choice by its place, an open one by a verdict. */
const answer = async (page, nth = 1) => {
  if (await has(page, '.qcard .choice')) await click(page, `.qcard .choice:nth-child(${nth})`);
  await click(page, '.qcard .ask-check');
  if (await has(page, '.qcard .grade-btn')) await click(page, '.qcard .grade-btn');
};
const next = (page) => click(page, '.practice-foot .btn');

await section('rounds of practice', async () => {
  const { ctx, page, errors } = await fresh();
  await open(page, '/c/micro/u/micro-02');
  await click(page, '.lesson-bar a', 'תרגול');
  await sleep(400);
  await answer(page, 1);
  await next(page);
  await answer(page, 1); // wrong
  ok('practice: the way on is in sight right after checking', await page.evaluate(() => { const r = document.querySelector('.practice-foot .btn').getBoundingClientRect(); return r.bottom <= innerHeight && r.top > 0; }));
  ok('practice: a link to the section that explains it', (await page.$eval('.qcard .explain', (a) => a.getAttribute('href') + a.textContent)) === '/c/micro/u/micro-02#micro-02.s3aלהסבר בשיעור');
  await click(page, '.qcard .explain');
  await sleep(700);
  await page.goBack();
  await sleep(700);
  ok('practice: back from the lesson, the same question with its answer', (await text(page, '.practice-count')) === 'שאלה 2 מתוך 8' && (await text(page, '.qcard .feedback-h')).includes('לא נכון'), await text(page, '.practice-count'));
  await next(page);
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(600);
  ok('practice: leaving in the middle keeps the place', (await text(page, '.practice-count')) === 'שאלה 3 מתוך 8' && (await text(page, '.practice-resumed')).includes('ממשיכים'));
  for (let i = 0; i < 6; i++) { await answer(page, 2); await next(page); }
  const end = await text(page, '.practice-end');
  ok('practice: the end counts the whole round, also what came before leaving', /7\s*נכונות/.test(end) && /1\s*לא נכונות/.test(end), end);
  ok('practice: nothing is kept of a finished round', (await stored(page, 'round.micro-02.all')) === null);
  ok('practice: a mistake leads to its explanation', (await page.$eval('.practice-end .rowlink', (a) => a.getAttribute('href'))) === '/c/micro/u/micro-02#micro-02.s3a' && (await text(page, '.practice-end .rowlink-sub')).includes('להסבר בשיעור'));
  await click(page, '.practice-end .btn', 'לסמן: תרגלתי');
  ok('practice: the status is offered and set', (await text(page, '.practice-end')).includes('סומן: תרגלתי') && (await page.evaluate(() => JSON.parse(localStorage.getItem('seder.cache.v1')).progress['micro-02'])) === 'practiced');
  await click(page, '.practice-end .rowlink');
  await sleep(600);
  await page.goBack();
  await sleep(600);
  ok('practice: back to the summary, not to a new round', (await text(page, '.end-title')).includes('סיימתם'));
  await click(page, '.practice-end .next-stop');
  await sleep(600);
  ok('practice: on to the next stop', (await path(page)) === '/c/micro/u/micro-03');
  ok('no page errors (rounds)', !errors.length, errors);
  await ctx.close();
});

await section('a round of a whole course', async () => {
  const { ctx, page, errors } = await fresh({ vp: { width: 1280, height: 800 } });
  await open(page, '/c/ir/practice');
  await answer(page);
  await next(page);
  const one = await stored(page, 'round.ir.all');
  ok('course: fifteen questions, none that was practised, from more than one lesson', one.qids.length === 15 && !one.qids.includes('ir-01-q1') && new Set(one.qids.map((q) => q.slice(0, 5))).size > 1, one.qids);
  for (let i = 0; i < 14; i++) { await answer(page); await next(page); }
  ok('course: the end says how much is left and offers another round', (await text(page, '.practice-end')).includes('סיימתם את הסבב') && (await text(page, '.practice-end')).includes('עוד לא תרגלתם 2') && (await text(page, '.practice-end .btn-primary')) === 'עוד סבב', await text(page, '.practice-end'));
  await click(page, '.practice-end .btn-primary');
  await answer(page);
  const two = await stored(page, 'round.ir.all');
  ok('course: the next round brings other questions', !two.qids.some((q) => one.qids.includes(q) && !q.startsWith('ir-2025A')), two.qids);
  // where a quick exam makes sense
  await open(page, '/c/phil/exam');
  ok('quick exam: not with a handful of questions, open ones instead', (await text(page, '.empty')).includes('שאלות פתוחות') && (await page.$eval('.empty .btn', (a) => a.getAttribute('href'))) === '/c/phil/practice?set=open');
  await open(page, '/c/phil?tab=practice');
  ok('practice tab: open questions in place of the quick exam', !(await has(page, 'a[href="/c/phil/exam"]')) && (await has(page, 'a[href="/c/phil/practice?set=open"]')));
  await open(page, '/exams');
  await sleep(2500);
  const rows = await page.evaluate(() => [...document.querySelectorAll('section[aria-labelledby=ex-try] .rowlink')].map((a) => a.getAttribute('href')));
  ok('exams: a quick exam only for courses with ten questions', rows.includes('/c/ir/exam') && rows.includes('/c/micro/exam') && rows.includes('/c/phil/practice?set=open') && !rows.includes('/c/ethics/exam'), rows);
  ok('exams: practice stands before the second date', await page.evaluate(() => !!(document.getElementById('ex-try').compareDocumentPosition(document.getElementById('ex-b')) & Node.DOCUMENT_POSITION_FOLLOWING)));
  ok('no page errors (course round)', !errors.length, errors);
  await ctx.close();
});

await section('card rounds', async () => {
  // three days before the exam, with more terms than fit into one round
  const terms = () => {
    const rows = Array.from({ length: 47 }, (_, i) => ({ term: `מושג בדיקה ${i + 1}`, def: 'הגדרה לדוגמה.' }));
    window.__SEDER_DEV_LESSONS__ = [{ unit_id: 'ethics-02', meta: null, blocks: [{ id: 'con', type: 'concepts', rows }] }];
  };
  const { ctx, page, errors } = await fresh({ date: '2027-02-07T10:00:00Z', before: terms });
  await open(page, '/c/ethics/cards');
  ok('cards: new ones are not counted as due', /^0\s*לחזרה היום\s*47\s*חדשות/.test(await text(page, '.end-counts')) && (await text(page, '.cards-start .btn-primary')) === 'ללמוד חדשות, 20 כרטיסיות', await text(page, '.cards-start'));
  await click(page, '.cards-start .btn-primary');
  ok('cards: a round of twenty', (await text(page, '.practice-count')).includes('נשארו 20'));
  await page.evaluate(async () => {
    const wait = () => new Promise((r) => setTimeout(r, 30));
    for (let i = 0; i < 20; i++) { document.querySelector('.card-foot .btn-primary').click(); await wait(); document.querySelector('.card-yes').click(); await wait(); }
  });
  await sleep(200);
  ok('cards: another round is offered', (await text(page, '.practice-end .btn-primary')) === 'עוד סבב, 20 כרטיסיות', await text(page, '.practice-end'));
  await click(page, '.practice-end .btn-primary');
  ok('cards: and it brings the next ones', (await text(page, '.fcard-term')) === 'מושג בדיקה 21', await text(page, '.fcard-term'));
  const day = (iso) => Date.parse(iso + 'T00:00:00Z') / 864e5;
  await page.evaluate((due) => { const k = 'seder.u.me.cards.ethics'; const b = JSON.parse(localStorage.getItem(k)); for (const id in b) b[id] = { box: 4, due }; localStorage.setItem(k, JSON.stringify(b)); }, day('2027-02-07'));
  await open(page, '/c/ethics/cards?go=due');
  await click(page, '.card-foot .btn-primary');
  await click(page, '.card-yes');
  const after = Object.values(await stored(page, 'cards.ethics')).find((s) => s.box === 5);
  ok('cards: the longest wait still ends the day before the exam', after?.due === day('2027-02-09'), after);
  ok('no page errors (cards)', !errors.length, errors);
  await ctx.close();
});

await section('review before an exam', async () => {
  const near = await fresh({ date: '2027-02-02T10:00:00Z' });
  await open(near.page, '/c/ir');
  ok('review: the first thing on the course page when the exam is near', await near.page.evaluate(() => document.querySelector('.stops').previousElementSibling?.getAttribute('href') === '/c/ir/review'));
  await open(near.page, '/exams');
  ok('review: prominent beside a near exam, a plain link beside a far one', await near.page.evaluate(() => document.querySelector('.exam-review[href="/c/ir/review"]').classList.contains('is-near') && !document.querySelector('.exam-review[href="/c/micro/review"]').classList.contains('is-near')) && (await near.page.$$('.exam-review[href="/c/ir/review"]')).length === 1);
  await near.ctx.close();
  const { ctx, page, errors } = await fresh();
  await open(page, '/c/micro');
  ok('review: after the last stop when the exam is far', await page.evaluate(() => document.querySelector('.stops').nextElementSibling?.getAttribute('href') === '/c/micro/review'));
  await open(page, '/c/micro/review');
  ok('review: folded, only lessons with something to remember', (await page.$$('.review-unit')).length === 1 && !(await has(page, '.review-body')));
  await click(page, '.review-unit summary');
  const body = await text(page, '.review-body');
  ok('review: summary, what to remember and key points of the lesson', body.includes('שמונה סעיפים') && body.includes('פריט לדוגמה שני') && body.includes('נקודת מפתח לדוגמה'), body);
  ok('review: links to the lesson and to practising it', (await has(page, '.review-body a[href="/c/micro/u/micro-02"]')) && (await has(page, '.review-body a[href="/c/micro/u/micro-02/practice"]')));
  await click(page, '.review-unit summary');
  ok('review: folds again', !(await has(page, '.review-body')));
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await sleep(200);
  await page.emulateMediaType('print');
  ok('review: printing opens every lesson and leaves the buttons out', (await has(page, '.review-body')) && (await page.evaluate(() => getComputedStyle(document.querySelector('.review-tools')).display === 'none')));
  await page.emulateMediaType('screen');
  await open(page, '/c/stat/review');
  ok('review: a course with nothing to go over says so', (await text(page, '.empty-title')).includes('עוד אין'));
  // the copies on the device are enough
  await open(page, '/c/micro/review');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await sleep(1200);
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(1800);
  ok('review: works without a connection', (await page.$$('.review-unit')).length === 1, await text(page, '#main'));
  await open(page, '/c/micro/practice').catch(() => {});
  await sleep(1200);
  await answer(page);
  ok('practice: answered without a connection, waiting on the device', Object.keys((await stored(page, 'q.practice')) || {}).length === 1);
  await page.setOfflineMode(false);
  ok('no page errors (review)', !errors.length, errors);
  await ctx.close();
});

await section('first visit, joining, progress', async () => {
  const a = await fresh({ before: () => localStorage.setItem('seder.mock.new', '1') });
  await open(a.page, '/');
  const go = await a.page.evaluate(() => { const g = document.querySelector('.go'); return { href: g?.getAttribute('href'), text: g?.innerText, seen: g?.getBoundingClientRect().bottom < innerHeight }; });
  ok('home: a first visit has a place to start, in sight', go.href === '/c/micro/u/micro-01' && go.text.includes('להתחיל כאן') && go.seen, go);
  await a.ctx.close();
  const j = await fresh({ signedIn: false });
  await open(j.page, '/join');
  for (const [sel, v] of [['input[name=class-code]', 'BAD'], ['input[name=name]', 'דנה בדיקה'], ['input[name=email]', 'new@example.org'], ['input[name=password]', 'longpassword']]) {
    await j.page.focus(sel);
    await j.page.keyboard.type(v);
  }
  await click(j.page, '.pw .iconbtn');
  const pw = await j.page.evaluate(() => { const i = document.querySelector('input[name=password]').getBoundingClientRect(); const b = document.querySelector('.pw .iconbtn').getBoundingClientRect(); const c = getComputedStyle(document.querySelector('input[name=password]')); return b.left < i.left + i.width / 2 ? parseFloat(c.paddingLeft) >= b.right - i.left - 6 : parseFloat(c.paddingRight) >= i.right - b.left - 6; });
  ok('join: the eye does not cover the password', pw);
  await j.page.evaluate(() => document.querySelector('.notice input[type=checkbox]').click());
  await click(j.page, 'button[type=submit]');
  await sleep(700);
  const bad = await j.page.evaluate(() => { const i = document.querySelector('input[name=class-code]'); const r = i.getBoundingClientRect(); return { near: i.closest('.field').querySelector('.form-error')?.textContent.includes('קוד המחזור לא נכון'), focus: document.activeElement === i, seen: r.top > 0 && r.bottom < innerHeight, invalid: i.getAttribute('aria-invalid'), count: document.querySelectorAll('.form-error').length }; });
  ok('join: a wrong code is said at its field, in view', bad.near && bad.focus && bad.seen && bad.invalid === 'true' && bad.count === 1, bad);
  await j.page.keyboard.type('X');
  ok('join: and the message leaves when the code changes', !(await has(j.page, '.form-error')));
  await j.ctx.close();
  const { ctx, page, errors } = await fresh();
  await open(page, '/progress');
  await sleep(2500);
  await page.evaluate(() => [...document.querySelectorAll('.prog-head')].find((b) => b.textContent.includes('יחסים')).click());
  await sleep(300);
  ok('progress: how practice went, beside the unit', (await text(page, '.prog-tally')) === 'תרגול: 1 מתוך 2 נכונות' && (await page.$eval('.prog-tally', (x) => x.getAttribute('href'))) === '/c/ir/u/ir-01/practice', await text(page, '.prog-tally'));
  await open(page, '/search?q=' + encodeURIComponent('אנרכיה סילבוס'));
  await sleep(1800);
  ok('search: words that are not found together are searched apart', await page.evaluate(() => { const t = [...document.querySelectorAll('.resgroup .h-sec')].map((x) => x.innerText); return t.some((x) => x.includes('אנרכיה')) && t.some((x) => x.includes('סילבוס')) && document.querySelectorAll('.result').length > 1; }), await text(page, '.results'));
  ok('no page errors (progress, search)', !errors.length, errors);
  await ctx.close();
});

await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
