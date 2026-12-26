// Рендер SVG-исходников в PNG через Playwright (Chrome).
// node render.mjs <file.svg> <out.png> <width> <height>
import { createRequire } from 'module';
import path from 'path';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const [,, svg, out, w, h] = process.argv;
const W = +w, H = +h;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--font-render-hinting=none'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const url = 'file://' + path.resolve(svg);
await page.goto(url);
await page.evaluate(async () => { await document.fonts.ready; });
await page.waitForTimeout(300);
await page.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: W, height: H } });
await browser.close();
