// Рендер макетов и файлов в печать из page.html (Chromium через Playwright).
//   node render.js maket          → ../: list.png (4 варианта на стене), shapki.png (4 шапки), shapka-N-*.png (шапки в масштабе 1:1, 300 dpi),
//                                    polosa-N-deep|paper.png (полосы 1:1, 300 dpi), polosy-deep|paper.png (три полосы на листе)
//   node render.js print [dpi]    → ../print/: те же шапки и полосы без пометок, по умолчанию 350 dpi (перед CMYK)
//   node render.js one "<query>" out.png <px на мм>   → любой вид, например "view=head&v=3&guides=1"
// Кадры шапки: CFG.photoDir в lib.js или PHOTOS=/путь/. Playwright: NODE_PATH=/opt/node-tools/node_modules
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SRC = __dirname;
const OUT = path.join(SRC, '..');
const KEYS = { 1: 'pryzhok', 2: 'smeh', 3: 'prelomlenie', 4: 'gravyura' };

async function shot(browser, query, out, pxPerMm, type) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
  const photos = process.env.PHOTOS ? '&photos=' + encodeURIComponent(process.env.PHOTOS) : '';
  await page.goto('file://' + path.join(SRC, 'page.html') + '?' + query + '&px=' + pxPerMm + photos);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 180000 });
  const { W, H } = await page.evaluate(() => window.PAGE);
  const rep = await page.evaluate(() => window.REPORT);
  if (rep.bad.length) console.warn('  не загрузились:', rep.bad);
  const w = Math.round(W * pxPerMm), h = Math.round(H * pxPerMm);
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(200);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const opt = { path: out, clip: { x: 0, y: 0, width: w, height: h } };
  if (type === 'jpeg') Object.assign(opt, { type: 'jpeg', quality: 90 });
  await page.screenshot(opt);
  await page.close();
  const crops = [...new Map(rep.crops.map((c) => [c.v, c])).values()].map((c) => `вариант ${c.v}: ${c.dpi} dpi`).join('; ');
  console.log(path.relative(process.cwd(), out), `${W}×${H} мм → ${w}×${h} px`, crops ? '· ' + crops : '');
}

(async () => {
  const [mode = 'maket', a1, a2, a3] = process.argv.slice(2);
  const browser = await chromium.launch();
  if (mode === 'maket') {
    await shot(browser, 'view=list', path.join(OUT, 'list.png'), 2.6);
    await shot(browser, 'view=sheet', path.join(OUT, 'shapki.png'), 1000 / 297);
    for (let v = 1; v <= 4; v++) await shot(browser, `view=head&v=${v}`, path.join(OUT, `shapka-${v}-${KEYS[v]}.png`), 300 / 25.4);
    for (const theme of ['deep', 'paper']) {
      for (let n = 1; n <= 3; n++) await shot(browser, `view=strip&n=${n}&theme=${theme}`, path.join(OUT, `polosa-${n}-${theme}.png`), 300 / 25.4);
      await shot(browser, `view=strips&theme=${theme}`, path.join(OUT, `polosy-${theme}.png`), 6);
    }
  } else if (mode === 'print') {
    const dpi = +a1 || 350, P = path.join(OUT, 'print');
    for (let v = 1; v <= 4; v++) await shot(browser, `view=head&v=${v}`, path.join(P, `shapka-${v}-${KEYS[v]}.png`), dpi / 25.4);
    for (const theme of ['deep', 'paper'])
      for (let n = 1; n <= 3; n++) await shot(browser, `view=strip-print&n=${n}&theme=${theme}`, path.join(P, `polosa-${n}-${theme}.png`), dpi / 25.4);
  } else if (mode === 'one') {
    await shot(browser, a1, a2, +a3 || 4, /\.jpe?g$/.test(a2) ? 'jpeg' : undefined);
  }
  await browser.close();
})();
