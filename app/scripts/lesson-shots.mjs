// Renders ONE lesson file in the mock build and checks it block by block.
// The lesson is read from a path OUTSIDE this repository and handed to the mock API at run time
// (window.__SEDER_DEV_LESSONS__, see src/api/mock.ts), so its text is never part of a build.
//
//   npm run build:mock && npm run preview:mock &
//   LESSON_PATH=/abs/path/lesson.json SHOT_OUT=/abs/out/dir node scripts/lesson-shots.mjs
//
// Output: screenshots of every kind of block (390x844 and 1280x800, light; the top also in dark),
// the past-exam questions inside Practice, and a report on stdout. Exit code 1 when a check fails.
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';

const BASE = process.env.SHOT_BASE || 'http://localhost:4173';
const OUT = process.env.SHOT_OUT || '/tmp/lesson-shots';
const FILE = process.env.LESSON_PATH;
if (!FILE) {
  console.error('LESSON_PATH is required (a lesson .json outside the repository)');
  process.exit(2);
}
const file = JSON.parse(readFileSync(FILE, 'utf8'));
const lesson = Array.isArray(file) ? { unit_id: 'ir-99', meta: null, blocks: file } : file;
// the data can hold a list of what the lesson leaves out; the site does not show it
const blocks = (lesson.blocks || []).filter((b) => b.type !== 'not_covered');
const course = lesson.meta?.course || String(lesson.unit_id).split('-')[0];
const path = `/c/${course}/u/${lesson.unit_id}`;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- what to photograph: the first block of each kind
const isSub = (b) => b.type === 'section' && (b.level != null ? b.level === 2 : b.n == null);
const first = (fn) => blocks.find(fn)?.id;
const targets = [
  ['listen', first((b) => b.type === 'listen')],
  ['section-refs', first((b) => b.type === 'section' && !isSub(b) && b.refs?.length)],
  ['sub-section', first(isSub)],
  ['text', first((b) => b.type === 'text')],
  ['table', first((b) => b.type === 'table')],
  ['md-table', first((b) => typeof b.body_md === 'string' && /^\s*\|.*\|\s*$/m.test(b.body_md)), '.md .tbl'],
  ['concepts', first((b) => b.type === 'concepts')],
  ...['discrepancy', 'lecturer_view', 'fact_check', 'exam_tip', 'unrecorded'].map((k) => ['callout-' + k, first((b) => b.type === 'callout' && b.kind === k)]),
  ['exam-mcq', first((b) => b.type === 'past_exam' && b.kind === 'mcq' && b.confidence !== 'open' && b.answer != null), null, true],
  ['exam-undecided', first((b) => b.type === 'past_exam' && b.kind === 'mcq' && (b.confidence === 'open' || b.answer == null)), null, true],
  ['exam-open', first((b) => b.type === 'past_exam' && b.kind === 'open'), null, true],
  ['mcq', first((b) => b.type === 'mcq'), null, true],
  ['written', first((b) => b.type === 'written'), null, true],
  ['summary', first((b) => b.type === 'summary')],
  ...['key_point', 'definition', 'example', 'remember', 'compare'].map((t) => [t.replace('_', '-'), first((b) => b.type === t)]),
  ...['levels', 'flow', 'matrix', 'spectrum', 'timeline', 'bars', 'curve'].map((k) => ['figure-' + k, first((b) => b.type === 'figure' && b.kind === k)]),
  ['sources', first((b) => b.type === 'sources'), null, true],
];

const viewports = [
  { tag: 'm', width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { tag: 'd', width: 1280, height: 800, deviceScaleFactor: 1 },
];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--font-render-hinting=none'] });
const problems = [];
const notes = [];

async function open(vp, theme, url) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(vp);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluateOnNewDocument(
    (theme, lesson) => {
      localStorage.setItem('seder.theme', theme);
      localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 'student@example.org' }));
      window.__SEDER_DEV_LESSONS__ = [lesson];
    },
    theme,
    lesson,
  );
  page.on('pageerror', (e) => problems.push(`pageerror ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && problems.push(`console ${m.text()}`));
  await page.goto(BASE + url, { waitUntil: 'networkidle0' });
  await sleep(700);
  await page.evaluate(() => document.querySelectorAll('.toast-x').forEach((b) => b.click()));
  return { ctx, page };
}
const overflow = (page) => page.evaluate(() => (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 ? document.documentElement.scrollWidth : 0));

for (const vp of viewports) {
  const { ctx, page } = await open(vp, 'light', path);
  await page.screenshot({ path: `${OUT}/top-${vp.tag}-light.png` });

  // ---- every block must render something, and nothing raw may reach the student
  const audit = await page.evaluate((ids) => {
    const body = document.querySelector('.lesson');
    const out = { missing: [], empty: [], bad: [], over: [], times: [] };
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) out.missing.push(id);
      else if (el.getBoundingClientRect().height < 8 || !el.innerText.trim()) out.empty.push(id);
    }
    const text = body ? body.innerText : '';
    for (const [name, re] of [['[object Object]', /\[object/], ['raw recording id', /\blec-\d{4}-\d{2}-\d{2}\b/], ['raw exam id', /\b[a-z]+-\d{4}[AB](?:-\d+)?\b/], ['undefined/null', /\b(?:undefined|null|NaN)\b/]]) {
      const m = re.exec(text);
      if (m) out.bad.push(`${name}: "${text.slice(Math.max(0, m.index - 20), m.index + 30).replace(/\n/g, ' ')}"`);
    }
    // minute-level times may only come from the lesson's own prose, never from the interface
    for (const el of document.querySelectorAll('.rchip, .listen-chip, .rec-head, .concept-by, .q-kicker, .lesson-head')) if (/\d:\d\d/.test(el.innerText)) out.times.push(el.className + ': ' + el.innerText.slice(0, 40));
    const vw = document.documentElement.clientWidth;
    for (const el of document.querySelectorAll('.lesson *')) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > vw + 1 || r.left < -1) && !el.closest('.tbl-wrap, .math, .sr-only')) out.over.push(`${el.tagName}.${String(el.className?.baseVal ?? el.className).split(' ')[0]} ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    for (const fig of document.querySelectorAll('.fig svg[role=img]')) {
      const box = fig.getBoundingClientRect();
      for (const t of fig.querySelectorAll('text')) {
        const r = t.getBoundingClientRect();
        if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) out.over.push(`figure label cut: "${t.textContent.slice(0, 24)}"`);
      }
    }
    out.over = out.over.slice(0, 6);
    out.count = document.querySelectorAll('.lesson-body > [data-block]').length;
    return out;
  }, blocks.map((b) => b.id));
  if (audit.missing.length) problems.push(`[${vp.tag}] blocks not rendered: ${audit.missing.join(', ')}`);
  if (audit.empty.length) problems.push(`[${vp.tag}] blocks rendered empty: ${audit.empty.join(', ')}`);
  audit.bad.forEach((b) => problems.push(`[${vp.tag}] ${b}`));
  audit.times.forEach((b) => problems.push(`[${vp.tag}] a time in the interface: ${b}`));
  if (audit.over.length) problems.push(`[${vp.tag}] outside the viewport: ${audit.over.join(' | ')}`);
  const pageOver = await overflow(page);
  if (pageOver) problems.push(`[${vp.tag}] page scrolls sideways (${pageOver}px)`);
  notes.push(`[${vp.tag}] ${audit.count} of ${blocks.length} blocks on the page`);

  // ---- table of contents
  if (vp.tag === 'm') {
    const bar = await page.$('.toc-bar');
    if (bar) {
      await page.evaluate(() => document.querySelector('.toc-bar').click());
      await sleep(400);
      await page.screenshot({ path: `${OUT}/toc-${vp.tag}-light.png` });
      await page.keyboard.press('Escape');
      await sleep(300);
    }
  }

  // ---- one picture per kind of block
  for (const [name, id, inner, reveal] of targets) {
    if (!id) {
      if (vp.tag === 'm') notes.push(`not in this lesson: ${name}`);
      continue;
    }
    await page.evaluate(
      (id, inner, reveal) => {
        const el = document.getElementById(id);
        if (reveal) {
          el.querySelectorAll('details').forEach((d) => (d.open = true));
          (el.querySelector('.ask-peek') || el.querySelector('.ask-check'))?.click();
        }
        ((inner && el.querySelector(inner)) || el).scrollIntoView({ block: 'start' });
        window.scrollBy(0, -16);
      },
      id,
      inner || null,
      !!reveal,
    );
    await sleep(250);
    await page.screenshot({ path: `${OUT}/${name}-${vp.tag}-light.png` });
  }
  await ctx.close();

  // ---- the same questions inside Practice (past-exam set)
  const pr = await open(vp, 'light', `${path}/practice?set=past`);
  for (let i = 0; i < 12; i++) {
    const kind = await pr.page.evaluate(() => (document.querySelector('.practice-end') ? 'end' : document.querySelector('.qcard .choices') ? 'choice' : document.querySelector('.qcard') ? 'self' : 'none'));
    if (kind === 'none' || kind === 'end') {
      if (kind === 'end') await pr.page.screenshot({ path: `${OUT}/practice-end-${vp.tag}-light.png` });
      break;
    }
    const click = (sel, text) => pr.page.evaluate((sel, text) => [...document.querySelectorAll(sel)].find((e) => !text || e.textContent.includes(text))?.click(), sel, text);
    if (kind === 'choice') {
      await click('.choice');
      await click('.qcard .ask-check');
    } else {
      await click('.qcard .ask-check');
      await sleep(200);
      await click('.must-check input');
    }
    await sleep(350);
    const info = await pr.page.evaluate(() => ({ text: document.querySelector('.qcard').innerText, marked: document.querySelectorAll('.choice.is-right, .choice.is-wrong').length, checks: document.querySelectorAll('.must-check input').length }));
    if (/\[object|\blec-\d{4}|\b[a-z]+-\d{4}[AB]\b/.test(info.text)) problems.push(`[${vp.tag}] practice ${i + 1}: raw id or object in the card`);
    const ungraded = info.text.includes('התשובה לא הוכרעה');
    if (ungraded && info.marked) problems.push(`[${vp.tag}] practice ${i + 1}: an undecided question was graded`);
    notes.push(`[${vp.tag}] practice ${i + 1}: ${kind}${ungraded ? ', not graded' : ''}${kind === 'self' ? `, ${info.checks} must-include items` : `, ${info.marked} options marked`}`);
    await pr.page.evaluate(() => window.scrollTo(0, 0));
    await pr.page.screenshot({ path: `${OUT}/practice-${i + 1}-${kind}${ungraded ? '-undecided' : ''}-${vp.tag}-light.png` });
    await pr.page.evaluate(() => document.querySelector('.feedback')?.scrollIntoView({ block: 'start' }));
    await sleep(150);
    await pr.page.screenshot({ path: `${OUT}/practice-${i + 1}-${kind}${ungraded ? '-undecided' : ''}-feedback-${vp.tag}-light.png` });
    const po = await overflow(pr.page);
    if (po) problems.push(`[${vp.tag}] practice ${i + 1} scrolls sideways (${po}px)`);
    if (kind === 'self') await click('.grade-btn', 'חלקית');
    await sleep(200);
    await click('.practice-foot .btn');
    await sleep(350);
  }
  await pr.ctx.close();

  // ---- the top of the lesson in the dark theme
  const dark = await open(vp, 'dark', path);
  await dark.page.screenshot({ path: `${OUT}/top-${vp.tag}-dark.png` });
  await dark.ctx.close();
}
await browser.close();

// ---- fields in the data that the renderer does not show (by design or not)
const SHOWN = {
  summary: ['text', 'exam_relevance'],
  sources: ['rows'],
  listen: ['note', 'rows'],
  section: ['n', 'level', 'title', 'rec', 'origin', 'body_md', 'refs'],
  text: ['body_md', 'origin', 'refs'],
  callout: ['kind', 'text'],
  table: ['caption', 'cols', 'rows'],
  concepts: ['rows'],
  thinker_card: ['thinker', 'question', 'answer', 'argument', 'objection'],
  past_exam: ['qid', 'also_in', 'kind', 'stem', 'options', 'answer', 'official_key', 'confidence', 'explanation', 'refs', 'model_answer', 'must_include', 'limit', 'sec'],
  mcq: ['stem', 'options', 'answer', 'explanation', 'tags', 'sec'],
  written: ['stem', 'limit', 'model_answer', 'must_include', 'sec'],
  reading_guide: ['text', 'questions'],
  quick_check: ['items'],
  key_point: ['text', 'title'],
  definition: ['term', 'text', 'by', 'aliases'],
  example: ['title', 'text', 'origin'],
  remember: ['items'],
  compare: ['caption', 'items', 'axis'],
  figure: ['kind', 'caption', 'levels', 'steps', 'loop', 'rows', 'cols', 'cells', 'row_title', 'col_title', 'highlight', 'left', 'right', 'points', 'events', 'unit', 'bars', 'x_label', 'y_label', 'series', 'marks', 'smooth'],
};
const counts = {};
const ignored = {};
for (const b of blocks) {
  counts[b.type] = (counts[b.type] || 0) + 1;
  for (const k of Object.keys(b)) if (k !== 'id' && k !== 'type' && !(SHOWN[b.type] || []).includes(k)) (ignored[b.type] ||= new Set()).add(k);
}
console.log('blocks: ' + Object.entries(counts).map(([t, n]) => `${t} ${n}`).join(', '));
console.log('unknown block types: ' + (Object.keys(counts).filter((t) => !SHOWN[t]).join(', ') || 'none'));
console.log('fields not shown: ' + (Object.entries(ignored).map(([t, s]) => `${t}{${[...s].join(',')}}`).join(' ') || 'none'));
console.log([...new Set(notes)].join('\n'));
console.log(problems.length ? 'PROBLEMS:\n' + [...new Set(problems)].join('\n') : 'no problems detected');
process.exitCode = problems.length ? 1 : 0;
