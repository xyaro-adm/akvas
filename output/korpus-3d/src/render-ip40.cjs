// Рендеры блока в щите IP40 и лист сравнения с фото корпуса.
// NODE_PATH=/opt/node-tools/node_modules node output/korpus-3d/src/render-ip40.cjs [имя ...]
//   без имён — всё: ракурсы для сравнения, лист sravnenie-ip40.png и рендеры для печати в print/;
//   имена — ключи SHOTS (ip40-n24-front, print-pro-cl …), sheet или print (все четыре рендера для печати).
// TEST=папка — кадры пишутся туда, а не в output/korpus-3d (для подбора ракурсов).
// Модель: src/korpus-ip40.js (копия боевой site/src/assets/js/block3d.js), страница: src/render.html?m=ip40.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const OUT = process.env.TEST ? path.resolve(process.env.TEST) : path.resolve(__dirname, '..');
const CMP = path.join(OUT, process.env.TEST ? '' : 'src/cmp'); // кадры для листа сравнения

// vp — окно, pr — плотность пикселей, q — параметры render.html, crop — обрезать по непрозрачному с полем
const SHOTS = {
  // ракурсы под фото для листа сравнения
  'ip40-n24-front': { dir: 'cmp', vp: [900, 1100], pr: 2, crop: true, q: 'v=pro-cl&ry=0.3&rx=0.45&d=130&cy=4&ly=0&sh=0' },
  'ip40-n24-open': { dir: 'cmp', vp: [1300, 1100], pr: 2, crop: true, q: 'v=pro-cl&o=1.45&ry=0.02&rx=0.4&d=150&cx=-12&cy=3&ly=0&sh=0' },
  'ip40-n18-front': { dir: 'cmp', vp: [1200, 800], pr: 2, crop: true, q: 'v=plus&ry=0.1&rx=0.4&d=135&cy=4&ly=0&sh=0' },
  'ip40-n18-open': { dir: 'cmp', vp: [1500, 1000], pr: 2, crop: true, q: 'v=plus&o=1.0&ry=0.05&rx=0.3&d=165&cy=2&ly=-2&cx=-10&sh=0' },
  // вид сбоку почти без перспективы, как на чертеже: лицо слева, стена справа
  'ip40-n24-side': { dir: 'cmp', vp: [600, 1100], pr: 2, crop: true, q: 'v=pro-cl&ry=-1.5708&rx=0&d=900&fov=3.6&cx=-5.6&cy=0&ly=0&sh=0&bg=none' },
  'ip40-n18-side': { dir: 'cmp', vp: [600, 900], pr: 2, crop: true, q: 'v=plus&ry=-1.5708&rx=0&d=900&fov=3.6&cx=-5.6&cy=0&ly=0&sh=0&bg=none' },
  // для печати: четыре версии, дверца закрыта, ракурс как на сайте (камера та же, d=110, ry=-0.42, rx=0.1),
  // кадр сужен углом обзора; фон прозрачный, без тени-пятна; длинная сторона 4000 px
  'print-aquaservice': { dir: 'print', file: 'aquaservice', vp: [1400, 1000], dpr: 3, crop: true, long: 4000, q: 'v=aquaservice&sh=0&ry=-0.42&rx=0.1&d=110&fov=24&cy=0&ly=3' },
  'print-plus': { dir: 'print', file: 'plus', vp: [1400, 1000], dpr: 3, crop: true, long: 4000, q: 'v=plus&sh=0&ry=-0.42&rx=0.1&d=110&fov=24&cy=0&ly=3' },
  'print-pro': { dir: 'print', file: 'pro', vp: [1000, 1300], dpr: 3, crop: true, long: 4000, q: 'v=pro&sh=0&ry=-0.42&rx=0.1&d=110&fov=32&cy=0&ly=3' },
  'print-pro-cl': { dir: 'print', file: 'pro-cl', vp: [1000, 1300], dpr: 3, crop: true, long: 4000, q: 'v=pro-cl&sh=0&ry=-0.42&rx=0.1&d=110&fov=32&cy=0&ly=3' },
  // лупа ролл-апа «Строительство» (v4.2): тот же PRO Cl с другого бока (ry с обратным знаком) — видна левая боковина,
  // как у щита на техсхеме. rx=0: при rx 0,1 ключевой свет даёт блик на дверце. Запускать с TEST=output/bannery-vystavka/v4/src/assets/lupa,
  // в print/ здесь не пишется
  // v4.8 стендов: nopsu=1 (см. render.html) — без «24V» и «12V» на модулях (отец, голосовое № 34); ракурс и кадр прежние
  'print-pro-cl-sleva': { dir: 'print', file: 'pro-cl-sleva', vp: [1000, 1300], dpr: 3, crop: true, long: 4000, q: 'v=pro-cl&sh=0&ry=0.42&rx=0&d=110&fov=32&cy=0&ly=3&nopsu=1' },
  // вид спереди почти без перспективы: габариты сверяем с чертежом
  'ip40-n24-ortho': { dir: 'cmp', vp: [800, 1100], pr: 2, crop: true, q: 'v=pro-cl&ry=0&rx=0&d=900&fov=3.6&cy=0&ly=0&sh=0&bg=none' },
};

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});

// обрезка по непрозрачным пикселям с полем 3 %, в браузере (canvas); long — уменьшить до этой длинной стороны
async function cropAlpha(page, png, long = 0) {
  return page.evaluate(async ([src, long]) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (d[(y * c.width + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const p = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03);
    x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(c.width - 1, x1 + p); y1 = Math.min(c.height - 1, y1 + p);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, k = long && Math.max(w, h) > long ? long / Math.max(w, h) : 1;
    const o = document.createElement('canvas');
    o.width = Math.round(w * k); o.height = Math.round(h * k);
    const og = o.getContext('2d');
    og.imageSmoothingQuality = 'high';
    og.drawImage(c, x0, y0, w, h, 0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  }, ['data:image/png;base64,' + png.toString('base64'), long]);
}

async function shot(b, name) {
  const S = SHOTS[name];
  const p = await b.newPage({ viewport: { width: S.vp[0], height: S.vp[1] }, deviceScaleFactor: S.dpr || 1 });
  let err = null;
  p.on('pageerror', (e) => { console.log('pageerror:', e.message); err = e; });
  p.on('console', (m) => { if ((m.type() === 'warning' || m.type() === 'error') && !/GL Driver|GPU stall/.test(m.text())) console.log('console:', m.text()); });
  const bg = /(^|&)bg=/.test(S.q) ? '' : 'bg=none&';
  await p.goto(`http://localhost:${srv.address().port}/output/korpus-3d/src/render.html?m=ip40&${bg}pr=${S.pr || S.dpr}&${S.q}`);
  let tick;
  await Promise.race([
    p.waitForFunction(() => document.title === 'ready', null, { timeout: 300000 }),
    new Promise((_, no) => { tick = setInterval(() => err && no(err), 300); }),
  ]).finally(() => clearInterval(tick));
  await p.waitForTimeout(200);
  let png = await p.screenshot({ omitBackground: true });
  if (S.crop) png = Buffer.from((await cropAlpha(p, png, S.long)).split(',')[1], 'base64');
  await p.close();
  const dir = S.dir === 'cmp' ? CMP : S.dir === 'print' ? path.join(OUT, 'print') : OUT;
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${S.file || name}.png`);
  fs.writeFileSync(file, png);
  console.log('ok', path.relative(ROOT, file), png.readUInt32BE(16) + '×' + png.readUInt32BE(20), Math.round(png.length / 1024) + ' KB');
}

// лист сравнения: фото (по центру кадра щит) рядом с рендером в похожем ракурсе, вид сбоку рядом с чертежом.
// Фото обрезаны до корпуса, без плашек с текстом карточки товара.
// [подпись, фото, рамка кадра [x, y, w, h], рендер, что скрыть на фото]
// hide.blur — наклейка производителя корпуса (размываем: марку не показываем), hide.cut — флаг с подписью карточки (отрезаем)
const PAIRS = [
  ['24 модуля, спереди сверху', 'inbox/korpus-v2/24/03-front-sverhu.png', [110, 180, 710, 820], 'ip40-n24-front', { blur: [[672, 338, 96, 54]] }],
  ['24 модуля, дверца открыта', 'inbox/korpus-v2/24/02-otkryt.png', [0, 215, 900, 760], 'ip40-n24-open', { blur: [[758, 340, 90, 34], [480, 612, 230, 40]] }],
  ['24 модуля, вид сбоку: чертёж и модель', 'inbox/korpus-v2/24/06-chertezh.png', [690, 390, 190, 500], 'ip40-n24-side', {}],
  ['18 модулей, спереди сверху', 'inbox/korpus-v2/18/02-front-sverhu.png', [0, 330, 900, 590], 'ip40-n18-front', { blur: [[774, 338, 84, 50]] }],
  ['18 модулей, дверца открыта', 'inbox/korpus-v2/18/03-otkryt.png', [20, 250, 880, 740], 'ip40-n18-open', { blur: [[773, 336, 86, 35]] }],
  ['24 модуля, габарит 287 × 361 мм: чертёж и модель', 'inbox/korpus-v2/24/06-chertezh.png', [130, 395, 390, 490], 'ip40-n24-ortho', {}],
];
async function sheet(b) {
  const u = (f) => `/${f}?${Date.now()}`;
  const cell = ([cap, photo, [x, y, w, h], r, hide]) => {
    const k = 560 / Math.max(w, h);
    const clip = hide.cut ? `;clip-path:polygon(0 0,${w}px 0,${w}px ${hide.cut[1] - y}px,${hide.cut[0] - x}px ${hide.cut[1] - y}px,${hide.cut[0] - x}px ${h}px,0 ${h}px)` : '';
    const blur = (hide.blur || []).map(([bx, by, bw, bh]) => `<i style="left:${bx - x}px;top:${by - y}px;width:${bw}px;height:${bh}px"></i>`).join('');
    return `<section><h2>${cap}</h2><div class="pair">
    <div class="ph"><div style="width:${w}px;height:${h}px;background:url(${u(photo)}) -${x}px -${y}px no-repeat;transform:translate(${((560 - w * k) / 2).toFixed(0)}px,${((560 - h * k) / 2).toFixed(0)}px) scale(${k.toFixed(3)});transform-origin:0 0${clip}">${blur}</div><span>${/chertezh/.test(photo) ? "чертёж" : "фото"}</span></div>
    <div class="ph"><img src="${u(path.relative(ROOT, path.join(CMP, r + '.png')))}"><span>модель</span></div></div></section>`;
  };
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Inter Tight';font-weight:100 900;src:url(/site/src/assets/fonts/inter-tight-cyrillic-wght-normal.woff2);unicode-range:U+0400-045F}
@font-face{font-family:'Inter Tight';font-weight:100 900;src:url(/site/src/assets/fonts/inter-tight-latin-wght-normal.woff2);unicode-range:U+0000-00FF}
body{margin:0;padding:48px;background:#E9ECF2;font-family:'Inter Tight';color:#0C1424;width:max-content}
h1{margin:0 0 6px;font-size:40px;letter-spacing:-.02em}p{margin:0 0 32px;font-size:19px;color:#4F5A68}
.grid{display:grid;grid-template-columns:repeat(2,1220px);gap:28px}
section{background:#fff;border-radius:22px;padding:22px 24px 24px}h2{margin:0 0 14px;font-size:24px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.ph{position:relative;height:600px;border-radius:14px;background:#F3F5F9;overflow:hidden;display:grid;place-items:center}
.ph>div{position:absolute;left:20px;top:20px}.ph i{position:absolute;border-radius:10px;backdrop-filter:blur(7px);background:rgba(226,228,230,.55)}.ph img{max-width:560px;max-height:560px}
.ph span{position:absolute;left:14px;bottom:10px;font-size:15px;color:#7a8599}
</style></head><body><h1>Щит IP40: модель и фото</h1><p>Слева фото и чертёж утверждённого корпуса (24 и 18 модулей), справа наша модель в похожем ракурсе. Наклейка производителя на фото размыта, в модели вместо неё наша.</p>
<div class="grid">${PAIRS.map(cell).join('')}</div></body></html>`;
  const f = path.join(__dirname, 'sheet-ip40.html');
  fs.writeFileSync(f, html);
  const p = await b.newPage({ viewport: { width: 2600, height: 1000 } });
  await p.goto(`http://localhost:${srv.address().port}/output/korpus-3d/src/sheet-ip40.html`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const out = path.join(OUT, 'sravnenie-ip40.png');
  await p.screenshot({ path: out, fullPage: true });
  await p.close();
  console.log('ok', path.relative(ROOT, out));
}

srv.listen(0, async () => {
  const want = process.argv.slice(2);
  const names = want.length ? want : [...Object.keys(SHOTS).filter((k) => k.startsWith('ip40-')), 'sheet', 'print'];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const n of names) {
      if (n === 'sheet') await sheet(b);
      else if (n === 'print') for (const k of Object.keys(SHOTS).filter((k) => k.startsWith('print-'))) await shot(b, k);
      else if (SHOTS[n]) await shot(b, n);
      else console.log('нет такого кадра:', n);
    }
  } finally {
    await b.close();
    srv.close();
  }
});
