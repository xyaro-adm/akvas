// Визитка Аквасервиса: корпоративная, без имён. Три стиля в системе буклета.
//
//   node build.cjs          → list-variantov.png (лицо и оборот, по резу), razmetka.png (вылет, рез, безопасная зона,
//                             высота строк для письма), mokap.png
//   node build.cjs print    → print/vizitka-sN-1-sinyaya.png и -2-belaya.png: 96 × 56 мм, 350 dpi
//                             (с ICC=/путь/ISOcoated_v2_300_eci.icc ещё PDF в CMYK: стр. 1 синяя, стр. 2 белая)
//
// Синяя сторона — лицо: логотип, подпись, телефон, сайт, почта. Белая — оборот: строки «имя» и «телефон»
// под ручку, бумага без ламинации и лака.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { P, C } = require('../../../buklet/src/lib.cjs');

const ROOT = path.resolve(__dirname, '../../../..');
const SRC = __dirname, OUT = path.resolve(__dirname, '..');
const MM = 96 / 25.4;
const W = 90, H = 50, B = 3;            // рез и вылет
const SAFE = 3;                          // значимое не ближе 3 мм от реза (fastprint: 2 мм)
const LOGO_K = 5101 / 4801;              // пропорция логотипа
const TAG = 'Монтаж · автоматизация · обслуживание бассейнов';  // подпись под логотипом из промо (context/company.md)

const at = (x, y, w, h) => `left:${x}mm;top:${y}mm${w != null ? `;width:${w}mm` : ''}${h != null ? `;height:${h}mm` : ''}`;
const logo = (src, x, y, h, extra = '') => `<img class="logo" src="${src}" style="${at(x, y)};height:${h}mm;width:${(h * LOGO_K).toFixed(2)}mm;${extra}" data-safe="логотип" alt="">`;
const center = (y, cls, html, w = W) => `<p class="${cls}" style="left:${(W - w) / 2}mm;top:${y}mm;width:${w}mm;text-align:center">${html}</p>`;
// строка для письма: линия и подпись под ней
const row = (x, y, w, cap) => `<div class="ln" style="${at(x, y, w)}"></div><p class="cap" style="${at(x, y + 1.4)}">${cap}</p>`;
const mailTodo = (g, x, y) => (g ? `<div class="tag-todo" style="${at(x, y)};font-size:4.6pt">почту подтвердить</div>` : '');

const STYLES = [
  {
    id: 's1', name: 'С1 «Крупно»', idea: 'Ровный фирменный синий, крупный белый логотип слева, контакты справа. Пара к буклету A и ролл-апу D2.',
    blue: (g) => `<div class="fill"></div><div class="in">
      ${logo(P.logoWhite, 5, 5.5, 25)}
      <p class="tel tnum" style="${at(38, 8.5)}">${C.phone}</p>
      <p class="web" style="${at(38, 16)}">${C.site}</p>
      <p class="mail" style="${at(38, 21.5)}">${C.mail}</p>
      <div class="rule" style="${at(5, 37.5, 80)}"></div>
      <p class="tag" style="${at(5, 41)}">${TAG}</p>
      ${mailTodo(g, 60, 25.5)}</div>`,
    white: () => `<div class="fill"></div><div class="in">
      ${logo(P.logoBlue, 5, 5, 11)}
      <p class="site" style="right:5mm;top:9mm">${C.site}</p>
      ${row(5, 29, 80, 'имя')}${row(5, 41.5, 80, 'телефон')}</div>`,
    rows: [[16, 29], [32.5, 41.5]],
  },
  {
    id: 's2', name: 'С2 «Глубина»', idea: 'Глубокий синий с бликами воды, всё по центру. На обороте внизу синяя полоса с логотипом. Пара к буклету B и ролл-апу K2.',
    blue: (g) => `<div class="fill"><i class="caus"></i></div><div class="in">
      ${logo(P.logoWhite, (W - 19 * LOGO_K) / 2, 4.5, 19)}
      ${center(25.8, 'tag', TAG)}
      ${center(31.5, 'tel tnum', C.phone)}
      ${center(39.5, 'web', `${C.site}<span class="mail" style="position:static;font-size:7.4pt">&nbsp;&nbsp;·&nbsp;&nbsp;${C.mail}</span>`)}
      ${mailTodo(g, 56, 43.5)}</div>`,
    white: () => `<div class="fill"><div class="band"><i class="caus"></i></div></div><div class="in">
      ${row(5, 17, 80, 'имя')}${row(5, 29, 80, 'телефон')}
      ${logo(P.logoWhite, 5, 38.7, 7.8)}
      <p class="band-t" style="right:5mm;top:41.5mm">${C.site}</p></div>`,
    rows: [[5, 17], [20.5, 29]],
  },
  {
    id: 's3', name: 'С3 «С QR»', idea: 'Логотип и контакты слева, QR на сайт на белой плашке справа. На обороте синяя полоса с логотипом, строки справа от неё.',
    blue: (g) => `<div class="fill"><i class="caus" style="opacity:.1"></i></div><div class="in">
      ${logo(P.logoWhite, 5, 5, 15)}
      <p class="tag" style="${at(23.5, 8.6)};white-space:normal;width:32mm">Монтаж · автоматизация ·<br>обслуживание бассейнов</p>
      <p class="tel tnum" style="${at(5, 26)}">${C.phone}</p>
      <p class="web" style="${at(5, 33.5)}">${C.site}</p>
      <p class="mail" style="${at(5, 39)}">${C.mail}</p>
      <div class="qrp" style="${at(61, 8, 24, 24)}"><img src="${P.qrBlue}" data-safe="QR" alt=""></div>
      <p class="qrc" style="${at(59, 34, 28)}">сайт, схемы подключения<br>и все версии</p>
      ${mailTodo(g, 33, 39)}</div>`,
    white: () => `<div class="fill"><div class="bar" style="width:16mm"><i class="caus" style="opacity:.12"></i></div></div><div class="in">
      ${logo(P.logoWhite, 3.3, 4.5, 8.4)}
      <p class="site" style="left:6.2mm;top:45.5mm;color:#fff;transform:rotate(-90deg);transform-origin:0 0">${C.site}</p>
      ${row(19, 24, 66, 'имя')}${row(19, 38, 66, 'телефон')}</div>`,
    rows: [[5, 24], [27.5, 38]],
  },
];

// служебный слой для разметки
function guide(rows) {
  const w = W + 2 * B, h = H + 2 * B;
  const dims = (rows || []).map(([t, y]) => `<line x1="${B + W - 1.6}" y1="${B + t}" x2="${B + W - 1.6}" y2="${B + y}" stroke="#E0218A" stroke-width=".18"/>
    <line x1="${B + W - 2.4}" y1="${B + t}" x2="${B + W - .8}" y2="${B + t}" stroke="#E0218A" stroke-width=".18"/>
    <text x="${B + W - 2.4}" y="${B + (t + y) / 2 + .7}" font-size="2" font-weight="700" fill="#E0218A" text-anchor="end" font-family="Inter Tight">${(y - t).toFixed(1).replace('.', ',')} мм</text>`).join('');
  return `<svg class="guide" viewBox="0 0 ${w} ${h}" width="${w}mm" height="${h}mm">
    <path d="M0 0H${w}V${h}H0Z M${B} ${B}V${h - B}H${w - B}V${B}Z" fill="rgba(228,40,40,.2)" fill-rule="evenodd"/>
    <rect x="${B}" y="${B}" width="${W}" height="${H}" fill="none" stroke="#111" stroke-width=".15"/>
    <rect x="${B + SAFE}" y="${B + SAFE}" width="${W - 2 * SAFE}" height="${H - 2 * SAFE}" fill="none" stroke="#12A150" stroke-width=".15" stroke-dasharray=".9 .6"/>
    ${dims}</svg>`;
}

const card = (S, side, g) => `<div class="card ${S.id} ${side === 'blue' ? 'blue' : 'white'}" data-card="${S.id}-${side}">${S[side](g)}${g ? guide(side === 'white' ? S.rows : null) : ''}</div>`;
const head = (t) => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${t}</title>
<link rel="stylesheet" href="/output/buklet/src/common.css"><link rel="stylesheet" href="/output/vizitki/_old/src/v.css">`;

// по резу: обёртка 90 × 50 со сдвигом на вылет
const trimmed = (S, side, shadow = true) => `<div style="position:relative;width:${W}mm;height:${H}mm;overflow:hidden;${shadow ? 'box-shadow:0 .3mm .8mm rgba(12,20,36,.18),0 3mm 6mm -3mm rgba(12,20,36,.25);' : ''}"><div style="position:absolute;left:${-B}mm;top:${-B}mm">${card(S, side, false)}</div></div>`;

function listPage(guides) {
  const rows = STYLES.map((S) => `<section><h2>${S.name}</h2><p class="d">${S.idea}</p><div class="pair">
    <figure>${guides ? card(S, 'blue', true) : trimmed(S, 'blue')}<figcaption>Лицо: синяя сторона</figcaption></figure>
    <figure>${guides ? card(S, 'white', true) : trimmed(S, 'white')}<figcaption>Оборот: белая, вписать имя и телефон</figcaption></figure></div></section>`).join('');
  const title = guides ? 'Визитка · разметка' : 'Визитка · три стиля';
  const lead = guides
    ? 'Файл 96 × 56 мм: рез 90 × 50 (чёрная линия), вылет 3 мм (красный), безопасная зона 3 мм (зелёный пунктир). Розовым — свободная высота над строкой для письма.'
    : 'Корпоративная, без имён. 90 × 50 мм, полноцвет с двух сторон, тираж 1000. Белый оборот без ламинации и лака, чтобы писала ручка. Масштаб 1 : 1 при печати листа в 100 %.';
  return `${head(title)}<style>
  html,body{background:#E9ECF2}
  body{width:${guides ? 230 : 214}mm;padding:9mm 12mm 6mm}
  h1{font-size:15pt;letter-spacing:-.02em;margin:0 0 1.5mm;color:#0C1424}
  .l{font-size:7.6pt;color:#4F5A68;margin:0 0 6mm;max-width:190mm;line-height:1.35}
  section{margin-bottom:7mm}h2{font-size:10.5pt;color:#102A83;margin:0 0 1mm;letter-spacing:-.01em}
  .d{font-size:7pt;color:#4F5A68;margin:0 0 3mm;line-height:1.3;max-width:190mm}
  .pair{display:flex;gap:10mm}figure{margin:0}figcaption{font-size:6.5pt;color:#4F5A68;margin-top:2mm;font-weight:560}
  .card{box-shadow:0 0 0 .1mm rgba(0,0,0,.08)}
  </style></head><body><h1>${title}</h1><p class="l">${lead}</p>${rows}</body></html>`;
}

function mockPage() {
  // по стилю: синяя поверх белой, обе чуть повернуты
  const cell = (S, i) => {
    const x = 14 + i * 112;
    return `<div class="c" style="left:${x + 4}mm;top:66mm;transform:rotate(${[-4, 3, -2][i]}deg)">${trimmed(S, 'white', false)}</div>
      <div class="c" style="left:${x}mm;top:20mm;transform:rotate(${[3, -3, 4][i]}deg)">${trimmed(S, 'blue', false)}</div>
      <p class="n" style="left:${x}mm;top:128mm">${S.name}</p>`;
  };
  return `${head('Визитка · мокап')}<style>
  html,body{width:360mm;height:140mm;overflow:hidden;background:radial-gradient(120% 100% at 50% 20%,#F5F7FA 0%,#DCE1E9 100%)}
  .c{position:absolute;filter:drop-shadow(0 .5mm .6mm rgba(12,20,36,.25)) drop-shadow(0 5mm 7mm rgba(12,20,36,.22))}
  .n{position:absolute;margin:0;font-size:9pt;font-weight:650;color:#4F5A68}
  </style></head><body>${STYLES.map(cell).join('')}</body></html>`;
}

function printPage(S, side) {
  return `${head(`${S.name} · ${side}`)}<style>html,body{width:96mm;height:56mm;overflow:hidden}</style></head><body>${card(S, side, false)}</body></html>`;
}

// проверка в странице: текст и логотипы внутри безопасной зоны, мин. кегль
function check(safe) {
  const mm = 96 / 25.4, bad = [];
  let minPt = 99, minTxt = '';
  document.querySelectorAll('.card').forEach((cd) => {
    const inn = cd.querySelector('.in').getBoundingClientRect();
    const l = inn.left + safe * mm, r = inn.right - safe * mm, t = inn.top + safe * mm, b = inn.bottom - safe * mm;
    const out = (q) => q.width > 0 && (q.left < l - .5 || q.right > r + .5 || q.top < t - .5 || q.bottom > b + .5);
    const w = document.createTreeWalker(cd, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      if (!n.textContent.trim() || n.parentElement.closest('.guide,.tag-todo')) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      if ([...rg.getClientRects()].some(out)) bad.push(`${cd.dataset.card}: «${n.textContent.trim()}»`);
      const fs = parseFloat(getComputedStyle(n.parentElement).fontSize) * 72 / 96;
      if (fs < minPt) { minPt = fs; minTxt = n.textContent.trim(); }
    }
    cd.querySelectorAll('[data-safe]').forEach((e) => { if (out(e.getBoundingClientRect())) bad.push(`${cd.dataset.card}: ${e.dataset.safe}`); });
  });
  return { bad, minPt: Math.round(minPt * 10) / 10, minTxt };
}

const types = { '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});

async function shoot(b, name, html, out, { w, h, pxmm, full }) {
  const dir = path.join(SRC, 'html'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, name); fs.writeFileSync(f, html);
  const p = await b.newPage({ viewport: { width: Math.ceil(w * MM), height: Math.ceil(h * MM) }, deviceScaleFactor: pxmm / MM });
  p.on('response', (r) => { if (r.status() >= 400) console.log('  404:', r.url()); });
  await p.goto(`http://localhost:${srv.address().port}/${path.relative(ROOT, f).split(path.sep).join('/')}`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(100);
  const rep = await p.evaluate(check, SAFE);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await p.screenshot(full ? { path: out, fullPage: true } : { path: out, clip: { x: 0, y: 0, width: w * MM, height: h * MM } });
  await p.close();
  return rep;
}
const report = (tag, r) => {
  console.log(`  ${tag}: мин. кегль ${r.minPt} pt («${r.minTxt}»)${r.bad.length ? '' : ', безопасная зона ок'}`);
  r.bad.forEach((x) => console.log('    ! за безопасной зоной:', x));
};

srv.listen(0, async () => {
  const b = await chromium.launch();
  try {
    if (process.argv[2] === 'print') {
      const dir = path.join(OUT, 'print');
      for (const S of STYLES) {
        const pngs = [];
        for (const [side, nm] of [['blue', '1-sinyaya'], ['white', '2-belaya']]) {
          const out = path.join(dir, `vizitka-${S.id}-${nm}.png`);
          report(`${S.id} ${side}`, await shoot(b, `${S.id}-${side}-print.html`, printPage(S, side), out, { w: 96, h: 56, pxmm: 350 / 25.4 }));
          pngs.push(out);
        }
        if (process.env.ICC) {
          require('child_process').execFileSync('python3', [path.resolve(SRC, '../../../buklet/src/to_cmyk.py'), process.env.ICC, path.join(dir, `vizitka-${S.id}.pdf`), '--size', '96x56', ...pngs], { stdio: 'inherit' });
        }
      }
      return;
    }
    report('лист', await shoot(b, 'list.html', listPage(false), path.join(OUT, 'list-variantov.png'), { w: 214, h: 100, pxmm: 12, full: true }));
    report('разметка', await shoot(b, 'razmetka.html', listPage(true), path.join(OUT, 'razmetka.png'), { w: 230, h: 100, pxmm: 12, full: true }));
    await shoot(b, 'mock.html', mockPage(), path.join(OUT, 'mokap.png'), { w: 360, h: 140, pxmm: 7 });
    console.log('ok', path.relative(ROOT, OUT));
  } finally { await b.close(); srv.close(); }
});
