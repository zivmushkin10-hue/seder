// Visual check: screenshots of the MOCK build served by `vite preview --outDir dist-mock`.
// usage: node scripts/shots.mjs [name filter, a regular expression] ; output in /tmp/shots
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.SHOT_BASE || 'http://localhost:4173';
const OUT = process.env.SHOT_OUT || '/tmp/shots';
const filter = process.argv[2] || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const click = async (page, sel, text) => {
  await page.evaluate(
    (sel, text) => {
      const els = Array.from(document.querySelectorAll(sel));
      const el = text ? els.find((e) => e.textContent.includes(text)) : els[0];
      if (!el) throw new Error('not found: ' + sel + ' ' + (text || ''));
      el.click();
    },
    sel,
    text,
  );
  await sleep(350);
};

const scenes = [
  { name: 'join', path: '/join', anon: true },
  { name: 'signin', path: '/', anon: true },
  { name: 'home', path: '/' },
  { name: 'courses', path: '/courses' },
  { name: 'course', path: '/c/ir' },
  { name: 'course-unit', path: '/c/ir', run: async (p) => click(p, '.stop-ring') },
  { name: 'course-materials', path: '/c/ir?tab=materials' },
  { name: 'course-practice', path: '/c/ir?tab=practice' },
  { name: 'lesson-top', path: '/c/ir/u/ir-04' },
  { name: 'lesson-table', path: '/c/ir/u/ir-04#b-t1' },
  { name: 'lesson-concepts', path: '/c/ir/u/ir-04#b-con' },
  { name: 'lesson-answer', path: '/c/ir/u/ir-04#b-pe1', run: async (p) => { await p.evaluate(() => document.querySelectorAll('#b-pe1 .choice:first-child, #b-pe1 .ask-check, #b-pe2 .ask-check').forEach((b) => b.click())); } },
  { name: 'lesson-report', path: '/c/ir/u/ir-04#b-s2', run: async (p) => { await click(p, '#b-s2 .blk-report'); await click(p, '.sheet .chip', 'סותר'); } },
  { name: 'lesson-math', path: '/c/math/u/math-03', run: async () => sleep(900) },
  { name: 'practice-question', path: '/c/ir/u/ir-04/practice', run: async (p) => { await click(p, '.grade-btn, .btn-primary', 'הצגת התשובה').catch(() => {}); } },
  { name: 'practice-choice', path: '/c/ir/u/ir-04/practice', run: async (p) => { for (let i = 0; i < 2; i++) { await click(p, '.btn-primary', 'הצגת התשובה'); await click(p, '.grade-btn', 'ידעתי'); await click(p, '.btn-primary', 'לשאלה הבאה'); } await click(p, '.choice:nth-child(1)'); } },
  { name: 'practice-feedback', path: '/c/ir/u/ir-04/practice', run: async (p) => { for (let i = 0; i < 2; i++) { await click(p, '.btn-primary', 'הצגת התשובה'); await click(p, '.grade-btn', 'ידעתי'); await click(p, '.btn-primary', 'לשאלה הבאה'); } await click(p, '.choice:nth-child(1)'); await click(p, '.btn-primary', 'בדיקה'); } },
  { name: 'practice-end', path: '/c/math/u/math-03/practice', run: async (p) => { await click(p, '.choice:nth-child(1)'); await click(p, '.btn-primary', 'בדיקה'); await click(p, '.btn-primary', 'לסיכום'); } },
  { name: 'progress', path: '/progress' },
  { name: 'summaries', path: '/summaries' },
  { name: 'summary-upload', path: '/summaries/new' },
  { name: 'exams', path: '/exams' },
  { name: 'profile', path: '/me' },
  { name: 'viewer', path: '/file/m/00000000-0000-4000-8000-000000000006' },
  { name: 'admin-reports', path: '/admin/reports' },
  { name: 'admin-materials', path: '/admin/materials', run: async (p) => {
      // simulate picking a folder: build File objects with webkitRelativePath
      await p.evaluate(() => {
        const input = document.querySelector('.dropzone input[webkitdirectory]');
        const mk = (rel, size) => { const f = new File([new Uint8Array(size)], rel.split('/').pop()); Object.defineProperty(f, 'webkitRelativePath', { value: rel }); return f; };
        const files = [
          mk('סמסטר א/מתמטיקה א/תרגול מיכל - קבצים מרווחים/תרגול 4-5- גבולות- מרווח.pdf', 700000),
          mk('סמסטר א/מתמטיקה א/תרגול מיכל - קבצים מלאים/דף סיכום - חוקי חזקות.pdf', 90000),
          mk('סמסטר א/מבוא ליחסים בינלאומיים/ריאליזם וניאו-ריאליזם/IR 5-6 Realism Expanded.pptx', 4200000),
          mk('סמסטר א/אתיקה/סילבוס - אתיקה.pdf', 150000),
          mk('סמסטר א/הקלטות/שיעור ארוך.mp4', 60 * 1024 * 1024),
          mk('סמסטר א/שונות/קובץ בלי קורס.pdf', 20000),
          mk('סמסטר א/.DS_Store', 10),
        ];
        const dt = new DataTransfer();
        files.forEach((f) => dt.items.add(f));
        // DataTransfer drops webkitRelativePath, so hand the list to the handler directly
        Object.defineProperty(input, 'files', { value: files, configurable: true });
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await sleep(300);
    } },
];
// extra views of the uploader: the queue, the queue after uploading, and the table
const pickFolder = scenes[scenes.length - 1].run;
scenes.push(
  { name: 'admin-upload-list', path: '/admin/materials', run: async (p) => { await pickFolder(p); await p.evaluate(() => document.querySelector('.up-actions').scrollIntoView()); } },
  { name: 'admin-upload-done', path: '/admin/materials', run: async (p) => { await pickFolder(p); await click(p, '.up-actions .btn-primary'); await sleep(5000); await p.evaluate(() => document.querySelector('.up-summary').scrollIntoView({ block: 'center' })); } },
  { name: 'admin-table', path: '/admin/materials', run: async (p) => { await p.evaluate(() => document.querySelector('#mt-h').scrollIntoView()); } },
  { name: 'admin-members', path: '/admin/members' },
  { name: 'admin-summaries', path: '/admin/summaries' },
  { name: 'course-past', path: '/c/ir?tab=past' },
);
// search, exam mode, flashcards, news, help, backup
const answerSome = async (p) => {
  await click(p, '.exam-start .btn-primary', 'להתחיל');
  await click(p, '.choice:nth-child(2)');
  await click(p, '.exam-nav .btn-primary');
  await click(p, '.exam-mark');
  await click(p, '.exam-nav .btn-primary');
};
const submit = async (p) => {
  await click(p, '.exam-nav-grid');
  await click(p, '.sheet-foot .btn-primary');
  await click(p, '.sheet-foot .btn-primary', 'הגשה');
};
/** Moves the stored start of the running exam back. */
const ageExam = (minutes) => (p) =>
  p.evaluate((m) => {
    const k = Object.keys(localStorage).find((x) => x.includes('.exam.mock.'));
    const a = JSON.parse(localStorage.getItem(k));
    a.startedAt -= m * 60000;
    localStorage.setItem(k, JSON.stringify(a));
    location.reload();
  }, minutes);
scenes.push(
  { name: 'search-start', path: '/search', store: { 'search.recent': ['אנרכיה', 'proxy war'] } },
  { name: 'search-results', path: '/search?q=' + encodeURIComponent('אנרכיה') },
  { name: 'search-latin', path: '/search?q=' + encodeURIComponent('security dilemma') },
  { name: 'search-none', path: '/search?q=' + encodeURIComponent('זברה') },
  { name: 'search-loading', path: '/', run: async (p) => { await click(p, '.top a[href$="/search"]'); await p.type('.searchbox input', 'איטי'); await sleep(500); } },
  { name: 'search-error', path: '/search?q=' + encodeURIComponent('תקלה') },
  { name: 'search-offline', path: '/search', run: async (p) => { await p.setOfflineMode(true); await p.type('.searchbox input', 'גבול'); await sleep(600); } },
  { name: 'search-target', path: '/c/ir/u/ir-04?term=' + encodeURIComponent('הרתעה') + '#b-con' },
  { name: 'exam-start', path: '/exam/ir-08/1' },
  { name: 'exam-question', path: '/exam/ir-08/1', run: answerSome },
  { name: 'exam-grid', path: '/exam/ir-08/1', run: async (p) => { await answerSome(p); await click(p, '.exam-nav-grid'); } },
  { name: 'exam-confirm', path: '/exam/ir-08/1', run: async (p) => { await answerSome(p); await click(p, '.exam-nav-grid'); await click(p, '.sheet-foot .btn-primary'); } },
  { name: 'exam-open', path: '/exam/ir-08/1', run: async (p) => { await answerSome(p); await click(p, '.exam-nav-grid'); await click(p, '.qgrid li:nth-child(7) button'); await p.type('textarea', 'תשובה לדוגמה שנכתבה כאן.'); await p.evaluate(() => document.activeElement.blur()); } },
  { name: 'exam-resume', path: '/exam/ir-08/1', run: async (p) => { await answerSome(p); await click(p, '.top .iconbtn'); } },
  { name: 'exam-timeup', path: '/exam/ir-08/1', run: async (p) => { await answerSome(p); await ageExam(121)(p); await sleep(1500); } },
  { name: 'exam-result', path: '/exam/ir-08/1', run: async (p) => { await answerSome(p); await submit(p); } },
  { name: 'exam-review', path: '/exam/ir-08/1', run: async (p) => { await answerSome(p); await submit(p); await p.evaluate(() => document.querySelectorAll('.rev').forEach((d, i) => (d.open = i === 0 || i === 2))); await p.evaluate(() => document.querySelector('.rev').scrollIntoView()); } },
  { name: 'exam-quick', path: '/c/math/exam', run: async (p) => click(p, '.chip', '25') },
  { name: 'lesson-mock', path: '/c/ir/u/ir-08' },
  { name: 'cards-start', path: '/c/ir/cards' },
  { name: 'cards-front', path: '/c/ir/cards?go=due' },
  { name: 'cards-back', path: '/c/ir/cards?go=due', run: async (p) => click(p, '.card-foot .btn') },
  { name: 'cards-end', path: '/c/ir/cards?unit=ir-02&go=all', run: async (p) => { for (let i = 0; i < 2; i++) { await click(p, '.card-foot .btn'); await click(p, '.card-yes'); } } },
  { name: 'news', path: '/news', store: { 'news.visit': { since: null, last: Date.now() - 1.5 * 864e5 } } },
  { name: 'home-news', path: '/', store: { 'news.visit': { since: null, last: Date.now() - 1.5 * 864e5 } }, run: async (p) => { await p.evaluate(() => document.querySelector('#new-h').scrollIntoView()); } },
  { name: 'help', path: '/help' },
  { name: 'admin-backup', path: '/admin/backup', run: async (p) => { await click(p, '.adm-form .btn-primary'); await sleep(4500); } },
  { name: 'admin-backup-error', path: '/admin/backup', run: async (p) => { await p.evaluate(() => localStorage.setItem('seder.mock.backup', 'fail')); await click(p, '.adm-form .btn-primary'); await sleep(2500); } },
  { name: 'exams-tryout', path: '/exams', run: async (p) => { await p.evaluate(() => document.querySelector('#ex-try').scrollIntoView()); } },
);

const viewports = [
  { tag: 'm', width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { tag: 'd', width: 1280, height: 800, deviceScaleFactor: 1 },
];
const themes = (process.env.SHOT_THEMES || 'light,dark').split(',');

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--font-render-hinting=none'] });
mkdirSync(OUT, { recursive: true });
const problems = [];
for (const vp of viewports) {
  if (process.env.SHOT_VP && process.env.SHOT_VP !== vp.tag) continue;
  for (const theme of themes) {
    for (const sc of scenes) {
      if (filter && !new RegExp(filter).test(sc.name)) continue;
      const ctx = await browser.createBrowserContext();
      const page = await ctx.newPage();
      await page.setViewport(vp);
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.evaluateOnNewDocument(
        (anon, theme, store) => {
          localStorage.setItem('seder.theme', theme);
          for (const [k, v] of Object.entries(store || {})) localStorage.setItem('seder.u.me.' + k, JSON.stringify(v));
          if (!anon) localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 'student@example.org' }));
        },
        !!sc.anon,
        theme,
        sc.store,
      );
      page.on('pageerror', (e) => problems.push(`${sc.name}: pageerror ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && problems.push(`${sc.name}: console ${m.text()}`));
      await page.goto(BASE + sc.path, { waitUntil: 'networkidle0' });
      await sleep(700);
      await page.evaluate(() => document.querySelectorAll('.toast-x').forEach((b) => b.click()));
      try {
        if (sc.run) await sc.run(page);
      } catch (e) {
        problems.push(`${sc.name}: ${e.message}`);
      }
      await sleep(250);
      // horizontal overflow check
      const over = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const bad = [];
        if (document.documentElement.scrollWidth > w + 1) bad.push('page scrollWidth ' + document.documentElement.scrollWidth);
        return bad;
      });
      if (over.length) problems.push(`${sc.name} [${vp.tag}/${theme}]: ${over.join('; ')}`);
      await page.screenshot({ path: `${OUT}/${sc.name}-${vp.tag}-${theme}.png`, fullPage: !!process.env.SHOT_FULL });
      await ctx.close();
    }
  }
}
await browser.close();
console.log(problems.length ? 'PROBLEMS:\n' + [...new Set(problems)].join('\n') : 'no problems detected');
