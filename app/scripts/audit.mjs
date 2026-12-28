// Checks on the mock build: horizontal overflow at 320px, small tap targets at 390px,
// and contrast of the colour tokens in both themes.
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE_URL || 'http://localhost:4173';
const paths = ['/join', '/', '/courses', '/c/ir', '/c/ir?tab=materials', '/c/ir?tab=practice', '/c/ir/u/ir-04', '/c/math/u/math-03', '/c/ir/u/ir-04/practice', '/progress', '/summaries', '/summaries/new', '/exams', '/contacts', '/me', '/admin/reports', '/admin/materials', '/admin/members', '/admin/summaries', '/admin/news', '/admin/backup', '/search', '/search?q=%D7%90%D7%A0%D7%A8%D7%9B%D7%99%D7%94', '/news', '/help', '/exam/ir-08/1', '/c/ir/exam', '/c/ir/cards', '/c/ir/cards?go=new', "/c/ir/u/ir-08", "/c/micro/u/micro-02", "/c/micro/u/micro-02/practice", "/c/micro/review", "/c/phil/exam"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const out = [];
for (const width of [320, 360, 390, 430]) {
  for (const path of paths) {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setViewport({ width, height: 800, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await page.evaluateOnNewDocument((anon) => { if (!anon) localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 'student@example.org' })); }, path === '/join');
    await page.goto(BASE + path, { waitUntil: 'networkidle0' });
    await sleep(600);
    const res = await page.evaluate((width) => {
      const r = { overflow: [], small: [] };
      const vw = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth > vw + 1) {
        for (const el of document.querySelectorAll('body *')) {
          const b = el.getBoundingClientRect();
          if (b.width && (b.right > vw + 1 || b.left < -1) && !el.closest('.strip, .tabs, .mt-wrap, .tbl-wrap, .md-table, .math, .sr-only, .skip')) r.overflow.push(el.tagName + '.' + el.className + ' ' + Math.round(b.left) + '..' + Math.round(b.right));
        }
        r.overflow = ['scrollWidth ' + document.documentElement.scrollWidth, ...r.overflow.slice(0, 5)];
      }
      if (width === 390) {
        for (const el of document.querySelectorAll('a, button, input, select, textarea, summary, label.check, label.btn')) {
          const b = el.getBoundingClientRect();
          if (!b.width || !b.height) continue;
          const st = getComputedStyle(el);
          if (st.visibility === 'hidden' || el.closest('.sr-only, .skip, .rail') || el.classList.contains('sr-only')) continue;
          if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'file') ) continue;
          const inlineLink = el.tagName === 'A' && st.display === 'inline';
          if (inlineLink) continue;
          if (b.height < 43.5 || b.width < 43.5) r.small.push(`${el.tagName}.${String(el.className).split(' ')[0]} ${Math.round(b.width)}x${Math.round(b.height)} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 18)}"`);
        }
        r.small = [...new Set(r.small.map((s) => s.replace(/"[^"]*"$/, '')))].slice(0, 12);
      }
      return r;
    }, width);
    if (res.overflow.length) out.push(`[${width}] ${path} OVERFLOW ${res.overflow.join(' | ')}`);
    if (res.small.length) out.push(`[${width}] ${path} SMALL ${res.small.join(' | ')}`);
    await ctx.close();
  }
}
// contrast of tokens
const page = await browser.newPage();
await page.goto(BASE + '/join', { waitUntil: 'networkidle0' });
for (const theme of ['light', 'dark']) {
  const rows = await page.evaluate((theme) => {
    document.documentElement.dataset.theme = theme;
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim();
    const lum = (hex) => { const h = hex.replace('#', ''); const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const cr = (a, b) => { const [x, y] = [lum(v(a)), lum(v(b))].sort((p, q) => q - p); return ((x + 0.05) / (y + 0.05)).toFixed(2); };
    const pairs = [['--ink', '--paper'], ['--ink-2', '--paper'], ['--ink-3', '--paper'], ['--ink-3', '--surface'], ['--ink-2', '--sunken'], ['--ink-3', '--sunken'], ['--primary', '--paper'], ['--primary', '--surface'], ['--on-primary', '--primary'], ['--primary', '--primary-soft'], ['--ok', '--ok-soft'], ['--ok', '--surface'], ['--warn', '--warn-soft'], ['--warn', '--paper'], ['--danger', '--danger-soft'], ['--danger', '--paper'], ['--surface', '--danger'], ['--paper', '--ink'], ['--surface', '--ok'],
      ...['micro', 'stat', 'math', 'ir', 'ethics', 'phil'].flatMap((c) => [[`--c-${c}`, '--paper'], [`--c-${c}`, '--surface']])];
    return pairs.map(([a, b]) => `${a} on ${b}: ${cr(a, b)}`).filter((s) => parseFloat(s.split(': ')[1]) < 4.5);
  }, theme);
  out.push(`contrast < 4.5 (${theme}): ${rows.join(' ; ') || 'none'}`);
}
await browser.close();
console.log(out.join('\n'));
