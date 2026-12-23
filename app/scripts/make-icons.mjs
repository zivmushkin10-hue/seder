// Renders the PNG icons from public/icons/icon.svg with the local Chrome (no downloads).
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../public/icons/', import.meta.url));
const svg = readFileSync(dir + 'icon.svg', 'utf8');
const square = svg.replace('rx="96"', 'rx="0"');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
async function shot(name, size, markup, pad = 0) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;background:${pad ? '#f7f8f5' : 'transparent'}"><div style="width:${size}px;height:${size}px;padding:${pad}px;box-sizing:border-box">${markup}</div>`);
  await page.screenshot({ path: dir + name, omitBackground: !pad, clip: { x: 0, y: 0, width: size, height: size } });
}
await shot('icon-192.png', 192, svg);
await shot('icon-512.png', 512, svg);
await shot('maskable-512.png', 512, square, 56);
await shot('apple-touch-icon.png', 180, square, 1);
await browser.close();
console.log('icons written');
