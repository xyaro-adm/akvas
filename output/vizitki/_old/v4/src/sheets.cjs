// Листы для просмотра: list-variantov.png (варианты, пример заполнения, мокап) и razmetka.png (поля, просветы, размеры).
// Берёт цветопробы и замеры, которые check.py сделал из готовых PDF (src/gen/proof-*.png, src/gen/zamery.json).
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
const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
const n1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');

function fontCSS() {
  const f = (n) => url(path.join(SRC, 'assets', 'fonts', n));
  return `@font-face{font-family:IT;font-weight:100 900;src:url(${f('inter-tight-cyrillic-wght-normal.woff2')}) format('woff2');unicode-range:U+0400-045F}
@font-face{font-family:IT;font-weight:100 900;src:url(${f('inter-tight-latin-wght-normal.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+2000-206F,U+2190-2199,U+2212}
@font-face{font-family:IT;font-weight:100 900;src:url(${f('inter-tight-latin-ext-wght-normal.woff2')}) format('woff2');unicode-range:U+0100-02FF}
@font-face{font-family:Caveat;font-weight:400 700;src:url(${url(path.join(OUT, 'mokap', 'Caveat-wght.ttf'))}) format('truetype')}`;
}
const CSS = `${fontCSS()}
*{box-sizing:border-box}
body{margin:0;background:#F3F6FC;font-family:IT;color:#0A1C57;-webkit-font-smoothing:antialiased}
.wrap{padding:56px 60px 64px}
h1{font-size:44px;font-weight:600;letter-spacing:-0.035em;margin:0 0 10px}
.lead{font-size:19px;line-height:1.45;color:#3B4A7A;margin:0 0 40px;max-width:1500px}
h2{font-size:28px;font-weight:600;letter-spacing:-0.03em;margin:44px 0 6px}
.d{font-size:17px;line-height:1.45;color:#3B4A7A;margin:0 0 18px;max-width:1700px}
.row{display:flex;gap:60px;align-items:flex-start}
figure{margin:0}
figcaption{font-size:16px;color:#3B4A7A;margin-top:10px;line-height:1.4}
.card{position:relative;box-shadow:0 1px 2px rgba(10,28,87,.10),0 10px 28px rgba(10,28,87,.12);background:#fff}
.card img{display:block}
.card.light{outline:1px solid #D7DEEC}
.hand{position:absolute;font-family:Caveat;font-weight:500;color:#1F3590;white-space:nowrap;line-height:1}
table{border-collapse:collapse;font-size:16px;margin-top:14px}
td,th{padding:5px 14px 5px 0;text-align:left;vertical-align:top;border-bottom:1px solid #DCE3F0}
th{font-weight:600;color:#0A1C57}
td.n{font-variant-numeric:tabular-nums;text-align:right;padding-right:22px}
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

// ---------- лист вариантов ----------
const SIDE_TXT = {
  dark: 'синяя сторона: компания, продукт, контакты',
  light: (s) => `белая сторона: что делаем и место под ручку, ${n1(Z[s].pen.band_share_pct).replace(',0', '')} % стороны`,
};
function cardImg(side, extra = '') {
  const light = side.endsWith('light');
  return `<div class="card ${light ? 'light' : ''}" style="width:900px;height:500px"><img src="${url(path.join(GEN, `proof-${side}-10.png`))}" width="900" height="500">${extra}</div>`;
}
// подпись от руки: координаты в мм от угла реза; 10 px/мм
const hw = (x, y, sizeMm, rot, text) => `<div class="hand" style="left:${x * 10}px;top:${y * 10}px;font-size:${sizeMm * 10}px;transform:rotate(${rot}deg);transform-origin:0 100%">${text}</div>`;
function handFill(side) {
  const l1 = Z[side].elements.line1, l2 = Z[side].elements.line2, cn = Z[side].elements.capName, ct = Z[side].elements.capTel;
  // базовая линия почерка чуть выше строки; Caveat: высота строчных ≈ 0,4 кегля
  return hw(cn[2] + 3.5, l1[1] - 6.6, 7.2, -1.4, 'Алексей') + hw(ct[2] + 3.0, l2[1] - 6.3, 6.6, -0.7, '+7 900 000-00-00');
}

function listHTML() {
  const mok = path.join(OUT, 'mokap', 'mokap.jpg');
  const VL = { a: 'A', b: 'Б' };
  const variant = (v, title, about) => `<h2>${title}</h2><p class="d">${about}</p><div class="row">
    <figure>${cardImg(`${v}-dark`)}<figcaption>${VL[v]}, ${SIDE_TXT.dark}</figcaption></figure>
    <figure>${cardImg(`${v}-light`)}<figcaption>${VL[v]}, ${SIDE_TXT.light(`${v}-light`)}</figcaption></figure></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="wrap">
<h1>Визитки Аквасервиса · v4</h1>
<p class="lead">Печатное продолжение сайта aquaservice.pro: тёмно-синяя сторона со свечением и щитом IP40, светлая сторона на белой бумаге с местом под ручку. Два варианта, оба готовы к печати. Рез 90 × 50 мм, вылет 3 мм. Карточки на листе стоят в масштабе 10 px/мм: если печатать лист в 100 % (в файле 254 dpi), они выйдут в натуральную величину. Цвет — цветопроба печатного PDF через ISO Coated v2 300 %.</p>
${variant('a', 'A · «Первый экран»', 'Как первый экран сайта: знак и Aquaservice, заголовок сайта «Контроллер, который сам управляет бассейном», контакты; справа щит PRO Cl в корпусе IP40 и статус «на связи». На белой стороне — «20 лет в деле» с волной, как надзаголовок на сайте, и чем занимается компания.')}
${variant('b', 'Б · «Показания»', 'Вместо заголовка — белая карточка с показаниями, как карточка «Бассейн 1» на сайте: Вода 28,1 °C, pH 7,20, Redox 640 мВ, рядом щит и «● на связи». Читается как прибор, который следит за бассейном. На белой стороне крупная тонкая «20», как цифры показаний.')}
<h2>Пример заполнения от руки</h2><p class="d">Так белая сторона выглядит, когда менеджер вписал имя и телефон ручкой. Почерк (шрифт Caveat), имя и номер условные: в печать и в мокап не идут.</p>
<div class="row"><figure>${cardImg('a-light', handFill('a-light'))}<figcaption>A, белая сторона с заполненными строками</figcaption></figure>
<figure>${cardImg('b-light', handFill('b-light'))}<figcaption>Б, белая сторона с заполненными строками</figcaption></figure></div>
${fs.existsSync(mok) ? `<h2>Мокап</h2><p class="d">Blender (Cycles), текстуры взяты прямо из печатных PDF. Сверху синие стороны A и Б стопками, снизу белые стороны. Бумага в мокапе матовая, строки пустые.</p>
<figure><img src="${url(mok)}" width="1860" style="display:block;border-radius:4px"></figure>` : ''}
</div></body></html>`;
}

// ---------- разметка ----------
const PX = 20;                                 // px/мм на листе разметки
function boxesFor(side) {
  const z = Z[side], b = { ...z.elements };
  if (z.controller) b.ctrl = z.controller.alpha_bbox_mm;
  const c = LAY[side].card;
  if (c) b.card = [c.x, c.y, c.x + c.w, c.y + c.h];
  return b;
}
const NAME = {
  logo: 'знак', brand: 'Aquaservice', h1: 'заголовок', site: 'сайт', phone: 'телефон', ctrl: 'щит (альфа рендера)', card: 'карточка',
  dot: 'точка', online: '«на связи»', years: '«20 лет в деле»', wave: 'волна', build: '«Монтируем…»', capName: '«ИМЯ»', capTel: '«ТЕЛЕФОН»',
  line1: 'строка 1', line2: 'строка 2', qr: 'QR', n20: '«20»', yrs: '«лет в деле»', lab0: '«Вода»', lab1: '«pH»', lab2: '«Redox»',
  val0: '28,1', val1: '7,20', val2: '640',
};
// пары для просветов: [от, до, ось] — v: низ «от» → верх «до»; h: правый край «от» → левый край «до»
const GAPS = {
  'a-dark': [['logo', 'h1', 'v'], ['h1', 'site', 'v'], ['site', 'phone', 'v'], ['logo', 'brand', 'h'], ['h1', 'ctrl', 'h'], ['dot', 'online', 'h']],
  'b-dark': [['logo', 'card', 'v'], ['card', 'site', 'v'], ['site', 'phone', 'v'], ['logo', 'brand', 'h'], ['card', 'ctrl', 'h'], ['dot', 'online', 'h'],
    ['lab0', 'val0', 'v'], ['val0', 'lab1', 'h'], ['val1', 'lab2', 'h']],
  'a-light': [['wave', 'years', 'h'], ['years', 'build', 'v'], ['build', 'qr', 'v'], ['capName', 'line1', 'v'], ['line1', 'capTel', 'v'], ['line1', 'qr', 'h']],
  'b-light': [['n20', 'yrs', 'h'], ['yrs', 'build', 'v'], ['n20', 'qr', 'v'], ['capName', 'line1', 'v'], ['line1', 'capTel', 'v'], ['line1', 'qr', 'h']],
};
function gapVal(b, [a, c, ax]) {
  const A = b[a], C = b[c];
  if (ax === 'v') return { v: C[1] - A[3], x: Math.max(A[0], C[0]) + Math.min(A[2] - A[0], C[2] - C[0]) * 0.5, y0: A[3], y1: C[1] };
  return { v: C[0] - A[2], y: Math.max(A[1], C[1]) + Math.min(A[3] - A[1], C[3] - C[1]) * 0.5, x0: A[2], x1: C[0] };
}
function cardInner(side) {
  const b = boxesFor(side);
  if (!b.card) return [];
  const c = b.card;
  return [['поле карточки слева', b.val0[0] - c[0]], ['поле карточки справа', c[2] - b.val2[2]], ['от верха карточки до подписей', b.lab0[1] - c[1]],
    ['базовая линия цифр до низа карточки', c[3] - LAY[side].M.val1_base]];
}
function sizes(side) {
  const z = Z[side], b = boxesFor(side), out = [];
  const els = LAY[side].els;
  if (z.controller) {
    const c = z.controller;
    out.push(['щит: высота по альфе (антенна + корпус)', `${n2(c.total_h_mm)} мм`], ['щит: корпус', `${n2(c.body_h_mm)} мм`], ['щит: антенна', `${n2(c.antenna_h_mm)} мм`],
      ['щит: ширина', `${n2(c.w_mm)} мм`], ['рендер в этом размере', `${Math.round(c.render_dpi_at_size)} dpi`], ['альфа у края кадра рендера / у реза', `${c.alpha_px_at_frame_edge} / ${c.alpha_px_at_cut_edge} px`]);
    out.push(['знак: высота', `${n2(b.logo[3] - b.logo[1])} мм`]);
    out.push(['точка статуса: диаметр', `${n2(b.dot[2] - b.dot[0])} мм`]);
  }
  if (b.card) out.push(['карточка', `${n1(LAY[side].card.w)} × ${n1(LAY[side].card.h)} мм, радиус 2,8 мм`]);
  if (z.qr) out.push(['QR: сторона', `${n2(z.qr.size_mm)} мм`], ['QR: свободное поле до ближайшей краски', `${n2(z.qr.quiet_zone_mm)} мм`], ['QR читается (zbar, 350 dpi)', z.qr.decoded.join(', ') || 'нет']);
  if (z.pen) out.push(['строки: шаг', `${n2(z.pen.pitch_mm)} мм`], ['строки: линия', `${n2(z.pen.line_mm)} мм (в файле 0,20)`], ['строки: длина', `${n2(z.pen.line_len_mm)} мм`],
    ['подпись над строкой (базовая линия → линия)', `${n2(z.pen.caption_baseline_above_line_mm)} мм`],
    ['место под ручку', `${n1(z.pen.band_share_pct)} % стороны (полоса ${n1(z.pen.band.x1)} × ${n1(z.pen.band.y1 - z.pen.band.y0)} мм)`],
    ['только строки', `${n1(z.pen.rows_only_share_pct)} % стороны`]);
  for (const e of els) if (e.kind === 'text') out.push([`кегль: ${NAME[e.id] || e.nm}`, `${String(e.pt).replace('.', ',')} pt, ${e.wt}${e.unit ? `; единица ${String(e.unit.pt).replace('.', ',')} pt` : ''}`]);
  return out;
}
function overlay(side) {
  const z = Z[side], b = boxesFor(side), m = z.margins;
  const s = 1 / PX;                             // 1 px в мм
  const lines = [];
  // вылет и рез
  lines.push(`<path d="M${-B} ${-B}h${W + 2 * B}v${H + 2 * B}h${-(W + 2 * B)}z M0 0v${H}h${W}v${-H}z" fill="rgba(230,40,40,.22)" fill-rule="evenodd"/>`);
  lines.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#000" stroke-width="${1.5 * s}"/>`);
  lines.push(`<rect x="${S}" y="${S}" width="${W - 2 * S}" height="${H - 2 * S}" fill="none" stroke="#11A35A" stroke-width="${1.5 * s}" stroke-dasharray="${8 * s} ${5 * s}"/>`);
  // рамки краски
  for (const [id, bb] of Object.entries(b)) {
    if (!bb) continue;
    const col = id === 'ctrl' ? '#FF8A00' : id === 'card' ? '#00A0C8' : '#C21BC2';
    lines.push(`<rect x="${bb[0]}" y="${bb[1]}" width="${bb[2] - bb[0]}" height="${bb[3] - bb[1]}" fill="none" stroke="${col}" stroke-width="${1.2 * s}"/>`);
  }
  // поля
  const all = Object.values(b).filter(Boolean);
  const x0 = Math.min(...all.map((v) => v[0])), y0 = Math.min(...all.map((v) => v[1])), x1 = Math.max(...all.map((v) => v[2])), y1 = Math.max(...all.map((v) => v[3]));
  const lab = (x, y, t, col = '#D0141E', anchor = 'middle') => {
    const fs_ = 17 * s, w = t.length * fs_ * 0.58 + 8 * s, h = fs_ * 1.25;
    const x0_ = anchor === 'middle' ? x - w / 2 : x - 3 * s;
    return `<rect x="${x0_}" y="${y - fs_ * 0.95}" width="${w}" height="${h}" rx="${3 * s}" fill="rgba(255,255,255,.92)"/>`
      + `<text x="${x0_ + w / 2}" y="${y}" font-size="${fs_}" font-weight="700" fill="${col}" text-anchor="middle" font-family="IT">${t}</text>`;
  };
  const arrow = (xa, ya, xb, yb, col) => `<line x1="${xa}" y1="${ya}" x2="${xb}" y2="${yb}" stroke="${col}" stroke-width="${2 * s}" marker-start="url(#a${col.slice(1)})" marker-end="url(#a${col.slice(1)})"/>`;
  const my = H * 0.5 + 1.5, mx = W * 0.5 - 8;
  lines.push(arrow(0, my, x0, my, '#D0141E'), lab(x0 / 2, my - 0.6, n2(m.left)));
  lines.push(arrow(x1, my + 3, W, my + 3, '#D0141E'), lab((x1 + W) / 2, my + 2.4, n2(m.right)));
  lines.push(arrow(mx, 0, mx, y0, '#D0141E'), lab(mx + 0.6, y0 / 2 + 0.5, n2(m.top), '#D0141E', 'start'));
  lines.push(arrow(mx + 6, y1, mx + 6, H, '#D0141E'), lab(mx + 6.6, (y1 + H) / 2 + 0.5, n2(m.bottom), '#D0141E', 'start'));
  // просветы
  for (const g of GAPS[side]) {
    const r = gapVal(b, g);
    if (g[2] === 'v') lines.push(arrow(r.x, r.y0, r.x, r.y1, '#1F5FE0'), lab(r.x + 0.5, (r.y0 + r.y1) / 2 + 0.5, n2(r.v), '#1F5FE0', 'start'));
    else lines.push(arrow(r.x0, r.y, r.x1, r.y, '#1F5FE0'), lab((r.x0 + r.x1) / 2, r.y - (r.x1 - r.x0 < 3 ? 1.4 : 0.6), n2(r.v), '#1F5FE0'));
  }
  if (z.pen) {
    const p = z.pen.band;
    lines.push(`<rect x="${p.x0}" y="${p.y0}" width="${p.x1 - p.x0}" height="${p.y1 - p.y0}" fill="rgba(255,140,0,.12)" stroke="#FF8A00" stroke-width="${1 * s}" stroke-dasharray="${4 * s} ${3 * s}"/>`);
  }
  const mk = (c) => `<marker id="a${c.slice(1)}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="${6}" markerHeight="${6}" orient="auto-start-reverse"><path d="M0 2 L5 5 L0 8" fill="none" stroke="${c}" stroke-width="1.6"/></marker>`;
  return `<svg style="position:absolute;left:0;top:0" width="${(W + 2 * B) * PX}" height="${(H + 2 * B) * PX}" viewBox="${-B} ${-B} ${W + 2 * B} ${H + 2 * B}"><defs>${mk('#D0141E')}${mk('#1F5FE0')}</defs>${lines.join('')}</svg>`;
}
function marginsRow(side) {
  const m = Z[side].margins, v = [m.left, m.top, m.right, m.bottom];
  const spread = Math.max(...v) - Math.min(...v);
  const src = (k) => m.source[k] === 'вектор' ? 'текст/знак/линии' : m.source[k];
  return `<tr><th>Поля по краске</th><td class="n">слева ${n2(m.left)}</td><td class="n">сверху ${n2(m.top)}</td><td class="n">справа ${n2(m.right)}</td><td class="n">снизу ${n2(m.bottom)}</td>
  <td>разброс ${n2(spread)} мм ${spread <= 0.1 ? '<span class="ok">≤ 0,1</span>' : '<span class="bad">&gt; 0,1</span>'}; крайние: ${src('l')} / ${src('t')} / ${src('r')} / ${src('b')}</td></tr>`;
}
function razHTML() {
  const sec = ['a-dark', 'a-light', 'b-dark', 'b-light'].map((side) => {
    const b = boxesFor(side);
    const gaps = GAPS[side].map((g) => `<tr><td>${NAME[g[0]]} → ${NAME[g[1]]}</td><td class="n">${n2(gapVal(b, g).v)} мм</td><td>${g[2] === 'v' ? 'по вертикали' : 'по горизонтали'}</td></tr>`).join('')
      + cardInner(side).map(([t, v]) => `<tr><td>${t}</td><td class="n">${n2(v)} мм</td><td></td></tr>`).join('');
    const sz = sizes(side).map(([t, v]) => `<tr><td>${t}</td><td>${v}</td></tr>`).join('');
    const ttl = { 'a-dark': 'A · синяя сторона', 'a-light': 'A · белая сторона', 'b-dark': 'Б · синяя сторона', 'b-light': 'Б · белая сторона' }[side];
    return `<h2>${ttl}</h2>
<div style="position:relative;width:${(W + 2 * B) * PX}px;height:${(H + 2 * B) * PX}px"><img src="${url(path.join(GEN, `proof-${side}-bleed-20.png`))}" width="${(W + 2 * B) * PX}" height="${(H + 2 * B) * PX}" style="display:block">${overlay(side)}</div>
<table>${marginsRow(side)}</table>
<div class="row" style="gap:80px"><table><tr><th colspan="3">Просветы по краске</th></tr>${gaps}</table><table><tr><th colspan="2">Размеры и кегли</th></tr>${sz}</table></div>`;
  }).join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="wrap" style="width:${(W + 2 * B) * PX + 120}px">
<h1>Визитки Аквасервиса v4 · разметка</h1>
<p class="lead">Файл 96 × 56 мм, 20 px/мм. Все числа сняты с готовых PDF: Ghostscript растрирует страницу, краска текста, знака, линий и QR меряется по отдельной маске 2400 dpi (≈0,01 мм), щит — по альфе рендера, карточка — по её форме. Фон, свечение и тени уходят в вылет и в поля не считаются.</p>
<p class="d leg"><span><i class="sw" style="background:rgba(230,40,40,.35)"></i>вылет 3 мм</span><span><i class="sw" style="border:2px solid #000"></i>рез 90 × 50</span><span><i class="sw" style="border:2px dashed #11A35A"></i>безопасное поле 4,5 мм</span><span><i class="sw" style="border:2px solid #C21BC2"></i>краска блока</span><span><i class="sw" style="border:2px solid #FF8A00"></i>щит по альфе / место под ручку</span><span><i class="sw" style="background:#D0141E"></i>поля, мм</span><span><i class="sw" style="background:#1F5FE0"></i>просветы, мм</span></p>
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
