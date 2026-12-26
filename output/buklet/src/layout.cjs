// Евробуклет Аквасервиса v4.3: полосы. make({ meta, mode, cover }) → { panels, sideBg }. cover: v41 | a | b (обложка).
// Полоса получает ctx { n, w, side } и отдаёт HTML в мм от левого верхнего угла полосы по резу.
//
// СЕТКА (все числа в мм):
//   поля 8 от реза и сгиба. Внутренняя сторона: верхний ряд 8…100, нижний 110…202.
//   Половина версии 92 высотой, внутри одни горизонтали (VG): тег 0, название 5,7, модули 13,4, описание 20,3,
//   плитка 0…38, подзаголовки списков 44, строка «Опции» 87,2…92.
//   Плитка 42 × 38, щит по высоте: 18 модулей 74 %, 24 модуля 82 %, низ корпуса на общей линии 3,4 от низа плитки.
//   PRO Cl на тёмно-синей карточке: от 106 мм вниз под обрез, от сгиба 4 мм вправо под обрез.
//   Пара 2 + 5 (видна при открытой обложке): фото 8…46, заголовок 52, карточка 110…148, нижний блок с 154.
const fs = require('fs'), path = require('path');
const { P, T, C, M, np, ic } = require('./lib.cjs');

const ROOT = path.resolve(__dirname, '../../..');
const at = (x, y, w, h) => `left:${+x.toFixed(3)}mm;top:${+y.toFixed(3)}mm${w != null ? `;width:${+w.toFixed(3)}mm` : ''}${h != null ? `;height:${+h.toFixed(3)}mm` : ''}`;

const G = { top: 8, low: 110, bot: 202, half: 92, tab: 105, ph: 37, head: 51.6, card: 38, low2: 154.6 };
const VG = { tag: 0, name: 5.7, pill: 13.4, who: 20.3, sub: 44.3, note: 72.9, add: 87.2 };
const TILE = { w: 42, h: 38, floor: 3.4, fill: { m18: 0.74, m24: 0.82 } };
const GAP = 4; // между плиткой и правой колонкой половины

// встроенный SVG логотипа и QR: цвет через currentColor
function inlineSvg(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8')
    .replace(/<\?xml[^>]*>/, '').replace(/<!DOCTYPE[^>]*>/, '')
    .replace(/(<svg\b[^>]*?)\s(width|height)="[^"]*"/g, '$1').replace(/(<svg\b[^>]*?)\s(width|height)="[^"]*"/g, '$1')
    .replace(/rgb\(16,42,131\)|#102A83|#000000/gi, 'currentColor');
}
const LOGO = inlineSvg(P.logo);
const QR = inlineSvg(P.qr);
const LOGO_AR = 5101 / 4801; // ширина к высоте, рамка логотипа = вся картинка

// ---------- волна логотипа AQUA SERVICE (тот же мотив, что на стендах: bannery-vystavka/koncepcii-2/src/lib.cjs) ----------
// 7 полуволн, 3,5 периода на ширину мотива; кубические Безье в единицах логотипа
const WAVE_D = 'M 856.0,3474.0 C 1079.0,3385.0 1246.2,3386.1 1360.5,3473.5 C 1495.1,3576.4 1659.5,3579.4 1846.0,3479.5 C 2027.5,3382.3 2186.6,3396.8 2350.5,3489.5 C 2512.9,3581.4 2704.2,3577.9 2886.5,3490.5 C 3067.7,3403.6 3246.5,3410.1 3454.5,3497.0 C 3633.1,3571.6 3825.4,3569.2 4004.0,3493.0 C 4217.1,3402.1 4413.0,3383.0 4612.0,3476.0';
const WSEG = (() => {
  const n = WAVE_D.match(/-?\d+\.?\d*/g).map(Number), pts = [];
  for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]);
  const s = []; let p0 = pts[0];
  for (let i = 1; i < pts.length; i += 3) { s.push([p0, pts[i], pts[i + 1], pts[i + 2]]); p0 = pts[i + 2]; }
  return s;
})();
// настоящие крайние y кривой мотива (по точкам на кривых, а не по контрольным)
const WEXT = (() => {
  let lo = 1e9, hi = -1e9;
  WSEG.forEach(([a, b2, c2, d]) => { for (let t = 0; t <= 1; t += 0.002) { const u = 1 - t;
    const y = u * u * u * a[1] + 3 * u * u * t * b2[1] + 3 * u * t * t * c2[1] + t * t * t * d[1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } });
  return [lo, hi];
})();
const COVER_VARIANTS = ['v41', 'b2', 'ka', 'kb'];
const COVER_DEFAULT = 'ka';                   // обложка в макетах и PDF: А, крупный план открытого блока (после критика, второй круг 26.12); COVER=b2 — Б2, COVER=v41 — v4.1
// ---------- обложка ----------
// v41 — обложка v4.1 (корпус 80 мм по ширине, светлое пятно за ним).
// b2 — «волны логотипа под корпусом»: корпус 0,85 от v4.1, одно лазурное свечение из правого верхнего угла (приём тёмной панели сайта),
// под корпусом три волны знака AQUA SERVICE во всю ширину полосы, справа уходят в вылет, слева обрезаны по сгибу (на полосу 6 не заходят).
// Тень корпуса — мягкое пятно, наклонённое по нижней кромке корпуса (в перспективе кромка поднимается влево, у левого края
// на 7 % высоты корпуса выше нижнего угла), и контактная тень по всей нижней кромке передней и боковой граней.
const COVER = {
  v41: { k: 1, inkB: 198.5, dx: 0, fh: 7, floorK: 0.95 },
  b2: { k: 0.85, inkT: 72, dx: 0, fh: 8, fdy: 0, glow: true, tilt: true },    // антенна в 7,1 мм под текстом (текст кончается на 64,9)
  // крупный план открытого PRO Cl (правка заказчика 26.12: «блок открытым, как на левом стенде… не полностью попадал, крупного плана»).
  // Рендер в кадре целиком, срез делает только рез обложки: справа по боковине щита, снизу в вылет. Волн нет. Свечение как у Б2.
  // top — верх антенны (мм от реза, текст кончается на 64,9), left — левый край дверцы от сгиба;
  // масштаб: fit 'badge' — правый край плашки PRO Cl (он же почти край передней грани) на x мм; fit 'row' — рез проходит
  // через нижний ряд модулей на доле k его высоты (ниже ручек). ten — сила тени на стене (C100 M90 K70 поверх синего)
  // А, второй круг (после критика): fit 'door' — верхний угол свободной кромки дверцы на линии логотипа и текста (x door мм),
  // верх антенны на top, масштаб pxmm (px кадра на мм): 19,316 = 18,35 / 0,95 — блок ×0,95 от первого круга (фокусное и расстояние
  // камеры прежние). fade — тень на стене сходит в 0 на последних fade мм до сгиба (не обрезана по нему)
  // v4.2 (26.12, ночь): под обложку три строки доказательств — текст поднят на 3,5 мм (заголовок 30,5), блок ×0,972 (pxmm 19,877),
  // верх антенны 76,2: просвет от текста ≥ 7 мм, низ дверцы остаётся на 203,4 мм, ракурс тот же
  ka: { krupno: 'ka', glow: true, top: 76.2, door: 8.0, fit: 'door', pxmm: 19.877, ten: 0.5, fade: 3 },   // тень 0,5: при 0,7 слева от дверцы на 112–180 мм тени всё равно нет (проба 26.12)
  // Б снят 26.12: дверца стоит ребром к камере и читается как пластиковая рейка. Оставлен для истории (рендер первого круга)
  kb: { krupno: 'kb', glow: true, top: 72.5, left: 5, fit: 'row', k: 0.82, ten: 0.5 },   // ручки нижнего ряда кончаются на 0,71 его высоты
};
// раскладка крупного плана: масштаб (мм на px кадра) и угол кадра на полосе; общая для вёрстки и замеров
function krupnoPlace(V, m, J) {
  const [ix0, iy0] = m.ink;
  let s;
  if (V.fit === 'door') { s = 1 / V.pxmm; return { s, x: V.door - s * J.ink.doorTop[0], y: V.top - s * iy0, w: s * m.w, h: s * m.h }; }
  if (V.fit === 'badge') s = (V.x - V.left) / (J.badge[2] - ix0);
  else { const [, p0, , p1] = J.mods.ph4; s = (210 - V.top) / (p0 + V.k * (p1 - p0) - iy0); }
  return { s, x: V.left - s * ix0, y: V.top - s * iy0, w: s * m.w, h: s * m.h };
}
// тень корпуса на Б2: нижняя кромка — по альфе рендера (prep_images.py пишет её в meta: bot, 201 точка по ширине корпуса).
// 1) мягкое пятно: эллипс C100 M90 K70 (70 % → 0), наклонён по прямой через кромку передней грани, центр на кромке;
// 2) контактная тень: та же краска, линия прямо по кромке передней грани от левого угла до правого и дальше по кромке боковой грани
//    (тоньше), центр на off мм ниже кромки, размыта гауссом blur мм; обе линии — одна группа с общей прозрачностью o, на углу не двоятся.
const SHADE = { front: 1.3, side: 0.9, off: 0.2, blur: 0.4, o: 0.6 };
// волны логотипа: ровно три волны знака — та же кривая (WAVE_D, средняя волна логотипа), та же фаза, тот же шаг 113,5 ед. и та же толщина
// 71 ед., что в знаке; всё увеличено в s раз (единица логотипа = 0,01 мм): волна 37,6 мм → 110 мм, линия 2,08 мм, шаг 3,33 мм.
// Мотив по центру полосы: справа конец за вылетом, слева линии обрезаны по сгибу: на полосу 6 не заходят, на обложке проявляются
// на первых 0,4 мм (прозрачность 0 → полная), чтобы при сдвиге сгиба в сторону обложки на заднике не было резкого торца.
// Цвет линий — wave (C72 M50 K36) без прозрачности: на цветопробе голубее белой вуали 30 % (сиреневой) при той же светлоте.
const WB = { s: 0.0293, xc: 50, yc: 192.5, stepU: 113.5, wU: 71, fade: [0, 0.4] };
WB.step = WB.stepU * WB.s; WB.w = Math.round(WB.wU * WB.s * 100) / 100;
// волна знака, увеличенная в s раз, с центром мотива в (xc, yc)
function logoWave(xc, yc, s) {
  const sx = (WSEG[0][0][0] + WSEG[WSEG.length - 1][3][0]) / 2, sy = (WEXT[0] + WEXT[1]) / 2, f = (v) => v.toFixed(3);
  const P = ([x, y]) => `${f(xc + (x - sx) * s)},${f(yc + (y - sy) * s)}`;
  return `M${P(WSEG[0][0])} ` + WSEG.map(([, b2, c2, d]) => `C${P(b2)} ${P(c2)} ${P(d)}`).join(' ');
}

// v4.3: плашка «В комплекте» и соседняя колонка по линиям текста. Последняя строка примечания (или, где его нет, последняя строка
// опций) встаёт на базу первой строки плашки. Кегль и интерлиньяж у них одинаковые (8 pt / 1,25, на синем 9 pt / 1,25), поэтому
// совпадение низа строк = совпадение баз. Сдвиг считается в странице после загрузки шрифтов (до замеров build.cjs):
// у примечания — его отступ сверху, у списка опций — поровну отступы над каждым пунктом (заголовок → текст почти не меняется)
const KIT_ALIGN = `<script>(() => { if (window.__kitAlign) return; window.__kitAlign = 1;
  const lines = (el) => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].filter((q) => q.width > 0); };
  const MM = 96 / 25.4;
  document.fonts.ready.then(() => document.querySelectorAll('[data-ver]').forEach((v) => {
    const k = v.querySelector('.kitrow p'), el = v.querySelector('[data-kit-align]'); if (!k || !el) return;
    const kb = Math.min(...lines(k).map((q) => q.bottom));
    const tgt = el.tagName === 'UL' ? el.lastElementChild : el;
    const d = kb - Math.max(...lines(tgt).map((q) => q.bottom));
    if (el.tagName === 'UL') { const li = [...el.children]; li.forEach((x) => { x.style.paddingTop = (parseFloat(getComputedStyle(x).paddingTop) + d / li.length) + 'px'; }); }
    else el.style.marginTop = (parseFloat(getComputedStyle(el).marginTop) + d) + 'px';
    el.dataset.kitShift = (d / MM).toFixed(2);
  }));
})();</script>`;

function make({ meta, mode, cover: coverV = process.env.COVER || COVER_DEFAULT }) {
  if (!COVER_VARIANTS.includes(coverV)) throw new Error(`COVER: ${coverV}? (${COVER_VARIANTS.join(', ')})`);
  // картинка: в режимах красок — заранее разложенный на краски файл (prep_images.py)
  const src = (key, rel) => (mode in { c: 1, m: 1, y: 1, k: 1 } ? `/output/buklet/src/html/cache/${key}-${mode}.png` : rel);
  // pos — object-position (кадр по рамке) или { x0, x1, yc, fw, fh }: вырезка исходника по ширине x0…x1 (доли),
  // по высоте с центром yc, растянутая на рамку fw × fh мм (крупнее, чем «по рамке», чтобы убрать края кадра)
  const imgStyle = (key, pos) => {
    if (typeof pos === 'string') return `object-position:${pos}`;
    const m = meta[key], ar = m.w / m.h;
    const W = pos.fw / (pos.x1 - pos.x0), H = W / ar;
    let top = pos.fh / 2 - pos.yc * H;
    top = Math.min(0, Math.max(pos.fh - H, top));
    return `object-fit:fill;right:auto;bottom:auto;${at(-pos.x0 * W, top, W, H)}`;
  };
  const photo = (key, rel, style, pos, capText, hz) => `<figure class="ph" style="${style}"${hz ? ` data-hz="${hz}"` : ''} data-blk="фото" data-photo-name="${key}">
      <img src="${src(key, rel)}" style="${imgStyle(key, pos)}" data-dpi="${key}" data-key="${key}" alt="">
      ${capText ? `<span class="cap" data-cap="1">${String(capText).split('\n').map(np).join('<br>')}</span>` : ''}</figure>`;

  // ---------- рендер щита: низ корпуса на линии floorY, корпус по высоте fill от высоты плитки ----------
  function shieldInTile(key, tw, th, deep) {
    const m = meta[key];
    const [fx0, fy0, fx1, fy1] = m.inkf;
    const big = m.h > m.w;                    // 24 модуля: щит выше, чем шире
    const fill = big ? TILE.fill.m24 : TILE.fill.m18;
    const inkH = th * fill, imgH = inkH / (fy1 - fy0), imgW = imgH * m.w / m.h, inkW = imgW * (fx1 - fx0);
    const floorY = th - TILE.floor;
    const imgT = floorY - fy1 * imgH, inkL = (tw - inkW) / 2, imgL = inkL - fx0 * imgW;
    // тень: эллипс под корпусом (корпус без антенны уже на ~10 %)
    const fw = inkW * 1.18, fh = 3.4;
    return `<div class="tile" style="${at(0, 0, tw, th)}" data-tile="${key}" data-hz="плитка" data-blk="плитка" data-col="л">
        <i class="floor" style="${at((tw - fw) / 2, floorY - fh / 2 - 0.3, fw, fh)}"></i>
        <img src="${src(key, P.box[key])}" style="${at(imgL, imgT, imgW, imgH)}" data-whole="щит ${key}" data-inkf="${m.inkf.join(',')}" data-fill="${fill}" data-dpi="щит ${key}" data-key="${key}" alt="">
      </div>`;
  }

  // ---------- половина версии ----------
  function half(v, x0, y0, w, deep) {
    const RC = w - TILE.w - GAP, xr = TILE.w + GAP;
    const li = (a) => a.map((s) => `<li>${np(s)}</li>`).join('');
    const does = v.does.map(([b, s]) => `<li><b>${np(b)}</b> ${np(s)}</li>`).join('');
    // плашка «В комплекте» (26.12) — внизу левой колонки, под «Что делает сам»; высота по числу строк (≈ 27 знаков в строке)
    const kitLines = Math.ceil(('В комплекте: ' + v.kit).length / (deep ? 22 : 27)), kitH = kitLines * (deep ? 3.97 : 3.53) + 1.8;
    const listEndL = G.half - kitH - 6 - VG.sub;              // «Что делает сам» кончается не ближе 6 мм к плашке
    const listEndR = G.half - VG.sub;                         // «Опции» (и примечание PRO Cl) — до низа половины
    return `<div class="ver${deep ? ' deep' : ''}" style="${at(x0, y0, w, G.half)}" data-ver="${v.key}">
      ${shieldInTile(v.key, TILE.w, TILE.h, deep)}
      <span class="tag abs" style="${at(xr, VG.tag)}" data-hz="тег">${np(v.tag)}</span>
      <p class="nm" style="${at(xr, VG.name)}" data-hz="название">${v.name}</p>
      <span class="pill abs" style="${at(xr, VG.pill)}" data-hz="модули">${np(v.mods)}</span>
      <p class="who" style="${at(xr, VG.who, RC, TILE.h - VG.who)}" data-fit="${v.key}: описание" data-hz="описание" data-blk="описание" data-col="п">${np(v.who)}</p>
      <div class="col" style="${at(0, VG.sub, TILE.w, listEndL)}" data-fit="${v.key}: что делает сам" data-blk="список" data-col="л">
        <p class="sub" data-hz="подзаголовок списка" data-h="1">Что делает сам</p>
        ${v.all ? `<p class="sm tg all" data-hz="всё из">${np(v.all)}</p>` : ''}
        <ul class="list">${does}</ul>
      </div>
      <div class="col" style="${at(xr, VG.sub, RC, listEndR)}" data-fit="${v.key}: опции" data-blk="список" data-col="п">
        <p class="sub" data-hz="подзаголовок списка" data-h="1">Опции</p>
        ${v.optAll ? `<p class="sm tg all" data-hz="всё из">${np(v.optAll)}</p>` : ''}
        <ul class="list"${v.note ? '' : ' data-kit-align="список"'}>${li(v.opt)}</ul>
        ${v.note ? `<p class="note" style="margin-top:3mm" data-blk="примечание" data-kit-align="примечание">${ic('info', 3.4)}<span>${np(v.note)}</span></p>` : ''}
      </div>
      <div class="kitrow" style="left:0;bottom:0;width:${TILE.w}mm" data-fit="${v.key}: в комплекте" data-hz="в комплекте" data-blk="добавить" data-col="л">
        <p><b>В${'\u00A0'}комплекте:</b> ${np(v.kit)}</p>
      </div>
    </div>`;
  }

  // ---------- обложка: тёмно-синий градиент, логотип, заголовок, PRO Cl целиком ----------
  function waveSvg(c) {
    if (coverV !== 'b2') return '';
    const X0 = -2, X1 = c.w + 2, W = X1 - X0, H = 212;    // от края синего на полосе 6 до правого вылета; до нижнего вылета (мм от сгиба и реза)
    // у сгиба линии обрезаны: до x = 0 прозрачность 0, к x = 0,4 мм — полная; синий фон под ними остаётся до −2 мм
    const [f0, f1] = WB.fade;
    return `<svg class="cwave" viewBox="${X0} 0 ${W} ${H}" style="${at(X0, 0, W, H)}" aria-hidden="true">
      <defs><linearGradient id="cwFade" x1="${f0}" y1="0" x2="${f1}" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>
        <mask id="cwMask" maskUnits="userSpaceOnUse" x="${X0}" y="0" width="${W}" height="${H}"><rect x="${X0}" y="0" width="${W}" height="${H}" fill="url(#cwFade)"/></mask></defs>
      <g mask="url(#cwMask)">
        ${[-1, 0, 1].map((i, j) => `<path d="${logoWave(WB.xc, WB.yc + i * WB.step, WB.s)}" style="fill:none;stroke:rgb(var(--wave));stroke-width:${WB.w};stroke-linecap:round" data-wave="волна ${j + 1}" data-sw="${WB.w}"/>`).join('')}
      </g>
    </svg>`;
  }
  // крупный план: тень на стене (маска из альфы тени, краска navyDeep — в проходах красок та же маска, краска своя)
  // и сам блок. Контейнер тени начинается на сгибе: на полосу 6 тень не заходит; с fade — сходит в 0 на последних fade мм
  // до сгиба (градиентная маска контейнера), без него — обрезана по сгибу; справа и снизу — вылет.
  // data-guard — экран, логотип и плашка (по краске, если рендер её дал); data-details — мелкие детали у краёв: винты, ручка,
  // угол и низ дверцы (у реза и сгиба каждая целиком в кадре и ≥ 5 мм от края либо целиком за резом)
  function krupno(c, V) {
    const m = meta[V.krupno], R = P.krupno[V.krupno];
    const J = JSON.parse(fs.readFileSync(path.join(ROOT, R.json), 'utf8'));
    const q = krupnoPlace(V, m, J);
    const g = (r) => [r[0] / m.w, r[1] / m.h, r[2] / m.w, r[3] / m.h].map((v) => v.toFixed(5)).join(',');
    const I = J.ink || {};
    const guard = `экран:${g(J.lcd)};логотип на крышке:${g(I.logoInk || J.logo)};PRO Cl:${g(I.badgeInk || J.badge)}`;
    const det = I.doorTop ? [...I.screws.map((r, i) => [`винт ${i + 1}`, r]), ['ручка дверцы', I.latch], ['угол дверцы', [I.doorTop[0], I.doorTop[1], I.doorTop[0], I.doorTop[1]]],
      ['низ дверцы', [I.doorBottom[0], I.doorBottom[1], I.doorBottom[2], I.doorBottom[1]]]].map(([n, r]) => `${n}:${g(r)}`).join(';') : '';
    const fade = V.fade ? `;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 ${V.fade}mm);mask-image:linear-gradient(90deg,transparent 0,#000 ${V.fade}mm)` : '';
    return `<div class="cten" style="${at(0, -2, c.w + 2, 214)}${fade}" data-ten="${V.ten}">
        <i style="${at(q.x, q.y + 2, q.w, q.h)};opacity:${V.ten};-webkit-mask-image:url(${R.ten});mask-image:url(${R.ten})"></i></div>
      <img class="cover-blok" src="${src(V.krupno, R.img)}" style="${at(q.x, q.y, q.w, q.h)}" data-krupno="${V.krupno}" data-place="${[q.x, q.y, q.s].map((v) => v.toFixed(5)).join(',')}"
        data-inkf="${m.inkf.join(',')}" data-guard="${guard}" data-details="${det}" data-dpi="щит на обложке" data-key="${V.krupno}" alt="">`;
  }
  function cover(c) {
    const L = M;                                // поля логотипа: 8 мм от сгиба и от реза сверху
    const LH = 15, LW = LH * LOGO_AR;
    const V = COVER[coverV];
    if (V.krupno) return `<div class="cover glow" style="position:absolute;inset:0;clip-path:inset(-3mm -3mm -3mm -2mm)">
      <div class="navy" style="${at(-2, -2, c.w + 4, 214)}"></div>
      ${krupno(c, V)}
      <div class="logo tw" style="${at(L, L, LW, LH)}" data-safe="логотип на обложке" data-logo="обложка">${LOGO}</div>
      <h1 class="h1" style="${at(L, 30.5)}" data-hz="обложка: заголовок">${T.cover.head.map((s) => `<span>${s}</span>`).join('')}</h1>
      <p class="csub" style="${at(L, 50.9)}">${np(T.cover.sub)}</p>
      <p class="cproof" style="${at(L, 57.7)}">${T.cover.proof.map((x) => `<span>${np(x)}</span>`).join('')}</p>
    </div>`;
    const m = meta.procl, [fx0, fy0, fx1, fy1] = m.inkf;
    const inkW = 80 * V.k, imgW = inkW / (fx1 - fx0), imgH = imgW * m.h / m.w, inkH = imgH * (fy1 - fy0);
    const inkB = V.inkT != null ? V.inkT + inkH : V.inkB, inkL = (c.w - inkW) / 2 + V.dx;
    const imgL = inkL - fx0 * imgW, imgT = inkB - fy1 * imgH;
    // синий обложки заходит на 2 мм на полосу 6 (запас на неточный сгиб), свет и тень обрезаны там же; справа и сверху-снизу — вылет
    let floor;
    if (V.tilt) {
      // кромка корпуса в мм полосы; самый низ — нижний правый угол передней грани; от него влево по передней грани и вправо по боковой,
      // пока кромка не уходит вверх (больше 9 % высоты корпуса над углом) или не прыгает (вертикальные края корпуса)
      const bot = m.bot, n = bot.length - 1, [ix0, , ix1] = m.ink;
      const E = bot.map((v, i) => (v == null ? null : [imgL + (ix0 + (ix1 - ix0) * i / n + 0.5) / m.w * imgW, imgT + v * imgH]));
      let ic = 0; E.forEach((p, i) => { if (p && p[1] > E[ic][1]) ic = i; });
      const walk = (d) => { let i = ic; while (E[i + d] && E[ic][1] - E[i + d][1] < 0.09 * inkH && Math.abs(E[i + d][1] - E[i][1]) < 0.012 * inkH) i += d; return i; };
      const front = E.slice(walk(-1), ic + 1), side = E.slice(ic, walk(1) + 1);
      // прямая через кромку передней грани (наименьшие квадраты): y = fa + fb·x
      const N = front.length, sx = front.reduce((t, p) => t + p[0], 0), sy = front.reduce((t, p) => t + p[1], 0);
      const sxx = front.reduce((t, p) => t + p[0] * p[0], 0), sxy = front.reduce((t, p) => t + p[0] * p[1], 0);
      const fb = (N * sxy - sx * sy) / (N * sxx - sx * sx), fa = (sy - fb * sx) / N;
      const xL = front[0][0], xC = front[N - 1][0], cx = (xL + xC) / 2, cy = fa + fb * cx + V.fdy;
      const fw = (xC - xL) * 1.06, fh = V.fh, deg = Math.atan(fb) * 180 / Math.PI;
      const pl = (pts) => 'M' + pts.map(([x, y]) => `${x.toFixed(3)},${(y + SHADE.off).toFixed(3)}`).join(' L');
      const sh = (pts, w, name) => `<path d="${pl(pts)}" style="fill:none;stroke:rgb(var(--navyDeep));stroke-width:${w};stroke-linecap:round;stroke-linejoin:round" data-shade="${name}" data-sw="${w}"/>`;
      floor = `<i class="floor" style="${at(cx - fw / 2, cy - fh / 2, fw, fh)};transform:rotate(${deg.toFixed(2)}deg)" data-floor="тень щита" data-ell="${[cx, cy, fw, fh, deg].map((v) => v.toFixed(3)).join(',')}" data-fit="${fa.toFixed(4)},${fb.toFixed(5)},${xL.toFixed(2)},${xC.toFixed(2)},${side[side.length - 1][0].toFixed(2)}"></i>
      <svg class="cshade" viewBox="-2 0 ${c.w + 4} 212" style="${at(-2, 0, c.w + 4, 212)}" aria-hidden="true" data-blur="${SHADE.blur}">
        <defs><filter id="csBlur" filterUnits="userSpaceOnUse" x="-2" y="0" width="${c.w + 4}" height="212" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${SHADE.blur}"/></filter></defs>
        <g style="opacity:${SHADE.o}" filter="url(#csBlur)">${sh(front, SHADE.front, 'кромка передней грани')}${sh(side, SHADE.side, 'кромка боковой грани')}</g>
      </svg>`;
    } else {
      const fw = inkW * V.floorK, fh = V.fh;
      floor = `<i class="floor" style="${at(inkL + (inkW - fw) / 2, inkB - 0.4 - fh / 2, fw, fh)}" data-floor="тень щита"></i>`;
    }
    return `<div class="cover${V.glow ? ' glow' : ''}" style="position:absolute;inset:0;clip-path:inset(-3mm -3mm -3mm -2mm)">
      <div class="navy" style="${at(-2, -2, c.w + 4, 214)}"></div>
      ${V.glow ? '' : `<i class="spot" style="${at(inkL + inkW / 2 - 55, inkB - inkH * 0.62 - 50, 110, 100)}"></i>`}
      ${waveSvg(c)}
      ${floor}
      <div class="logo tw" style="${at(L, L, LW, LH)}" data-safe="логотип на обложке" data-logo="обложка">${LOGO}</div>
      <h1 class="h1" style="${at(L, 34)}" data-hz="обложка: заголовок">${T.cover.head.map((s) => `<span>${s}</span>`).join('')}</h1>
      <p class="csub" style="${at(L, 54.4)}">${np(T.cover.sub)}</p>
      <p class="cproof" style="${at(L, 61.2)}">${T.cover.proof.map((x) => `<span>${np(x)}</span>`).join('')}</p>
      <img class="cover-blok" src="${src('procl', P.box.procl)}" style="${at(imgL, imgT, imgW, imgH)}" data-whole="щит на обложке" data-inkf="${m.inkf.join(',')}" data-dpi="щит на обложке" data-key="procl" alt="">
    </div>`;
  }

  const panels = {
    1: cover,

    // ---------- 2. Общее: что делает сам, защиты, бассейн в телефоне ----------
    2: (c) => {
      const W = c.w - 2 * M;
      return `
      ${photo('tehpom', P.foto.tehpom, at(M, G.top, W, G.ph), { x0: 0.035, x1: 0.785, yc: 0.56, fw: W, fh: G.ph }, T.general.photo, 'фото')}
      <h2 class="h2 abs" style="${at(M, G.head)}" data-hz="заголовок" data-blk="заголовок" data-h="1">${np(T.general.head)}</h2>
      <ul class="fn" style="${at(M, G.head + 8.2, W)}" data-fit="полоса 2: функции" data-blk="функции">${T.general.items.map(([k, b, s, tag]) => `<li><i class="ico">${ic(k, 3.4)}</i><div><b>${np(b)}${tag ? `<em>${np(tag)}</em>` : ''}</b><span>${np(s)}</span></div></li>`).join('')}</ul>
      <div class="card" style="${at(M, G.low, W, G.card)}" data-hz="карточка" data-blk="карточка"></div>
      <div class="prot" style="${at(M + 4, G.low + 2.45, W - 8, 32.85)}" data-fit="полоса 2: защиты">${T.general.prot.map(([k, b, s]) => `<div><i class="ico solid">${ic(k, 3.6)}</i><div><b>${np(b)}</b>${[].concat(s).map((x) => `<p>${np(x)}</p>`).join('')}</div></div>`).join('')}</div>
      <div class="abs hrow" style="${at(M, G.low2, W)}" data-hz="нижний блок" data-blk="заголовок" data-h="1"><h2 class="h2">${np(T.general.phoneHead)}</h2><span class="pill">${np(T.general.phoneTag)}</span></div>
      <div class="abs" style="${at(M, G.low2 + 7.0, W)}" data-blk="телефон">
        <ul class="rows wide">${T.general.phone.map(([k, s]) => `<li><i class="ico">${ic(k, 3.4)}</i><span>${np(s)}</span></li>`).join('')}</ul>
        <div class="off wide"><i class="ico solid">${ic('phone', 3.6)}</i><p><b>${np(T.general.offline[0])}</b>${np(T.general.offline[1])}</p></div>
      </div>`;
    },

    // ---------- 3. Aquaservice и Plus ----------
    3: (c) => `${half(T.versions[0], M, G.top, c.w - 2 * M)}<i class="hr" style="${at(M, 105, c.w - 2 * M, 0)}"></i>${half(T.versions[1], M, G.low, c.w - 2 * M)}`,

    // ---------- 4. PRO и PRO Cl (клапан, 97 мм). PRO Cl на тёмно-синей карточке ----------
    4: (c) => `
      <div class="navy" style="${at(3, G.tab, c.w - 3 + 2, 210 - G.tab + 2)};border-top-left-radius:4mm" data-blk="карточка PRO Cl" data-card="PRO Cl"></div>
      ${half(T.versions[2], M, G.top, c.w - 2 * M)}${half(T.versions[3], M, G.low, c.w - 2 * M, true)}${KIT_ALIGN}`,

    // ---------- 5. 20 лет в деле (клапан снаружи) ----------
    5: (c) => {
      const W = c.w - 2 * M;
      return `
      ${photo('plenka', P.foto.plenka, at(M, G.top, W, G.ph), '40% 55%', T.years.photo, 'фото')}
      <h2 class="h2 abs" style="${at(M, G.head)}" data-hz="заголовок" data-blk="заголовок" data-h="1">${np(T.years.head)}</h2>
      <div class="abs" style="${at(M, G.head + 8.4, W)}" data-blk="о компании">
        <p class="lead">${np(T.years.what)}</p>
        <p class="txt" style="margin-top:2.8mm">${np(T.years.story)}</p>
      </div>
      <div class="eng" style="${at(M, 94, W)}" data-blk="инженер"><i class="ico">${ic('box', 3.4)}</i><p>${np(T.years.engineer)}</p></div>
      <div class="card" style="${at(M, G.low, W, G.card)}" data-hz="карточка" data-blk="карточка"></div>
      <div class="abs" style="${at(M + 4, G.low + 4, W - 8, G.card - 8)}" data-fit="полоса 5: монтажникам">
        <h3 class="h3" data-h="1">${np(T.years.proHead)}</h3>
        <ul class="rows" style="margin-top:1.5mm">${T.years.pro.map(([k, s]) => `<li><i class="ico paper">${ic(k, 3.4)}</i><span>${np(s)}</span></li>`).join('')}</ul>
      </div>
      ${photo('sport', P.foto.sport, at(M, G.low2, W, G.bot - G.low2), '55% 60%', T.years.photo2, 'нижний блок')}`;
    },

    // ---------- 6. Задняя обложка: логотип, как заказать, доставка и гарантия, фото бассейна ----------
    6: (c) => {
      const W = c.w - M - (M + 2), LH = 15, LW = LH * LOGO_AR;   // справа 8 мм от края синего, который заходит с обложки на 2 мм
      const s = T.back.steps;
      return `
      <div class="logo tb" style="${at(M, M, LW, LH)}" data-safe="логотип сзади" data-logo="задняя">${LOGO}</div>
      <h2 class="h2 abs" style="${at(M, 31)}" data-blk="заголовок" data-h="1">${np(T.back.head)}</h2>
      <ol class="steps" style="${at(M, 39.6, W)}" data-blk="шаги">
        <i class="rail" style="top:5.6mm;bottom:5mm"></i>
        <li><span class="node">1</span><span class="n">Шаг 1</span><b class="h3">${np(s[0][0])}</b>
          <div class="contact"><div><p class="tel">${C.phone.replace(/ /g, '\u00A0').replace(/-/g, '\u2011')}</p><p class="web">${C.site}</p><p class="qrcap">${np(T.back.qr)}</p></div>
            <div class="qr" data-safe="QR">${QR}</div></div></li>
        <li><span class="node">2</span><span class="n">Шаг 2</span><b class="h3">${np(s[1][0])}</b><p class="txt tg">${np(s[1][1])}</p></li>
        <li><span class="node">3</span><span class="n">Шаг 3</span><b class="h3">${np(s[2][0])}</b></li>
      </ol>
      <div class="abs" style="${at(M, 129, W)}" data-blk="доставка">
        <h3 class="h3" data-h="1">${np(T.back.shipHead)}</h3>
        <ul class="rows" style="margin-top:2.4mm">${T.back.ship.map(([k, t]) => `<li><i class="ico">${ic(k, 3.4)}</i><span>${np(t)}</span></li>`).join('')}</ul>
      </div>
      ${photo('baza', P.foto.baza, at(M, 157, W, G.bot - 157), '50% 5%', T.back.photo)}`;
    },
  };
  return { panels };
}

module.exports = { make, G, VG, TILE, COVER, WB, SHADE, COVER_DEFAULT, COVER_VARIANTS, logoWave, krupnoPlace };
