// public/icons/favicon.svg から PNG アイコンを生成（Playwright 使用）
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); // プリインストール版 or devDependency
import { readFile } from 'node:fs/promises';

const svg = await readFile(new URL('../public/icons/favicon.svg', import.meta.url), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
const targets = [
  ['icon-192.png', 192, 0],
  ['icon-512.png', 512, 0],
  ['apple-touch-icon.png', 180, 0],
  ['icon-maskable-512.png', 512, 0.12],
];
for (const [name, size, pad] of targets) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * (1 - pad * 2));
  // apple-touch-icon / maskable は角丸なし（OS側でマスクされる）
  const square = name !== 'icon-192.png' && name !== 'icon-512.png';
  const body = square ? svg.replace('rx="96"', 'rx="0"') : svg;
  await page.setContent(`<html><body style="margin:0;background:${square ? '#c62828' : 'transparent'};display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px">
    <div style="width:${inner}px;height:${inner}px">${body.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`);
  await page.screenshot({ path: new URL(`../public/icons/${name}`, import.meta.url).pathname, omitBackground: !square });
}
await browser.close();
console.log('icons generated');
