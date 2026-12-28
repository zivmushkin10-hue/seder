// Behaviour checks of search, exam mode, flashcards, news, help and backup, on the mock build.
//   BASE_URL=http://localhost:4200 node scripts/study-flows.mjs
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE_URL || 'http://localhost:4173';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const results = [];
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  - ' + extra : ''}`);
const phone = { width: 360, height: 740, isMobile: true, hasTouch: true };
async function fresh(vp = phone) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(vp);
  await page.evaluateOnNewDocument(() => { if (!sessionStorage.getItem('x')) { localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 's@example.org' })); sessionStorage.setItem('x', '1'); } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  return { ctx, page, errors };
}
const open = (page, path) => page.goto(BASE + path, { waitUntil: 'networkidle0' });
const click = async (page, sel, text) => {
  await page.evaluate((sel, text) => { const el = [...document.querySelectorAll(sel)].find((e) => !text || e.textContent.includes(text)); if (!el) throw new Error('missing ' + sel + ' ' + (text || '')); el.click(); }, sel, text);
  await sleep(300);
};
const text = (page, sel) => page.evaluate((s) => document.querySelector(s)?.innerText || '', sel);
const stored = (page, name) => page.evaluate((n) => JSON.parse(localStorage.getItem('seder.u.me.' + n)), name);
const practiceOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('seder.cache.v1')).practice);
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

// ---- search
{
  const { ctx, page, errors } = await fresh();
  await open(page, '/courses');
  ok('search: button in the bar of the courses screen', await page.$('.top a[href="/search"]'));
  await click(page, '.top a[href="/search"]');
  ok('search: the box has the focus', await page.evaluate(() => document.activeElement.type === 'search'));
  // "אנר" is answered late, "אנרכיה" early: only the second may stay on screen
  await page.keyboard.type('אנר');
  await sleep(400);
  await page.keyboard.type('כיה');
  await sleep(1500);
  const r = await page.evaluate(() => ({ url: decodeURIComponent(location.search), groups: [...document.querySelectorAll('.results .h-sec')].map((e) => e.innerText.replace(/\s+\d+$/, '').trim()), marks: [...document.querySelectorAll('mark.hit')].map((m) => m.textContent), first: document.querySelector('.result')?.innerText, raw: /\["|"\]/.test(document.querySelector('.results').innerText) }));
  ok('search: a late answer to an older query is dropped', r.url === '?q=אנרכיה' && r.marks.length > 0 && r.marks.every((m) => m === 'אנרכיה'), JSON.stringify(r.marks));
  ok('search: exact term first, no JSON leftovers', r.groups[0] === 'המושג שחיפשתם' && !r.raw, r.groups.join('|'));
  ok('search: typing leaves one history entry', await page.evaluate(() => history.state.depth === 1));
  await click(page, '.result');
  await sleep(900);
  const t = await page.evaluate(() => { const el = document.querySelector('.is-target'); return { path: location.pathname + location.hash, top: el?.getBoundingClientRect().top, focus: document.activeElement === el }; });
  ok('search: a tap opens the lesson at the block, marked and in view', t.path.startsWith('/c/ir/u/ir-0') && t.top > 0 && t.top < 500 && t.focus, JSON.stringify(t));
  await sleep(2200);
  ok('search: the mark goes away', !(await page.$('.is-target')));
  await page.goBack();
  await sleep(500);
  ok('search: back shows the same results at once', (await page.$$('.result')).length > 0);
  await click(page, '.searchbox .iconbtn');
  ok('search: the query is kept in the recent searches', (await stored(page, 'search.recent'))[0] === 'אנרכיה' && (await text(page, '.rowbtn')).includes('אנרכיה'));
  await click(page, '.linkbtn', 'ניקוי');
  ok('search: recent searches can be cleared', (await stored(page, 'search.recent')) === null && !(await page.$('.rowbtn')));
  await open(page, '/search?q=' + encodeURIComponent('דוגמה'));
  await sleep(600);
  await click(page, '.results .chip', 'מתמטיקה');
  ok('search: course filter', await page.evaluate(() => [...document.querySelectorAll('.result .rowlink-sub')].every((e) => e.innerText.includes('מתמטיקה'))) && page.url().includes('c=math'));
  await open(page, '/search?q=' + encodeURIComponent('סילבוס'));
  await sleep(500);
  await click(page, '.result');
  ok('search: a file opens the viewer', page.url().includes('/file/m/'));
  await open(page, '/search?q=' + encodeURIComponent('ליברליזם'));
  await sleep(500);
  ok('search: a unit without a lesson is labelled and leads to the course', (await text(page, '.result')).includes('בהכנה') && (await page.$('.result[href="/c/ir"]')));
  await open(page, '/search?q=%D7%90');
  ok('search: one letter asks for more', (await text(page, '.search-hint')).includes('שתי אותיות'));
  await page.setOfflineMode(true);
  await page.focus('.searchbox input');
  await page.keyboard.type('נרכיה');
  await sleep(600);
  const off = await text(page, '.empty-title');
  await page.setOfflineMode(false);
  await sleep(900);
  ok('search: offline is said, and the search goes on by itself when the connection is back', off.includes('צריך חיבור') && (await page.$('.result')), off);
  ok('no page errors (search)', !errors.length, errors.join(';'));
  await ctx.close();
}

// ---- mock exam
{
  const { ctx, page, errors } = await fresh();
  await open(page, '/c/ir/u/ir-08');
  const les = await page.evaluate(() => ({ links: [...document.querySelectorAll('.lesson-exams a')].map((a) => a.getAttribute('href')), open: document.querySelectorAll('.lesson-body details.answer[open]').length, kicker: document.querySelector('#x1-q1 .q-kicker').innerText, body: document.querySelector('.lesson-body').innerText.includes('התשובה:') }));
  ok('exam: the lesson links to its two exams and hides the answers', les.links.join() === '/exam/ir-08/1,/exam/ir-08/2' && !les.open && !les.body && les.kicker.includes('מבחן לדוגמה 1, שאלה 1'), JSON.stringify(les));
  await click(page, '.lesson-exams a');
  await sleep(300);
  await click(page, '.btn-primary', 'להתחיל');
  await click(page, '.choice:nth-child(2)');
  await page.focus('.choice.is-picked');
  await page.keyboard.press('ArrowDown');
  await sleep(100);
  ok('exam: arrows move the choice', await page.evaluate(() => document.querySelector('.choice:nth-child(3)').getAttribute('aria-checked') === 'true' && document.activeElement === document.querySelector('.choice:nth-child(3)')));
  await page.keyboard.press('ArrowUp');
  await sleep(100);
  ok('exam: no feedback before submitting', !(await page.$('.is-right, .is-wrong, .feedback')) && !(await practiceOf(page))['ir-08.x1q1']);
  await click(page, '.exam-nav .btn-primary');
  ok('exam: the focus goes to the next question', await page.evaluate(() => document.activeElement.id === 'q-stem'));
  await click(page, '.exam-mark');
  await click(page, '.exam-nav .btn-primary');
  ok('exam: the figure is shown with its question', await page.$('.q-figure svg'));
  await click(page, '.choice:nth-child(1)'); // wrong
  // a reload in the middle, half an hour later
  await page.evaluate(() => { const k = 'seder.u.me.exam.mock.ir-08.1'; const a = JSON.parse(localStorage.getItem(k)); a.startedAt -= 30 * 60000; localStorage.setItem(k, JSON.stringify(a)); });
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(400);
  const again = await page.evaluate(() => ({ clock: document.querySelector('.exam-clock').innerText.trim(), count: document.querySelector('.practice-count').innerText, picked: document.querySelector('.is-picked')?.innerText }));
  ok('exam: a reload keeps the place, the answers and the clock', /^1:29:\d\d$/.test(again.clock) && again.count.includes('שאלה 3') && again.picked?.includes('3 לכל אחת'), JSON.stringify(again));
  await click(page, '.exam-nav-grid');
  const grid = await page.evaluate(() => ({ done: document.querySelectorAll('.qgrid .is-done').length, marked: document.querySelector('.qgrid .is-marked').getAttribute('aria-label'), focus: document.activeElement.innerText }));
  ok('exam: the grid shows what was answered and marked', grid.done === 2 && grid.marked === 'שאלה 2, בלי תשובה, מסומנת לחזרה' && grid.focus === '3', JSON.stringify(grid));
  await click(page, '.qgrid li:nth-child(7) button');
  await sleep(200);
  await page.type('textarea', 'תשובה שלי');
  ok('exam: nothing wider than a 360px phone', await noOverflow(page));
  // offline from here: leaving, coming back, submitting
  await page.goBack();
  await sleep(300);
  ok('exam: leaving shows the attempt that waits', (await text(page, '.exam-active')).includes('3 מתוך 8') && !page.url().includes('go=1'), await text(page, '.exam-active'));
  await click(page, '.exam-active .btn-primary');
  ok('exam: resuming returns to the same question', (await page.$eval('textarea', (t) => t.value)) === 'תשובה שלי');
  // time is up
  await page.evaluate(() => { const k = 'seder.u.me.exam.mock.ir-08.1'; const a = JSON.parse(localStorage.getItem(k)); a.startedAt -= 100 * 60000; localStorage.setItem(k, JSON.stringify(a)); });
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(500);
  ok('exam: at zero a clear message, the answers stay', (await text(page, '.exam-up')).includes('הזמן נגמר') && (await text(page, '.exam-clock')).trim() === '0:00' && (await page.$eval('textarea', (t) => t.value)) === 'תשובה שלי');
  await click(page, '.exam-up .btn');
  ok('exam: the confirmation counts what is empty', (await text(page, '.exam-confirm')).includes('5 שאלות נשארו בלי תשובה'), await text(page, '.exam-confirm'));
  await page.setOfflineMode(true);
  await click(page, '.sheet-foot .btn-primary', 'הגשה');
  await sleep(300);
  const res = await text(page, '.exam-score');
  ok('exam: score of the choice questions, said to be unofficial', /1\s*מתוך 6/.test(res) && res.includes('לא ציון רשמי') && res.includes('4 בלי תשובה') && res.includes('אחרי שהזמן נגמר'), res.replace(/\n/g, ' '));
  const p1 = await practiceOf(page);
  ok('exam: only answered choice questions reach the practice results', p1['ir-08.x1q1'] === 'right' && p1['ir-08.x1q3'] === 'wrong' && !('ir-08.x1q2' in p1) && !('ir-08.x1q7' in p1));
  ok('exam: results wait on the device while offline', (await page.evaluate(() => localStorage.getItem('seder.u.me.q.practice'))).includes('ir-08.x1q3'));
  await page.setOfflineMode(false);
  await sleep(800);
  ok('exam: and are sent when the connection is back', (await page.evaluate(() => localStorage.getItem('seder.u.me.q.practice'))) === null);
  ok('exam: every question can be reviewed', (await page.$$('.rev')).length === 8);
  await page.evaluate(() => document.querySelectorAll('.rev').forEach((d) => (d.open = true)));
  ok('exam: the review shows the right option, the own one and the explanation', await page.evaluate(() => { const t = document.querySelector('.rev-wrong').innerText; return t.includes('התשובה הנכונה') && t.includes('התשובה שלכם') && t.includes('הסבר לדוגמה'); }));
  await click(page, '.rev .must-check input');
  ok('exam: ticking a point suggests a grade', await page.$('.rev .grade-partial.is-suggest'));
  await click(page, '.rev .grade-partial');
  ok('exam: a self-checked question is saved and stays out of the score', (await practiceOf(page))['ir-08.x1q7'] === 'partial' && /1\s*מתוך 6/.test(await text(page, '.exam-score')));
  ok('exam: the result fits a 360px phone', await noOverflow(page));
  await click(page, '.exam-result > .btn-primary');
  await sleep(600);
  ok('exam: practising the mistakes', (await text(page, '.practice-top')).includes('מתוך 6') && (await text(page, '.practice-top')).includes('הטעויות מהמבחן'), await text(page, '.practice-top'));
  await click(page, '.top .iconbtn');
  await sleep(300);
  ok('exam: and back to the result', await page.$('.exam-score'));
  await open(page, '/c/ir/practice');
  await sleep(400);
  await click(page, '.choice, .ask-check');
  await click(page, '.ask-check').catch(() => {});
  const mixed = (await stored(page, 'round.ir.all'))?.qids || [];
  ok('exam: mock questions stay out of the mixed practice', mixed.length === 15 && !mixed.some((q) => q.startsWith('ir-08')), mixed.join());
  await open(page, '/exam/ir-08/9');
  ok('exam: an exam that does not exist', (await text(page, '.empty-title')).includes('לא נמצא'));
  ok('no page errors (exam)', !errors.length, errors.join(';'));
  await ctx.close();
}

// ---- quick exam, and signing out
{
  const { ctx, page, errors } = await fresh();
  await open(page, '/c/ir/exam');
  await click(page, '.chip', 'בלי שעון');
  await click(page, '.btn-primary', 'להתחיל');
  const a = await stored(page, 'exam.quick.ir');
  ok('quick exam: ten questions without a clock, none from a mock exam', a.qids.length === 10 && a.minutes === null && !(await page.$('.exam-clock')) && !a.qids.some((q) => q.startsWith('ir-08')) && !a.qids.includes('ir-2025A-12') && !a.qids.includes('ir-2025B-3'));
  await click(page, '.exam-nav-grid');
  await click(page, '.sheet-foot .btn-primary');
  await click(page, '.sheet-foot .btn-primary', 'הגשה');
  await click(page, '.end-actions .btn', 'מבחן נוסף');
  await click(page, '.chip', '25');
  await click(page, '.chip', 'עם שעון');
  await click(page, '.btn-primary', 'להתחיל');
  const b = await stored(page, 'exam.quick.ir');
  ok('quick exam: the next one avoids the questions of the last one', b.qids.length === 25 && b.minutes === 50 && b.qids.filter((q) => a.qids.includes(q)).length === 4, String(b.qids.filter((q) => a.qids.includes(q)).length)); // 31 questions fit: 21 fresh ones and 4 repeats
  await open(page, '/me');
  await click(page, '.btn', 'יציאה מהחשבון');
  await sleep(300);
  ok('signing out removes the exam from the device', await page.evaluate(() => !Object.keys(localStorage).some((k) => k.includes('.exam.'))));
  ok('no page errors (quick exam)', !errors.length, errors.join(';'));
  await ctx.close();
}

// ---- flashcards
{
  const { ctx, page, errors } = await fresh({ width: 1280, height: 800 });
  await open(page, '/c/ir?tab=practice');
  await click(page, '.cta', 'כרטיסיות');
  ok('cards: the same term is there once per lesson', /11\s*חדשות/.test(await text(page, '.end-counts')));
  await page.select('.cards-start select', 'ir-02');
  await sleep(200);
  await click(page, '.cards-start .btn-primary');
  ok('cards: the definition is hidden at first', !(await page.$('.fcard-back')));
  await page.focus('.card-foot .btn');
  await page.keyboard.press('Enter');
  await sleep(100);
  ok('cards: the definition and the lesson link', (await text(page, '.fcard-back')).includes('הגדרה אחרת') && (await page.$('.fcard-back a[href*="/c/ir/u/ir-02"]')));
  await page.keyboard.press('2');
  await sleep(100);
  await page.keyboard.press('1'); // ignored: the card is not turned yet
  ok('cards: "again" puts the card at the end', (await text(page, '.fcard-term')) === 'שחקן' && (await text(page, '.practice-count')).includes('נשארו 2'));
  for (let i = 0; i < 2; i++) { await page.keyboard.press('Enter'); await sleep(80); await page.keyboard.press('1'); await sleep(80); }
  const boxes = await stored(page, 'cards.ir');
  ok('cards: the round ends and the boxes are kept', (await text(page, '.end-title')).includes('סיימתם') && boxes['ir-02|אנרכיה'].box === 2 && boxes['ir-02|שחקן'].box === 2, JSON.stringify(boxes));
  await click(page, '.end-actions .btn-primary');
  await sleep(200);
  ok('cards: nothing is due again today', (await text(page, '.cards-start')).includes('אין כרטיסיות לחזרה היום'));
  ok('no page errors (cards)', !errors.length, errors.join(';'));
  await ctx.close();
}

// ---- news, help, backup
{
  const { ctx, page, errors } = await fresh();
  await open(page, '/');
  ok('news: not on the home page', !(await page.$('.newslist')) && !(await page.$('a[href="/news"]')));
  await open(page, '/');
  await click(page, '.welcome a');
  ok('help: opened from the card', page.url().endsWith('/help') && (await text(page, '.help')).includes('אינם רשמיים'));
  await open(page, '/');
  ok('help: the card is shown once', !(await page.$('.welcome')));
  await open(page, '/help');
  await click(page, 'a[href="/news"]');
  const n = await page.evaluate(() => ({ rows: document.querySelectorAll('.newslist > li').length, text: document.querySelector('.newslist').innerText, marks: document.querySelectorAll('.badge-new').length }));
  ok('news: opened from help, the whole list, lessons of one day in one row, nothing "updated"', n.rows > 6 && n.text.includes('4 שיעורים חדשים ביחב"ל') && !n.text.includes('עודכן') && !n.text.includes('מחוץ לחלון'), n.text.replace(/\n+/g, ' | '));
  ok('news: nothing is marked on a first visit', n.marks === 0);
  await page.evaluate(() => localStorage.setItem('seder.u.me.news.visit', JSON.stringify({ since: null, last: Date.now() - 1.5 * 864e5 })));
  await page.reload({ waitUntil: 'networkidle0' });
  ok('news: what came after the last visit is marked, also after a reload', (await page.$$('.badge-new')).length === 3 && (await page.reload({ waitUntil: 'networkidle0' }), (await page.$$('.badge-new')).length === 3));
  await open(page, '/me');
  ok('help: linked from the profile', await page.$('.profile-help[href="/help"]'));
  await open(page, '/admin/backup');
  const file = page.evaluate(() => new Promise((res) => { const orig = URL.createObjectURL; URL.createObjectURL = (b) => { b.text().then(res); return orig(b); }; }));
  await click(page, '.adm-form .btn-primary');
  const json = JSON.parse(await file);
  await sleep(400);
  ok('backup: every content table, no members and no names of uploaders', Object.keys(json.tables).length === 10 && json.counts.lessons > 10 && !/uploader|user_id|@example|display_name|is_mine/.test(JSON.stringify(json)), JSON.stringify(json.counts));
  ok('backup: the file name has the date', /pachmist-backup-\d{4}-\d\d-\d\d\.json/.test(await text(page, '.adm-form')));
  await page.evaluate(() => localStorage.setItem('seder.mock.backup', 'fail'));
  await click(page, '.adm-form .btn-primary');
  await sleep(2200);
  ok('backup: a failure is said and nothing is downloaded', (await text(page, '.errbox')).includes('ולא ירד קובץ') && !(await text(page, '.adm-form')).includes('הגיבוי מוכן'));
  ok('no page errors (news, help, backup)', !errors.length, errors.join(';'));
  await ctx.close();
}

// ---- a Latin phrase in brackets that breaks over two lines: every bracket stays on its own side
{
  const { ctx, page } = await fresh();
  await open(page, '/c/ir/u/ir-04');
  const r = await page.evaluate(() => {
    const host = document.querySelector('#b-ex .example-text p');
    const bdi = host.querySelector('bdi');
    const box = (node, i) => { const g = document.createRange(); g.setStart(node, i); g.setEnd(node, i + 1); return g.getBoundingClientRect(); };
    for (let w = 110; w < 330; w += 2) {
      host.style.width = w + 'px';
      const t = bdi.firstChild;
      const a = box(t, 0);
      const z = box(t, t.length - 1);
      if (z.top <= a.top + 4) continue;
      const before = bdi.previousSibling;
      const after = bdi.nextSibling;
      const open = box(before, before.length - 1);
      const close = box(after, 0);
      return { w, phrase: bdi.textContent, open: before.data.slice(-1) + (Math.abs(open.top - a.top) < 4 && open.left >= a.right - 1), close: after.data[0] + (Math.abs(close.top - z.top) < 4 && close.right <= box(t, t.data.lastIndexOf(' ') + 1).left + 1) };
    }
    return null;
  });
  ok('bidi: "(security dilemma)" broken over two lines keeps its brackets on the right sides', r?.phrase === 'security dilemma' && r.open === '(true' && r.close === ')true', JSON.stringify(r));
  await ctx.close();
}
await browser.close();
console.log(results.join('\n'));
process.exitCode = results.some((r) => r.startsWith('FAIL')) ? 1 : 0;
