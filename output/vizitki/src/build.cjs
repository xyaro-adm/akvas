// Визитка Аквасервиса, версия 3: корпоративная, безличная, три варианта в системе буклета A.
//
//   ICC=/путь/ISOcoated_v2_300_eci.icc node build.cjs
//     → print/vizitka-v*.pdf (CMYK, заданный по палитре), print/vizitka-v*-1-sinyaya.png / -2-belaya.png (цветопроба),
//       src/zamery.json (поля, интервалы между блоками, кегли, краски), list-variantov.png, razmetka.png
//
// Мокап собирается отдельно (mokap/render.sh: Blender), сборка подхватывает готовый mokap/mokap.jpg.
//
// Геометрия: рез 90 × 50, вылет 3 мм, безопасное поле 5 мм со всех сторон. Всё в мм от левого верхнего угла реза.
//
// Цвет. Палитра задана в CMYK (PAL). Вёрстка рендерится по разу на краску: в переменные CSS подставляется серый
// уровень этой краски. Четыре серых растра складываются в CMYK без профиля (sep.py), поэтому в PDF ровно те
// проценты, что в палитре. Профиль ISO Coated v2 300 % нужен только для цветопробы на экране.
//
// Точность. Каждый текстовый блок сборка рисует отдельно, меряет краску по пикселям и ставит туда, куда указывает
// привязка (snap): на линию поля, на заданный просвет от соседнего блока или посередине между двумя блоками.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');

const SRC = __dirname, OUT = path.resolve(__dirname, '..');
const ICC = process.env.ICC || '/tmp/claude-0/s/979590799962/scratchpad/icc/ISOcoated_v2_300_eci.icc';
const MM = 96 / 25.4;                       // css px в мм
const W = 90, H = 50, B = 3, S = 5;         // рез, вылет, безопасное поле
const PRINT_DPI = 350, PXMM = PRINT_DPI / 25.4;
const LOGO_K = 5101 / 4801;                 // ширина / высота логотипа (рамка = габарит файла)
const Z = 10;                               // вёрстка в масштабе ×10: Chromium привязывает края к целым css px

// ---------- палитра, CMYK в процентах ----------
// Фирменный #102A83 в ISO Coated v2 не печатается (вне охвата). Синий для всей печати один, как в буклете:
// C100 M90 Y0 K10, ΔE00 5,28 до фирменного по CIEDE2000 (C100 M90 K0 — 6,06, перевод через профиль
// C100 M91 Y1 K5 — 5,47). Оттенки считаются от него: тот же тон, жёлтой нет, каждая краска 0 или от 5 %.
const PAL = {
  brand: [100, 90, 0, 10],   // фон синих сторон; текст, логотип, QR и волна на белом
  water: [100, 80, 0, 10],   // В2: вода ниже ватерлинии, светлее; C и K те же, что у фона, переход только по M
  sky: [30, 20, 0, 0],       // подзаголовок и подписи на синем
  accent: [78, 58, 0, 0],    // «в деле»
  rule: [45, 40, 0, 0],      // линии таблицы на синем (В3): перепад с фоном 55 % по C, 50 % по M, 10 % по K
  penLine: [0, 0, 0, 40],    // строки под ручку: одна краска
  penCap: [0, 0, 0, 60],     // подписи «имя», «телефон»: одна краска
  white: [0, 0, 0, 0],
};
let PROOF = {};               // имя → sRGB цветопробы
let MODE = 'rgb';             // rgb | c | m | y | k
const PLATES = ['c', 'm', 'y', 'k'];
const hexOf = (name) => {
  if (MODE === 'rgb') return PROOF[name];
  const v = 255 - Math.round(255 * PAL[name][PLATES.indexOf(MODE)] / 100);   // 10 % → 26/255, 90 % → 230/255
  return '#' + v.toString(16).padStart(2, '0').repeat(3).toUpperCase();
};
const paletteCSS = () => `:root{${Object.keys(PAL).map((n) => `--${n}:${hexOf(n)}`).join(';')}}`;

// ---------- контакты и тексты (только из context/) ----------
const C = {
  phone: '+7 905 017-00-01',     // Миша, 23.12: один телефон для всего
  site: 'aquaservice.pro',
};                                // почты нет: отец её не подтвердил (из календаря убрана по той же причине)
const TX = {
  head1: 'Система', head2: 'управления', head3: 'бассейнами',   // правка отца 25.12: обложка буклета и стенд 1
  sub: 'от частных до коммерческих',
  build1: 'Монтируем оборудование, строим',                     // отец, 25.12
  build2: 'и обслуживаем бассейны',
  years: '20 лет', inwork: 'в деле',                            // на печати можно (Миша, 23.12)
  deliv: 'из Липецка в любой регион',                           // product.md: отгрузка из Липецка в любой регион
};
const nb = (s) => s.replace(/ (и|в|до|от|на|из) /g, ' $1\u00A0').replace(/^(и|в|до|от|на|из) /, '$1\u00A0');

// ---------- типографика ----------
const K = 25.4 / 72;                                   // pt → мм
const ASC = 1984 / 2048, CAPH = 1490 / 2048, CONT = (1984 + 494) / 2048, XH = 1118 / 2048;   // метрики Inter Tight
const capOff = (pt, lh) => ((lh - CONT) / 2 + ASC - CAPH) * pt * K;       // верх блока → линия прописных 1-й строки
const baseOff = (pt, lh, n = 0) => ((lh - CONT) / 2 + ASC + n * lh) * pt * K; // верх блока → базовая n-й строки
const f3 = (v) => (+v).toFixed(3);
const GAP_LINES = 1.1;       // просвет между строками заголовков и текстов: от низа выносных до верха следующей строки
const GAP_SUB = 2.75;        // подзаголовок от заголовка
const CAP_PT = 7;            // подписи «имя», «телефон» и подписи таблицы: одинаковые во всех вариантах

const CORR = {};             // поправки по пикселям: `${сторона}:${id}` → { dx, dy }
const BASE = {};             // базовая линия последней строки элемента после поправок
const ADJ = {};              // производные размеры (высота логотипа по базовой линии текста)
const NAMES = {};            // id → название блока для таблицы интервалов
let CUR = '';                // текущая сторона при генерации
let SNAPS = {}, GROUPS = {}, FLOW = {};

// o: id, x, ct (линия прописных 1-й строки) или bl (базовая последней), pt, lh, n, al: l | r | c, w (для c),
//    wt, color, ls (em), nm (название блока), g (группа строк), html, snap: { l, r, cx, t, b, below, above, vmid }
function T(o) {
  const key = `${CUR}:${o.id}`, c = CORR[key] || {};
  const pt = +(o.pt * (c.k || 1)).toFixed(3), lh = o.lh || 1.2, n = o.n || 1;
  const top = (o.ct != null ? o.ct - capOff(pt, lh) : o.bl - baseOff(pt, lh, n - 1)) + (c.dy || 0);
  BASE[key] = top + baseOff(pt, lh, n - 1);
  const x = o.x + (c.dx || 0);
  let pos;
  if (o.al === 'r') pos = `right:${f3(W - x)}mm;text-align:right`;
  else if (o.al === 'c') pos = `left:${f3(x - o.w / 2)}mm;width:${o.w}mm;text-align:center`;
  else pos = `left:${f3(x)}mm`;
  if (o.snap) SNAPS[CUR].push({ id: o.id, snap: o.snap });
  if (o.g) (GROUPS[CUR][o.g] = GROUPS[CUR][o.g] || []).push(o.id);
  NAMES[key] = o.nm || o.id;
  const ls = o.ls ? `letter-spacing:${o.ls}em;` : '';
  return `<p class="t ${o.cls || ''}" data-id="${o.id}" data-role="${o.role || ''}" style="${pos};top:${f3(top)}mm;font-size:${pt}pt;line-height:${lh};font-weight:${o.wt || 400};${o.color ? `color:${o.color};` : ''}${ls}${o.style || ''}">${o.html}</p>`;
}
const reg = (id, nm, flow = true) => { NAMES[`${CUR}:${id}`] = nm; if (!flow) FLOW[`${CUR}:${id}`] = false; };
const logo = (col, x, y, h, id = 'logo') => { reg(id, 'логотип'); return `<img class="logo" data-id="${id}" data-role="логотип" src="/gen/logo-${hexOf(col).slice(1)}.svg" style="left:${f3(x)}mm;top:${f3(y)}mm;width:${f3(h * LOGO_K)}mm;height:${f3(h)}mm" alt="">`; };
const qr = (x, y, s, id = 'qr') => { reg(id, 'QR'); return `<img class="qr" data-id="${id}" data-role="QR" src="/gen/qr-${hexOf('brand').slice(1)}.svg" style="left:${f3(x)}mm;top:${f3(y)}mm;width:${f3(s)}mm;height:${f3(s)}mm" alt="">`; };
// линия: нижний край краски ровно на y
const hline = (x0, x1, y, { c, th, id, nm }) => { reg(id, nm); return `<div class="ln" data-id="${id}" data-role="${nm}" style="left:${f3(x0)}mm;top:${f3(y - th)}mm;width:${f3(x1 - x0)}mm;border-top:${th}mm solid var(--${c})"></div>`; };
// строка под ручку: подпись на строке слева, пишут правее; строка 7 мм
const capT = (id, x, bl, txt, color, nm) => T({ id, x, bl, pt: CAP_PT, wt: 600, cls: 'cap', color: `var(--${color})`, role: 'подпись', nm, html: txt, snap: { l: x } });
const penRow = (n, x0, x1, y, txt, off = 1.7) => `${capT(`cap${n}`, x0, y - off, txt, 'penCap', `подпись «${txt}»`)}${hline(x0, x1, y, { c: 'penLine', th: 0.25, id: `line${n}`, nm: `строка «${txt}»` })}`;

// ---------- волна логотипа (для «Ватерлинии») ----------
// В логотипе три волны: полупериод 536,6 ед., размах ±72 ед., центры 3363 / 3476 / 3590 ед., от x = 856 ед.
// За рамкой продолжаем одну среднюю волну той же синусоидой и фазой, линией 0,45 мм: в печати не слипнется.
const WV = { half: 536.6, amp: 72, yc: 3476, x0: 856, gap: 456 };
function waveSVG({ lx, ly, lh, color, skip = null, phase = 0, id = 'wave', flow = true }) {
  reg(id, 'волна', flow);
  const k = lh / 4801, ux = (u) => lx + (u - 200) * k, uy = (u) => ly + (u - 250) * k;
  const half = WV.half * k, amp = WV.amp * k, xr = ux(WV.x0), yc = uy(WV.yc);
  const seg = (a, b) => {
    let d = '';
    for (let x = a; x <= b + 1e-6; x += 0.05) d += `${d ? 'L' : 'M'}${(x + B).toFixed(3)} ${(yc - amp * Math.sin(Math.PI * (x + phase - xr) / half) + B).toFixed(3)}`;
    return d;
  };
  const d = skip ? seg(-B, skip[0]) + seg(skip[1], W + B) : seg(-B, W + B);
  return `<svg class="deco" data-id="${id}" viewBox="0 0 ${W + 2 * B} ${H + 2 * B}" style="left:0;top:0;width:${W + 2 * B}mm;height:${H + 2 * B}mm"><path d="${d}" fill="none" style="stroke:var(--${color})" stroke-width="0.45" stroke-linecap="butt"/></svg>`;
}
const yearsHTML = (smallPt, gap) => `<span data-id="yd">20</span>${TX.years.slice(2)}<span style="font-size:${smallPt}pt;font-weight:700;letter-spacing:-.01em;color:var(--accent);margin-left:${gap}mm">${TX.inwork}</span>`;
// «20 лет» не крупнее 16 pt (высота цифр ≤ 4,2 мм) и не самый крупный текст визитки
const YEARS = { wt: 800, ls: -0.035, color: 'var(--brand)', nm: '«20 лет в деле»', role: '20 лет' };
const yearsT = (x, pt) => (reg('yd', 'цифры «20»', false), '') + T({ id: 'years', x, ct: S, pt, ...YEARS, html: yearsHTML(+(pt * 0.58).toFixed(1), pt * 0.095), snap: { l: x, t: S } });
// две строки «что делаем»: равный просвет по краске задаёт привязка второй строки к первой
const build = (x, pt, ct) => `${T({ id: 'b1', x, ct, pt, wt: 560, g: 'build', nm: 'что делаем', role: 'что делаем', html: nb(TX.build1), snap: { l: x } })}${T({ id: 'b2', x, ct: ct + pt * K * 1.3, pt, wt: 560, g: 'build', html: nb(TX.build2), snap: { l: x, below: ['b1', GAP_LINES] } })}`;
const GNAMES = { head: 'заголовок', build: 'что делаем' };

// ====================================================================================================
// ВАРИАНТЫ
// ====================================================================================================
const V = [];

// ---------- В1 «Обложка»: как обложка буклета A — заголовок в три строки, логотип в его высоту ----------
{
  const hd = { pt: 18, wt: 780, ls: -0.03, g: 'head', role: 'заголовок' };
  const lw = 14, lh = lw / LOGO_K;                         // оборот: логотип 14 мм по рамке
  const l2 = H - S, l1 = l2 - 7, r1 = l1 - 7;              // строки 31…38 и 38…45
  V.push({
    id: 'v1', name: 'В1 «Обложка»',
    idea: 'Синяя сторона как обложка буклета A: «Система / управления / бассейнами» в три строки, логотип справа ровно в высоту заголовка, телефон крупно внизу. Синий сплошной. Белая: «20 лет в деле», что делаем, синий логотип, строки под ручку на всю ширину. Интервалы между блоками на белой стороне равные.',
    guides: () => ({ x: [S, W - S - (ADJ['v1-blue:logoH'] || 15) * LOGO_K, W - S], y: [S, BASE['v1-blue:h3'], H - S] }),
    guidesW: () => ({ x: [S, W - S - lw, W - S], y: [S, S + lh, r1, l1, l2] }),
    zone: { x0: 0, y0: r1, x1: W, y1: H },
    rows: [[r1, l1], [l1, l2]],
    logoNote: { blue: 'правый верхний угол: сверху = справа; высота = заголовок от прописных до базовой', white: 'правый верхний угол: сверху = справа' },
    blue: () => {
      const lgH = ADJ['v1-blue:logoH'] || 15;
      return `<div class="fill"></div><div class="in">
      ${T({ id: 'h1', x: S, ct: S, ...hd, nm: 'заголовок', html: TX.head1, snap: { l: S, t: S } })}
      ${T({ id: 'h2', x: S, ct: S + 7, ...hd, html: TX.head2, snap: { l: S, bmid: ['h1', 'h3'] } })}
      ${T({ id: 'h3', x: S, ct: S + 14, ...hd, html: TX.head3, snap: { l: S, below: ['h2', 1.15] } })}
      ${logo('white', W - S - lgH * LOGO_K, S, lgH)}
      ${T({ id: 'sub', x: S, ct: 25, pt: 9, wt: 560, color: 'var(--sky)', nm: 'подзаголовок', role: 'подзаголовок', html: nb(TX.sub), snap: { l: S, below: ['head', GAP_SUB] } })}
      ${T({ id: 'tel', x: S, bl: H - S, pt: 16, wt: 760, ls: -0.015, cls: 'tnum', nm: 'телефон', role: 'контакт', html: C.phone, snap: { l: S, b: H - S - 0.03 } })}
      ${T({ id: 'web', x: S, bl: 38.2, pt: 9.5, wt: 640, nm: 'сайт', role: 'контакт', html: C.site, snap: { l: S, above: ['tel', 2.6] } })}
      </div>`;
    },
    derive: { blue: () => ({ 'v1-blue:logoH': BASE['v1-blue:h3'] - S }) },
    white: () => `<div class="fill"></div><div class="in">
      ${yearsT(S, 15.5)}
      ${logo('brand', W - S - lw, S, lh)}
      ${build(S, 10.5, 17)}
      ${penRow(1, S, W - S, l1, 'имя')}${penRow(2, S, W - S, l2, 'телефон')}
      </div>`,
    gsnap: { white: { build: { vmid: ['years', 'cap1'] } } },
  });
}

// ---------- В2 «Ватерлиния»: логотип в центре на линии воды, волна выходит из рамки через всю визитку ----------
{
  const lgH = 14, lgW = lgH * LOGO_K, lx = (W - lgW) / 2, ly = (H - lgH) / 2;  // логотип точно в центре
  const k = lgH / 4801, wl = ly + (WV.yc - 250) * k, gap = WV.gap * k;       // ватерлиния = средняя волна логотипа
  const q = 14, qx = W - S - q;                            // оборот: QR 14 мм в правом верхнем углу
  const bw = 13, bh = bw / LOGO_K;                         // логотип 13 мм в правом нижнем углу
  const l2 = H - S, l1 = l2 - 7, r1 = l1 - 7;
  const px1 = qx - 4;                                      // строки под ручку до колонки логотипа
  V.push({
    id: 'v2', name: 'В2 «Ватерлиния»',
    idea: 'Логотип в центре на линии воды: средняя волна логотипа выходит из рамки и идёт через всю визитку одной линией 0,45 мм. Ниже линии вода светлее, с бликами; переход мягкий, без шва. На синей стороне всё по центральной оси. На белой стороне та же волна на той же высоте: сверху компания и QR, снизу место под контакт и логотип.',
    guides: () => ({ x: [S, lx, W / 2, lx + lgW, W - S], y: [S, ly, wl, ly + lgH, H - S] }),
    guidesW: () => ({ x: [S, px1, qx, W - S], y: [S, S + q, wl, r1, l1, l2] }),
    zone: { x0: 0, y0: r1, x1: px1 + 2, y1: H },
    rows: [[r1, l1], [l1, l2]],
    logoNote: { blue: 'по центру: слева = справа, сверху = снизу', white: 'правый нижний угол: снизу = справа' },
    blue: () => `<div class="fill"><div class="water" style="top:${f3(wl + B)}mm"><i></i></div>
      ${waveSVG({ lx, ly, lh: lgH, color: 'white', skip: [lx - gap, lx + lgW + gap], flow: false })}</div><div class="in">
      ${T({ id: 'head', x: W / 2, w: 88, al: 'c', ct: S, pt: 14, wt: 720, ls: -0.015, nm: 'заголовок', role: 'заголовок', html: nb(`${TX.head1} ${TX.head2} ${TX.head3}`), snap: { fitW: W - 2 * S, cx: W / 2, t: S } })}
      ${T({ id: 'sub', x: W / 2, w: 80, al: 'c', ct: 12, pt: 8.5, wt: 560, color: 'var(--sky)', nm: 'подзаголовок', role: 'подзаголовок', html: nb(TX.sub), snap: { cx: W / 2, below: ['head', GAP_SUB] } })}
      ${logo('white', lx, ly, lgH)}
      ${T({ id: 'tel', x: W / 2, w: 80, al: 'c', bl: H - S, pt: 14, wt: 760, ls: -0.015, cls: 'tnum', nm: 'телефон', role: 'контакт', html: C.phone, snap: { cx: W / 2, b: H - S - 0.03 } })}
      ${T({ id: 'web', x: W / 2, w: 80, al: 'c', bl: 38.6, pt: 9.5, wt: 640, nm: 'сайт', role: 'контакт', html: C.site, snap: { cx: W / 2, above: ['tel', 2.6] } })}
      </div>`,
    white: () => `<div class="fill">${waveSVG({ lx, ly, lh: lgH, color: 'brand', phase: W })}</div><div class="in">
      ${yearsT(S, 13)}
      ${qr(qx, S, q)}
      ${T({ id: 'qrcap', x: W - S, al: 'r', bl: 22, pt: 7, wt: 600, color: 'var(--brand)', nm: 'подпись QR', role: 'подпись QR', html: C.site, snap: { r: W - S, below: ['qr', 1.4] } })}
      ${build(S, 9.5, 15)}
      ${penRow(1, S, px1, l1, 'имя')}${penRow(2, S, px1, l2, 'телефон')}
      ${logo('brand', W - S - bw, H - S - bh, bh)}
      </div>`,
    gsnap: { white: { build: { vmid: ['years', 'wave'] } } },
  });
}

// ---------- В3 «Паспорт»: таблица как шильдик оборудования, строки под ручку — её продолжение ----------
{
  const c1 = S, c2 = 29;                                   // колонка подписей 5…25, колонка значений 29…85
  const rowsB = [24, 31, 38, 45];                          // линии таблицы, шаг 7 мм (как строки под ручку)
  const rowsW = [31, 38, 45];
  const rule = (y, i) => hline(S, W - S, y, { c: 'rule', th: 0.3, id: `r${i}`, nm: 'линия таблицы' });
  const RB = 2.3;                                          // базовая строки таблицы: 2,3 мм над следующей линией
  const lab = (n, y, txt) => capT(`l${n}`, c1, y - RB, txt, 'sky', `подпись «${txt.toLowerCase()}»`);
  const hd = { pt: 13, wt: 740, ls: -0.02, g: 'head', role: 'заголовок' };
  V.push({
    id: 'v3', name: 'В3 «Паспорт»',
    idea: 'Строгая таблица, как шильдик на оборудовании: колонка подписей и колонка значений, линии с шагом 7 мм. На синей стороне логотип в высоту шапки и три строки: телефон, сайт, доставка. На белой та же сетка: логотип, «20 лет в деле», что делаем, две строки под имя и телефон.',
    guides: () => ({ x: [S, 25, c2, W - S], y: [S, BASE['v3-blue:sub'], ...rowsB] }),
    guidesW: () => ({ x: [S, 25, c2, W - S], y: [S, BASE['v3-white:b2'], ...rowsW] }),
    zone: { x0: 0, y0: rowsW[0], x1: W, y1: H },
    rows: [[rowsW[0], rowsW[1]], [rowsW[1], rowsW[2]]],
    logoNote: { blue: 'левый верхний угол: сверху = слева; низ рамки на базовой подзаголовка', white: 'левый верхний угол: сверху = слева; низ рамки на базовой первой строки «что делаем»' },
    blue: () => {
      const lgH = ADJ['v3-blue:logoH'] || 13.3;
      return `<div class="fill"></div><div class="in">
      ${logo('white', S, S, lgH)}
      ${T({ id: 'h1', x: c2, ct: S, ...hd, nm: 'заголовок', html: `${TX.head1} ${TX.head2}`, snap: { l: c2, t: S } })}
      ${T({ id: 'h2', x: c2, ct: S + 6, ...hd, html: TX.head3, snap: { l: c2, below: ['h1', 1.25] } })}
      ${T({ id: 'sub', x: c2, ct: 17, pt: 8.5, wt: 560, color: 'var(--sky)', nm: 'подзаголовок', role: 'подзаголовок', html: nb(TX.sub), snap: { l: c2, below: ['head', GAP_SUB] } })}
      ${rowsB.map(rule).join('')}
      ${lab(1, rowsB[1], 'Телефон')}${T({ id: 'tel', x: c2, bl: rowsB[1] - RB, pt: 12, wt: 760, ls: -0.015, cls: 'tnum', nm: 'телефон', role: 'контакт', html: C.phone, snap: { l: c2 } })}
      ${lab(2, rowsB[2], 'Сайт')}${T({ id: 'web', x: c2, bl: rowsB[2] - RB, pt: 10, wt: 640, nm: 'сайт', role: 'контакт', html: C.site, snap: { l: c2 } })}
      ${lab(3, rowsB[3], 'Доставка')}${T({ id: 'deliv', x: c2, bl: rowsB[3] - RB, pt: 9.5, wt: 540, nm: 'доставка', role: 'доставка', html: nb(TX.deliv), snap: { l: c2 } })}
      </div>`;
    },
    derive: { blue: () => ({ 'v3-blue:logoH': BASE['v3-blue:sub'] - S }), white: () => ({ 'v3-white:logoH': BASE['v3-white:b1'] - S }) },
    white: () => {
      const lgH = ADJ['v3-white:logoH'] || 18;
      return `<div class="fill"></div><div class="in">
      ${logo('brand', S, S, lgH)}
      ${yearsT(c2, 12)}
      ${build(c2, 9.5, 17)}
      ${rowsW.map((y, i) => (i === 0 ? hline(S, W - S, y, { c: 'penLine', th: 0.25, id: 'line0', nm: 'верхняя линия' }) : '')).join('')}
      ${penRow(1, S, W - S, rowsW[1], 'имя', RB)}${penRow(2, S, W - S, rowsW[2], 'телефон', RB)}
      </div>`;
    },
    gsnap: { white: { build: { vmid: ['years', 'line0'] } } },
  });
}

// ====================================================================================================
// СБОРКА
// ====================================================================================================
const card = (v, side, extra = '') => { CUR = `${v.id}-${side}`; SNAPS[CUR] = []; GROUPS[CUR] = {}; return `<div class="card ${v.id} ${side}" data-card="${v.id}-${side}">${v[side]()}${extra}</div>`; };
const head = (t, cls = '', more = '') => `<!doctype html><html lang="ru" class="${cls}" style="zoom:${Z}"><head><meta charset="utf-8"><title>${t}</title><link rel="stylesheet" href="/v.css"><style>${paletteCSS()}</style>${more}`;
const printPage = (v, side, cls = '') => { const body = card(v, side); return `${head(`${v.name} ${side}`, cls)}<style>html,body{width:96mm;height:56mm;overflow:hidden;background:#fff}</style></head><body>${body}</body></html>`; };

// проверка в странице: горизонтальные границы и наложения по приближённой краске строк, кегли
function check({ S, W, ASC }) {
  const out = [];
  const cd = document.querySelector('.card'), inn = cd.querySelector('.in').getBoundingClientRect();
  const k = inn.width / W;
  const R = (q) => ({ l: (q.left - inn.left) / k, t: (q.top - inn.top) / k, r: (q.right - inn.left) / k, b: (q.bottom - inn.top) / k });
  const items = [];
  const w = document.createTreeWalker(cd.querySelector('.in'), NodeFilter.SHOW_TEXT);
  let minPt = 99, minTxt = '', contactMin = 99, maxPt = 0, maxTxt = '';
  for (let n; (n = w.nextNode());) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement, cs = getComputedStyle(el);
    const fsMM = parseFloat(cs.fontSize) * 25.4 / 96, pt = fsMM * 72 / 25.4;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const q0 of rg.getClientRects()) {
      const q = R(q0), base = q.t + ASC * fsMM;
      const tx = n.textContent, up = /[бйё]/.test(tx) ? 0.77 : /[А-ЯЁA-Z0-9dfhklti]/.test(tx) ? 0.74 : 0.56, dn = /[рудфзцщДЦЩqpgjy,;()]/.test(tx) ? 0.23 : 0.02;
      items.push({ q: { l: q.l, r: q.r, t: base - up * fsMM, b: base + dn * fsMM }, txt: tx.trim(), el: el.closest('.t') || el });
    }
    if (pt < minPt) { minPt = pt; minTxt = n.textContent.trim(); }
    if (pt > maxPt) { maxPt = pt; maxTxt = n.textContent.trim(); }
    if ((el.closest('.t') || el).dataset.role === 'контакт') contactMin = Math.min(contactMin, pt);
  }
  for (const it of items) {
    const q = it.q;
    if (q.l < S - 0.5 || q.r > W - S + 0.5) out.push(`за безопасным полем по горизонтали: «${it.txt}» (${q.l.toFixed(2)} — ${q.r.toFixed(2)})`);
  }
  const solid = [...cd.querySelectorAll('.logo,.qr')].map((e) => ({ q: R(e.getBoundingClientRect()), txt: e.dataset.role, el: e }));
  const all = items.concat(solid);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const pad = 0.4;
    if (a.q.l < b.q.r + pad && b.q.l < a.q.r + pad && a.q.t < b.q.b + pad && b.q.t < a.q.b + pad) out.push(`тесно или наложение: «${a.txt}» и «${b.txt}»`);
  }
  const r1 = (x) => Math.round(x * 10) / 10;
  return { bad: out, minPt: r1(minPt), minTxt, maxPt: r1(maxPt), maxTxt, contactMin: contactMin === 99 ? null : r1(contactMin) };
}

const types = { '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg' };
const LOGO_SRC = fs.readFileSync(path.join(SRC, 'assets', 'logo-white.svg'), 'utf8');
const QR_SRC = fs.readFileSync(path.join(SRC, 'assets', 'qr-blue.svg'), 'utf8');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let m = u.match(/^\/gen\/(logo|qr)-([0-9A-F]{6})\.svg$/);
  if (m) {   // логотип и QR нужного цвета (цветопроба или серый уровень краски)
    const svg = m[1] === 'logo' ? LOGO_SRC.replace(/rgb\(255,255,255\)/g, `#${m[2]}`) : QR_SRC.replace(/#102A83/g, `#${m[2]}`);
    r.writeHead(200, { 'content-type': 'image/svg+xml' }); return r.end(svg);
  }
  const f = path.join(SRC, u);
  const g = fs.existsSync(f) ? f : path.join(OUT, u);   // /mokap/... из output/vizitki
  if (!(g.startsWith(SRC) || g.startsWith(OUT)) || !fs.existsSync(g) || fs.statSync(g).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(g)] || 'application/octet-stream' });
  r.end(fs.readFileSync(g));
});

const probeDir = path.join(SRC, 'html', 'probe');
async function shoot(b, name, html, out, { w, h, pxmm, full, transparent, evalCheck, probes }) {
  const dir = path.join(SRC, 'html'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, name); fs.writeFileSync(f, html);
  const p = await b.newPage({ viewport: { width: Math.ceil(w * MM * Z), height: Math.ceil(h * MM * Z) }, deviceScaleFactor: pxmm / MM / Z });
  p.on('response', (r) => { if (r.status() >= 400) console.log('  404:', r.url()); });
  await p.goto(`http://localhost:${srv.address().port}/html/${name}`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(100);
  const rep = evalCheck ? await p.evaluate(check, { S, W, ASC }) : null;
  const clip = { x: 0, y: 0, width: w * MM * Z, height: h * MM * Z };
  const files = [];
  if (probes) {
    fs.mkdirSync(probeDir, { recursive: true });
    for (const id of probes) {
      await p.evaluate((id) => {
        let st = document.getElementById('probe-st');
        if (!st) { st = document.createElement('style'); st.id = 'probe-st'; document.head.appendChild(st); }
        st.textContent = `html,body,.card{background:transparent!important}.card .fill,.card .fill *,.in *{visibility:hidden!important}.card [data-id="${id}"],.card [data-id="${id}"] *{visibility:visible!important}`;
      }, id);
      const pf = path.join(probeDir, `${name.replace('.html', '')}__${id}.png`);
      await p.screenshot({ path: pf, clip, omitBackground: true });
      files.push(pf);
    }
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await p.screenshot(full ? { path: out, fullPage: true, omitBackground: !!transparent } : { path: out, clip, omitBackground: !!transparent });
  }
  await p.close();
  return probes ? files : rep;
}
const pyMeasure = (files) => {
  const raw = JSON.parse(cp.execFileSync('python3', [path.join(SRC, 'measure.py'), String(PXMM), String(B), ...files], { maxBuffer: 1 << 26 }).toString());
  const M = {};
  for (const [f, r] of Object.entries(raw)) M[path.basename(f, '.png')] = r;
  return M;
};

// замер всех блоков стороны: id → [x0, y0, x1, y1] по краске
async function measureBlocks(b, v, side) {
  const html = printPage(v, side);
  const key = `${v.id}-${side}`;
  const ids = [...html.matchAll(/data-id="([^"]+)"/g)].map((m) => m[1]);
  const files = await shoot(b, `${key}-probe.html`, html, null, { w: 96, h: 56, pxmm: PXMM, probes: ids });
  const M = pyMeasure(files), boxes = {};
  ids.forEach((id, i) => { const m = M[path.basename(files[i], '.png')]; if (m) boxes[id] = m.box.slice(); });
  return boxes;
}
const union = (bs) => bs.reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[2]), Math.max(a[3], q[3])]);

// подгонка по пикселям: привязки элементов, затем групп; производные размеры логотипов
const BOXES = {};
async function calibrate(b, final = false) {
  for (let pass = 0; pass < 10; pass++) {
    let worst = 0;
    for (const v of V) for (const side of ['blue', 'white']) {
      const key = `${v.id}-${side}`;
      card(v, side);
      const snaps = SNAPS[key], groups = GROUPS[key];
      const bx = await measureBlocks(b, v, side);
      BOXES[key] = JSON.parse(JSON.stringify(bx));
      const ref = (n) => bx[n] || (groups[n] ? union(groups[n].map((i) => bx[i])) : null);
      const shift = (id, ex, ey) => {
        const c = CORR[`${key}:${id}`] = CORR[`${key}:${id}`] || { dx: 0, dy: 0 };
        c.dx += ex; c.dy += ey; bx[id][0] += ex; bx[id][2] += ex; bx[id][1] += ey; bx[id][3] += ey;
        worst = Math.max(worst, Math.abs(ex), Math.abs(ey));
      };
      const errY = (s, q) => {
        if (s.t != null) return s.t - q[1];
        if (s.b != null) return s.b - q[3];
        if (s.below) return ref(s.below[0])[3] + s.below[1] - q[1];
        if (s.above) return ref(s.above[0])[1] - s.above[1] - q[3];
        if (s.bmid) return (BASE[`${key}:${s.bmid[0]}`] + BASE[`${key}:${s.bmid[1]}`]) / 2 - BASE[`${key}:${s.id}`];
        if (s.vmid) return (ref(s.vmid[0])[3] + ref(s.vmid[1])[1]) / 2 - (q[1] + q[3]) / 2;
        return 0;
      };
      const thr = (e) => (Math.abs(e) < 0.04 ? 0 : e);   // меньше 0,04 мм не двигаем: глифы встают по пикселям
      for (const { id, snap: s } of snaps) {
        const q = bx[id]; if (!q) continue;
        if (s.fitW) {                                          // кегль по ширине: набор ровно во всё поле
          const kk = s.fitW / (q[2] - q[0]);
          if (Math.abs(kk - 1) > 0.0015) {
            const c = CORR[`${key}:${id}`] = CORR[`${key}:${id}`] || { dx: 0, dy: 0 };
            c.k = (c.k || 1) * kk; worst = Math.max(worst, Math.abs(s.fitW - (q[2] - q[0])));
            const cx = (q[0] + q[2]) / 2, hw = s.fitW / 2; q[0] = cx - hw; q[2] = cx + hw;
          }
        }
        let ex = 0;
        if (s.l != null) ex = s.l - q[0]; else if (s.r != null) ex = s.r - q[2]; else if (s.cx != null) ex = s.cx - (q[0] + q[2]) / 2;
        const ey = errY({ ...s, id }, q);
        shift(id, thr(ex), s.bmid ? (Math.abs(ey) < 0.01 ? 0 : ey) : thr(ey));   // bmid считается по метрике, без шума пикселей
        if (Math.max(Math.abs(thr(ex)), Math.abs(thr(ey))) >= 0.06 && pass > 1) console.log(`    ${key}:${id} dx ${ex.toFixed(3)} dy ${ey.toFixed(3)}`);
      }
      for (const [g, s] of Object.entries((v.gsnap || {})[side] || {})) {
        const ey = thr(errY(s, ref(g)));
        for (const id of groups[g]) shift(id, 0, ey);
      }
      card(v, side);                                         // базовые линии с новыми поправками
      Object.assign(ADJ, (v.derive || {})[side] ? v.derive[side]() : {});
    }
    console.log(`  подгонка, проход ${pass + 1}: наибольший сдвиг ${worst.toFixed(3)} мм`);
    if (worst < 0.04 && pass > 0) break;
  }
}

// интервалы между блоками стороны по краске: для каждого блока — ближайший блок над ним в той же колонке
function intervals(v, side) {
  const key = `${v.id}-${side}`, bx = BOXES[key], groups = (card(v, side), GROUPS[key]);
  const inGroup = new Set(Object.values(groups).flat());
  const blocks = [];
  for (const [id, q] of Object.entries(bx)) if (!inGroup.has(id) && FLOW[`${key}:${id}`] !== false) blocks.push({ nm: NAMES[`${key}:${id}`] || id, q });
  for (const [g, ids] of Object.entries(groups)) blocks.push({ nm: GNAMES[g] || g, q: union(ids.map((i) => bx[i])), lines: ids.map((i) => bx[i]), ids });
  blocks.sort((a, b2) => a.q[1] - b2.q[1]);
  const ov = (a, c) => a.q[0] < c.q[2] - 0.1 && c.q[0] < a.q[2] - 0.1;
  const rows = [], inner = [];
  for (const bl of blocks) {
    const up = blocks.filter((a) => a !== bl && a.q[3] <= bl.q[1] + 0.05 && ov(a, bl));
    const near = up.filter((a) => {             // между a и bl в их общей колонке нет третьего блока
      const x0 = Math.max(a.q[0], bl.q[0]), x1 = Math.min(a.q[2], bl.q[2]);
      return !blocks.some((c) => c !== a && c !== bl && c.q[0] < x1 - 0.1 && x0 < c.q[2] - 0.1 && c.q[1] >= a.q[3] - 0.05 && c.q[3] <= bl.q[1] + 0.05);
    });
    if (near.length) near.forEach((a) => rows.push([a.nm, bl.nm, bl.q[1] - a.q[3]]));
    else rows.push(['рез сверху', bl.nm, bl.q[1]]);
    if (bl.lines) for (let i = 1; i < bl.lines.length; i++) inner.push([bl.nm, i, bl.lines[i][1] - bl.lines[i - 1][3], BASE[`${key}:${bl.ids[i]}`] - BASE[`${key}:${bl.ids[i - 1]}`]]);
  }
  for (const bl of blocks) if (!blocks.some((c) => c !== bl && c.q[1] >= bl.q[3] - 0.05 && ov(c, bl))) rows.push([bl.nm, 'рез снизу', H - bl.q[3]]);
  return { rows: rows.map(([a, c, d]) => ({ from: a, to: c, mm: +d.toFixed(2) })), inner: inner.map(([n, i, d, st]) => ({ block: n, after_line: i, mm: +d.toFixed(2), baseline_step: +st.toFixed(2) })) };
}

// ---------- лист и разметка ----------
const SIDE = { blue: 'Синяя сторона', white: 'Белая сторона' };
const mmTxt = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
const zoneInfo = (v) => { const z = v.zone, a = (z.x1 - z.x0) * (z.y1 - z.y0); return { area: a, pct: a / (W * H) * 100 }; };

function guideSVG(v, side, M) {
  const gw = W + 2 * B, gh = H + 2 * B, o = (x) => x + B;
  const g = side === 'blue' ? v.guides() : v.guidesW();
  const m = M[`${v.id}-${side}`], lg = M[`${v.id}-${side}-logo`];
  const red = '#E0218A', cyan = '#13A3C8';
  let s = `<path d="M0 0H${gw}V${gh}H0Z M${B} ${B}V${gh - B}H${gw - B}V${B}Z" fill="rgba(228,40,40,.16)" fill-rule="evenodd"/>
    <rect x="${B}" y="${B}" width="${W}" height="${H}" fill="none" stroke="#111" stroke-width=".15"/>
    <rect x="${o(S)}" y="${o(S)}" width="${W - 2 * S}" height="${H - 2 * S}" fill="none" stroke="#12A150" stroke-width=".2" stroke-dasharray=".9 .6"/>`;
  const num = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
  for (const x of g.x) s += `<line x1="${o(x)}" y1="${B}" x2="${o(x)}" y2="${B + H}" stroke="${cyan}" stroke-width=".1" stroke-dasharray=".5 .5"/><text x="${o(x)}" y="${B - .8}" font-size="1.35" font-weight="700" fill="#0B7894" text-anchor="middle" font-family="Inter Tight">${num(x)}</text>`;
  for (const y of g.y) s += `<line x1="${B}" y1="${o(y)}" x2="${B + W}" y2="${o(y)}" stroke="${cyan}" stroke-width=".1" stroke-dasharray=".5 .5"/><text x="${B - .5}" y="${o(y) + .45}" font-size="1.35" font-weight="700" fill="#0B7894" text-anchor="end" font-family="Inter Tight">${num(y)}</text>`;
  if (side === 'white') {
    const z = v.zone, zi = zoneInfo(v);
    s += `<rect x="${o(z.x0)}" y="${o(z.y0)}" width="${z.x1 - z.x0}" height="${z.y1 - z.y0}" fill="url(#hatch)" stroke="#F08C00" stroke-width=".2"/>
      <text x="${o((z.x0 + z.x1) / 2)}" y="${o(z.y0) + 2.3}" font-size="1.9" font-weight="760" fill="#B35F00" text-anchor="middle" font-family="Inter Tight" paint-order="stroke" stroke="#fff" stroke-width=".45">место под ручку ${mmTxt(zi.pct)} % стороны</text>`;
    for (const [t, bb] of v.rows) {
      const xx = o(z.x1) - 2.4;
      s += `<line x1="${xx}" y1="${o(t)}" x2="${xx}" y2="${o(bb)}" stroke="${red}" stroke-width=".18"/><line x1="${xx - .8}" y1="${o(t)}" x2="${xx + .8}" y2="${o(t)}" stroke="${red}" stroke-width=".18"/><line x1="${xx - .8}" y1="${o(bb)}" x2="${xx + .8}" y2="${o(bb)}" stroke="${red}" stroke-width=".18"/>
        <text x="${xx - 1.1}" y="${o((t + bb) / 2) + .6}" font-size="1.8" font-weight="700" fill="${red}" text-anchor="end" font-family="Inter Tight" paint-order="stroke" stroke="#fff" stroke-width=".45">${mmTxt(bb - t)}</text>`;
    }
  }
  if (m) {
    const T2 = (t, x, y, anchor) => `<text x="${x}" y="${y}" font-size="2" font-weight="800" fill="${red}" text-anchor="${anchor}" font-family="Inter Tight" paint-order="stroke" stroke="#fff" stroke-width=".55">${t}</text>`;
    const ln = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${red}" stroke-width=".25" marker-start="url(#ar)" marker-end="url(#ar)"/>`;
    const my = B + H * 0.62, mx = B + W * 0.62;
    s += ln(B, my, o(m.left), my) + T2(mmTxt(m.left), B + m.left / 2, my - 1, 'middle');
    s += ln(o(W - m.right), my, B + W, my) + T2(mmTxt(m.right), B + W - m.right / 2, my - 1, 'middle');
    s += ln(mx, B, mx, o(m.top)) + T2(mmTxt(m.top), mx + 1, B + m.top / 2 + .7, 'start');
    s += ln(mx, o(H - m.bottom), mx, B + H) + T2(mmTxt(m.bottom), mx + 1, B + H - m.bottom / 2 + .7, 'start');
  }
  if (lg) {
    const [x0, y0, x1, y1] = lg.box;
    s += `<rect x="${o(x0)}" y="${o(y0)}" width="${x1 - x0}" height="${y1 - y0}" fill="none" stroke="#7B2FF7" stroke-width=".25"/>`;
  }
  return `<svg class="guide" viewBox="0 0 ${gw} ${gh}"><defs><marker id="ar" viewBox="0 0 4 4" refX="2" refY="2" markerWidth="1.6" markerHeight="1.6" orient="auto"><path d="M0 2H4M2 0V4" stroke="#E0218A" stroke-width=".9"/></marker><pattern id="hatch-${v.id}" width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.2" height="1.2" fill="rgba(255,170,0,.08)"/><line x1="0" y1="0" x2="0" y2="1.2" stroke="rgba(240,140,0,.4)" stroke-width=".22"/></pattern></defs>${s.replace('url(#hatch)', `url(#hatch-${v.id})`)}</svg>`;
}

const trimmed = (v, side, over = '') => `<div style="position:relative;width:${W}mm;height:${H}mm;overflow:hidden;box-shadow:0 .3mm .8mm rgba(12,20,36,.16),0 3mm 6mm -3mm rgba(12,20,36,.22)"><div style="position:absolute;left:${-B}mm;top:${-B}mm">${card(v, side)}</div>${over}</div>`;

function marginTable(v, M, IV) {
  const row = (side) => {
    const m = M[`${v.id}-${side}`], lg = M[`${v.id}-${side}-logo`];
    const lgTxt = lg ? `слева ${mmTxt(lg.left)} · сверху ${mmTxt(lg.top)} · справа ${mmTxt(lg.right)} · снизу ${mmTxt(lg.bottom)}` : '—';
    return `<tr><td>${SIDE[side]}</td><td>${mmTxt(m.left)}</td><td>${mmTxt(m.top)}</td><td>${mmTxt(m.right)}</td><td>${mmTxt(m.bottom)}</td><td>${lgTxt}<br><span>${v.logoNote[side]}</span></td></tr>`;
  };
  const iv = (side) => {
    const r = IV[`${v.id}-${side}`];
    const list = r.rows.map((x) => `${x.from} → ${x.to} <b>${mmTxt(x.mm)}</b>`).join(' · ');
    const inner = r.inner.length ? `<br><span>просветы между строками по краске (шаг базовых): ${r.inner.map((x) => `${x.block} ${mmTxt(x.mm)} (${mmTxt(x.baseline_step)})`).join(' · ')}</span>` : '';
    return `<tr><td>${SIDE[side]}</td><td colspan="5">${list}${inner}</td></tr>`;
  };
  return `<table class="mt"><tr><th>поля по пикселям, мм от реза</th><th>слева</th><th>сверху</th><th>справа</th><th>снизу</th><th>логотип, мм от реза</th></tr>${row('blue')}${row('white')}
    <tr><th colspan="6">интервалы между блоками по краске, мм (блок над → блок под)</th></tr>${iv('blue')}${iv('white')}</table>`;
}

const PAPER = 'Бумага не выбрана, выбирает Миша из двух: матовый картон через «Индивидуальный тираж» (ручка не мажет) или стандартный мелованный глянец 300 г/м² (дешевле, но ручка может мазать, нужен пробник).';
function sheet(guides, M, IV) {
  const sec = V.map((v) => `<section><h2>${v.name}</h2><p class="d">${v.idea}</p><div class="pair">
    <figure>${guides ? card(v, 'blue', guideSVG(v, 'blue', M)) : trimmed(v, 'blue')}<figcaption>${SIDE.blue}</figcaption></figure>
    <figure>${guides ? card(v, 'white', guideSVG(v, 'white', M)) : trimmed(v, 'white')}<figcaption>${SIDE.white}: место под имя и телефон ${mmTxt(zoneInfo(v).pct)} % стороны</figcaption></figure></div>
    ${guides ? marginTable(v, M, IV) : ''}</section>`).join('');
  const title = guides ? 'Визитка · разметка и замеры' : 'Визитка · три варианта';
  const lead = guides
    ? 'Файл 96 × 56 мм: рез 90 × 50 (чёрная линия), вылет 3 мм (красная заливка), безопасное поле 5 мм со всех сторон (зелёный пунктир). Голубой пунктир — общие линии сетки. Красные стрелки и цифры — поля, замеренные по пикселям печатного рендера 350 dpi: от реза до первого пикселя краски (фон и волны до вылета не считаются). Фиолетовая рамка — габарит логотипа по пикселям. Оранжевая штриховка — место под имя и телефон, красным — высота строк. Интервалы — по краске, от низа блока до верха следующего в той же колонке.'
    : `Корпоративная, безличная. 90 × 50 мм, 4 + 4, тираж 1000, без ламинации. Цвета — цветопроба заданного CMYK (ISO Coated v2). Карточки в масштабе 1 : 1 при печати листа в 100 %. ${PAPER}`;
  const v1 = V[0];
  const hand = !guides ? `<section><h2>Пример заполнения</h2><p class="d">Так белая сторона выглядит, когда менеджер вписал имя и телефон ручкой. Почерк, имя и номер условные, в печать и в мокап не идут.</p>
    <figure>${trimmed(v1, 'white', `<div class="hand" style="left:15.5mm;top:29.2mm;font-size:7.6mm;transform:rotate(-1.2deg)">Алексей</div><div class="hand" style="left:22mm;top:36.4mm;font-size:7.2mm;transform:rotate(-.6deg)">+7 900 000-00-00</div>`)}<figcaption>Пример заполнения (В1, белая сторона)</figcaption></figure></section>` : '';
  const mock = !guides && fs.existsSync(path.join(OUT, 'mokap', 'mokap.jpg'))
    ? `<section><h2>Мокап</h2><p class="d">Рендер в Blender по печатным файлам (цветопроба CMYK): картон 0,45 мм, светлый камень, мягкий свет из окна. Сверху синие стороны, снизу белые, строки пустые. Картон в мокапе матовый только для примера. ${PAPER}</p><img src="/mokap/mokap.jpg" style="width:190mm;border-radius:1.2mm;box-shadow:0 2mm 6mm -2mm rgba(12,20,36,.3)"></section>` : '';
  const caveat = `<style>@font-face{font-family:'Caveat';font-weight:400 700;src:url(/mokap/Caveat-wght.ttf) format('truetype')}</style>`;
  return `${head(title, '', caveat)}<style>
  html,body{background:#E9ECF2}
  body{width:${guides ? 232 : 214}mm;padding:9mm 12mm 6mm}
  h1{font-size:15pt;letter-spacing:-.02em;margin:0 0 1.5mm;color:#0C1424}
  .l{font-size:7.4pt;color:#4F5A68;margin:0 0 6mm;max-width:205mm;line-height:1.38}
  section{margin-bottom:8mm}h2{font-size:10.5pt;color:#1B2A6B;margin:0 0 1mm;letter-spacing:-.01em}
  .d{font-size:7pt;color:#4F5A68;margin:0 0 3mm;line-height:1.32;max-width:200mm}
  .pair{display:flex;gap:10mm}figure{margin:0}figcaption{font-size:6.5pt;color:#4F5A68;margin-top:2mm;font-weight:560}
  .card{box-shadow:0 0 0 .1mm rgba(0,0,0,.08)}
  .mt{margin-top:3mm;border-collapse:collapse;font-size:6.4pt;color:#0C1424;max-width:206mm}
  .mt th,.mt td{padding:1mm 2.2mm;border-bottom:.2mm solid #CBD3E1;text-align:left;vertical-align:top;font-variant-numeric:tabular-nums;line-height:1.45}
  .mt th{font-weight:650;color:#4F5A68}.mt td span{color:#4F5A68}.mt b{color:#B0136B}
  </style></head><body><h1>${title}</h1><p class="l">${lead}</p>${sec}${hand}${mock}</body></html>`;
}

// ---------- запуск ----------
srv.listen(0, async () => {
  PROOF = Object.fromEntries(Object.keys(PAL).map((n, i, a) => [n, null]));
  const pr = JSON.parse(cp.execFileSync('python3', [path.join(SRC, 'sep.py'), 'proof', ICC, ...Object.values(PAL).map((v) => v.join(','))]).toString());
  Object.keys(PAL).forEach((n, i) => { PROOF[n] = pr[i]; });
  const b = await chromium.launch();
  try {
    MODE = 'rgb';
    await calibrate(b);
    fs.writeFileSync(path.join(SRC, 'calib.json'), JSON.stringify({ CORR, ADJ }, null, 1));
    const pdir = path.join(OUT, 'print'), mdir = path.join(SRC, 'html', 'measure'), sdir = path.join(SRC, 'html', 'plates');
    const measureFiles = [], problems = [], REP = {}, INK = {};
    for (const v of V) {
      const args = [];
      for (const [side, nm] of [['blue', '1-sinyaya'], ['white', '2-belaya']]) {
        MODE = 'rgb';
        const rep = await shoot(b, `${v.id}-${side}.html`, printPage(v, side), path.join(SRC, 'html', `${v.id}-${side}-rgb.png`), { w: 96, h: 56, pxmm: PXMM, evalCheck: true });
        REP[`${v.id}-${side}`] = rep;
        console.log(`  ${v.id} ${side}: кегли ${rep.minPt}–${rep.maxPt} pt (мин. «${rep.minTxt}», макс. «${rep.maxTxt}»), контакты от ${rep.contactMin ?? '—'} pt${rep.bad.length ? '' : ', границы и зазоры ок'}`);
        rep.bad.forEach((x) => { console.log('    !', x); problems.push(`${v.id} ${side}: ${x}`); });
        const mf = path.join(mdir, `${v.id}-${side}.png`), lf = path.join(mdir, `${v.id}-${side}-logo.png`);
        await shoot(b, `${v.id}-${side}-m.html`, printPage(v, side, 'measure'), mf, { w: 96, h: 56, pxmm: PXMM, transparent: true });
        await shoot(b, `${v.id}-${side}-ml.html`, printPage(v, side, 'measure-logo'), lf, { w: 96, h: 56, pxmm: PXMM, transparent: true });
        measureFiles.push(mf, lf);
        const plates = [];
        for (const pl of PLATES) {
          MODE = pl;
          const pf = path.join(sdir, `${v.id}-${side}-${pl}.png`);
          await shoot(b, `${v.id}-${side}-${pl}.html`, printPage(v, side), pf, { w: 96, h: 56, pxmm: PXMM });
          plates.push(pf);
        }
        MODE = 'rgb';
        args.push(path.join(pdir, `vizitka-${v.id}-${nm}.png`), ...plates);
      }
      fs.mkdirSync(pdir, { recursive: true });
      const st = JSON.parse(cp.execFileSync('python3', [path.join(SRC, 'sep.py'), 'combine', ICC, path.join(pdir, `vizitka-${v.id}.pdf`), '--size', '96x56', '--bleed', String(B), ...args], { maxBuffer: 1 << 24 }).toString());
      st.forEach((x) => {
        INK[path.basename(x.page, '.png')] = x;
        console.log(`  ${path.basename(x.page)}: сумма красок до ${x.tac_max} %, C до ${x.C.max} M до ${x.M.max} Y до ${x.Y.max} K до ${x.K.max}${x.tint_check > 2 ? ' ! формы не серые' : ''}`);
      });
    }
    const M = pyMeasure(measureFiles);
    const IV = {};
    for (const v of V) for (const side of ['blue', 'white']) IV[`${v.id}-${side}`] = intervals(v, side);
    const ZN = {};
    for (const v of V) ZN[v.id] = { name: v.name, zone_pct: +zoneInfo(v).pct.toFixed(1), zone_mm: v.zone, rows_mm: v.rows.map(([t, bb]) => +(bb - t).toFixed(2)) };
    const years = Object.fromEntries(V.map((v) => { const q = BOXES[`${v.id}-white`].yd; return [v.id, { pt: REP[`${v.id}-white`].maxPt, digits_ink_mm: +(q[3] - q[1]).toFixed(2) }]; }));
    fs.writeFileSync(path.join(SRC, 'zamery.json'), JSON.stringify({ pxmm: +PXMM.toFixed(4), safe_mm: S, palette_cmyk: PAL, proof_srgb: PROOF, margins_mm: M, intervals_mm: IV, write_zone: ZN, type: REP, years_20: years, ink: INK, logo_h_mm: ADJ }, null, 1));
    console.log('\n  поля по пикселям, мм от реза (слева / сверху / справа / снизу):');
    for (const [k2, r] of Object.entries(M)) console.log(`    ${k2.padEnd(14)} ${[r.left, r.top, r.right, r.bottom].map((x) => x.toFixed(2).padStart(6)).join('  ')}`);
    for (const v of V) console.log(`    ${v.id}: место под ручку ${zoneInfo(v).pct.toFixed(1)} % белой стороны, строки ${v.rows.map(([t, bb]) => (bb - t).toFixed(2)).join(' и ')} мм`);
    console.log('\n  интервалы между блоками, мм:');
    for (const [k2, r] of Object.entries(IV)) {
      console.log(`    ${k2}: ${r.rows.map((x) => `${x.from} → ${x.to} ${x.mm.toFixed(2)}`).join(' | ')}`);
      if (r.inner.length) console.log(`      просветы между строками по краске (шаг базовых): ${r.inner.map((x) => `${x.block} ${x.mm.toFixed(2)} (${x.baseline_step.toFixed(2)})`).join(' | ')}`);
    }
    await shoot(b, 'list.html', sheet(false, M, IV), path.join(OUT, 'list-variantov.png'), { w: 214, h: 100, pxmm: 12, full: true });
    await shoot(b, 'razmetka.html', sheet(true, M, IV), path.join(OUT, 'razmetka.png'), { w: 232, h: 100, pxmm: 12, full: true });
    if (problems.length) console.log(`\n  ЗАМЕЧАНИЙ: ${problems.length}`);
    console.log('ok');
  } finally { await b.close(); srv.close(); }
});
