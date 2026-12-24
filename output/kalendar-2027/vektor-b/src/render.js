// Рендер концепций B из page.html (Chromium через Playwright).
//   node render.js maket          → ../: b1..b3-kalendar.png, b1..b3-shapka.png, list-b.png
//   node render.js print [dpi]    → ../print/: b?-shapka-print.png (301×214 мм), b?-polosa-1..3.png (301×62 мм), по умолчанию 300 dpi
//   node render.js pdf            → ../print/: b?-shapka.pdf, b?-polosa-1..3.pdf — вектор, страница = файл с вылетами
//   node render.js one "<query>" out.png <px на мм>   → любой вид, например "view=head&c=b2&guides=1"
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SRC = __dirname;
const IDS = ['b1', 'b2', 'b3'];

async function open(browser, query, pxPerMm) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(SRC, 'page.html') + '?' + query + (pxPerMm ? '&px=' + pxPerMm : ''));
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 120000 });
  const rep = await page.evaluate(() => window.REPORT);
  if (rep.bad.length) console.warn('  не загрузились:', rep.bad);
  return page;
}

async function shot(browser, query, out, pxPerMm) {
  const page = await open(browser, query, pxPerMm);
  const { W, H } = await page.evaluate(() => window.PAGE);
  const w = Math.round(W * pxPerMm), h = Math.round(H * pxPerMm);
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(250);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: w, height: h } });
  await page.close();
  console.log(path.relative(process.cwd(), out), `${W}×${H} мм → ${w}×${h} px`);
}

async function pdf(browser, query, out) {
  const page = await open(browser, query);
  const { W, H } = await page.evaluate(() => window.PAGE);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.pdf({ path: out, width: W + 'mm', height: H + 'mm', printBackground: true, pageRanges: '1' });
  await page.close();
  console.log(path.relative(process.cwd(), out), `${W}×${H} мм, PDF`);
}

(async () => {
  const [mode = 'maket', a1, a2, a3] = process.argv.slice(2);
  const browser = await chromium.launch();
  const OUT = path.join(SRC, '..');
  if (mode === 'maket') {
    for (const id of IDS) {
      await shot(browser, `view=calendar&c=${id}`, path.join(OUT, `${id}-kalendar.png`), 3.3);
      await shot(browser, `view=shapka&c=${id}`, path.join(OUT, `${id}-shapka.png`), 8);
    }
    await shot(browser, 'view=list', path.join(OUT, 'list-b.png'), 2.2);
  } else if (mode === 'print') {
    const dpi = +a1 || 300, P = path.join(OUT, 'print');
    for (const id of IDS) {
      await shot(browser, `view=head&c=${id}`, path.join(P, `${id}-shapka-print.png`), dpi / 25.4);
      for (let n = 1; n <= 3; n++) await shot(browser, `view=strip&c=${id}&n=${n}`, path.join(P, `${id}-polosa-${n}.png`), dpi / 25.4);
    }
  } else if (mode === 'pdf') {
    const P = path.join(OUT, 'print');
    for (const id of IDS) {
      await pdf(browser, `view=head&c=${id}`, path.join(P, `${id}-shapka.pdf`));
      for (let n = 1; n <= 3; n++) await pdf(browser, `view=strip&c=${id}&n=${n}`, path.join(P, `${id}-polosa-${n}.pdf`));
    }
  } else if (mode === 'one') {
    await shot(browser, a1, a2, +a3 || 4);
  }
  await browser.close();
})();
