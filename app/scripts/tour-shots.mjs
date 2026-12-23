// Walks ONE page of the mock build from top to bottom and saves it as a series of pictures,
// so a whole lesson can be looked at without scrolling by hand.
//
//   npm run build:mock && npm run preview:mock &
//   TOUR_PATH=/c/ir/u/ir-04 SHOT_OUT=/abs/out node scripts/tour-shots.mjs
//   LESSON_PATH=/abs/lesson.json SHOT_OUT=/abs/out node scripts/tour-shots.mjs
//
// LESSON_PATH (optional) is a lesson .json OUTSIDE this repository; it is handed to the mock API at
// run time (window.__SEDER_DEV_LESSONS__), exactly as in lesson-shots.mjs, and never becomes part of a build.
// TOUR_VP = m,d (default both; also s = 360px and xs = 320px phones) · TOUR_THEMES = light,dark · TOUR_OPEN=1 opens every <details> ·
// TOUR_NAME = file prefix · TOUR_SEG = height of one picture in CSS px (default: 2 screens) ·
// TOUR_IDS = b-f-flow,b-def : instead of the whole page, one picture per block with these ids
// (TOUR_IDS=figures takes every figure, TOUR_IDS=new every block type added with the designed lesson).
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';

const BASE = process.env.SHOT_BASE || 'http://localhost:4173';
const OUT = process.env.SHOT_OUT || '/tmp/tour';
const FILE = process.env.LESSON_PATH;
let lesson = null;
if (FILE) {
  const file = JSON.parse(readFileSync(FILE, 'utf8'));
  lesson = Array.isArray(file) ? { unit_id: 'ir-99', meta: null, blocks: file } : file;
}
const course = lesson ? lesson.meta?.course || String(lesson.unit_id).split('-')[0] : null;
const path = process.env.TOUR_PATH || (lesson ? `/c/${course}/u/${lesson.unit_id}` : '/c/ir/u/ir-04');
const name = process.env.TOUR_NAME || (lesson ? 'real' : 'mock');
const wantVp = (process.env.TOUR_VP || 'm,d').split(',');
const themes = (process.env.TOUR_THEMES || 'light,dark').split(',');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const viewports = [
  { tag: 'm', width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { tag: 's', width: 360, height: 760, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { tag: 'xs', width: 320, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { tag: 'd', width: 1280, height: 800, deviceScaleFactor: 1 },
].filter((v) => wantVp.includes(v.tag));

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--font-render-hinting=none'] });
const problems = [];
for (const vp of viewports) {
  for (const theme of themes) {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setViewport(vp);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.evaluateOnNewDocument(
      (theme, lesson) => {
        localStorage.setItem('seder.theme', theme);
        localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 'student@example.org' }));
        if (lesson) window.__SEDER_DEV_LESSONS__ = [lesson];
      },
      theme,
      lesson,
    );
    page.on('pageerror', (e) => problems.push(`[${vp.tag}/${theme}] pageerror ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && problems.push(`[${vp.tag}/${theme}] console ${m.text()}`));
    await page.goto(BASE + path, { waitUntil: 'networkidle0' });
    await sleep(900);
    await page.evaluate((open) => {
      document.querySelectorAll('.toast-x').forEach((b) => b.click());
      document.querySelectorAll('.resume .iconbtn').forEach((b) => b.click());
      if (open) document.querySelectorAll('details').forEach((d) => (d.open = true));
    }, !!process.env.TOUR_OPEN);
    await sleep(500);

    // nothing may stick out of the page, and no figure label may be cut by its own box
    const audit = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const out = [];
      if (document.documentElement.scrollWidth > vw + 1) out.push('page scrolls sideways: ' + document.documentElement.scrollWidth);
      for (const el of document.querySelectorAll('.lesson *')) {
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > vw + 1 || r.left < -1) && !el.closest('.tbl-wrap, .math, .sr-only, .fig-scroll')) out.push(`outside: ${el.tagName}.${String(el.className?.baseVal ?? el.className).split(' ')[0]} ${Math.round(r.left)}..${Math.round(r.right)}`);
      }
      for (const fig of document.querySelectorAll('.fig svg')) {
        const box = fig.getBoundingClientRect();
        for (const t of fig.querySelectorAll('text')) {
          const r = t.getBoundingClientRect();
          if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) out.push(`figure label cut: "${t.textContent.slice(0, 24)}" in ${fig.closest('[data-block]')?.id}`);
        }
      }
      return out.slice(0, 12);
    });
    audit.forEach((a) => problems.push(`[${vp.tag}/${theme}] ${a}`));

    if (process.env.TOUR_IDS) {
      const want = process.env.TOUR_IDS;
      const ids = await page.evaluate((want) => {
        const sel = want === 'figures' ? '.blk-figure' : want === 'new' ? '.blk-figure, .blk-key_point, .blk-definition, .blk-example, .blk-remember, .blk-compare' : null;
        return sel ? [...document.querySelectorAll(sel)].map((e) => e.id) : want.split(',');
      }, want);
      for (const id of ids) {
        const box = await page.evaluate((id) => {
          const el = document.getElementById(id);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { y: r.top + window.scrollY, h: r.height };
        }, id);
        if (!box) {
          problems.push(`[${vp.tag}/${theme}] no block with id ${id}`);
          continue;
        }
        await page.screenshot({ path: `${OUT}/${name}-${id.replace(/[^\w.-]/g, '_')}-${vp.tag}-${theme}.png`, clip: { x: 0, y: Math.max(0, box.y - 14), width: vp.width, height: box.h + 28 }, captureBeyondViewport: true });
      }
      console.log(`${name} ${vp.tag}/${theme}: ${ids.length} blocks`);
      await ctx.close();
      continue;
    }
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    const seg = Number(process.env.TOUR_SEG) || vp.height * 2;
    let i = 0;
    for (let y = 0; y < total; y += seg) {
      i++;
      await page.screenshot({ path: `${OUT}/${name}-${vp.tag}-${theme}-${String(i).padStart(2, '0')}.png`, clip: { x: 0, y, width: vp.width, height: Math.min(seg, total - y) }, captureBeyondViewport: true });
    }
    console.log(`${name} ${vp.tag}/${theme}: ${i} pictures, page height ${total}px`);
    await ctx.close();
  }
}
await browser.close();
console.log(problems.length ? 'PROBLEMS:\n' + [...new Set(problems)].join('\n') : 'no problems detected');
process.exitCode = problems.length ? 1 : 0;
