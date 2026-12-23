// Visual check: screenshots of the MOCK build served by `vite preview --outDir dist-mock`.
// usage: node scripts/shots.mjs [filter] ; output in /tmp/shots
import puppeteer from 'puppeteer-core';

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
  { name: 'course', path: '/c/ir', run: async (p) => click(p, '.unit-ring') },
  { name: 'course-materials', path: '/c/ir?tab=materials' },
  { name: 'course-practice', path: '/c/ir?tab=practice' },
  { name: 'lesson-top', path: '/c/ir/u/ir-04' },
  { name: 'lesson-table', path: '/c/ir/u/ir-04#b-t1' },
  { name: 'lesson-concepts', path: '/c/ir/u/ir-04#b-con' },
  { name: 'lesson-answer', path: '/c/ir/u/ir-04#b-pe1', run: async (p) => { await p.evaluate(() => document.querySelectorAll('#b-pe1 details, #b-pe2 details').forEach((d) => (d.open = true))); } },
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

const viewports = [
  { tag: 'm', width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { tag: 'd', width: 1280, height: 800, deviceScaleFactor: 1 },
];
const themes = (process.env.SHOT_THEMES || 'light,dark').split(',');

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--font-render-hinting=none'] });
const problems = [];
for (const vp of viewports) {
  if (process.env.SHOT_VP && process.env.SHOT_VP !== vp.tag) continue;
  for (const theme of themes) {
    for (const sc of scenes) {
      if (filter && !sc.name.includes(filter)) continue;
      const ctx = await browser.createBrowserContext();
      const page = await ctx.newPage();
      await page.setViewport(vp);
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.evaluateOnNewDocument(
        (anon, theme) => {
          localStorage.setItem('seder.theme', theme);
          if (!anon) localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 'student@example.org' }));
        },
        !!sc.anon,
        theme,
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
