// Рендер концепций из page.html (Chromium через Playwright).
//   node render.js                → ../: a1..a3-kalendar.png, a1..a3-shapka.png, list-a.png
//   node render.js print [dpi]    → ../print/: a1..a3-shapka-print.png (301×214 мм), a1..a3-polosa-1..3.png (301×62 мм)
//   node render.js one "<query>" out.png <px на мм>   → любой вид, например "view=head&c=2&guides=1"
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SRC = __dirname;
const OUT = path.join(SRC, '..');

async function shot(browser, query, out, pxPerMm) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(SRC, 'page.html') + '?' + query + '&px=' + pxPerMm);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 120000 });
  const { W, H } = await page.evaluate(() => window.PAGE);
  const rep = await page.evaluate(() => window.REPORT);
  if (rep.bad.length) console.warn('  не загрузились:', rep.bad);
  const w = Math.round(W * pxPerMm), h = Math.round(H * pxPerMm);
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(150);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: w, height: h } });
  await page.close();
  console.log(path.relative(process.cwd(), out), `${W}×${H} мм → ${w}×${h} px`);
}

(async () => {
  const [mode = 'all', a1, a2, a3] = process.argv.slice(2);
  const browser = await chromium.launch();
  if (mode === 'all') {
    for (let c = 1; c <= 3; c++) {
      await shot(browser, `view=calendar&c=${c}`, path.join(OUT, `a${c}-kalendar.png`), 3.3);
      await shot(browser, `view=headwall&c=${c}`, path.join(OUT, `a${c}-shapka.png`), 7);
    }
    await shot(browser, 'view=list', path.join(OUT, 'list-a.png'), 2.4);
  } else if (mode === 'print') {
    const dpi = +a1 || 300, P = path.join(OUT, 'print');
    for (let c = 1; c <= 3; c++) {
      await shot(browser, `view=head&c=${c}`, path.join(P, `a${c}-shapka-print.png`), dpi / 25.4);
      for (let n = 1; n <= 3; n++) await shot(browser, `view=strip&c=${c}&n=${n}`, path.join(P, `a${c}-polosa-${n}.png`), dpi / 25.4);
    }
  } else if (mode === 'one') {
    await shot(browser, a1, a2, +a3 || 4);
  }
  await browser.close();
})();
