// Behaviour checks on the mock build (vite preview on :4173).
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE_URL || 'http://localhost:4173';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const results = [];
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
const clickText = (page, sel, text) => page.evaluate((sel, text) => { const el = [...document.querySelectorAll(sel)].find((e) => !text || e.textContent.includes(text)); if (!el) throw new Error('missing ' + sel + ' ' + text); el.click(); }, sel, text);
const type = async (page, sel, v) => { await page.focus(sel); await page.keyboard.type(v); };
async function fresh(signedIn, vp = { width: 390, height: 844, isMobile: true, hasTouch: true }) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(vp);
  if (signedIn) await page.evaluateOnNewDocument(() => localStorage.getItem('seder.mock.session') === null && !sessionStorage.getItem('x') && (localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 's@example.org' })), sessionStorage.setItem('x', '1')));
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { ctx, page, errors };
}

// 1. deep link with #anchor survives sign-in
{
  const { ctx, page, errors } = await fresh(false);
  await page.goto(BASE + '/c/ir/u/ir-04#b-t1', { waitUntil: 'networkidle0' });
  ok('anon deep link shows sign-in, URL untouched', (await page.$('.auth')) && page.url().endsWith('/c/ir/u/ir-04#b-t1'));
  ok('no lesson text before sign-in', !(await page.evaluate(() => document.body.innerText.includes('הנחות היסוד'))));
  await type(page, 'input[name=email]', 'a@example.org');
  await type(page, 'input[name=password]', 'wrongwrong');
  await clickText(page, 'button[type=submit]');
  await sleep(700);
  ok('wrong password shows Hebrew error', await page.evaluate(() => document.querySelector('.form-error')?.textContent.includes('לא נכונים')));
  await page.evaluate(() => { const i = document.querySelector('input[name=password]'); i.value = ''; });
  await page.click('input[name=password]', { clickCount: 3 });
  await page.keyboard.type('a-good-password'); // 12 letters or digits in a row would be taken for the class code
  await clickText(page, 'button[type=submit]');
  await sleep(2500);
  const y = await page.evaluate(() => ({ lesson: !!document.querySelector('.lesson'), top: document.getElementById('b-t1')?.getBoundingClientRect().top }));
  ok('after sign-in the lesson opens at the anchor', y.lesson && y.top != null && y.top < 400 && y.top > 0, JSON.stringify(y));
  ok('no page errors (deep link)', errors.length === 0, errors.join(';'));
  await ctx.close();
}
// 2. join errors + success
{
  const { ctx, page } = await fresh(false);
  await page.goto(BASE + '/join', { waitUntil: 'networkidle0' });
  const fill = async (code) => {
    for (const [sel, v] of [['input[name=class-code]', code], ['input[name=name]', 'דנה בדיקה'], ['input[name=email]', 'new@example.org'], ['input[name=password]', 'longpassword']]) {
      await page.focus(sel);
      await page.keyboard.down('Control');
      await page.keyboard.press('KeyA');
      await page.keyboard.up('Control');
      await page.keyboard.press('Backspace');
      await page.keyboard.type(v);
    }
  };
  await fill('BAD');
  await clickText(page, 'button[type=submit]');
  await sleep(300);
  ok('join without consent is blocked with a message', await page.evaluate(() => !!document.querySelector('.form-error') || !document.querySelector('form').checkValidity()));
  await page.click('.notice input[type=checkbox]');
  for (const [code, word] of [['BAD', 'קוד המחזור לא נכון'], ['FULL', 'נוצלו'], ['SLOW', 'יותר מדי ניסיונות']]) {
    await fill(code);
    await clickText(page, 'button[type=submit]');
    await sleep(600);
    ok(`join error ${code}`, await page.evaluate((w) => document.querySelector('.form-error')?.textContent.includes(w), word));
  }
  await fill('OKCODE');
  await clickText(page, 'button[type=submit]');
  await sleep(2500);
  ok('join success lands on home', await page.evaluate(() => !!document.querySelector('.next')) && page.url().replace(BASE, '') === '/');
  await ctx.close();
}
// 3. sheet + back button, report submit, status + offline queue
{
  const { ctx, page, errors } = await fresh(true);
  await page.goto(BASE + '/c/ir/u/ir-04', { waitUntil: 'networkidle0' });
  await sleep(500);
  await clickText(page, '#b-s1 .blk-report');
  await sleep(300);
  ok('report sheet opens', !!(await page.$('.sheet')));
  await page.goBack();
  await sleep(300);
  ok('back closes the sheet and stays on the lesson', !(await page.$('.sheet')) && page.url().endsWith('/c/ir/u/ir-04'));
  await clickText(page, '#b-s1 .blk-report');
  await sleep(200);
  await clickText(page, '.sheet .chip', 'טעות בתוכן');
  await type(page, '.sheet textarea', 'בדיקה אוטומטית של דיווח');
  await clickText(page, '.sheet-foot .btn-primary');
  await sleep(700);
  ok('report sent, sheet closed, still on lesson', !(await page.$('.sheet')) && page.url().endsWith('/c/ir/u/ir-04'));
  await page.keyboard.press('Escape');
  // status offline -> queued -> online -> flushed
  await page.setOfflineMode(true);
  await sleep(200);
  await clickText(page, '.foot .status-opt', 'למדתי');
  await sleep(500);
  const q1 = await page.evaluate(() => localStorage.getItem('seder.progressQueue.v1'));
  ok('offline status change is queued', q1.includes('ir-04') && (await page.evaluate(() => !!document.querySelector('.status-wait'))), q1);
  await page.setOfflineMode(false);
  await sleep(1500);
  ok('queue flushes after reconnect', (await page.evaluate(() => localStorage.getItem('seder.progressQueue.v1'))) === '{}');
  ok('no page errors (lesson flows)', errors.length === 0, errors.join(';'));
  // offline reload: shell from the service worker, lesson from IndexedDB
  await page.evaluate(() => navigator.serviceWorker.ready);
  await sleep(1500);
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch((e) => errors.push('reload ' + e.message));
  await sleep(2500);
  const off = await page.evaluate(() => ({ lesson: !!document.querySelector('.lesson-body'), bar: !!document.querySelector('.offbar'), saved: document.body.innerText.includes('העותק שנשמר') }));
  ok('offline reload: app shell + saved lesson', off.lesson && off.bar && off.saved, JSON.stringify(off));
  await page.setOfflineMode(false);
  await ctx.close();
}
// 4. summary upload: three photos -> one PDF
{
  const { ctx, page, errors } = await fresh(true);
  await page.goto(BASE + '/summaries/new', { waitUntil: 'networkidle0' });
  const info = await page.evaluate(async () => {
    const mk = async (i) => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const x = c.getContext('2d'); x.fillStyle = ['#fee', '#efe', '#eef'][i]; x.fillRect(0, 0, 3000, 2000); x.fillStyle = '#000'; x.font = '200px sans-serif'; x.fillText('page ' + (i + 1), 300, 600); const b = await new Promise((r) => c.toBlob(r, 'image/png')); return new File([b], `דף ${i + 1}.png`, { type: 'image/png' }); };
    const dt = new DataTransfer();
    for (let i = 0; i < 3; i++) dt.items.add(await mk(i));
    const input = document.querySelector('.drop input');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return [...dt.files].reduce((s, f) => s + f.size, 0);
  });
  await sleep(300);
  await page.select('.pair select', 'math');
  await page.evaluate(() => [...document.querySelectorAll('.check input')].pop().click());
  // capture the file handed to the API by wrapping File construction is not possible; read it from the picked note + result list
  await clickText(page, 'button[type=submit]');
  await sleep(6000);
  const after = await page.evaluate(() => ({ url: location.pathname + location.search, first: document.querySelector('.sum')?.innerText || '', err: document.querySelector('.form-error')?.textContent }));
  ok('photos merged to one PDF and uploaded', after.url.startsWith('/summaries') && after.first.includes('PDF') && after.first.includes('שלי'), JSON.stringify({ ...after, rawBytes: info }));
  ok('no page errors (upload)', errors.length === 0, errors.join(';'));
  await ctx.close();
}
// 5. practice results are saved; .ics content
{
  const { ctx, page } = await fresh(true);
  await page.goto(BASE + '/c/math/u/math-03/practice', { waitUntil: 'networkidle0' });
  await clickText(page, '.choice:nth-child(3)');
  await clickText(page, '.btn-primary', 'בדיקה');
  await sleep(400);
  ok('correct answer is marked right', await page.evaluate(() => document.querySelector('.feedback-h')?.textContent === 'נכון'));
  ok('practice result cached locally', await page.evaluate(() => JSON.parse(localStorage.getItem('seder.cache.v1')).practice['math-03-q1'] === 'right'));
  await page.goto(BASE + '/exams', { waitUntil: 'networkidle0' });
  const ics = await page.evaluate(async () => {
    const orig = URL.createObjectURL; let text = '';
    URL.createObjectURL = (b) => { b.text().then((t) => (text = t)); return orig(b); };
    [...document.querySelectorAll('.exam .btn')][0].click();
    await new Promise((r) => setTimeout(r, 300));
    return text;
  });
  ok('.ics has a timed event in Asia/Jerusalem', /BEGIN:VEVENT/.test(ics) && /DTSTART;TZID=Asia\/Jerusalem:20270122T090000/.test(ics) && /SUMMARY:מבחן מועד א: מבוא למיקרו/.test(ics), ics.split('\r\n').slice(6, 10).join(' / '));
  await ctx.close();
}
// 6. student role cannot see admin; admin link hidden
{
  const { ctx, page } = await fresh(true);
  await page.evaluateOnNewDocument(() => localStorage.setItem('seder.mock.role', 'student'));
  await page.goto(BASE + '/admin/materials', { waitUntil: 'networkidle0' });
  await sleep(500);
  ok('student sees the "admin only" screen', await page.evaluate(() => document.body.innerText.includes('פתוח רק למנהל') && !document.querySelector('.dropzone')));
  await ctx.close();
}
// 7. lesson blocks in the final data format (sample lesson ir-04)
{
  const { ctx, page, errors } = await fresh(true, { width: 1280, height: 800 });
  await page.goto(BASE + '/c/ir/u/ir-04', { waitUntil: 'networkidle0' });
  await sleep(500);
  const r = await page.evaluate(() => {
    const text = (sel) => document.querySelector(sel)?.innerText || '';
    const body = document.querySelector('.lesson').innerText;
    return {
      raw: /\[object|lec-20|ir-20\d\d[AB]/.test(body),
      minutes: /\d:\d\d/.test(text('#b-listen') + text('#b-s1') + text('#b-con')),
      note: text('.lesson-head').includes('על המקורות'),
      listen: text('#b-listen'),
      recLinks: [...document.querySelectorAll('#b-listen a.rec-link')].map((a) => a.getAttribute('href')),
      recs: document.querySelectorAll('#b-listen .rec').length,
      from: text('#b-s1 .sec-meta'),
      refs: [...document.querySelectorAll('#b-s1 .refs .rchip')].map((e) => e.innerText.trim()),
      refLink: document.querySelector('#b-s1 .refs a.rchip')?.getAttribute('href'),
      subTag: document.querySelector('#b-s1a .sec-h')?.tagName,
      tocSub: !!document.querySelector('.toc-side .toc-sub a[href="#b-s1a"]'),
      mdTable: !!document.querySelector('#b-s1a .md .tbl th[scope=row]') && document.querySelector('#b-s1a .md .tbl td')?.dataset.label === 'גישה א',
      cellMd: !!document.querySelector('#b-t1 td strong') && !!document.querySelector('#b-t1 td code') && !text('#b-t1').includes('**'),
      textBlock: text('#b-tx').includes('פסקה לדוגמה'),
      callouts: [...document.querySelectorAll('.callout-h')].map((e) => e.innerText.trim()),
      kicker: text('#b-pe1 .q-kicker'),
      badges: text('#b-pe2 .badges'),
    };
  });
  ok('lesson: no raw objects or ids in the text', !r.raw);
  ok('lesson: no minute-level times', !r.minutes);
  ok('lesson: sources note under the header', r.note);
  ok('lesson: recordings grouped by date, link only where a url exists', r.recs === 2 && r.listen.includes('הקלטות לשיעור הזה') && r.listen.includes('הרצאה 17.11.26') && r.listen.includes('הרצאה 24.11.26') && r.recLinks.length === 1 && r.recLinks[0].startsWith('https://'), JSON.stringify(r.recLinks));
  ok('lesson: section says which recording it comes from', r.from.includes('מתוך הרצאה 17.11.26'), r.from);
  ok('lesson: one ref chip per recording, slides as chips', r.refs.join('|') === 'הרצאה 17.11.26|שקף 4' && !!r.refLink, r.refs.join('|'));
  ok('lesson: sub-section has a smaller heading and nests in the contents', r.subTag === 'H4' && r.tocSub, r.subTag);
  ok('lesson: markdown table gets the responsive table markup', r.mdTable);
  ok('lesson: table cells render inline markdown', r.cellMd);
  ok('lesson: text block renders', r.textBlock);
  ok('lesson: callout labels', ['סתירה במקורות', 'עמדת המרצה', 'לבדיקה', 'טיפ למבחן', 'לא הוקלט'].every((l) => r.callouts.includes(l)), r.callouts.join('|'));
  ok('lesson: past-exam ids shown as labels', r.kicker.includes('2026 מועד א, שאלה 7') && r.kicker.includes('2025 מועד ב, שאלה 11'), r.kicker);
  ok('lesson: unofficial + disputed badges', r.badges.includes('תשובה לא רשמית') && r.badges.includes('שנוי במחלוקת'), r.badges);
  await page.evaluate(() => document.querySelectorAll('#b-pe2 details, #b-pe3 details').forEach((d) => (d.open = true)));
  const a = await page.evaluate(() => ({ pe2: document.querySelector('#b-pe2').innerText, pe3: document.querySelector('#b-pe3').innerText, marked: !!document.querySelector('#b-pe3 .is-right') }));
  ok('lesson: open past-exam question shows model answer and must-include', a.pe2.includes('תשובה לדוגמה: כאשר') && a.pe2.includes('מה חייב להופיע'));
  ok('lesson: undecided question shows the open-key notice and no answer', a.pe3.includes('שאלה פתוחה: אין מפתח רשמי, התשובה לא הוכרעה') && !a.pe3.includes('התשובה:') && !a.marked);
  ok('no page errors (lesson format)', errors.length === 0, errors.join(';'));
  await ctx.close();
}
// 8. practice: open past-exam question is self-graded, an undecided one is not graded at all
{
  const { ctx, page, errors } = await fresh(true);
  await page.goto(BASE + '/c/ir/u/ir-04/practice?set=past', { waitUntil: 'networkidle0' });
  await sleep(300);
  const k1 = await page.evaluate(() => document.querySelector('.qcard').innerText);
  ok('practice: exam label instead of the raw id', k1.includes('2026 מועד א, שאלה 7') && !/ir-20/.test(k1), k1.slice(0, 80));
  await clickText(page, '.choice:nth-child(2)');
  await clickText(page, '.btn-primary', 'בדיקה');
  await sleep(300);
  ok('practice: decided question is graded', await page.evaluate(() => document.querySelector('.feedback-h')?.textContent === 'נכון'));
  await clickText(page, '.btn-primary', 'לשאלה הבאה');
  await sleep(300);
  await clickText(page, '.btn-primary', 'הצגת התשובה');
  await sleep(300);
  const open = await page.evaluate(() => ({ text: document.querySelector('.qcard').innerText, checks: document.querySelectorAll('.must-check input').length }));
  ok('practice: open past-exam question is self-graded with must-include', open.checks === 2 && open.text.includes('תשובה לא רשמית') && open.text.includes('שנוי במחלוקת') && open.text.includes('היקף: עד 30 מילים'), String(open.checks));
  await clickText(page, '.grade-btn', 'חלקית');
  await sleep(300);
  await clickText(page, '.btn-primary', 'לשאלה הבאה');
  await sleep(300);
  await clickText(page, '.choice:nth-child(1)');
  await clickText(page, '.btn-primary', 'הצגת ההסבר');
  await sleep(400);
  const un = await page.evaluate(() => ({ text: document.querySelector('.feedback')?.innerText || '', marks: document.querySelectorAll('.choice.is-right, .choice.is-wrong').length, saved: Object.keys(JSON.parse(localStorage.getItem('seder.cache.v1')).practice) }));
  ok('practice: undecided question is not graded and nothing is saved for it', un.text.includes('שאלה פתוחה: אין מפתח רשמי, התשובה לא הוכרעה') && un.marks === 0 && !un.saved.includes('ir-2025A-12') && un.saved.includes('ir-2026A-7'), JSON.stringify(un.saved));
  ok('no page errors (practice format)', errors.length === 0, errors.join(';'));
  await ctx.close();
}
await browser.close();
console.log(results.join('\n'));
process.exitCode = results.some((r) => r.startsWith('FAIL')) ? 1 : 0;
