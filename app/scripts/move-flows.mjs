// The line map and the movement between screens, on the MOCK build.
// usage: node scripts/move-flows.mjs ; pictures in SHOT_OUT (default /tmp/move)
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';
const BASE = process.env.SHOT_BASE || 'http://localhost:4173';
const OUT = process.env.SHOT_OUT || '/tmp/move';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
const errors = [];
let bad = 0;
const ok = (name, v) => (v || bad++, console.log(v ? 'ok  ' : 'FAIL', name));
p.on('pageerror', (e) => errors.push(e.message));
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => {
  localStorage.setItem('seder.theme', 'light');
  localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 's@example.org' }));
});
if (process.env.LESSON_PATH) {
  const l = JSON.parse(readFileSync(process.env.LESSON_PATH, 'utf8'));
  await p.evaluateOnNewDocument((x) => (window.__SEDER_DEV_LESSONS__ = [x]), l);
}
await p.goto(BASE + '/', { waitUntil: 'networkidle0' });
await sleep(3200);
const tap = async (sel, text) => {
  const pt = await p.evaluate(
    (sel, text) => {
      const e = [...document.querySelectorAll(sel)].find((x) => !text || x.textContent.includes(text));
      if (!e) return null;
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    },
    sel,
    text,
  );
  if (!pt) throw new Error('not found: ' + sel + ' ' + (text || ''));
  await sleep(120);
  await p.mouse.click(pt.x, pt.y);
};
const path = () => p.evaluate(() => location.pathname);
let k = 0;
const pic = (n) => p.screenshot({ path: `${OUT}/${String(k++).padStart(2, '0')}-${n}.png` });
/** slows the running animations down and takes a picture in the middle of the movement */
const mid = async (n) => {
  await sleep(90);
  await p.evaluate(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 150; }));
  await pic(n);
  await p.evaluate(() => document.getAnimations().forEach((a) => a.play()));
  await sleep(900);
};
await pic('home');
ok('six lines on the map', (await p.evaluate(() => document.querySelectorAll('.map-stop').length)) === 6);
await tap('.map-stop', 'יחב"ל');
await mid('to-line');
ok('opens the line', (await path()) === '/c/ir');
await pic('line');
ok('train on the line', await p.evaluate(() => !!document.querySelector('.stop-train')));
await tap('.stop:nth-child(5) .stop-link'); // the train is the first child, so this is stop 4
await mid('to-stop');
ok('opens the lesson', (await path()) === '/c/ir/u/ir-04');
await pic('lesson');
ok('one roundel in the head', (await p.evaluate(() => document.querySelectorAll('[data-head-stop]').length)) === 1);
if (await p.evaluate(() => !!document.querySelector('.term'))) {
  await tap('.term');
  await sleep(600);
  await pic('term');
  ok('a term opens its definition', await p.evaluate(() => !!document.querySelector('.sheet .term-def')));
  await p.goBack();
  await sleep(120);
  await pic('term-leaving');
  await sleep(500);
  ok('back closes the sheet and stays', (await path()) === '/c/ir/u/ir-04' && (await p.evaluate(() => !document.querySelector('.sheet'))));
}
for (const [label, title] of [['חומרים', 'חומרים'], ['מושגים', 'מושגים']]) {
  if (!(await p.evaluate((t) => [...document.querySelectorAll('.lesson-bar button')].some((x) => x.textContent.includes(t)), label))) continue;
  await tap('.lesson-bar button', label);
  await sleep(600);
  await pic('sheet-' + k);
  ok('sheet: ' + label, await p.evaluate((t) => document.querySelector('.sheet h2')?.textContent.includes(t), title));
  await tap('.sheet .iconbtn');
  await sleep(500);
  ok('closed: ' + label, await p.evaluate(() => !document.querySelector('.sheet') && !document.documentElement.classList.contains('sheet-open')));
}
if (await p.evaluate(() => !!document.querySelector('.game-cell'))) {
  await tap('.game-cell');
  await sleep(200);
  await pic('game');
  ok('a cell says if it is stable', await p.evaluate(() => /יציב/.test(document.querySelector('.game-say strong')?.textContent || '')));
}
await tap('.next-stop');
await mid('leaving');
await sleep(900);
ok('back on the line', (await path()) === '/c/ir');
await pic('line-after');
await p.goBack();
await sleep(900);
await p.goBack();
await sleep(900);
await p.goBack();
await sleep(1200);
ok('back to the map', (await path()) === '/');
await pic('home-after');
// a stop without a lesson opens a sheet; a file inside it opens, and back returns to the line at once
await tap('.map-stop', 'יחב"ל');
await sleep(900);
await tap('.stop-ring');
await sleep(700);
await pic('unit-sheet');
if (await p.evaluate(() => !!document.querySelector('.sheet .file'))) {
  await tap('.sheet .file');
  await sleep(700);
  ok('a file opens from the sheet', (await path()).startsWith('/file/'));
  await p.goBack();
  await sleep(700);
  ok('one step back is the line', (await path()) === '/c/ir' && (await p.evaluate(() => !!document.querySelector('.stops'))));
}
ok('no errors on the page', !errors.length);
if (errors.length) console.log(errors.join('\n'));
await b.close();
process.exit(bad ? 1 : 0);
