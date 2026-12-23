// Ролл-апы PoolM 2027, «концепции-2»: два направления × шесть текстовых вариантов.
// node build.cjs [d1|d2] [1a 1b 1c 2a 2b 2c]  → src/html/<напр>-<вар>.html (исходник для печатного PDF)
//                                              и ../<папка напр>/<напр>-<вар>.png (видимое поле 850×2000, 3 px/мм)
// node build.cjs sheet                         → листы-сравнения первого круга ../<папка>/list-sravnenie.png
// node build.cjs sheet2 [d1|d2]                → лист второго круга ../<папка>/list-sravnenie-2.png (1Б + 2-I…2-IV)
// без списка вариантов собирается второй круг: 1b 2i 2ii 2iii 2iv
// node build.cjs d2 v3 · node build.cjs sheet3 → третий круг: d2-v3-kontroller, d2-v3-stroitelstvo, d2-krupno/list-v3.png
//   фото третьего круга: lib.cjs, константа FOTO3 ('foto' → 'foto-v2') или FOTO3=foto-v2 node build.cjs d2 v3
// node build.cjs pdf [d1|d2] [вар]             → черновые PDF 850×2160 мм из тех же HTML (проверка, не для печати)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../..');
const SRC = __dirname, OUT = path.resolve(__dirname, '..');
const DIRS = { d1: require('./d1.cjs'), d2: require('./d2.cjs') };
const VARS = ['1a', '1b', '1c', '2a', '2b', '2c', '2i', '2ii', '2iii', '2iv', 'v3-kontroller', 'v3-stroitelstvo'];
// третий круг (раздел 00, только D2): node build.cjs d2 v3 → d2-v3-kontroller.png и d2-v3-stroitelstvo.png
const ROUND3 = ['v3-kontroller', 'v3-stroitelstvo'];
// второй круг (23.12): 1Б после критика и четыре новых ролл-апа 2; старые 1А, 1В, 2А–2В не пересобираем
const ROUND2 = ['1b', '2i', '2ii', '2iii', '2iv'];
const PXMM = 3; // плотность PNG для экрана
const MM = 96 / 25.4;

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});

function page(D, v) {
  const body = D.variants[v]();
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<title>${D.name} · ролл-ап ${v.toUpperCase()}</title>
<!-- ${D.name}. Ролл-ап ${v[0]} (${v[0] === '1' ? 'контроллер' : v.length > 2 ? 'доказательство для контроллера, teksty.md раздел 0' : 'строительство и монтаж'}), вариант текста ${v.toUpperCase()} из output/bannery-vystavka/teksty.md.
     Печатный файл 850 × 2160 мм: 10 мм под планкой, 2000 мм видимого поля, 150 мм в кассете. Собран src/build.cjs. -->
<link rel="stylesheet" href="/output/bannery-vystavka/koncepcii-2/src/common.css">
<link rel="stylesheet" href="/output/bannery-vystavka/koncepcii-2/src/${D.css}">
</head><body><div class="page ${D.id} v${v}">${body}</div></body></html>`;
}

async function shoot(b, url, file, clip) {
  const p = await b.newPage({ viewport: { width: Math.ceil(850 * MM), height: Math.ceil(2160 * MM) }, deviceScaleFactor: PXMM / MM });
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  p.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') console.log('console:', m.text()); });
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
  // проверка: текст не вылезает за свои блоки
  const over = await p.evaluate(() => [...document.querySelectorAll('[data-fit]')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.dataset.fit));
  if (over.length) console.log('  ! переполнение:', over.join(', '));
  await p.screenshot({ path: file, clip: clip || { x: 0, y: 10 * MM, width: 850 * MM, height: 2000 * MM } });
  await p.close();
}

async function buildDir(b, d, list) {
  const D = DIRS[d];
  const outDir = path.join(OUT, D.folder);
  fs.mkdirSync(outDir, { recursive: true });
  for (const v of list) {
    const html = path.join(SRC, 'html', `${d}-${v}.html`);
    fs.writeFileSync(html, page(D, v));
    const png = path.join(outDir, `${d}-${v}.png`);
    await shoot(b, `http://localhost:${srv.address().port}/output/bannery-vystavka/koncepcii-2/src/html/${d}-${v}.html`, png);
    console.log('ok', path.relative(OUT, png));
  }
}

async function sheet(b, d, round2 = false) {
  const D = DIRS[d];
  const LIST = round2 ? ROUND2 : VARS.slice(0, 6);
  const dir = `/output/bannery-vystavka/koncepcii-2/${D.folder}/`;
  const names = { '1a': 'Ролл-ап 1 · 1А', '1b': 'Ролл-ап 1 · 1Б', '1c': 'Ролл-ап 1 · 1В', '2a': 'Ролл-ап 2 · 2А', '2b': 'Ролл-ап 2 · 2Б', '2c': 'Ролл-ап 2 · 2В', '2i': 'Ролл-ап 2 · 2-I', '2ii': 'Ролл-ап 2 · 2-II', '2iii': 'Ролл-ап 2 · 2-III', '2iv': 'Ролл-ап 2 · 2-IV' };
  const heads = { '1a': 'Контроллер, который сам управляет бассейном', '1b': 'Устройте аварию', '1c': 'Весь бассейн в одном контроллере', '2a': 'Мы бассейнщики', '2b': '20 лет строим бассейны', '2c': 'Строим бассейны и присматриваем за ними', '2i': 'За этим контроллером — 20 лет стройки', '2ii': 'Наш контроллер управляет нашими бассейнами', '2iii': 'Кто сделал этот контроллер? Те, кто 20 лет строит бассейны', '2iv': 'Строим бассейны. Голову делаем сами' };
  const H = 1500, W = Math.round(H * 850 / 2000);
  const cells = LIST.map((v) => `<figure><img src="${dir}${d}-${v}.png?${Date.now()}" style="width:${W}px;height:${H}px"><figcaption><b>${names[v]}</b>${heads[v]}<i>${((round2 && D.notes2) || D.notes)[v] || ''}</i></figcaption></figure>`).join('');
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><link rel="stylesheet" href="/output/bannery-vystavka/koncepcii-2/src/common.css">
<style>body{width:auto;height:auto;background:#E9ECF2;padding:70px 70px 60px;font-family:'Inter Tight'}
h1{margin:0 0 6px;font-size:54px;letter-spacing:-.03em;color:#0C1424;font-weight:680}
p.l{margin:0 0 40px;font-size:24px;color:#4F5A68;max-width:2400px;line-height:1.35}
.row{display:flex;gap:44px;align-items:flex-start}
figure{margin:0;width:${W}px}
img{display:block;box-shadow:0 2px 3px rgba(12,20,36,.15),0 28px 50px -24px rgba(12,20,36,.35);background:#fff}
figcaption{margin-top:20px;font-size:22px;line-height:1.3;color:#0C1424}
figcaption b{display:block;font-size:19px;color:#102A83;font-weight:650;letter-spacing:.02em;margin-bottom:4px}
figcaption i{display:block;font-style:normal;color:#4F5A68;font-size:18px;margin-top:8px}
.sc{margin-top:26px;font-size:18px;color:#4F5A68}
.ruler{position:relative;width:24px;height:${H}px;border-left:2px solid #4F5A68;flex:none;margin-right:-20px}
.ruler span{position:absolute;left:6px;font-size:16px;color:#4F5A68;transform:translateY(-50%)}
.ruler span:before{content:'';position:absolute;left:-8px;top:50%;width:10px;border-top:2px solid #4F5A68}
</style></head><body>
<h1>${round2 ? D.title2 : D.title}</h1><p class="l">${round2 ? D.idea2 : D.idea}</p>
<div class="row"><div class="ruler">${(round2 ? [2.0, 1.7, 1.4, 1.3, 1.0, 0.9] : [2.0, 1.7, 1.4, 1.3, 1.0, 0.6]).map((m) => `<span style="top:${((2.1 - m) / 2.0) * H}px">${m.toFixed(1).replace('.', ',')} м</span>`).join('')}</div>${cells}</div>
<div class="sc">${round2 ? 'Все пять в одном масштабе, видимое поле 850 × 2000 мм. Слева высота от пола при кассете 100 мм: главное на 1,4–1,9 м; призыв, QR и контакт на 1,0–1,3 м; подписи к фото не ниже 0,9 м, ниже только фото, рисунок и фон.' : 'Все шесть в одном масштабе, видимое поле 850 × 2000 мм. Слева высота от пола при кассете 100 мм: главное на 1,4–1,7 м, QR на 1,0–1,3 м, ниже 0,6 м только картинка и фон.'}</div>
</body></html>`;
  const f = path.join(SRC, 'html', `${d}-sheet${round2 ? '-2' : ''}.html`);
  fs.writeFileSync(f, html);
  const p = await b.newPage({ viewport: { width: 70 * 2 + 24 + LIST.length * W + LIST.length * 44 - 20, height: 400 }, deviceScaleFactor: 1 });
  await p.goto(`http://localhost:${srv.address().port}/output/bannery-vystavka/koncepcii-2/src/html/${d}-sheet${round2 ? '-2' : ''}.html`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(OUT, D.folder, round2 ? 'list-sravnenie-2.png' : 'list-sravnenie.png'), fullPage: true });
  await p.close();
  console.log('ok sheet', d);
}

// третий круг: лист с двумя ролл-апами и их видом с 5 м (1 px ≈ 3 мм) → ../d2-krupno/list-v3.png
async function sheet3(b) {
  const dir = '/output/bannery-vystavka/koncepcii-2/d2-krupno/';
  const H = 1500, W = Math.round(H * 850 / 2000), h5 = Math.round(2000 / 3), w5 = Math.round(850 / 3);
  const R = [['v3-kontroller', 'Ролл-ап «Контроллер»', 'Контроллер для бассейна'], ['v3-stroitelstvo', 'Ролл-ап «Строительство»', '20 лет строим бассейны']];
  const big = R.map(([v, n, h]) => `<figure><img src="${dir}d2-${v}.png?${Date.now()}" style="width:${W}px;height:${H}px"><figcaption><b>${n}</b>${h}</figcaption></figure>`).join('');
  const small = R.map(([v]) => `<img src="${dir}d2-${v}.png?${Date.now()}" style="width:${w5}px;height:${h5}px">`).join('');
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><link rel="stylesheet" href="/output/bannery-vystavka/koncepcii-2/src/common.css">
<style>body{width:auto;height:auto;background:#E9ECF2;padding:70px 70px 60px;font-family:'Inter Tight'}
h1{margin:0 0 6px;font-size:54px;letter-spacing:-.03em;color:#0C1424;font-weight:680}
p.l{margin:0 0 40px;font-size:24px;color:#4F5A68;max-width:2200px;line-height:1.35}
.row{display:flex;gap:44px;align-items:flex-start}
figure{margin:0}
img{display:block;box-shadow:0 2px 3px rgba(12,20,36,.15),0 28px 50px -24px rgba(12,20,36,.35);background:#fff}
figcaption{margin-top:20px;font-size:22px;line-height:1.3;color:#0C1424}
figcaption b{display:block;font-size:19px;color:#102A83;font-weight:650;letter-spacing:.02em;margin-bottom:4px}
.far{margin-left:36px;padding:28px 34px 34px;background:#fff;border-radius:6px}
.far h2{margin:0 0 6px;font-size:28px;color:#0C1424;font-weight:680;letter-spacing:-.02em}
.far p{margin:0 0 22px;font-size:18px;color:#4F5A68;line-height:1.35;max-width:${w5 * 2 + 24}px}
.far .two{display:flex;gap:24px}
.far .two img{image-rendering:auto;box-shadow:0 1px 2px rgba(12,20,36,.25)}
.sc{margin-top:26px;font-size:18px;color:#4F5A68}
.ruler{position:relative;width:24px;height:${H}px;border-left:2px solid #4F5A68;flex:none;margin-right:-20px}
.ruler span{position:absolute;left:6px;font-size:16px;color:#4F5A68;transform:translateY(-50%)}
.ruler span:before{content:'';position:absolute;left:-8px;top:50%;width:10px;border-top:2px solid #4F5A68}
</style></head><body>
<h1>Направление D2 «Крупно» · третий круг: понятно с первого взгляда</h1>
<p class="l">Заголовок прямо называет предмет, картинка его показывает. Слева контроллер: шесть дел с иконками, оранжевым только аварии, крупный бокс PRO Cl. Справа стройка: пять наших объектов, два больших кадра и три поменьше. Ролл-апы не ссылаются друг на друга, каждый понятен сам по себе.</p>
<div class="row"><div class="ruler">${[2.0, 1.9, 1.4, 1.3, 1.0, 0.9].map((m) => `<span style="top:${((2.1 - m) / 2.0) * H}px">${m.toFixed(1).replace('.', ',')} м</span>`).join('')}</div>${big}
<div class="far"><h2>Вид с 5 м</h2><p>Тест 3 секунд: оба ролл-апа уменьшены до 1 px ≈ 3 мм (${w5} × ${h5} px), примерно так их видно из прохода. Читаются заголовки, видно бокс контроллера и бассейны.</p><div class="two">${small}</div></div></div>
<div class="sc">Масштаб один, видимое поле 850 × 2000 мм. Слева высота от пола при кассете 100 мм: заголовок на 1,7–1,9 м; призыв, QR и контакты на 1,0–1,3 м; подписи к фото не ниже 0,9 м, ниже только фото и бокс.</div>
</body></html>`;
  const f = path.join(SRC, 'html', 'd2-sheet-v3.html');
  fs.writeFileSync(f, html);
  const p = await b.newPage({ viewport: { width: 70 * 2 + 24 + 2 * W + 2 * 44 + 36 + 68 + 2 * w5 + 24, height: 400 }, deviceScaleFactor: 1 });
  await p.goto(`http://localhost:${srv.address().port}/output/bannery-vystavka/koncepcii-2/src/html/d2-sheet-v3.html`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(OUT, 'd2-krupno', 'list-v3.png'), fullPage: true });
  await p.close();
  console.log('ok sheet v3');
}

async function pdf(b, d, list) {
  for (const v of list) {
    const p = await b.newPage();
    await p.goto(`http://localhost:${srv.address().port}/output/bannery-vystavka/koncepcii-2/src/html/${d}-${v}.html`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: path.join(SRC, 'html', `${d}-${v}.pdf`), width: '850mm', height: '2160mm', printBackground: true, pageRanges: '1' });
    await p.close();
    console.log('ok pdf', d, v);
  }
}

srv.listen(0, async () => {
  const args = process.argv.slice(2);
  const b = await chromium.launch();
  try {
    if (args[0] === 'sheet3') {
      await sheet3(b);
    } else if (args[0] === 'sheet' || args[0] === 'sheet2') {
      for (const d of (args.length > 1 ? args.slice(1) : Object.keys(DIRS))) await sheet(b, d, args[0] === 'sheet2');
    } else if (args[0] === 'pdf') {
      const ds = args.filter((a) => DIRS[a]), vs = args.filter((a) => VARS.includes(a));
      for (const d of ds.length ? ds : Object.keys(DIRS)) await pdf(b, d, vs.length ? vs : ROUND2);
    } else {
      const ds = args.filter((a) => DIRS[a]), vs = args.includes('v3') ? ROUND3 : args.filter((a) => VARS.includes(a));
      for (const d of ds.length ? ds : Object.keys(DIRS)) await buildDir(b, d, vs.length ? vs : ROUND2);
    }
  } finally { await b.close(); srv.close(); }
});
