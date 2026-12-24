// Рендеры блока в щите серии D и лист сравнения с фото корпуса.
// NODE_PATH=/opt/node-tools/node_modules node output/korpus-3d/src/render.cjs [имя ...]
//   без имён — всё: четыре версии с открытой дверцей, разбор, ракурсы для сравнения и лист sravnenie.png;
//   имена — ключи SHOTS (n18-aquaservice, cmp-n24-front …) или sheet (только лист из готовых кадров).
// TEST=папка — кадры пишутся туда, а не в output/korpus-3d (для подбора ракурсов).
// Модель: src/korpus-d.js, страница: src/render.html. Сервер отдаёт корень репозитория.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const OUT = process.env.TEST ? path.resolve(process.env.TEST) : path.resolve(__dirname, '..');
const CMP = path.join(OUT, process.env.TEST ? '' : 'src/cmp'); // кадры для листа сравнения

// vp — окно, pr — плотность пикселей, q — параметры render.html, crop — обрезать по непрозрачному с полем
const SHOTS = {
  // четыре версии с начинкой, дверца открыта, как на фото открытого щита
  'n18-aquaservice': { vp: [1500, 1000], pr: 2, crop: true, q: 'v=aquaservice&acc=1&o=0.62&ry=-0.42&rx=0.12&d=125&cy=8&ly=1' },
  'n18-plus': { vp: [1500, 1000], pr: 2, crop: true, q: 'v=plus&acc=1&o=0.62&ry=-0.42&rx=0.12&d=125&cy=8&ly=1' },
  'n24-pro': { vp: [1300, 1200], pr: 2, crop: true, q: 'v=pro&acc=1&o=0.62&ry=-0.42&rx=0.12&d=125&cy=8&ly=1.5' },
  'n24-pro-cl': { vp: [1300, 1200], pr: 2, crop: true, q: 'v=pro-cl&acc=1&o=0.62&ry=-0.42&rx=0.12&d=125&cy=8&ly=1.5' },
  // разбор: основание, рейки с модулями, панель, рамка с дверцей
  'n24-razbor': { vp: [1700, 1100], pr: 2, crop: true, q: 'v=pro-cl&acc=1&e=1&ez=1.7&o=0.3&ry=-1.12&rx=0.2&d=175&cy=12&ly=0&cx=-2' },
  // ракурсы под фото для листа сравнения
  'cmp-n24-front': { dir: 'cmp', vp: [900, 1000], pr: 2, crop: true, q: 'v=pro-cl&box=n24&ry=0.32&rx=0.5&d=118&cy=4&ly=0&sh=0' },
  'cmp-n24-open': { dir: 'cmp', vp: [1300, 1000], pr: 2, crop: true, q: 'v=pro-cl&box=n24&o=1.1&ry=-0.28&rx=0.1&d=135&cx=-8&cy=3&ly=0&sh=0' },
  'cmp-n18-front': { dir: 'cmp', vp: [1100, 800], pr: 2, crop: true, q: 'v=plus&box=n18&ry=0.36&rx=0.42&d=118&cy=4&ly=0&sh=0' },
  'cmp-n18-open': { dir: 'cmp', vp: [1500, 800], pr: 2, crop: true, q: 'v=plus&box=n18&o=1.15&ry=-0.3&rx=0.2&d=150&cy=6&ly=0&cx=-12&sh=0' },
  // вид сбоку почти без перспективы, как на чертеже: стена слева, лицо справа
  'cmp-n24-side': { dir: 'cmp', vp: [600, 1000], pr: 2, crop: true, q: 'v=pro-cl&box=n24&ry=1.5708&rx=0&d=900&fov=3.4&cx=7.2&cy=0&ly=0&sh=0&bg=none' },
};

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});

// обрезка по непрозрачным пикселям с полем 3 %, в браузере (canvas)
async function cropAlpha(page, png) {
  return page.evaluate(async (src) => {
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
    const o = document.createElement('canvas');
    o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  }, 'data:image/png;base64,' + png.toString('base64'));
}

async function shot(b, name) {
  const S = SHOTS[name];
  const p = await b.newPage({ viewport: { width: S.vp[0], height: S.vp[1] }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  p.on('console', (m) => { if ((m.type() === 'warning' || m.type() === 'error') && !/GL Driver|GPU stall/.test(m.text())) console.log('console:', m.text()); });
  const bg = /(^|&)bg=/.test(S.q) ? '' : 'bg=none&';
  await p.goto(`http://localhost:${srv.address().port}/output/korpus-3d/src/render.html?${bg}pr=${S.pr}&${S.q}`);
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 300000 });
  await p.waitForTimeout(200);
  let png = await p.screenshot({ omitBackground: true });
  if (S.crop) png = Buffer.from((await cropAlpha(p, png)).split(',')[1], 'base64');
  await p.close();
  const dir = S.dir === 'cmp' ? CMP : OUT;
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.png`);
  fs.writeFileSync(file, png);
  console.log('ok', path.relative(ROOT, file), Math.round(png.length / 1024) + ' KB');
}

// лист сравнения: фото (по центру кадра щит) рядом с рендером в похожем ракурсе, вид сбоку рядом с чертежом.
// Фото обрезаны до корпуса, без плашек с текстом карточки товара.
// [подпись, фото, рамка кадра [x, y, w, h], рендер, что скрыть на фото]
// hide.blur — наклейка производителя корпуса (размываем: марку не показываем), hide.cut — флаг с подписью карточки (отрезаем)
const PAIRS = [
  ['N24-D, спереди сверху', 'inbox/korpus/24/02-front.webp', [0, 312, 665, 683], 'cmp-n24-front', { blur: [[545, 418, 95, 52]], cut: [640, 770] }],
  ['N24-D, дверца открыта', 'inbox/korpus/24/04-otkryt-front.png', [50, 100, 790, 630], 'cmp-n24-open', { blur: [[643, 174, 86, 44]] }],
  ['N24-D, вид сбоку и чертёж', 'inbox/korpus/24/06-chertezh.png', [400, 420, 140, 370], 'cmp-n24-side', {}],
  ['N18-D, спереди сверху', 'inbox/korpus/18/02-front.png', [15, 335, 730, 525], 'cmp-n18-front', { blur: [[622, 424, 92, 50]], cut: [640, 772] }],
  ['N18-D, дверца открыта', 'inbox/korpus/18/07-otkryt-front.png', [0, 255, 900, 440], 'cmp-n18-open', { blur: [[695, 338, 90, 40]] }],
];
async function sheet(b) {
  const u = (f) => `/${f}?${Date.now()}`;
  const cell = ([cap, photo, [x, y, w, h], r, hide]) => {
    const k = 560 / Math.max(w, h);
    const clip = hide.cut ? `;clip-path:polygon(0 0,${w}px 0,${w}px ${hide.cut[1] - y}px,${hide.cut[0] - x}px ${hide.cut[1] - y}px,${hide.cut[0] - x}px ${h}px,0 ${h}px)` : '';
    const blur = (hide.blur || []).map(([bx, by, bw, bh]) => `<i style="left:${bx - x}px;top:${by - y}px;width:${bw}px;height:${bh}px"></i>`).join('');
    return `<section><h2>${cap}</h2><div class="pair">
    <div class="ph"><div style="width:${w}px;height:${h}px;background:url(${u(photo)}) -${x}px -${y}px no-repeat;transform:translate(${((560 - w * k) / 2).toFixed(0)}px,${((560 - h * k) / 2).toFixed(0)}px) scale(${k.toFixed(3)});transform-origin:0 0${clip}">${blur}</div><span>фото</span></div>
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
</style></head><body><h1>Щит серии D: модель и фото</h1><p>Слева фото корпуса (N24-D и N18-D), справа наша модель в похожем ракурсе. Наклейка производителя на фото размыта, в модели вместо неё наша.</p>
<div class="grid">${PAIRS.map(cell).join('')}</div></body></html>`;
  const f = path.join(__dirname, 'sheet.html');
  fs.writeFileSync(f, html);
  const p = await b.newPage({ viewport: { width: 2600, height: 1000 } });
  await p.goto(`http://localhost:${srv.address().port}/output/korpus-3d/src/sheet.html`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const out = path.join(OUT, 'sravnenie.png');
  await p.screenshot({ path: out, fullPage: true });
  await p.close();
  console.log('ok', path.relative(ROOT, out));
}

srv.listen(0, async () => {
  const want = process.argv.slice(2);
  const names = want.length ? want : [...Object.keys(SHOTS), 'sheet'];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const n of names) {
      if (n === 'sheet') await sheet(b);
      else if (SHOTS[n]) await shot(b, n);
      else console.log('нет такого кадра:', n);
    }
  } finally {
    await b.close();
    srv.close();
  }
});
