// Листы для просмотра v4.1: list-variantov.png (обе стороны 1 : 1 и крупно, пример заполнения, мокап)
// и razmetka.png (поля, линии выравнивания, таблица отклонений).
// Берёт цветопробы и замеры, которые check.py сделал из печатного PDF (src/gen/proof-*.png, src/gen/zamery.json).
//
//   NODE_PATH=/opt/node-tools/node_modules node output/vizitki/src/sheets.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const Lx = require('./layout.cjs');
const { W, H, B, S } = Lx;

const SRC = __dirname, OUT = path.resolve(SRC, '..'), GEN = path.join(SRC, 'gen');
const Z = JSON.parse(fs.readFileSync(path.join(GEN, 'zamery.json')));
const LAY = JSON.parse(fs.readFileSync(path.join(GEN, 'layout.json')));
const url = (p) => 'file://' + p;
const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',').replace('-0,00', '0,00');
const n3 = (v) => (Math.round(v * 1000) / 1000).toFixed(3).replace('.', ',').replace('-0,000', '0,000');
const n1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');

function fontCSS() {
  const f = (n) => url(path.join(SRC, 'assets', 'fonts', n));
  return `@font-face{font-family:IT;font-weight:100 900;src:url(${f('inter-tight-cyrillic-wght-normal.woff2')}) format('woff2');unicode-range:U+0400-045F}
@font-face{font-family:IT;font-weight:100 900;src:url(${f('inter-tight-latin-wght-normal.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+2000-206F,U+2190-2199,U+2212,U+2264,U+2265}
@font-face{font-family:IT;font-weight:100 900;src:url(${f('inter-tight-latin-ext-wght-normal.woff2')}) format('woff2');unicode-range:U+0100-02FF}
@font-face{font-family:Caveat;font-weight:400 700;src:url(${url(path.join(OUT, 'mokap', 'Caveat-wght.ttf'))}) format('truetype')}`;
}
const CSS = `${fontCSS()}
*{box-sizing:border-box}
body{margin:0;background:#F3F6FC;font-family:IT;color:#0A1C57;-webkit-font-smoothing:antialiased}
.wrap{padding:56px 60px 64px}
h1{font-size:44px;font-weight:600;letter-spacing:-0.035em;margin:0 0 10px}
.lead{font-size:19px;line-height:1.45;color:#3B4A7A;margin:0 0 30px;max-width:1700px}
h2{font-size:28px;font-weight:600;letter-spacing:-0.03em;margin:48px 0 6px}
.d{font-size:17px;line-height:1.45;color:#3B4A7A;margin:0 0 18px;max-width:1800px}
.row{display:flex;gap:60px;align-items:flex-start}
.col{display:flex;flex-direction:column;gap:36px}
figure{margin:0}
figcaption{font-size:16px;color:#3B4A7A;margin-top:10px;line-height:1.4}
.card{position:relative;box-shadow:0 1px 2px rgba(10,28,87,.10),0 10px 28px rgba(10,28,87,.12);background:#fff;overflow:hidden}
.card img{display:block}
.card.light{outline:1px solid #D7DEEC}
.hand{position:absolute;font-family:Caveat;font-weight:500;color:#1F3590;white-space:nowrap;line-height:1}
table{border-collapse:collapse;font-size:16px;margin-top:14px}
td,th{padding:5px 14px 5px 0;text-align:left;vertical-align:top;border-bottom:1px solid #DCE3F0}
th{font-weight:600;color:#0A1C57}
td.n{font-variant-numeric:tabular-nums;text-align:right;padding-right:22px;white-space:nowrap}
.ok{color:#0E8A6A;font-weight:600}.bad{color:#C0392B;font-weight:600}
.leg span{display:inline-block;margin-right:22px}
.sw{display:inline-block;width:22px;height:12px;vertical-align:-1px;margin-right:6px}
`;

async function shot(browser, html, file, width, dpi) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, deviceScaleFactor: 1 });
  const f = path.join(GEN, path.basename(file, '.png') + '.html');
  fs.writeFileSync(f, html);
  await page.goto(url(f));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  await page.screenshot({ path: file, fullPage: true });
  await page.close();
  cp.execFileSync('python3', ['-c', `from PIL import Image;import sys;im=Image.open(sys.argv[1]).convert('RGB');im.save(sys.argv[1],dpi=(${dpi},${dpi}))`, file]);
}

// ---------- лист ----------
function cardImg(side, k, extra = '') {
  return `<div class="card ${side === 'light' ? 'light' : ''}" style="width:${W * k}px;height:${H * k}px"><img src="${url(path.join(GEN, `proof-${side}-${k}.png`))}" width="${W * k}" height="${H * k}">${extra}</div>`;
}
// почерк: x и базовая линия в мм от угла реза, k px/мм. Caveat: typo-метрики 960 / −300 на 1000, line-height 1 →
// базовая на 0,83 кегля от верха строки. Почерк стоит на той же базовой, что подпись (0,5 мм над линией).
const hw = (k, x, base, sizeMm, rot, text) => `<div class="hand" style="left:${x * k}px;top:${(base - 0.83 * sizeMm) * k}px;font-size:${sizeMm * k}px;transform:rotate(${rot}deg);transform-origin:0 83%">${text}</div>`;
function handFill(k) {
  const E = Z.light.elements, cn = E.capName, ct = E.capTel, m = LAY.light.M;
  return hw(k, cn[2] + 3.5, m.capName_base0, 7.2, -0.5, 'Алексей') + hw(k, ct[2] + 3.0, m.capTel_base0, 6.6, -0.3, '+7 900 000-00-00');
}
function listHTML() {
  const mok = path.join(OUT, 'mokap', 'mokap.jpg');
  const pen = Z.light.pen;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="wrap">
<h1>Визитка Аквасервиса · v4.1</h1>
<p class="lead">Одна версия, две стороны. Синяя: знак, «Система управления бассейнами / от частных до коммерческих», сайт и телефон, справа щит IP40. Белая: «Aquaservice · 20 лет в деле», чем занимается компания, QR на сайт и строки под ручку. Рез 90 × 50 мм, вылет 3 мм, поля 5 мм. Цвет — цветопроба печатного PDF через ISO Coated v2 300 %.</p>
<h2>В натуральную величину</h2>
<p class="d">10 px/мм: если печатать лист в 100 % (в файле 254 dpi), карточки выйдут размером 90 × 50 мм.</p>
<div class="row"><figure>${cardImg('dark', 10)}<figcaption>Синяя сторона</figcaption></figure>
<figure>${cardImg('light', 10)}<figcaption>Белая сторона, строки под ручку занимают ${n1(pen.rows_share_pct)} % стороны</figcaption></figure></div>
<h2>Крупно</h2>
<p class="d">20 px/мм, вдвое больше натуральной величины.</p>
<div class="col"><figure>${cardImg('dark', 20)}<figcaption>Синяя сторона</figcaption></figure>
<figure>${cardImg('light', 20)}<figcaption>Белая сторона</figcaption></figure></div>
<h2>Пример заполнения от руки</h2>
<p class="d">Так белая сторона выглядит, когда менеджер вписал имя и телефон ручкой. Почерк (шрифт Caveat), имя и номер условные: в печать и в мокап не идут.</p>
<div class="row"><figure>${cardImg('light', 10, handFill(10))}<figcaption>1 : 1</figcaption></figure></div>
<div class="row" style="margin-top:36px"><figure>${cardImg('light', 20, handFill(20))}<figcaption>Крупно</figcaption></figure></div>
${fs.existsSync(mok) ? `<h2>Мокап</h2><p class="d">Blender (Cycles), текстуры взяты прямо из печатного PDF. Слева синие стороны (верхняя — стопка), справа белые. Бумага в мокапе матовая, строки пустые.</p>
<figure><img src="${url(mok)}" width="1860" style="display:block;border-radius:4px"></figure>` : ''}
</div></body></html>`;
}

// ---------- разметка ----------
const PX = 20;
const M = (side) => LAY[side].M;
// линии выравнивания: [ось, координата мм, подпись, цвет]
function guides(side) {
  const m = M(side), g = [];
  const blue = '#1F5FE0', mag = '#C21BC2', org = '#FF8A00';
  if (side === 'dark') {
    const lb = m.logo, cb = Z.dark.controller.alpha_bbox_mm;
    g.push(['h', lb[3], 'низ знака 17,00', mag, 20, false], ['h', m.sys0_cap0, `верх прописных заголовка ${n2(m.sys0_cap0)} = низ знака + 4,0`, blue, 20, false]);
    for (const id of ['sys0', 'sys1', 'site']) g.push(['h', m[`${id}_base0`], '', blue + '99']);
    for (const id of ['sys1', 'site', 'phone']) g.push(['h', m[`${id}_cap0`], '', blue + '99']);
    g.push(['h', m.from_xh0, `видимый просвет ${n2(m.from_xh0 - m.sys1_base0)} (между строками заголовка ${n2(m.sys1_xh0 - m.sys0_base0)})`, blue, 52.5, true]);
    g.push(['h', m.from_base0, `базовая подзаголовка ${n2(m.from_base0)}`, blue, 52.5, true]);
    g.push(['h', m.site_cap0, `верх прописных сайта = базовая подзаголовка + 4,0`, blue, 30, false]);
    g.push(['h', cb[3], `низ щита ${n2(cb[3])} = базовая телефона ${n2(m.phone_base0)}`, org, 20, true]);
    g.push(['v', cb[0], '', org]);
  } else {
    g.push(['h', m.eyebrow_cap0, `верх прописных надзаголовка = верх QR ${n2(m.eyebrow_cap0)}`, blue, 46, false]);
    g.push(['h', m.build1_base0, `базовая 2-й строки = низ QR ${n2(m.build1_base0)}`, blue, 55.8, true]);
    g.push(['h', m.build0_base0, '', blue + '99'], ['h', m.build2_base0, '', blue + '99'], ['h', m.build0_cap0, '', blue + '99']);
    g.push(['v', 63, 'предел 63', mag]);
  }
  return g;
}
function overlay(side) {
  const s = 1 / PX, out = [];
  out.push(`<path d="M${-B} ${-B}h${W + 2 * B}v${H + 2 * B}h${-(W + 2 * B)}z M0 0v${H}h${W}v${-H}z" fill="rgba(230,40,40,.22)" fill-rule="evenodd"/>`);
  out.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#000" stroke-width="${1.5 * s}"/>`);
  out.push(`<rect x="${S}" y="${S}" width="${W - 2 * S}" height="${H - 2 * S}" fill="none" stroke="#11A35A" stroke-width="${1.5 * s}" stroke-dasharray="${8 * s} ${5 * s}"/>`);
  const lab = (x, y, t, col, anchor = 'start') => {
    const fs_ = 15 * s, w = t.length * fs_ * 0.56 + 8 * s, h = fs_ * 1.3;
    const x0 = anchor === 'end' ? x - w : x;
    return `<rect x="${x0}" y="${y - fs_ * 1.0}" width="${w}" height="${h}" rx="${3 * s}" fill="rgba(255,255,255,.93)"/>`
      + `<text x="${x0 + 4 * s}" y="${y}" font-size="${fs_}" font-weight="700" fill="${col.slice(0, 7)}" font-family="IT">${t}</text>`;
  };
  for (const [ax, v, t, col, lx, below] of guides(side)) {
    if (ax === 'h') {
      out.push(`<line x1="${-B}" y1="${v}" x2="${W + B}" y2="${v}" stroke="${col}" stroke-width="${1.2 * s}"/>`);
      if (t) out.push(lab(lx, below ? v + 1.1 : v - 0.35, t, col));
    } else {
      out.push(`<line x1="${v}" y1="${-B}" x2="${v}" y2="${H + B}" stroke="${col}" stroke-width="${1.2 * s}" stroke-dasharray="${6 * s} ${4 * s}"/>`);
      if (t) out.push(lab(v + 0.5, H + 2.2, t, col));
    }
  }
  return `<svg style="position:absolute;left:0;top:0" width="${(W + 2 * B) * PX}" height="${(H + 2 * B) * PX}" viewBox="${-B} ${-B} ${W + 2 * B} ${H + 2 * B}">${out.join('')}</svg>`;
}
function alTable(side) {
  return `<table><tr><th>Край</th><th>Линия</th><th>мм</th><th>откл.</th><th></th><th>прим.</th></tr>${Z[side].alignments.map((r) =>
    `<tr><td>${r['край']}</td><td>${r['линия']}</td><td class="n">${n3(r['мм'])}</td><td class="n">${n3(r['откл'])}</td><td>${r.ok ? '<span class="ok">да</span>' : '<span class="bad">нет</span>'}</td><td>${r['прим'] || ''}</td></tr>`).join('')}</table>`;
}
function marginsRow(side) {
  const m = Z[side].margins_mm;
  const src = (k) => m[k].source === 'вектор' ? 'текст/знак/линии' : m[k].source;
  return `<table><tr><th>Поля по краске, мм</th>${['left', 'top', 'right', 'bottom'].map((k) => `<td class="n">${{ left: 'слева', top: 'сверху', right: 'справа', bottom: 'снизу' }[k]} ${n3(m[k].mm)}</td>`).join('')}
  <td>крайние: ${['left', 'top', 'right', 'bottom'].map(src).join(' / ')}; точность bbox Ghostscript 0,006 мм</td></tr></table>`;
}
function razHTML() {
  const sec = ['dark', 'light'].map((side) => `<h2>${side === 'dark' ? 'Синяя сторона' : 'Белая сторона'}</h2>
<div style="position:relative;width:${(W + 2 * B) * PX}px;height:${(H + 2 * B) * PX}px"><img src="${url(path.join(GEN, `proof-${side}-bleed-20.png`))}" width="${(W + 2 * B) * PX}" height="${(H + 2 * B) * PX}" style="display:block">${overlay(side)}</div>
${marginsRow(side)}${alTable(side)}`).join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="wrap" style="width:${(W + 2 * B) * PX + 120}px">
<h1>Визитка Аквасервиса v4.1 · разметка</h1>
<p class="lead">Файл 96 × 56 мм, 20 px/мм. Числа сняты с того же PDF, что идёт в печать (буквы в кривых): рамки краски — Ghostscript bbox, линии шрифта — пробной «H» на месте каждой строки, щит — по альфе рендера. Растр маски печатного файла совпал с этими рамками до ${n2(Math.max(Z.dark.pdf_vs_layout_ink_max_diff_mm, Z.light.pdf_vs_layout_ink_max_diff_mm))} мм (шаг растра 0,011).</p>
<p class="d leg"><span><i class="sw" style="background:rgba(230,40,40,.35)"></i>вылет 3 мм</span><span><i class="sw" style="border:2px solid #000"></i>рез 90 × 50</span><span><i class="sw" style="border:2px dashed #11A35A"></i>поле 5,0 мм</span><span><i class="sw" style="background:#1F5FE0"></i>верх прописных и базовые</span><span><i class="sw" style="background:#FF8A00"></i>края щита</span></p>
${sec}
</div></body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  await shot(browser, listHTML(), path.join(OUT, 'list-variantov.png'), 1980, 254);
  await shot(browser, razHTML(), path.join(OUT, 'razmetka.png'), (W + 2 * B) * PX + 120, 254);
  await browser.close();
  console.log('ok: list-variantov.png, razmetka.png');
})();
