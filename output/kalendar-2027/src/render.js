// Рендер макетов и файлов в печать из page.html (Chromium через Playwright).
//   node render.js maket            → ../maket/: shapki-6.png, kalendar-1..6.png, setki-sravnenie.png
//   node render.js print [dpi]      → ../print/: shapka-1..6.png (301×214 мм), polosa-1..3.png (301×62 мм), по умолчанию 300 dpi
//   node render.js one "<query>" out.png <px на мм>   → любой вид, например "view=head&v=2&guides=1"
// Кадры шапки берутся из папки CFG.photoDir (lib.js) или из переменной PHOTOS=/путь/к/кадрам/
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SRC = __dirname;
const BEST = 1; // лучший вариант для сравнения сеток

async function shot(browser, query, out, pxPerMm) {
  // страница в мм, масштаб через CSS zoom (?px=), снимок при deviceScaleFactor 1 → точный размер в пикселях
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
  const photos = process.env.PHOTOS ? '&photos=' + encodeURIComponent(process.env.PHOTOS) : '';
  await page.goto('file://' + path.join(SRC, 'page.html') + '?' + query + '&px=' + pxPerMm + photos);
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
  const crops = rep.crops.map((c) => `вариант ${c.v}: кроп ${c.cropPx.join('×')} px, ${c.dpi} dpi`).join('; ');
  console.log(path.relative(process.cwd(), out), `${W}×${H} мм → ${w}×${h} px`, crops ? '· ' + crops : '');
}

(async () => {
  const [mode = 'maket', a1, a2, a3] = process.argv.slice(2);
  const browser = await chromium.launch();
  if (mode === 'maket') {
    const M = path.join(SRC, '..', 'maket');
    await shot(browser, 'view=sheet', path.join(M, 'shapki-6.png'), 1000 / 297);
    for (let v = 1; v <= 6; v++) await shot(browser, `view=calendar&v=${v}`, path.join(M, `kalendar-${v}.png`), 3.3);
    await shot(browser, `view=compare&v=${BEST}`, path.join(M, 'setki-sravnenie.png'), 3.1);
  } else if (mode === 'print') {
    const dpi = +a1 || 300, P = path.join(SRC, '..', 'print');
    for (let v = 1; v <= 6; v++) await shot(browser, `view=head&v=${v}`, path.join(P, `shapka-${v}.png`), dpi / 25.4);
    for (let n = 1; n <= 3; n++) await shot(browser, `view=strip&n=${n}`, path.join(P, `polosa-${n}.png`), dpi / 25.4);
  } else if (mode === 'one') {
    await shot(browser, a1, a2, +a3 || 4);
  }
  await browser.close();
})();
