// A new version is published while the site is open. Takes two different mock builds:
//   DIR_A=dist-old DIR_B=dist-new PORT=4173 node scripts/update-flows.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';
const { DIR_A, DIR_B, PORT = '4173' } = process.env;
const BASE = `http://localhost:${PORT}`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let dir = DIR_A;
const server = createServer(async (q, r) => {
  const path = normalize(decodeURIComponent(new URL(q.url, BASE).pathname)).replace(/^(\.\.[/\\])+/, '');
  const send = async (f, code, body) => ((body = await readFile(join(dir, f))), r.writeHead(code, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }), r.end(body));
  try {
    await send(path === '/' ? 'index.html' : path, 200);
  } catch {
    if (extname(path)) r.writeHead(404).end();
    else await send('index.html', 200);
  }
}).listen(Number(PORT));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && extra !== '' ? '  — ' + extra : ''}`);
};
const main = (d) => readFile(join(d, 'index.html'), 'utf8').then((h) => /assets\/index-[^"]+\.js/.exec(h)[0]);
const [A, B] = [await main(DIR_A), await main(DIR_B)];
if (A === B) throw new Error('the two builds are the same');
const running = (page) => page.evaluate(() => /assets\/index-[^"]+\.js/.exec(document.head.innerHTML)[0]);
async function installed(path) {
  dir = DIR_A;
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.evaluateOnNewDocument(() => localStorage.setItem('seder.mock.session', JSON.stringify({ userId: 'me', email: 's@example.org' })));
  await page.goto(BASE + path, { waitUntil: 'networkidle0' });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await sleep(1500);
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(800);
  return { ctx, page };
}
const found = (page) => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); for (let i = 0; i < 80 && !r.waiting; i++) await new Promise((f) => setTimeout(f, 100)); return !!r.waiting; });
const hide = (page) => page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });

{
  const { ctx, page } = await installed('/');
  ok('the first version runs from the device', (await running(page)) === A);
  dir = DIR_B;
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(5000);
  ok('opening the app after a release: the new version, without asking', (await running(page)) === B, await running(page));
  await ctx.close();
}
{
  const { ctx, page } = await installed('/c/ir');
  await page.touchscreen.tap(200, 500);
  dir = DIR_B;
  ok('a version that is found later waits', (await found(page)) && (await running(page)) === A);
  await sleep(500);
  ok('and is offered', await page.evaluate(() => document.querySelector('.toasts').innerText.includes('גרסה חדשה')));
  await hide(page);
  await sleep(3000);
  ok('it takes over when the app goes to the background', (await running(page)) === B, await running(page));
  await ctx.close();
}
{
  const { ctx, page } = await installed('/exam/ir-08/1');
  await page.evaluate(() => [...document.querySelectorAll('.btn-primary')].find((b) => b.textContent.includes('להתחיל')).click());
  await sleep(500);
  dir = DIR_B;
  await found(page);
  await hide(page);
  await sleep(2000);
  ok('but never in the middle of an exam', (await running(page)) === A);
  await ctx.close();
}
await browser.close();
server.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
