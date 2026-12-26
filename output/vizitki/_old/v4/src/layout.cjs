// Визитка Аквасервиса, версия 4: печатное продолжение сайта aquaservice.pro.
// Здесь только раскладка: тексты, кегли, привязки к полям и между блоками. Сборка — build.cjs.
//
// Координаты в мм от левого верхнего угла реза. Рез 90 × 50, вылет 3, безопасное поле 4,5 мм.
// Привязки текста идут по краске (по измеренной рамке букв), кроме базовых линий: их ставим по метрикам шрифта.
const fs = require('fs'), path = require('path');

const W = 90, H = 50, B = 3, S = 4.5;
const L = S, R = W - S, T = S, BOT = H - S;      // линии безопасного поля: 4,5 / 85,5 / 4,5 / 45,5

// ---------- палитра, CMYK в процентах ----------
// Текст, логотип, линии и QR — векторные плашки с точными процентами. Растр (фон, свечение, рендер) — bg.py.
const PAL = {
  brand: [100, 90, 0, 10],   // фирменный синий: текст, линии, QR на белом (решение 25.12, одно на всю печать)
  white: [0, 0, 0, 0],       // выворотка на синем
  ok: [82, 10, 66, 18],      // зелёная точка статуса: --ok #0E8A6A через профиль, округлено
  sky: [35, 15, 0, 0],       // второстепенный текст на синем от 9 pt (--on-deep-2 сайта): две краски, без чёрной
};

// ---------- тексты: только из списка ТЗ ----------
const TX = {
  h1: ['Контроллер,', 'который сам', 'управляет бассейном'],          // H1 сайта
  over: 'Автоматика для бассейна',                                   // надзаголовок сайта (не используется)
  years: '20 лет в деле',                                            // на печати можно (Миша, 23.12)
  build: ['Монтируем оборудование, строим', 'и обслуживаем бассейны'], // правка отца 25.12
  online: 'на связи',
  ro: [['Вода', '28,1', '°C'], ['pH', '7,20', ''], ['Redox', '640', 'мВ']],   // показания как на сайте
  phone: '+7 905 017-00-01',
  site: 'aquaservice.pro',
  qr: 'https://aquaservice.pro',
  name: 'ИМЯ', tel: 'ТЕЛЕФОН', brand: 'Aquaservice',
};
const nb = (s) => s.replace(/ /g, '\u00A0');

// ---------- общие размеры ----------
// Знак на синем 10,2 мм (по ТЗ не меньше 8). Логотип берём из SVG без изменений, поэтому размер задают самые
// тонкие места белой выворотки (не тоньше 0,15 мм): волны 71 ед. из 4801 → 0,151 мм, SERVICE 80 ед. → 0,170 мм.
// На знаке 9 мм волны вышли бы 0,133 мм, а утолщать их значит менять логотип.
const LOGO_H = 10.2;
const LOGO_WAVE_SW = null;
const LOGO_K = 5101 / 4801;
const CTRL = { h: 41.0 };            // рендер по альфе: от кончика антенны до низа корпуса = высота поля 41 мм
CTRL.w = 27.02;                      // 1953 / 2963 × 41 (уточняется bg.py)
CTRL.x = R - CTRL.w; CTRL.y = T;
const COL_R = 54.5;                  // правый край левой колонки на синей стороне (до корпуса 4 мм)
const STATUS = { x: 60.4, cy: 7.35 };  // «● на связи» у антенны, над левым верхним углом щита: статус самого прибора
const PEN = { pitch: 7.5, line: 0.2, x0: L, x1: 67.0, y2: BOT, cap: 6.5, capLift: 1.25 };   // строки под ручку
const QR = { s: 15.0, x: R - 15.0, y: BOT - 15.0, quiet: 1.5 };

const GLOW_DARK = { cx: 76, cy: -2, rx: 58, ry: 36, a: 0.95, cmyk: [80, 45, 0, 0] };
const GLOW_LIGHT = { cx: 90, cy: -5, rx: 44, ry: 30, a: 0.92, cmyk: [7, 3, 0, 0] };
const CTRL_SHADOWS = [{ sigma: 2.6, dx: -1.6, dy: 2.2, a: 0.75 }, { sigma: 0.7, dx: -0.3, dy: 0.7, a: 0.6 }];

// ---------- элементы ----------
// text: { id, nm, lines[], pt, wt, ls, lh, col, tab, caps, x: {l|r: мм}, y: {t|b: мм по краске} | {base|cap: мм по метрике} }
// svg:  { id, nm, kind: logo|qr|wave|dot|rect, ... } — геометрия точная, рамка краски известна заранее
// M — измеренные рамки краски прошлого прохода (мм): { id: [x0, y0, x1, y1] }; на первом проходе оценки.
const est = (M, id, fb) => M[id] || fb;

function darkCommon(M, extra) {
  const els = [];
  // шапка: знак + Aquaservice, справа статус «на связи»
  els.push({ id: 'logo', nm: 'знак', kind: 'logo', col: 'white', x: L, y: T, h: LOGO_H, waveSW: LOGO_WAVE_SW });
  const lc = T + LOGO_H / 2;                                   // середина знака
  els.push({ id: 'brand', nm: 'Aquaservice', lines: [TX.brand], pt: 10.5, wt: 600, ls: -0.02, col: 'white',
    x: { l: L + LOGO_H * LOGO_K + 2.4 }, y: { mid: lc } });
  // статус прибора у антенны: точка, за ней «на связи» (середина строчных на одной линии с центром точки)
  const r = 0.62;
  els.push({ id: 'dot', nm: 'точка статуса', kind: 'dot', col: 'ok', cx: STATUS.x + r, cy: STATUS.cy, r });
  els.push({ id: 'online', nm: 'на связи', lines: [TX.online], pt: 6.5, wt: 500, ls: 0.01, col: 'white',
    x: { l: STATUS.x + 2 * r + 1.0 }, y: { midx: STATUS.cy } });
  // контакты внизу: сайт, под ним телефон на нижней линии поля
  els.push({ id: 'phone', nm: 'телефон', lines: [TX.phone], pt: 12, wt: 600, ls: -0.01, col: 'white', tab: true,
    x: { l: L }, y: { b: BOT } });
  const ph = est(M, 'phone', [L, BOT - 3.1, L + 33.6, BOT]);
  els.push({ id: 'site', nm: 'сайт', lines: [TX.site], pt: 9, wt: 500, ls: 0, col: 'sky',
    x: { l: L }, y: { b: ph[1] - 1.7 } });
  return els.concat(extra);
}

function sideADark(M) {
  // H1 посередине между шапкой и контактами: равные просветы по краске
  const top = T + LOGO_H, si = est(M, 'site', [L, 37.8, L + 22.5, 40.8]);
  const h = est(M, 'h1', [L, 0, L + 47, 14.5]);
  const hh = h[3] - h[1];
  const gap = (si[1] - top - hh) / 2;
  return darkCommon(M, [
    { id: 'h1', nm: 'заголовок', lines: TX.h1, pt: 14, wt: 600, ls: -0.03, lh: 1.02, col: 'white',
      x: { l: L }, y: { t: top + gap } },
  ]);
}

function sideBDark(M) {
  // карточка показаний посередине между шапкой и контактами (белая карточка — в растре, bg.py)
  const top = T + LOGO_H, si = est(M, 'site', [L, 37.8, L + 22.5, 40.8]);
  const card = { x: L, w: COL_R - L, h: 12.6, r: 2.8 };
  card.y = top + (si[1] - top - card.h) / 2;
  const pad = 3.4;
  // колонки по ширине показаний: равные просветы между ними, поля внутри карточки равные
  const wv = [0, 1, 2].map((i) => { const a = est(M, `val${i}`, null), b = est(M, `lab${i}`, null); return a ? Math.max(a[2] - a[0], b[2] - b[0]) : [11.4, 8.6, 12.5][i]; });
  const gapc = (card.w - 2 * pad - wv[0] - wv[1] - wv[2]) / 2;
  const xs = [card.x + pad, card.x + pad + wv[0] + gapc, card.x + pad + wv[0] + wv[1] + 2 * gapc];
  const els = [];
  TX.ro.forEach(([lab, val, unit], i) => {
    const x = xs[i];
    els.push({ id: `lab${i}`, nm: `подпись «${lab}»`, lines: [lab], pt: 6.5, wt: 500, ls: 0.01, col: 'brand',
      x: { l: x }, y: { cap: card.y + 2.9 } });
    els.push({ id: `val${i}`, nm: `показание ${val}`, lines: [val], pt: 15, wt: 300, ls: -0.035, col: 'brand', tab: true,
      x: { l: x }, y: { base: card.y + card.h - 2.9 }, unit: unit ? { txt: unit, pt: 6.5, wt: 500, gap: 0.6 } : null });
  });
  return { els: darkCommon(M, els), card };
}

function penRows(els) {
  const y1 = PEN.y2 - PEN.pitch;
  [[TX.name, y1, 'line1', 'capName'], [TX.tel, PEN.y2, 'line2', 'capTel']].forEach(([txt, y, lid, cid]) => {
    els.push({ id: lid, nm: `строка «${txt}»`, kind: 'rect', col: 'brand', x0: PEN.x0, x1: PEN.x1, y0: y - PEN.line, y1: y });
    els.push({ id: cid, nm: `подпись «${txt}»`, lines: [txt], pt: PEN.cap, wt: 500, ls: 0.14, col: 'brand',
      x: { l: L }, y: { base: y - PEN.line - PEN.capLift } });
  });
  els.push({ id: 'qr', nm: 'QR', kind: 'qr', col: 'brand', x: QR.x, y: QR.y, s: QR.s });
  return els;
}

function sideALight(M) {
  // надзаголовок с волной, как над H2 на сайте; под ним что делаем; внизу строки и QR
  const els = [];
  const yr = est(M, 'years', [L + 5.6, T, L + 21, T + 2.5]);
  els.push({ id: 'years', nm: '20 лет в деле', lines: [TX.years], pt: 7.5, wt: 500, ls: 0.01, col: 'brand',
    x: { l: L + 3.7 + 1.9 }, y: { t: T } });
  // волна по центру строчных букв надзаголовка
  const xh = 0.546 * 7.5 * 25.4 / 72;
  const base = est(M, 'years_base', T + 1.92);
  els.push({ id: 'wave', nm: 'волна', kind: 'wave', col: 'brand', x: L, cy: base - xh / 2, w: 3.7, sw: 0.26 });
  els.push({ id: 'build', nm: 'что делаем', lines: TX.build, pt: 13, wt: 600, ls: -0.03, lh: 1.1, col: 'brand',
    x: { l: L }, y: { t: yr[3] + 3.4 } });
  return penRows(els);
}

function sideBLight(M) {
  // крупная тонкая «20», как показания на сайте; справа «лет в деле» (по верху цифр) и что делаем (низ — по базовой «20»)
  const els = [];
  els.push({ id: 'n20', nm: '«20»', lines: ['20'], pt: 50, wt: 300, ls: -0.04, col: 'brand', tab: true,
    x: { l: L }, y: { t: T } });
  const n = est(M, 'n20', [L, T, L + 18.1, T + 13.2]);
  const base20 = est(M, 'n20_base', n[3]);
  const x = n[2] + 3.4;
  els.push({ id: 'yrs', nm: 'лет в деле', lines: ['лет в деле'], pt: 10.5, wt: 600, ls: -0.015, col: 'brand',
    x: { l: x }, y: { t: n[1] } });                              // верх строчных = верх цифр
  els.push({ id: 'build', nm: 'что делаем', lines: TX.build, pt: 10, wt: 400, ls: -0.005, col: 'brand', lhmm: 4.6,
    x: { l: x }, y: { base: base20 } });
  return penRows(els);
}

module.exports = { W, H, B, S, L, R, T, BOT, PAL, TX, nb, LOGO_H, LOGO_K, LOGO_WAVE_SW, CTRL, COL_R, STATUS, PEN, QR,
  GLOW_DARK, GLOW_LIGHT, CTRL_SHADOWS, sideADark, sideBDark, sideALight, sideBLight };
