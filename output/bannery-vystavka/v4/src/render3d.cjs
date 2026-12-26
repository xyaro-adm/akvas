// v4: рендеры блока в щите IP40 для ролл-апов (прозрачный фон) и точки подписей к модулям.
// NODE_PATH=/opt/node-tools/node_modules node render3d.cjs [имя ...]  → assets/box-<имя>.png и assets/box-<имя>.json
// Модель сайта (block3d.js) через box.html. Делать последним шагом: модель правят параллельно (прозрачность дверцы).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { serve } = require('./lib.cjs');
const OUT = path.join(__dirname, 'assets');
fs.mkdirSync(OUT, { recursive: true });

// vp — окно в CSS-пикселях, pr — плотность; итог vp × pr
const SHOTS = {
  // герой «Контроллера»: PRO Cl, щит на 24 модуля, дверца открыта, видно начинку
  // v4.1: дверца распахнута почти к стене, видна её внутренняя сторона, как на фото корпуса inbox/korpus-v2/24/02-otkryt.png;
  // dp — дымчатый лист для тёмного фона (см. box.html). 4 px на CSS-пиксель → около 9 px/мм на полотне
  'hero': { vp: [1500, 1300], pr: 4, q: 'v=pro-cl&o=1.22&ry=0.08&rx=0.08&d=170&cx=-8&cy=4&ly=1&fov=24&sh=0&dp=50,0.85,0.25,0.3' },
  // v4.2 (критик): дверца на 100–110° (o 0,90 ≈ 101°: 1,95 рад × 0,9) — узкой полосой у левого бортика, тонировка 0,45 вместо 0,85,
  // лист без дуги в плане (flat=1, см. box.html): кромки на кадре прямые
  // v4.8: nopsu=1 (см. box.html) — без подписей «24V» и «12V» на модулях (отец, голосовое № 34); камера, свет и кадр прежние
  'hero2': { vp: [1300, 1300], pr: 4, q: 'v=pro-cl&flat=1&o=0.90&ry=0.08&rx=0.08&d=170&cx=-8&cy=4&ly=1&fov=24&sh=0&dp=50,0.45,0.25,0.3&nopsu=1' },
  'hero2-t': { vp: [1300, 1300], pr: 1, q: 'v=pro-cl&flat=1&o=0.94&ry=0.08&rx=0.08&d=170&cx=-8&cy=4&ly=1&fov=24&sh=0&dp=50,0.45,0.25,0.3' },
  'hero2-t2': { vp: [1300, 1300], pr: 1, q: 'v=pro-cl&flat=1&o=0.89&ry=0.08&rx=0.08&d=170&cx=-8&cy=4&ly=1&fov=24&sh=0&dp=50,0.45,0.25,0.3' },
  'hero2-t3': { vp: [1300, 1300], pr: 1, q: 'v=pro-cl&flat=1&o=0.98&ry=0.08&rx=0.08&d=170&cx=-8&cy=4&ly=1&fov=24&sh=0&dp=50,0.45,0.25,0.3' },
  'hero-t': { vp: [1500, 1300], pr: 1, q: 'v=pro-cl&o=1.22&ry=0.08&rx=0.08&d=170&cx=-8&cy=4&ly=1&fov=24&sh=0&dp=50,0.85,0.25,0.3' },
  't1': { vp: [1500, 1300], pr: 1, q: 'v=pro-cl&o=1&ry=-0.30&rx=0.06&d=170&cx=-8&cy=4&ly=1&fov=24&sh=0' },
  't2': { vp: [1500, 1300], pr: 1, q: 'v=pro-cl&o=1&ry=0.32&rx=0.06&d=170&cx=-8&cy=4&ly=1&fov=24&sh=0' },
  't3': { vp: [1500, 1300], pr: 1, q: 'v=pro-cl&o=0.85&ry=-0.12&rx=0.06&d=170&cx=-8&cy=4&ly=1&fov=24&sh=0' },
  // проба: дверца закрыта
  'hero-closed': { vp: [1000, 1300], pr: 3, q: 'v=pro-cl&o=0&ry=-0.30&rx=0.06&d=118&cy=4&ly=3&fov=24&sh=0' },
};

async function crop(page, png) {
  return page.evaluate(async (src) => {
    const im = new Image(); im.src = src; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const p = 60; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(c.width - 1, x1 + p); y1 = Math.min(c.height - 1, y1 + p);
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    return { url: o.toDataURL('image/png'), off: [x0, y0], size: [o.width, o.height] };
  }, 'data:image/png;base64,' + png.toString('base64'));
}

(async () => {
  const srv = await serve();
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS);
  try {
    for (const n of names) {
      const S = SHOTS[n];
      const p = await b.newPage({ viewport: { width: S.vp[0], height: S.vp[1] }, deviceScaleFactor: S.pr });
      p.on('pageerror', (e) => console.log('pageerror:', e.message));
      await p.goto(`http://localhost:${srv.address().port}/output/bannery-vystavka/v4/src/box.html?pr=${S.pr}&${S.q}`);
      await p.waitForFunction(() => document.title === 'ready', null, { timeout: 600000 });
      await p.waitForTimeout(300);
      const raw = await p.screenshot({ omitBackground: true });
      const A = await p.evaluate(() => window.__A);
      const c = await crop(p, raw);
      await p.close();
      // точки подписей — в пикселях обрезанного кадра
      const shift = (v) => (Array.isArray(v) && v.length === 2 ? [v[0] - c.off[0], v[1] - c.off[1]] : v);
      const box4 = (v) => [v[0] - c.off[0], v[1] - c.off[1], v[2] - c.off[0], v[3] - c.off[1]];
      const AA = Object.fromEntries(Object.entries(A).map(([k, v]) => [k, k === 'frame' ? box4(v) : (k === 'mods' || k === 'parts') ? Object.fromEntries(Object.entries(v).map(([n, r]) => [n, box4(r)])) : shift(v)]));
      AA.size = c.size; AA.off = c.off;
      fs.writeFileSync(path.join(OUT, `box-${n}.png`), Buffer.from(c.url.split(',')[1], 'base64'));
      fs.writeFileSync(path.join(OUT, `box-${n}.json`), JSON.stringify(AA));
      console.log('ok', n, c.size.join('×'));
    }
  } finally { await b.close(); srv.close(); }
})();
