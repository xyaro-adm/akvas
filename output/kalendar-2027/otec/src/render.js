// Рендер макетов и файлов в печать из page.html (Chromium через Playwright).
//   node render.js maket          → ../: list.png (все четыре варианта на стене), list-proba-cmyk.png (RGB и мягкая цветопроба рядом),
//                                    shapki.png (четыре шапки, по две в ряд), shapka-N-*.png (шапки 1:1, 300 dpi), polosa-N.png (полосы 1:1, 300 dpi),
//                                    polosy.png (три полосы на листе), proby/ (отклонённые пробы для сравнения).
//                                    Во всех PNG прописано 300 dpi (pHYs) — постобработка tools/png-dpi-proof.py
//   node render.js print [dpi] [варианты] → ../print/: шапки и полосы без пометок, по умолчанию 350 dpi (перед CMYK);
//                                    варианты через запятую (1,2,3,4,3b), без списка — четыре шапки листа; 3b — «Пловец», вариант 2
//   node render.js one "<query>" out.png <px на мм>   → любой вид, например "view=head&v=3&guides=1"
//   node render.js kontrast <v>   → таблица контраста шапки (tools/kontrast.py)
//   node render.js proverka <3|4> → самопроверка «Пловца» и «Воды» в ../proverka-plovec/, ../proverka-voda/ (tools/proverka.py)
// Кадры шапки: src/foto/ (CFG.photoDir в lib.js) или PHOTOS=/путь/. Playwright: NODE_PATH=/opt/node-tools/node_modules
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SRC = __dirname;
const OUT = path.join(SRC, '..');
const KEYS = { 1: 'pryzhok-a', 2: 'smeh', 3: 'plovec', 4: 'voda' };              // варианты листа и шапок
const ALT = { '3b': 'shapka-3-plovec-var2.png' };                                 // запасные варианты шапки (VARIANTS в lib.js)
const headFile = (v) => ALT[v] || `shapka-${v}-${KEYS[v]}.png`;
const { execFileSync } = require('child_process');
const post = (args) => execFileSync('python3', ['-I', path.join(SRC, 'tools', 'png-dpi-proof.py'), ...args], { stdio: 'inherit' });

async function shot(browser, query, out, pxPerMm, type) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
  const photos = process.env.PHOTOS ? '&photos=' + encodeURIComponent(process.env.PHOTOS) : '';
  await page.goto('file://' + path.join(SRC, 'page.html') + '?' + query + '&px=' + pxPerMm + photos);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 180000 });
  const { W, H } = await page.evaluate(() => window.PAGE);
  const rep = await page.evaluate(() => window.REPORT);
  if (rep.bad.length) console.warn('  не загрузились:', rep.bad);
  if (process.env.BOXES) fs.writeFileSync(process.env.BOXES, JSON.stringify(rep.boxes, null, 1));   // рамки строк шапки в мм (tools/kontrast.py)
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

async function kontrast(browser, v, extra, dir) {
  const f1 = path.join(dir, 'shapka-300dpi.png'), f0 = path.join(dir, 'shapka-300dpi-bez-teksta.png'), fb = path.join(dir, 'ramki-teksta.json');
  fs.mkdirSync(dir, { recursive: true });
  process.env.BOXES = fb;
  await shot(browser, `view=head&v=${v}${extra}`, f1, 300 / 25.4);
  delete process.env.BOXES;
  await shot(browser, `view=head&v=${v}&hide=text${extra}`, f0, 300 / 25.4);
  execFileSync('python3', ['-I', path.join(SRC, 'tools', 'kontrast.py'), f1, f0, fb, path.join(dir, 'kontrast-karta.png')], { stdio: 'inherit' });
}

(async () => {
  const [mode = 'maket', a1, a2, a3] = process.argv.slice(2);
  const browser = await chromium.launch();
  if (mode === 'maket') {
    const files = [];
    const S = async (q, f, px) => { await shot(browser, q, f, px); files.push(`${f}::${Math.round(px * 25.4)}`); };  // pHYs = настоящее разрешение файла
    await S('view=list', path.join(OUT, 'list.png'), 2.6);
    await S('view=sheet', path.join(OUT, 'shapki.png'), 1000 / 297);
    for (const v of Object.keys(KEYS)) await S(`view=head&v=${v}`, path.join(OUT, `shapka-${v}-${KEYS[v]}.png`), 300 / 25.4);
    // запасные варианты шапки: «Пловец», раскладка v3, вариант 2 (логотип в высоту трёх строк) — пока заказчик выбирает
    for (const v of Object.keys(ALT)) await S(`view=head&v=${v}`, path.join(OUT, headFile(v)), 300 / 25.4);
    for (let n = 1; n <= 3; n++) await S(`view=strip&n=${n}`, path.join(OUT, `polosa-${n}.png`), 300 / 25.4);
    await S('view=strips', path.join(OUT, 'polosy.png'), 6);
    const P = path.join(OUT, 'proby');
    await S('view=head&v=1&tagat=col', path.join(P, 'shapka-1-tag-pod-stolbikom.png'), 300 / 25.4);
    await S('view=strips&wave=calm', path.join(P, 'polosy-motiv-tri-linii.png'), 6);
    post(['dpi', ...files]);
    post(['proof', path.join(OUT, 'list.png'), path.join(OUT, 'list-proba-cmyk.png')]);
  } else if (mode === 'print') {
    // node render.js print [dpi] [варианты через запятую: 1,2,3,4,3b] — без списка все четыре шапки листа; полосы всегда
    const dpi = +a1 || 350, P = path.join(OUT, 'print');
    const files = [], vs = a2 ? a2.split(',') : Object.keys(KEYS);
    for (const v of vs) {
      if (!KEYS[v] && !ALT[v]) throw new Error('нет варианта ' + v);
      const f = path.join(P, headFile(v)); await shot(browser, `view=head&v=${v}`, f, dpi / 25.4); files.push(`${f}::${dpi}`);
    }
    for (let n = 1; n <= 3; n++) { const f = path.join(P, `polosa-${n}.png`); await shot(browser, `view=strip-print&n=${n}`, f, dpi / 25.4); files.push(`${f}::${dpi}`); }
    post(['dpi', ...files]);
  } else if (mode === 'kontrast') {
    // node render.js kontrast <v> [доп. параметры] [папка] → шапка с текстом и без в 300 dpi, рамки строк, таблица контраста
    const v = a1 || 3;
    await kontrast(browser, v, a2 ? '&' + a2 : '', a3 || path.join(OUT, 'proverka-' + KEYS[v]));
  } else if (mode === 'proverka') {
    // node render.js proverka <3|4> → ../proverka-<ключ>/: шапка 300 dpi, контраст, разметка, кропы 100 %, цветопроба,
    // ретушь до/после, лист календаря целиком (RGB и проба). У «Пловца» ещё пробы раскладки и шапка «до» цветовой поправки.
    const v = a1 || 3, dir = path.join(OUT, 'proverka-' + KEYS[v]);
    await kontrast(browser, v, '', dir);
    const files = [`${path.join(dir, 'shapka-300dpi.png')}::300`];
    if (+v === 3) {
      await kontrast(browser, '3-sleva', '', path.join(dir, 'proba-1-sleva'));
      await kontrast(browser, '3-sprava', '', path.join(dir, 'proba-2-sprava'));
      const DO = path.join(dir, 'do'); fs.mkdirSync(DO, { recursive: true });
      execFileSync('python3', ['-I', path.join(SRC, 'foto', 'prep-plovec.py'), '--bez-cveta', path.join(DO, 'plovec-print.png')], { stdio: 'inherit' });
      process.env.PHOTOS = DO + '/';
      await shot(browser, 'view=head&v=3', path.join(DO, 'shapka-300dpi.png'), 300 / 25.4);
      delete process.env.PHOTOS;
      fs.unlinkSync(path.join(DO, 'plovec-print.png'));
      // раскладка v3, вариант 2: логотип в высоту трёх строк — снимки для замера и сравнения (raskladka_v3)
      await kontrast(browser, '3b', '', path.join(dir, 'logo-var2'));
      // раскладка v2: та же шапка без тонировок — для кропа «зона тонировки: без / с» (tools/proverka.py, raskladka_v2)
      await shot(browser, 'view=head&v=3&tone=off', path.join(dir, 'raskladka-v2', 'shapka-300dpi-bez-tona.png'), 300 / 25.4);
    }
    const L = path.join(dir, `list-${KEYS[v]}.png`);
    await shot(browser, `view=calendar&v=${v}`, L, 2.6); files.push(`${L}::66`);
    post(['dpi', ...files]);
    post(['proof', L, path.join(dir, `list-${KEYS[v]}-proba-cmyk.png`)]);
    execFileSync('python3', ['-I', path.join(SRC, 'tools', 'proverka.py'), String(v), dir], { stdio: 'inherit' });
  } else if (mode === 'one') {
    await shot(browser, a1, a2, +a3 || 4, /\.jpe?g$/.test(a2) ? 'jpeg' : undefined);
  }
  await browser.close();
})();
