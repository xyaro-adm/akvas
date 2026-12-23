// Версия 1 генератора (до 23.12, вечер): по ней собраны K1, K3 и архив K2 в ../k2-glubina/arhiv-v1/. Запускать из src/: node arhiv-v1/build-v1.cjs не нужно, текущий build.cjs собирает K1 и K3 так же.
// Ролл-апы PoolM 2027: все шесть текстовых вариантов маркетолога (output/bannery-vystavka/teksty.md) в трёх направлениях.
// 1А, 1Б, 1В — ролл-ап 1, контроллер; 2А, 2Б, 2В — ролл-ап 2, строительство и монтаж.
// Шапка (логотип, ярлык, заголовок, подзаголовок, призыв с QR) стоит на одной сетке во всех вариантах,
// поэтому любые 1Х и 2Х одного направления складываются в пару. Средняя зона у каждого варианта своя.
// node build.cjs [k1 k2 k3] [1a 1b 1v 2a 2b 2v]
//   → src/<k>-<v>.html, ../<папка направления>/<k>-<v>-*.png, лист-сравнение ../<папка>/<k>-list.png
// Расстановка: ролл-ап 2 слева, ролл-ап 1 справа, у стола с живым контроллером.
// Высота от пола при кассете 100 мм: y мм от верха видимого поля → h = 2100 − y.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const SRC = __dirname, OUT = path.resolve(__dirname, '..');

// ---------- фото: печатные файлы ассет-агента (output/bannery-vystavka/foto/README.md), подписи — teksty.md ----------
const FOTO = '../../foto/';
const CAP_BAZA = 'Общий платный бассейн на базе отдыха. Построили, смонтировали оборудование и Aquaservice';
const CAP_SPORT = 'Муниципальный бассейн. Большая ванна 25×16 м, 650 м³. Строили мы, управляет Aquaservice PRO';
const PHOTOS = {
  baza: { f: 'baza-otdyha-voda.jpg', px: [4532, 3504], cap: CAP_BAZA },
  shezlongi: { f: 'baza-otdyha-shezlongi.jpg', px: [4672, 3504], cap: CAP_BAZA },
  lestnica: { f: 'baza-otdyha-lestnica.jpg', px: [4091, 3069], cap: CAP_BAZA },
  sport: { f: 'sport-25m.jpg', px: [4672, 3504], cap: CAP_SPORT },
  sport2: { f: 'sport-25m-vtoroy-rakurs.jpg', px: [4672, 3504], cap: CAP_SPORT },
  plenka: { f: 'montazh-plenka.jpg', px: [5440, 3060], cap: 'Монтируем плёнку в чаше' },
  obvyazka: { f: 'tehpom-filtry.jpg', px: [3916, 4160], cap: 'Наша обвязка фильтров и теплообменника' },
  shchit: { f: 'shchit-front.jpg', px: [3504, 4672], cap: 'Щит собрали сами, внутри Aquaservice' },
};
const A = {
  logoBlue: '../../../logo/aquaservice_logo_blue.svg',
  logoWhite: '../../../../site/src/assets/img/logo-white.svg',
  qr: '../../../qr/qr-aquaservice-pro-blue.svg',
  box: 'assets/box-pro-cl-front.png', // 3718 × 4263, рендер PRO Cl без дверцы (render_box.cjs)
  macro: 'assets/box-pro-cl-macro.png', // 4504 × 7084, крупный план
  scrPool: 'assets/scr-pool.png', // экраны приложения с сайта (render_screens.cjs), на баннере с плашкой «Пример экрана»
  scrList: 'assets/scr-list.png',
  caustics: 'assets/caustics.png',
};

// ---------- тексты: teksty.md, разделы 3 и 4 ----------
// неразрывный пробел после коротких предлогов и союзов, чтобы они не висели в конце строки
// и не отрываем единицы от чисел и «PRO» от «Aquaservice»
const np = (s) => s.replace(/(^|[\s(«>])(в|к|с|и|а|на|не|до|для|по|от|из|у|о|за|без|при|под|над) /gi, '$1$2\u00A0')
  .replace(/(\d) (м³|м|мм|см|°C|А|мВ)(?=[\s,.;:<]|$)/g, '$1\u00A0$2').replace(/Aquaservice (PRO|Plus)/g, 'Aquaservice\u00A0$1');
const ARR = '<svg class="arr" viewBox="0 0 26 16" aria-hidden="true"><path d="M1.5 8h21M16 1.8 22.5 8 16 14.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CONTACT = '<span class="todo">[[телефон]]</span> · aquaservice.pro';
// hs — кегль заголовка в мм: длинные заголовки мельче, чтобы вся шапка стояла на одной сетке
const V = {
  '1a': {
    n: 1, name: '1А', title: 'Контроллер, который сам управляет бассейном',
    label: 'Автоматика для бассейна',
    head: 'Контроллер, который<br>сам управляет<br>бассейном', hs: 77,
    sub: 'Ставится в щит и ведёт насосы,<br>нагрев, долив и химию',
    points: ['Фильтрация и нагрев<br>по расписанию', 'Долив и химия<br>без ручных замеров', 'Насосы под защитой<br>от сухого хода', 'Бассейн в телефоне,<br>с модулем связи'],
    cta: 'Живой контроллер на стенде.<br>Попробуйте сами', cta3: 'Живой контроллер<br>на стенде.<br>Попробуйте сами', qrCap: 'Четыре версии и схема подключения',
  },
  '1b': {
    n: 1, name: '1Б', title: 'Устройте аварию',
    label: 'Контроллер для бассейна<br>Aquaservice',
    head: 'Устройте<br>аварию', hs: 120,
    sub: 'Перед вами живой контроллер.<br>Задайте условия сами',
    cards: [['Сухой ход', 'насос остановлен'], ['Вода на полу', 'включён дренаж'], ['Долив затянулся', 'авария'], ['Пропала связь', 'работает дальше']],
    cta: 'Подходите,<br>меню открыто', qrCap: 'Все версии и схема подключения',
  },
  '1v': {
    n: 1, name: '1В', title: 'Весь бассейн в одном контроллере',
    label: 'Контроллер Aquaservice',
    head: 'Весь бассейн<br>в одном<br>контроллере', hs: 84,
    sub: 'В PRO он заменяет четыре прибора<br>с разными меню',
    points: ['Одно меню на всё', 'Программа уже внутри', 'Привычные электроды<br>и насосы', 'Четыре версии<br>под бассейн'],
    cta: 'Пройдите меню<br>на живом контроллере', qrCap: 'Схема подключения на сайте',
  },
  '2a': {
    n: 2, name: '2А', title: 'Мы бассейнщики',
    label: 'Строительство и монтаж<br>бассейнов',
    head: 'Мы<br>бассейнщики', hs: 120,
    sub: 'Бассейны на фото построили мы,<br>от чаши до автоматики',
    points: ['Частные и муниципальные<br>бассейны', 'Чаша и монтаж<br>плёнки', 'Техпомещение:<br>фильтрация и нагрев', 'Обслуживание<br>после запуска'],
    cta: 'Свою автоматику<br>показываем рядом', arr: true, qrCap: 'Фото наших объектов',
  },
  '2b': {
    n: 2, name: '2Б', title: '20 лет строим бассейны',
    label: 'Аквасервис',
    head: '20 лет строим<br>бассейны', hs: 112,
    sub: 'Самый большой наш объект —<br>ванна 25×16 м на 650 м³',
    points: ['Монтаж плёнки<br>в чаше', 'Обвязка фильтров<br>и теплообменника', 'Щиты с нашим<br>контроллером', 'Обслуживаем<br>после сдачи'],
    cta: 'Покажем объекты<br>и свяжем с инженером', qrCap: 'Фото объектов и контакты',
  },
  '2v': {
    n: 2, name: '2В', title: 'Строим бассейны и присматриваем за ними',
    label: 'Строительство и монтаж<br>бассейнов',
    head: 'Строим бассейны<br>и присматриваем<br>за ними', hs: 84,
    sub: 'Свои объекты видим в телефоне<br>через наш контроллер',
    points: ['Частные и муниципальные<br>бассейны', 'Плёнка и обвязка<br>оборудования', 'Щит с нашим<br>контроллером', 'Обслуживание<br>после сдачи'],
    cta: 'Тот самый контроллер<br>стоит рядом, попробуйте', cta3: 'Тот самый контроллер<br>стоит рядом,<br>попробуйте', arr: true, qrCap: 'Наши объекты на сайте',
  },
};

// ---------- волна из логотипа (средняя из трёх, kit.py футболок) ----------
const WAVE_D = 'M 856.0,3474.0 C 1079.0,3385.0 1246.2,3386.1 1360.5,3473.5 C 1495.1,3576.4 1659.5,3579.4 1846.0,3479.5 C 2027.5,3382.3 2186.6,3396.8 2350.5,3489.5 C 2512.9,3581.4 2704.2,3577.9 2886.5,3490.5 C 3067.7,3403.6 3246.5,3410.1 3454.5,3497.0 C 3633.1,3571.6 3825.4,3569.2 4004.0,3493.0 C 4217.1,3402.1 4413.0,3383.0 4612.0,3476.0';
const SEG = (() => { const n = WAVE_D.match(/-?\d+\.?\d*/g).map(Number); const p = []; for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]); const s = []; let p0 = p[0]; for (let i = 1; i < p.length; i += 3) { s.push([p0, p[i], p[i + 1], p[i + 2]]); p0 = p[i + 2]; } return s; })();
// путь волны от x0 до x1 (мм), средняя линия y, amp — масштаб амплитуды, rep — сколько раз повторить мотив, ph — сдвиг мотива в долях
function wave(x0, x1, y, { amp = 1, rep = 1, close = null } = {}) {
  const sx0 = SEG[0][0][0], sx1 = SEG[SEG.length - 1][3][0], ym = (SEG[0][0][1] + SEG[SEG.length - 1][3][1]) / 2;
  const span = (x1 - x0) / rep, k = span / (sx1 - sx0);
  const f = (q, r) => [(x0 + r * span + (q[0] - sx0) * k).toFixed(2), (y + (q[1] - ym) * k * amp).toFixed(2)];
  let d = '';
  for (let r = 0; r < rep; r++) SEG.forEach(([a, b, c, e], j) => { if (!r && !j) d += `M${f(a, r)}`; d += ` C${f(b, r)} ${f(c, r)} ${f(e, r)}`; });
  if (close != null) d += ` L${x1},${close} L${x0},${close} Z`;
  return d;
}

// ---------- общие куски ----------
const LIM = 1210; // ниже этой линии (0,89 м от пола) только картинки и фон
let LOG = []; // разрешение фото на текущей странице
const html = (title, css) => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="common.css"><style>${css}</style></head><body>`;

function header(D, v) {
  // в узкой колонке призыва (QR с подписью справа) длинный призыв идёт в три строки и мельче
  const narrow = !D.qrCapBelow && v.cta3;
  const cta = np(narrow ? v.cta3 : v.cta) + (v.arr ? ARR : '');
  const capIn = !D.qrCapBelow;
  const label = D.oneLineLabel ? v.label.replace('<br>', ' ') : v.label;
  return `<img class="logo" src="${D.logo}" alt="AQUA SERVICE">
  <div class="label">${np(label)}</div>
  <h1 class="head" style="font-size:${v.hs}mm">${np(v.head)}</h1>
  <p class="sub">${np(v.sub)}</p>
  <div class="cta"><div class="cta-t"${narrow ? ' style="font-size:34mm"' : ''}><div>${cta}</div><div class="contact-in">${CONTACT}</div></div><div class="qr"><div class="qr-plate"><img src="${A.qr}" alt="QR aquaservice.pro"></div>${capIn ? `<div class="qr-cap">${np(v.qrCap)}</div>` : ''}</div></div>
  ${capIn ? '' : `<div class="qrc">${np(v.qrCap)}</div>`}`;
}

// фото: кадр задаётся object-position; в «Ватерлинии» фото у поля уходят в край
function ph(D, key, { x, y, w, h, pos = '50% 50%', cls = '', inner = '', r = null, bleed = true }) {
  if (D.bleed && bleed) { if (x <= 60) { w += x; x = 0; } if (x + w >= 790) w = 850 - x; }
  const P = PHOTOS[key];
  const k = Math.max(w / P.px[0], h / P.px[1]);
  LOG.push(`${key} ${Math.round(w)}×${Math.round(h)} мм ${Math.round(25.4 / k)} dpi`);
  const rad = r ?? (D.bleed ? 0 : w >= 300 ? D.r1 : D.r2);
  return `<div class="photo ${cls}" style="left:${x}mm;top:${y}mm;width:${w}mm;height:${h}mm;border-radius:${rad}mm"><img src="${FOTO + P.f}" style="object-position:${pos}" alt="">${inner}</div>`;
}
const cap = (x, y, w, t, st = '') => `<div class="cap abs" style="left:${x}mm;top:${y}mm;width:${w}mm;${st}">${np(t)}</div>`;
const pc = (t, st = '') => `<div class="pc" style="${st}">${np(t)}</div>`;
const POS = { plenka: '50% 50%', obvyazka: '50% 42%', sport: '45% 62%', sport2: '50% 60%', shchit: '50% 28%', baza: '30% 50%' };
// ряд из трёх фото с подписями
function row3(D, keys, y, h = 172) {
  if (D.bleed) {
    const W = 850 / 3;
    return keys.map((k, i) => ph(D, k, { x: i * (W + 0.3), y, w: W - 0.4, h: h + 40, pos: POS[k], bleed: false })).join('')
      + keys.map((k, i) => cap(i ? i * W + 14 : 60, y + h + 54, i ? 252 : 210, PHOTOS[k].cap)).join('');
  }
  const c = D.id === 'k2' ? 'text-align:center' : '';
  return keys.map((k, i) => ph(D, k, { x: 60 + i * 250, y, w: 230, h, pos: POS[k], cls: D.id === 'k2' ? 'ph2 fr' : '' })).join('')
    + keys.map((k, i) => cap(60 + i * 250, y + h + 14, 230, PHOTOS[k].cap, c)).join('');
}
const waveIcon = (color, sw = 3) => `<svg viewBox="0 0 40 22"><path d="${wave(2, 38, 7, { amp: 1.6 })}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/><path d="${wave(2, 38, 15, { amp: 1.6 })}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/></svg>`;
function points(D, v, x, y, { grid = false, gap = 24 } = {}) {
  const st = grid ? `display:grid;grid-template-columns:360mm 360mm;gap:${gap}mm 10mm` : `gap:${gap}mm`;
  return `<div class="pts imp" style="left:${x}mm;top:${y}mm;${st}">${v.points.map((p) => `<div class="pi">${waveIcon(D.pt)}<span>${np(p)}</span></div>`).join('')}</div>`;
}
const icon = () => `<img src="${A.logoWhite}" alt="">`;
const card = ([ev, re], style = '') => `<div class="nt imp"${style ? ` style="${style}"` : ''}><div class="nt-ic">${icon()}</div><div class="nt-t"><b>${ev}</b><br>${ARR}${re}</div></div>`;
const box = (src, x, y, w, st = '') => `<img class="box" src="${src}" style="left:${x}mm;top:${y}mm;width:${w}mm;${st}" alt="">`;
// экран приложения с сайта в рамке телефона; плашка «Пример экрана», как на сайте
const phone = (src, { x, y, w, rot = 0 }) => `<div class="phone" style="left:${x}mm;top:${y}mm;width:${w}mm;transform:rotate(${rot}deg)"><img src="${src}" alt=""><span class="tag">Пример экрана</span></div>`;
const bigArrow = (x, y, w) => `<svg class="abs numarr" style="left:${x}mm;top:${y}mm;width:${w}mm" viewBox="0 0 26 16"><path d="M1.5 8h21M16 1.8 22.5 8 16 14.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// четыре прибора, которые заменяет PRO: пульт фильтрации и нагрева, станция дозации, блок переливной ёмкости,
// блок аттракционов (сайт, блок «Было и стало»). Нарисованы условно, серым, без марок
function devices(D, x, y, w) {
  const [body, line, dark, mid] = D.dev;
  const shell = (ox, oy, inner) => `<g transform="translate(${ox} ${oy})"><rect x="3" y="3" width="94" height="109" rx="9" fill="${body}" stroke="${line}" stroke-width="1.6"/>${inner}</g>`;
  const btn = (cx, cy, r = 4.6) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${mid}" stroke="${line}" stroke-width="1.2"/>`;
  const d1 = `<rect x="15" y="17" width="70" height="28" rx="3" fill="${dark}"/>${[24, 41, 58, 75].map((cx) => btn(cx, 64)).join('')}${[30, 50, 70].map((cx) => `<rect x="${cx - 7}" y="84" width="14" height="5" rx="2.5" fill="${mid}"/>`).join('')}`;
  const d2 = `<rect x="15" y="17" width="40" height="17" rx="3" fill="${dark}"/>${btn(72, 25.5, 6)}${[30, 70].map((cx) => `<circle cx="${cx}" cy="72" r="16" fill="${mid}" stroke="${line}" stroke-width="1.4"/><path d="M${cx} 72 L${cx + 8} 63" stroke="${dark}" stroke-width="2.6" stroke-linecap="round"/>`).join('')}`;
  const d3 = `<rect x="15" y="17" width="18" height="80" rx="4" fill="${mid}" stroke="${line}" stroke-width="1.2"/>${[26, 46, 66].map((cy) => `<rect x="18.5" y="${cy}" width="11" height="14" rx="2" fill="${dark}"/>`).join('')}${[24, 48, 72].map((cy) => `<rect x="46" y="${cy}" width="38" height="14" rx="7" fill="${mid}" stroke="${line}" stroke-width="1.2"/><circle cx="${cy === 48 ? 77 : 53}" cy="${cy + 7}" r="5" fill="${dark}"/>`).join('')}`;
  const d4 = `${[22, 44, 66].map((cx) => `<rect x="${cx - 8}" y="18" width="16" height="34" rx="3" fill="${mid}" stroke="${line}" stroke-width="1.2"/><rect x="${cx - 5}" y="21" width="10" height="13" rx="2" fill="${dark}"/>`).join('')}<rect x="80" y="20" width="6" height="6" rx="3" fill="${dark}"/><rect x="15" y="66" width="70" height="30" rx="3" fill="${dark}"/>`;
  return `<svg class="abs" style="left:${x}mm;top:${y}mm;width:${w}mm" viewBox="0 0 220 250">${shell(0, 0, d1)}${shell(120, 0, d2)}${shell(0, 135, d3)}${shell(120, 135, d4)}</svg>`;
}

// стопка волн как на футболке «Волна»
function waveStack(y0, { n = 6, gap = 29, sw = 6.5, rep = 2, from = '#102A83', to = '#C3D8FF', amp = 1.25, x0 = -60, x1 = 910, id = 'wg' } = {}) {
  const lines = [];
  for (let i = 0; i < n; i++) lines.push(`<path d="${wave(x0, x1, y0 + i * gap, { amp, rep })}" fill="none" stroke="url(#${id})" stroke-width="${sw}" stroke-linecap="round"/>`);
  return `<svg class="abs" style="left:0;top:0;width:850mm;height:2000mm" viewBox="0 0 850 2000"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y0 + (n - 1) * gap}"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>${lines.join('')}</svg>`;
}

// =====================================================================
// Средняя зона: у каждого текстового варианта свой ход
// =====================================================================
const MID = {
  // 1А: что это и что делает. Пункты слева, справа крупный бокс, к нему телефон с экраном приложения
  '1a': (D, v) => {
    const y = D.y0;
    return `<div class="glow2" style="left:300mm;top:${y - 40}mm;width:640mm;height:700mm"></div>`
      + points(D, v, 60, y + 12, { gap: 26 })
      + box(A.box, 405, y - 14, 440)
      + phone(A.scrPool, { x: 318, y: y + 352, w: 228, rot: -5 });
  },
  // 1Б: аварии как уведомления в телефоне, бокс крупно
  '1b': (D, v) => {
    const y = D.y0;
    if (D.id === 'k2') {
      const pos = ['left:24mm;top:800mm', 'left:470mm;top:852mm', 'left:24mm;top:1076mm', 'left:470mm;top:1112mm'];
      return `<div class="glow2" style="left:110mm;top:780mm;width:630mm;height:660mm"></div>${box(A.box, 170, 800, 510)}`
        + v.cards.map((c, i) => card(c, `position:absolute;${pos[i]}`)).join('');
    }
    if (D.id === 'k3') return `<div class="notifs" style="top:${y + 8}mm">${v.cards.map((c) => card(c)).join('')}</div>`;
    return `<div class="glow2" style="left:250mm;top:700mm;width:760mm;height:820mm"></div>${box(A.box, 392, y - 13, 524)}<div class="notifs" style="top:${y + 5}mm">${v.cards.map((c) => card(c)).join('')}</div>`;
  },
  // 1В: «4 → 1», как на сайте. Пункты сеткой сверху, ниже счётчик: четыре серых прибора → один синий бокс
  '1v': (D, v) => {
    const y = D.y0;
    return points(D, v, 60, y + 12, { grid: true, gap: 22 })
      + `<div class="num n4" style="left:52mm;top:${y + 195}mm">4</div><div class="num n1" style="left:470mm;top:${y + 195}mm">1</div>`
      + bigArrow(300, y + 248, 120)
      + `<div class="glow2" style="left:330mm;top:${y + 300}mm;width:600mm;height:620mm"></div>`
      + devices(D, 62, y + 400, 300)
      + box(A.box, 440, y + 365, 380);
  },
  // 2А: портфолио. Пункты слева, главное фото справа, ряд из трёх фото
  '2a': (D, v) => {
    const y = D.y0;
    if (D.id === 'k2') {
      return ph(D, 'baza', { x: 60, y: 795, w: 730, h: 590, pos: '42% 40%', cls: 'ph2', inner: '<div class="fade"></div>' })
        + `<div class="pts imp" style="left:96mm;top:826mm;display:grid;grid-template-columns:330mm 330mm;gap:20mm 18mm">${v.points.map((p) => `<div class="pi">${waveIcon('#A9C2E0')}<span>${np(p)}</span></div>`).join('')}</div>`
        + cap(60, 1395, 730, CAP_BAZA, 'text-align:center')
        + row3(D, ['plenka', 'obvyazka', 'sport'], 1470, 165);
    }
    if (D.id === 'k3') {
      return ph(D, 'baza', { x: 432, y: y + 5, w: 418, h: 640, pos: '30% 50%', cls: 'sh', inner: pc(CAP_BAZA, 'text-align:right;left:40mm') })
        + row3(D, ['plenka', 'obvyazka', 'sport'], 1478)
        + points(D, v, 60, y + 37);
    }
    return points(D, v, 60, y + 27)
      + ph(D, 'baza', { x: 432, y: y + 5, w: 358, h: 590, pos: '30% 50%', cls: 'sh', inner: pc(CAP_BAZA) })
      + row3(D, ['plenka', 'obvyazka', 'sport'], 1410);
  },
  // 2Б: доказательство цифрой. Пункты сеткой сверху, ниже 25-метровая ванна и на ней 650 м³
  '2b': (D, v) => {
    const y = D.y0;
    const big = `<div class="big"><b>650<span>&thinsp;м³</span></b><small>ванна 25×16 м</small></div>`;
    return points(D, v, 60, y + 12, { grid: true, gap: 22 })
      + ph(D, 'sport2', { x: 60, y: y + 178, w: 730, h: 450, pos: '50% 62%', inner: `<div class="fadeTop"></div>${big}` })
      + cap(D.bleed ? 60 : 60, y + 640, 730, CAP_SPORT)
      + row3(D, ['plenka', 'obvyazka', 'shchit'], y + 725, D.bleed ? 140 : 165);
  },
  // 2В: строим и присматриваем. Пункты слева, фото справа, поверх — телефон со списком своих объектов
  '2v': (D, v) => {
    const y = D.y0;
    return points(D, v, 60, y + 12, { gap: 26 })
      + ph(D, 'lestnica', { x: 432, y: y + 5, w: 358, h: 800, pos: '64% 50%', cls: 'sh', inner: pc(CAP_BAZA, 'left:150mm') })
      + phone(A.scrList, { x: 200, y: y + 385, w: 240, rot: -4 });
  },
};

// =====================================================================
// Направления
// =====================================================================
const BASE_MOD = `
  .glow2 { position:absolute; border-radius:50%; }
  .num { position:absolute; font-size: 215mm; line-height:.8; font-weight: 300; letter-spacing:-.05em; }
`;
const DIRS = {
  // К1 «Витрина»: светлый фон и одно мягкое свечение, как на сайте. Всё по левому краю, визуал справа.
  // Внизу стопка волн, как на футболке «Волна»: на паре волны идут на одной высоте.
  k1: {
    id: 'k1', dir: 'k1-vitrina', name: 'Витрина', logo: A.logoBlue, y0: 785, r1: 24, r2: 14, pt: '#102A83',
    dev: ['#E6E9EE', '#A9B1BC', '#8E98A5', '#CDD2D9'],
    bg: () => `<div class="abs" style="inset:0;overflow:hidden">${waveStack(1772)}</div>`,
    css: BASE_MOD + `
  .bg { background: linear-gradient(180deg, #F7F9FE 0%, #EDF2FB 100%); }
  .glow2 { background: radial-gradient(closest-side, rgba(41,121,255,.24), rgba(41,121,255,.09) 55%, rgba(41,121,255,0)); }
  .label { color: var(--brand); } .head { color: var(--ink-900); } .sub { color: var(--ink-600); }
  .cta-t { color: var(--brand); } .contact-in { color: var(--ink-900); }
  .qr-plate { box-shadow: 0 1mm 2mm rgba(12,20,36,.06), 0 10mm 26mm -10mm rgba(16,42,131,.25); }
  .qr-cap { color: var(--ink-600); }
  .nt { width: 352mm; background: rgba(255,255,255,.97); box-shadow: inset 0 0 0 .6mm rgba(16,42,131,.06), 0 1mm 2mm rgba(12,20,36,.05), 0 22mm 40mm -20mm rgba(16,42,131,.32); }
  .nt-ic { background: var(--brand); } .nt-t .arr { color: var(--water-600); }
  .pi { color: var(--ink-900); } .cap { color: var(--ink-600); }
  .num.n4 { color: #A3ACB9; } .num.n1 { color: var(--brand); } .numarr { color: var(--water-600); }
  .big b, .big small { color:#fff; }
  `,
  },
  // К2 «Глубина»: тёмно-синий с каустикой, шапка по центральной оси, как вид в воду сверху.
  k2: {
    id: 'k2', dir: 'k2-glubina', name: 'Глубина', logo: A.logoWhite, y0: 800, r1: 10, r2: 6, pt: '#A9C2E0',
    oneLineLabel: true, qrCapBelow: true,
    dev: ['#2A4284', '#6F86BF', '#A9C2E0', '#3D5699'],
    bg: () => '<div class="caus"></div>',
    css: BASE_MOD + `
  .bg { background: radial-gradient(90% 50% at 50% 56%, rgba(41,121,255,.5) 0%, rgba(41,121,255,0) 70%), linear-gradient(180deg, #11308F 0%, #0A1C57 62%, #081A4F 100%); }
  .caus { position:absolute; inset:0; background: url(${A.caustics}) center/100% 100%; mix-blend-mode: screen; opacity:.22;
    -webkit-mask: linear-gradient(180deg, rgba(0,0,0,.5) 0%, rgba(0,0,0,.12) 30%, rgba(0,0,0,.55) 55%, #000 100%); }
  .glow2 { background: radial-gradient(closest-side, rgba(130,175,255,.42), rgba(130,175,255,0)); }
  .logo { left: 368mm; top: 66mm; height: 108mm; }
  .label { left: 60mm; width: 730mm; top: 196mm; height: auto; display:block; text-align:center; color: var(--on-deep-2); font-size: 32mm; line-height:1.1; }
  .head { top: 252mm; text-align:center; color:#fff; }
  .sub { top: 502mm; text-align:center; color: rgba(255,255,255,.84); }
  .cta { top: 600mm; justify-content:center; gap: 26mm; }
  .cta-t { flex: none; color:#fff; font-size: 37mm; }
  .contact-in { color: var(--on-deep-2); font-weight: 520; }
  .qr { order: -1; }
  .qrc { position:absolute; top: 758mm; left: 0; width: 850mm; text-align:center; font-size: 16mm; color: var(--on-deep-2); }
  .nt { background:#fff; box-shadow: 0 30mm 50mm -24mm rgba(0,0,0,.55); padding: 0 22mm 0 14mm; }
  .nt-ic { background: var(--brand); position: relative; }
  .nt-ic::after { content:''; position:absolute; right:-3mm; top:-3mm; width:13mm; height:13mm; border-radius:50%; background: var(--signal); box-shadow: 0 0 0 2.4mm #fff; }
  .nt-t { color: var(--ink-900); font-size: 25mm; } .nt-t .arr { color: var(--water-600); }
  .ph2 { box-shadow: 0 34mm 60mm -30mm rgba(0,0,0,.6); }
  .ph2.fr { box-shadow: 0 0 0 1.6mm rgba(255,255,255,.85), 0 30mm 50mm -30mm rgba(0,0,0,.6); }
  .photo { box-shadow: 0 34mm 60mm -30mm rgba(0,0,0,.6); }
  .ph2 .fade { position:absolute; inset:0; background: linear-gradient(180deg, rgba(10,28,87,.92) 0%, rgba(10,28,87,.55) 34%, rgba(10,28,87,0) 56%); }
  .pi { color:#fff; } .cap { color: var(--on-deep-2); }
  .num.n4 { color: rgba(169,194,224,.5); } .num.n1 { color: #fff; } .numarr { color: var(--water-400); }
  .big b, .big small { color:#fff; }
  `,
  },
  // К3 «Ватерлиния»: верх — синяя плашка, её край — волна из логотипа на одной высоте на обоих ролл-апах,
  // рядом они читаются как одна линия воды. Ниже белое поле, фото у поля уходят в край.
  k3: {
    id: 'k3', dir: 'k3-vaterliniya', name: 'Ватерлиния', logo: A.logoWhite, y0: 822, bleed: true, pt: '#102A83',
    dev: ['#E6E9EE', '#A9B1BC', '#8E98A5', '#CDD2D9'],
    over: () => {
      const WL = 598;
      // svg на весь печатный холст (−10…2150 мм от верха видимого поля), чтобы под планкой и в кассете не было белой полосы
      return `<svg class="abs" style="left:0;top:-10mm;width:850mm;height:2160mm" viewBox="0 -10 850 2160"><defs><linearGradient id="bd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#11308F"/><stop offset="1" stop-color="#0C2069"/></linearGradient></defs>
      <path d="${wave(-150, 1000, WL, { amp: 1.3, rep: 1 })} L1000,-20 L-150,-20 Z" fill="url(#bd)"/>
      <path d="${wave(-150, 1000, WL + 24, { amp: 1.3, rep: 1 })}" fill="none" stroke="#5B8CFA" stroke-width="6" stroke-linecap="round" opacity=".6"/>
      <path d="${wave(-150, 1000, 1905, { amp: 1.3, rep: 1 })} L1000,2160 L-150,2160 Z" fill="#0C2069"/>
      <path d="${wave(-150, 1000, 1881, { amp: 1.3, rep: 1 })}" fill="none" stroke="#5B8CFA" stroke-width="6" stroke-linecap="round" opacity=".6"/></svg>`;
    },
    under: (v) => (v.name === '1Б' ? box(A.macro, 430, 690, 820) : ''),
    css: BASE_MOD + `
  .bg { background: #fff; }
  .glow2 { display:none; }
  .label { color: var(--on-deep-2); }
  .head { color:#fff; top: 238mm; }
  .sub { color: rgba(255,255,255,.86); top: 486mm; }
  .cta { top: 656mm; }
  .cta-t { color: var(--brand); } .contact-in { color: var(--ink-900); }
  .qr-plate { box-shadow: inset 0 0 0 .8mm rgba(16,42,131,.16); }
  .qr-cap { color: var(--ink-600); }
  .notifs { gap: 10mm; }
  .nt { height: 88mm; width: 364mm; background:#fff; box-shadow: inset 0 0 0 1.2mm var(--brand), 0 24mm 40mm -24mm rgba(16,42,131,.45); border-radius: 18mm; }
  .nt-ic { background: var(--brand); } .nt-t .arr { color: var(--water-600); }
  .pi { color: var(--ink-900); } .cap { color: var(--ink-600); }
  .num.n4 { color: #A3ACB9; } .num.n1 { color: var(--brand); } .numarr { color: var(--water-600); }
  .big b, .big small { color:#fff; }
  `,
  },
};

function build(D, key) {
  const v = V[key];
  LOG = [];
  const mid = MID[key](D, v);
  const body = (D.under ? D.under(v) : '') + mid + (D.over ? D.over(v) : '') + header(D, v);
  const doc = html(`${D.name} · ${v.name}`, D.css) + `<div class="page ${D.id}"><div class="bg"></div>${D.bg ? D.bg(v) : ''}<div class="vis">${body}</div></div>`
    + `<script>/* проверка: важное (.imp, шапка) не ниже ${LIM} мм видимого поля */
    window.__check = () => { const mm = 96 / 25.4, vis = document.querySelector('.vis').getBoundingClientRect().top; const bad = [];
      document.querySelectorAll('.imp, .nt').forEach((e) => { const b = (e.getBoundingClientRect().bottom - vis) / mm; if (b > ${LIM} + 1) bad.push(e.className + ' ' + Math.round(b)); });
      return bad; };</script></body></html>`;
  return { v, doc, dpi: LOG.slice() };
}

// ---------- рендер ----------
const PX_MM = 96 / 25.4;
const SCALE = 1.4; // пикселей на мм в PNG для экрана: 850 × 2000 мм → 1190 × 2800
async function shoot(browser, htmlFile, pngFile) {
  const p = await browser.newPage({ viewport: { width: Math.ceil(850 * PX_MM), height: Math.ceil(2160 * PX_MM) }, deviceScaleFactor: SCALE / PX_MM });
  await p.goto('file://' + htmlFile);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForLoadState('networkidle');
  await p.waitForTimeout(150);
  const bad = await p.evaluate(() => window.__check());
  await p.screenshot({ path: pngFile, clip: { x: 0, y: 10 * PX_MM, width: 850 * PX_MM, height: 2000 * PX_MM } });
  await p.close();
  return bad;
}
const SLUG = { 1: 'kontroller', 2: 'stroitelstvo' };
const ORDER = ['2a', '2b', '2v', '1a', '1b', '1v'];

// лист-сравнение: шесть ролл-апов направления рядом в одном масштабе
async function sheet(browser, D) {
  const dir = path.join(OUT, D.dir);
  const W = 420, G = 34, GG = 110;
  const cell = (k) => `<figure><figcaption><b>${V[k].name}</b> ${V[k].title}</figcaption><img src="${D.id}-${k}-${SLUG[V[k].n]}.png"></figure>`;
  const doc = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="../src/common.css"><style>
    body{width:max-content;height:auto;margin:0;background:#E9EDF3;font-family:'Inter Tight'}
    .wrap{padding:56px 60px 60px;display:flex;gap:${GG}px}
    .grp h2{margin:0 0 26px;font-size:30px;font-weight:640;letter-spacing:-.02em;color:#0C1424}
    .grp h2 span{font-weight:440;color:#4F5A68}
    .row{display:flex;gap:${G}px}
    figure{margin:0;width:${W}px}
    figcaption{height:58px;font-size:19px;line-height:1.25;color:#4F5A68}
    figcaption b{color:#102A83;font-weight:650}
    img{display:block;width:${W}px;height:${Math.round(W * 2000 / 850)}px;box-shadow:0 18px 40px -22px rgba(8,26,79,.45)}
    .top{padding:46px 60px 0;white-space:nowrap;font-size:38px;font-weight:640;letter-spacing:-.03em;color:#102A83}
    .top span{font-size:22px;font-weight:460;color:#4F5A68;letter-spacing:0;margin-left:18px}
  </style></head><body><div class="top">${D.id.toUpperCase()} «${D.name}» <span>ролл-апы 850 × 2000 мм в одном масштабе. Слева на стенде ролл-ап 2, справа ролл-ап 1 у стола с контроллером</span></div>
  <div class="wrap"><div class="grp"><h2>Ролл-ап 2 <span>· строительство и монтаж, стоит слева</span></h2><div class="row">${ORDER.slice(0, 3).map(cell).join('')}</div></div>
  <div class="grp"><h2>Ролл-ап 1 <span>· контроллер, стоит справа</span></h2><div class="row">${ORDER.slice(3).map(cell).join('')}</div></div></div></body></html>`;
  const f = path.join(dir, '_list.html');
  fs.writeFileSync(f, doc);
  const p = await browser.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1 });
  await p.goto('file://' + f);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForLoadState('networkidle');
  await p.screenshot({ path: path.join(dir, `${D.id}-list.png`), fullPage: true });
  await p.close();
  fs.unlinkSync(f);
}

(async () => {
  const args = process.argv.slice(2);
  const dirs = Object.values(DIRS).filter((D) => !args.some((a) => DIRS[a]) || args.includes(D.id));
  const keys = ORDER.filter((k) => !args.some((a) => V[a]) || args.includes(k));
  const b = await chromium.launch();
  for (const D of dirs) {
    const dir = path.join(OUT, D.dir);
    fs.mkdirSync(dir, { recursive: true });
    for (const k of keys) {
      const { v, doc, dpi } = build(D, k);
      const f = path.join(SRC, `${D.id}-${k}.html`);
      fs.writeFileSync(f, doc);
      const bad = await shoot(b, f, path.join(dir, `${D.id}-${k}-${SLUG[v.n]}.png`));
      console.log(`ok ${D.id} ${v.name}${bad.length ? ' | НИЖЕ 0,9 м: ' + bad.join(', ') : ''}${dpi.length ? ' | ' + dpi.join('; ') : ''}`);
    }
    if (keys.length === ORDER.length) await sheet(b, D);
  }
  await b.close();
})();
