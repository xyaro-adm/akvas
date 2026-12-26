/* Календарь Аквасервиса 2027 «Трио Стандарт (М)», концепция отца (25.12.2026).
   Круг 2 (25.12.2026, вечер): вектор снят, «Прыжок» переснят, в полосе 1 новый корпус.
   Круг 3 (25.12.2026, ночь): B и C сняты; «Прыжок» после ручной ретуши + «Смех»; контраст ≥ 3:1; полосы — серия
   с общими осями и волной логотипа; одна семья синих в охвате CMYK; почта снята.
   Шапка: картинка задаёт настроение, логотип крупнее в верхнем углу, «2027» мельче, столбик текста отца,
   мелко «Техника под контролем» (у «Прыжка» на линии воды). Полосы: 1 автоматизация + блок, 2 монтаж и стройка, 3 контакты.
   Все координаты в мм. Шапка: файл 301×214 (рез 297×210 + вылеты 2 мм). Полоса: файл 301×62. */

// ---------- Файлы ----------
const CFG = {
  // кадры шапки 1–2: 3520×2336 (Seedream 5.5, 4K), JPEG q95 в src/foto/, вёрстка берёт *-retush.jpg; 3–4: фото заказчика, PNG; подменить папку: ?photos=/путь/
  photoDir: 'foto/',
  gridDir: '../../src/assets/setki/',                      // сетки типографии (синяя, голубая с серебром)
  logo: '../../../logo/aquaservice_logo_blue.svg',         // векторный логотип, белый получаем фильтром
  logoAspect: 5101 / 4801,
  qr: '../../../qr/variants/qr-01-tochki.svg',             // QR «точки» на https://aquaservice.pro, 29 модулей + поле 4 модуля в самом SVG
  qrSquare: '../../../qr/qr-aquaservice-pro-blue.svg',      // запасной: квадратные модули (если точки не читаются)
  // ЗАМЕНЯЕМЫЙ СЛОЙ: щиты в новом корпусе IP40 (белый ABS, дымчатая дверца), копии из output/korpus-3d/print/
  // от 25.12.2026. Обновились рендеры — скопировать поверх этих двух файлов с теми же именами.
  blok18: 'assets/blok-18-plus.png',                        // 18 модулей, 236 × 396 мм
  blok24: 'assets/blok-24-pro.png',                         // 24 модуля, 361 × 287 мм
  blokIsPlaceholder: false,                                 // true → на превью подпись «рендер блока заменим»
  // полоса 2: монтаж плёнки, рабочий у стенки чаши (фото отца, output/foto-v3/montazh-plenka.jpg).
  // Файл assets/polosa2-montazh.jpg — уже кадрированный и с убранной «голубизной» (src/assets/prep-polosa2.py):
  // кадр 2162×1197 px исходника = 112×62 мм полосы, рабочий ростом 30 мм. Запасной кадр: foto-v3/tehpom-nasosy.jpg.
  photo2: 'assets/polosa2-montazh.jpg',
};

// ---------- Тексты отца (дословно, правим только типографику) ----------
const NB = '\u00A0';
const T = {
  col: ['Дарите настроение', 'Делитесь эмоциями', 'Наслаждайтесь\u2026'],
  tag: 'Техника под контролем',
  year: '2027',
  s1: { h: ['Системы управления и автоматизации'], sub: `От частных бассейнов до${NB}аквапарков` },
  // перенос строк — типографика: длинная строка «…строительство» по ширине равна строке полосы 1
  s2: { h: ['Монтаж оборудования, строительство', `и${NB}обслуживание бассейнов`] },
  phone: `+7${NB}905${NB}017-00-01`,
  site: 'aquaservice.pro',
  // почта intservis@mail.ru снята: не подтверждена
};

// ---------- Цвета ----------
// Одна семья синих от шапки сетки типографии к фирменному. Все в охвате ISO Coated v2 300 % (ΔE пробы ≤ 3,6):
//   grid  #265C8A  шапка сетки (дана типографией)   C87 M51 Y11 K27
//   top   #1D4C7C  верх полос (ΔE к сетке 7)          C94 M61 Y9 K34
//   deep  #13365F  низ полос                          C100 M71 Y11 K52
//   year  #1B3A80  «2027» на шапке: фирменный для печати. Сам #102A83 в пробе уходит в лиловый (#363585, ΔE 9)
const C = { navy: '#102A83', grid: '#265C8A', top: '#1D4C7C', deep: '#13365F', year: '#1B3A80' };

// ---------- Варианты шапки ----------
// photo: x/y — сдвиг кропа в % (0 — левый/верхний край кадра), z — увеличение (1 = кадр по высоте листа, ~277 dpi).
// tone: мягкие тонировки поверх фото (multiply), чтобы белый текст читался, но без плашек.
// col: левый верх столбика (x, y), кегль, цвет. tag: отступ после столбика, кегль, цвет.
const NAVY_TONE = (w, h, x, y, a) =>
  `radial-gradient(${w}mm ${h}mm at ${x}mm ${y}mm, rgba(8,26,79,${a}) 0%, rgba(8,26,79,${(a * 0.7).toFixed(2)}) 50%, rgba(8,26,79,${(a * 0.2).toFixed(2)}) 80%, rgba(8,26,79,0) 100%)`;
// Тонировка неба под столбиком: левая часть неба глубже (как от поляризационного фильтра), без плашки.
// Слой — div с multiply; mask гасит его по вертикали (изгородь, бортик и вода не темнеют) и справа (дети не темнеют).
const SKY = (a, x1, yFade0, yFade1) => ({
  bg: `linear-gradient(90deg, rgba(8,26,79,${a}) 0%, rgba(8,26,79,${(a * 0.82).toFixed(2)}) ${Math.round(x1 * 0.45)}mm, rgba(8,26,79,${(a * 0.35).toFixed(2)}) ${Math.round(x1 * 0.78)}mm, rgba(8,26,79,0) ${x1}mm)`,
  mask: `linear-gradient(180deg, #000 0mm, #000 ${yFade0}mm, transparent ${yFade1}mm)`,
});
// Вода под строкой на линии воды: вытянутый по горизонтали мягкий multiply, как полоса глубокой воды
const WATER = (cx, cy, a) => ({ bg: `radial-gradient(52mm 6.5mm at ${cx}mm ${cy}mm, rgba(8,40,70,${a}) 0%, rgba(8,40,70,${(a * 0.6).toFixed(2)}) 55%, rgba(8,40,70,0) 100%)` });
// Глубокая вода: тот же мягкий multiply, но цвет ближе к бирюзово-синему воды, чтобы тень не уводила рябь в фиолет
const DEEP_TONE = (w, h, x, y, a) =>
  `radial-gradient(${w}mm ${h}mm at ${x}mm ${y}mm, rgba(6,44,84,${a}) 0%, rgba(6,44,84,${(a * 0.72).toFixed(2)}) 45%, rgba(6,44,84,${(a * 0.25).toFixed(2)}) 78%, rgba(6,44,84,0) 100%)`;
const VARIANTS = {
  1: {
    key: 'pryzhok-a', title: 'Прыжок', note: 'заголовок, логотип, подзаголовок стопкой слева',
    kind: 'photo', photo: 'pryzhok-a-voda.jpg', x: 30, y: 0, z: 1,
    tone: [NAVY_TONE(150, 125, 0, 20, 0.5), SKY(0.54, 150, 112, 138), NAVY_TONE(95, 42, 62, 80, 0.32)],   // WATER снята: подзаголовка на воде больше нет
    year: { x: 287, y: 14, size: 12.5, color: C.year, align: 'right' },
    // 26.12, Миша: заголовок → логотип → «Техника под контролем» стопкой, просветы одинаковые (было: логотип сверху,
    // подзаголовок на воде под дальним бортиком)
    stack: { x: 14, y: 11.88, size: 11.5, logoH: 30, gap: 7.5, dLogo: -0.39, tagSize: 3.3, color: '#fff' },
    grid: 'sinyaya', theme: 'deep',
  },
  2: {
    key: 'smeh', title: 'Смех', note: 'логотип сверху, заголовок и подзаголовок снизу',
    kind: 'photo', photo: 'smeh-04-voda.jpg', x: 50, y: 0, z: 1,
    tone: [
      'linear-gradient(90deg, rgba(6,40,60,.55) 0%, rgba(6,40,60,.4) 30%, rgba(6,40,60,0) 52%)',
      NAVY_TONE(42, 22, 272, 19, 0.55),    // под «2027»: прядь волос за цифрами (критик 25.12: было 0,4, под «2» 2,3:1)
      // 26.12, ночь: текст внизу слева. Без этой тонировки худшая точка 2,34:1 (боке справа у «Наслаждайтесь…», 92 мм).
      // Мягкая угловая глубина воды от низа (центр 60 мм), маска гасит её к 136 мм: плечо девочки (с 139 мм) не темнеет
      { bg: NAVY_TONE(150, 95, 60, 208.8, 0.45), mask: 'linear-gradient(90deg, #000 0mm, #000 114mm, transparent 136mm)' },
    ],
    year: { x: 287, y: 14, size: 12.5, color: '#fff', align: 'right' },
    // 26.12, ночь, Миша: «Лого сверху пусть будет. А заголовок и подзаголовок снизу» (buildSplit). Верх краски логотипа —
    // верх прописных «2027» (13,88 мм файла, 11,88 от реза). Нижнее поле меряем на повешенном календаре: от базовой
    // подзаголовка до верха проволоки пружины (spring(): 210 − 8 + 3,2 − 0,475 = 204,725 мм от реза, 206,725 файла) —
    // оно равно верхнему: базовая 206,725 − 11,885 = 194,84 файла (+0,05 — поправка снимка по замеру краски).
    // Просвет «заголовок → подзаголовок» 7,5 мм от базовой до верха прописных
    stack: { x: 14, logoTop: 13.88, base: 194.89, size: 11.5, logoH: 30, tagGap: 7.5, tagSize: 3.3, color: '#fff', dBase: 0.105, dTag: 0.12 },
    grid: 'sinyaya', theme: 'deep',
  },
  3: {
    key: 'plovec', title: 'Пловец', note: 'фото заказчика, стопка справа внизу',
    kind: 'photo', photo: 'plovec-print.png', x: 0, y: 0, z: 1,
    // тонировки (раскладка v2–v3, 26.12): правый верх под «2027» — как в v1 (критик 25.12, 0,66); низ слева — под логотипом
    // (без неё светлый пузырёк под «A» даёт 1,4:1; в v3 логотип выше и крупнее, тонировка 170 × 110 → 190 × 135 мм, иначе
    // светлая точка под рамкой (44,3; 161,0) даёт 2,9:1), низ справа — под столбиком. Нижние — мягкие угловые, читаются как
    // глубина бассейна, а не пятно. Сняты: левый верх (120 × 95 мм, 0,6) — без логотипа контрасту не нужен, без него верх
    // ровнее; малая у рамки логотипа (49; 35 мм) — логотипа там больше нет. Замеры — README «Раскладка v2»
    // нижняя левая вырезана вокруг ребёнка (критик 26.12: без выреза кисть темнела на 7–12 %): маска
    // MASKA_PLOVEC (assets/maska-plovec-rebenok.js, tools/maska-rebenok.py) — на коже и брызгах тонировки нет, край 4 мм
    tone: [NAVY_TONE(120, 80, 301, 0, 0.66), { bg: NAVY_TONE(190, 135, 0, 214, 0.58), mask: `url(${MASKA_PLOVEC})`, maskSize: '100% 100%' },
      NAVY_TONE(220, 125, 301, 214, 0.40),
      // 26.12, стопка: заголовок поднялся на 35 мм, на светлой мозаике у «Дарите настроение» худшая точка была 2,6:1 —
      // мягкая тонировка под строками заголовка, ребёнок и брызги (выше 75 мм, левее 185 мм) вне её
      NAVY_TONE(125, 48, 262, 126, 0.34)],
    // логотип по горизонталям заголовка (раскладка v3, 26.12): верх рамки — верх прописной «Д» первой строки (145,13 мм
    // файла), низ — базовая линия «Техники под контролем» (189,15). Левый край краски 11,97 от реза, пропорции прежние.
    // Краска знака выходит за рамку img: верх −0,00097·h, низ +1,00093·h, лево −0,001·h (замер при h 30)
    logo: { x: 13.97, y: 145.13, h: 44.015, color: 'white' },   // для 3b и проб; в стопке не используется
    year: { x: 287, y: 14, size: 12.5, color: '#fff', align: 'right' },
    col: { right: 287, y: 143, size: 11.5, color: '#fff', align: 'right', rOpt: { 1: 0.025, 2: 0.0062, tag: 0.3224 } },
    tag: { gap: 5.5, size: 3.3, color: '#fff' },
    // 26.12, Миша: стопка заголовок → логотип → подзаголовок; весь блок справа, по правому краю, низ — прежняя базовая
    // линия «Техники под контролем» (189,15 мм файла)
    stack: { right: 287, base: 189.15, align: 'right', size: 11.5, logoH: 30, gap: 7.5, dLogo: -0.39, tagSize: 3.3, color: '#fff', rOpt: { 1: 0.025, 2: 0.0062, tag: 0.3224 } },
    grid: 'sinyaya', theme: 'deep',
  },
  4: {
    key: 'voda', title: 'Вода', note: 'фото заказчика, рябь без людей',
    kind: 'photo', photo: 'voda-retush.png', x: 0, y: 50, z: 1,
    tone: [DEEP_TONE(235, 180, 0, 50, 0.66), DEEP_TONE(120, 80, 301, 0, 0.52)],
    year: { x: 287, y: 14, size: 12.5, color: '#fff', align: 'right' },
    stack: { x: 14, y: 11.88, size: 11.5, logoH: 30, gap: 7.5, dLogo: -0.39, tagSize: 3.3, color: '#fff' },
    grid: 'sinyaya', theme: 'deep',
  },
};
// «Пловец», раскладка v3, вариант 2: логотип в высоту трёх строк — верх прописной «Д» (145,13), низ — базовая
// «Наслаждайтесь…» (178,82); «Техника под контролем» остаётся справа под заголовком. Отдельный ключ, чтобы
// `render.js print 350 3b` собирал его одной командой (файл shapka-3-plovec-var2.png). В лист и шапки по умолчанию
// не входит: туда идут только числовые ключи (MAIN_IDS)
VARIANTS['3b'] = Object.assign({}, VARIANTS[3], { stack: null, key: 'plovec-var2', title: 'Пловец, вариант 2', note: 'логотип в высоту трёх строк',
  logo: { x: 13.97, y: 145.13, h: 33.686, color: 'white' } });
const MAIN_IDS = Object.keys(VARIANTS).filter((k) => /^\d+$/.test(k));
// Пробы раскладки «Пловца» (README, раздел «Вариант 3»), в лист и в печать не идут: ?view=head&v=3-sleva | 3-sprava
const PROBY = {
  // столбик слева под логотипом, как у «Прыжка» и «Смеха»: проверка, влезает ли (не влезает — лицо и левая рука)
  '3-sleva': Object.assign({}, VARIANTS[3], { title: 'Пловец, проба: столбик слева', logo: { x: 14, y: 14, h: 30, color: 'white' }, tone: [NAVY_TONE(120, 95, 0, 0, 0.6), NAVY_TONE(120, 80, 301, 0, 0.56), NAVY_TONE(150, 110, 0, 75, 0.5)], col: { x: 14, y: 54, size: 11.5, color: '#fff' } }),
  // столбик справа на мозаике под брызгами, прижат правым краем к оси года (287)
  '3-sprava': Object.assign({}, VARIANTS[3], { title: 'Пловец, проба: столбик справа', logo: { x: 14, y: 14, h: 30, color: 'white' }, tone: [NAVY_TONE(120, 95, 0, 0, 0.6), NAVY_TONE(120, 80, 301, 0, 0.56), NAVY_TONE(200, 110, 301, 116, 0.42)], col: { right: 287, y: 92, size: 11.5, color: '#fff' } }),
};
// Пробы раскладки (README, раздел «Вариант 3»): ?colat=x,y — столбик слева от x; ?colat=r287,y — прижат правым краем к 287;
// ?tone=off — без тонировок. Проба «Техника под контролем» на линии воды (только «Прыжок»): ?tagat=x,y в мм — левый край и верх строки
const GRIDS = { 'golubaya-serebro': 'Голубая с серебром', sinyaya: 'Синяя' };

// ---------- Геометрия ----------
const HEAD = { W: 301, H: 214, bleed: 2 };
const STRIP = { W: 301, H: 62 };
const MOCK = { W: 297, headH: 210, blockH: 200, gridH: 145, gap: 2.5 };

// ---------- Утилиты ----------
const mm = (v) => v + 'mm';
function el(tag, cls, css, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (css) Object.assign(e.style, css);
  if (html != null) e.innerHTML = html;
  return e;
}
function img(src, cls, css) { const i = el('img', cls, css); i.src = src; i.decoding = 'sync'; return i; }
const Q = new URLSearchParams(location.search);
const photoDir = () => Q.get('photos') || CFG.photoDir;
const PX = () => +(Q.get('px') || 4);           // пикселей на мм в итоговом снимке (для canvas)
const PENDING = [];                               // отрисовки, которым нужны загруженные шрифты

// ---------- Шапка ----------
function buildHead(v) {
  const V0 = VARIANTS[v] || PROBY[v], V = Object.assign({}, V0);
  if (Q.get('tone') === 'off') V.tone = [];
  // ?toneskip=2 (или 0,2) — без тонировок с этими номерами в V.tone: для кропов «до / после» одной тонировки
  if (Q.get('toneskip')) { const sk = Q.get('toneskip').split(','); V.tone = (V.tone || []).filter((_, i) => !sk.includes(String(i))); }
  if (Q.get('colat')) {
    const [a, b] = Q.get('colat').split(','), c = Object.assign({}, V0.col, { y: +b });
    if (a[0] === 'r') { c.right = +a.slice(1); delete c.x; } else { c.x = +a; delete c.right; }
    V.col = c;
  }
  const head = el('div', 'head');
  if (V.kind === 'photo') {
    const ph = el('div', 'ph');
    const photo = img(photoDir() + V.photo);
    photo.dataset.crop = JSON.stringify({ W: HEAD.W, H: HEAD.H, x: V.x, y: V.y, z: V.z, v });
    ph.append(photo);
    head.append(ph);
    for (const g of V.tone || []) {
      const t = typeof g === 'string' ? { bg: g } : g;
      const d = el('div', 'tone', { background: t.bg });
      if (t.mask) { d.style.webkitMaskImage = t.mask; d.style.maskImage = t.mask; }
      if (t.maskSize) { d.style.webkitMaskSize = d.style.maskSize = t.maskSize; d.style.webkitMaskRepeat = d.style.maskRepeat = 'no-repeat'; }
      head.append(d);
    }
  }
  // ?hide=text — шапка без логотипа и текста: фон для замера контраста (tools/kontrast.py)
  if (Q.get('hide') === 'text') { if (Q.get('guides')) headGuides(head); return head; }
  if (V.stack) { buildStack(head, V); if (Q.get('guides')) headGuides(head); return head; }
  // логотип
  const L = V.logo, lw = L.h * CFG.logoAspect;
  head.append(img(CFG.logo, 'logo' + (L.color === 'white' ? ' white' : ''), { left: mm(L.x), top: mm(L.y), height: mm(L.h), width: mm(lw) }));
  // год
  const Y = V.year;
  const yc = { top: mm(Y.y), fontSize: mm(Y.size), color: Y.color };
  if (Y.align === 'right') yc.right = mm(HEAD.W - Y.x); else yc.left = mm(Y.x);
  head.append(el('p', 'year', yc, T.year));
  // столбик и «Техника под контролем»; col.right — блок прижат правым краем к x; строки внутри по левому краю,
  // а при col.align = 'right' — по правому (шапка 3, раскладка v2)
  if (V.col) {
    const c = V.col, toRight = c.align === 'right';
    const b = el('div', 'colblock', c.right != null ? { right: mm(HEAD.W - c.right), top: mm(c.y) } : { left: mm(c.x), top: mm(c.y) });
    if (toRight) b.style.textAlign = 'right';
    const col = el('div', 'col', { fontSize: mm(c.size), color: c.color });
    // оптический край: у «Н» левая боковина отступает от края на 0,5 мм больше, чем у «Д» и «Т» (замер по глифам,
    // README «Правки по критику»); строку на «Н» сдвигаем влево, чтобы края штрихов стояли на одной линии
    const OPT = { 'Н': -0.044 };
    // правый край: у последней буквы своя правая боковина, плюс хвост трекинга; c.rOpt — сдвиг строки вправо в em
    // (ключ — номер строки или tag), подобран по замеру краёв глифов (README «Раскладка v2»)
    const RO = c.rOpt || {};
    T.col.forEach((line, i) => {
      const st = toRight ? (RO[i] ? { marginRight: -RO[i] + 'em' } : null) : (OPT[line[0]] ? { marginLeft: OPT[line[0]] + 'em' } : null);
      col.append(el('p', '', st, line));
    });
    b.append(col);
    const at = (Q.get('tagat') || V.tagAt || '').toString();
    if (at && at !== 'col') {
      const [tx, ty] = at.split(',').map(Number);
      head.append(el('p', 'tag', { position: 'absolute', left: mm(tx), top: mm(ty), fontSize: mm(V.tag.size), color: V.tag.color }, T.tag));
    } else {
      const ts = { marginTop: mm(V.tag.gap), fontSize: mm(V.tag.size), color: V.tag.color };
      // трекинг .26em стоит и после последней буквы: при выключке вправо этот хвост снимаем (+ правка по глифу)
      if (toRight && RO.tag) ts.marginRight = -RO.tag + 'em';
      b.append(el('p', 'tag', ts, T.tag));
    }
    head.append(b);
  } else {
    const t = V.tag;
    head.append(el('p', 'tag', { position: 'absolute', left: mm(t.x), top: mm(t.y), fontSize: mm(t.size), color: t.color }, T.tag));
  }
  if (Q.get('guides')) headGuides(head);
  return head;
}
// Раскладка «стопкой» (Миша, 26.12): сначала заголовок, под ним логотип, под логотипом «Техника под контролем»,
// оба просвета одинаковые на глаз: от базовой линии последней строки заголовка до верха рамки логотипа
// и от низа рамки до верха прописных подзаголовка — по S.gap мм. Метрики Inter Tight: базовая линия строки
// заголовка (line-height 1,1) на 0,914 em от верха строки, низ строки на 0,186 em ниже базовой; у подзаголовка
// (line-height 1) верх прописных на 0,137 em от верха строки, базовая на 0,864 em. Замер по краске — tools/stopka.py.
// S.x / S.y — левый край и верх первой строки; S.right / S.base — правый край и базовая линия подзаголовка (блок снизу справа).
const STACK_M = { colBaseBelow: 0.186, tagCapTop: 0.137, tagBase: 0.864 };
// Краска знака выходит за рамку img (замер при h 30, README «Раскладка v3»): верх −0,00097·h, лево −0,001·h
const LOGO_PAINT = { top: 0.00097, left: 0.001 };
function buildStack(head, V) {
  const S = V.stack, toRight = S.align === 'right';
  const Y = V.year;
  const yc = { top: mm(Y.y), fontSize: mm(Y.size), color: Y.color };
  if (Y.align === 'right') yc.right = mm(HEAD.W - Y.x); else yc.left = mm(Y.x);
  head.append(el('p', 'year', yc, T.year));
  if (S.logoTop != null) { buildSplit(head, V); return; }
  const pos = toRight ? { right: mm(HEAD.W - S.right) } : { left: mm(S.x) };
  if (S.base != null) pos.bottom = mm(HEAD.H - S.base - (1 - STACK_M.tagBase) * S.tagSize); else pos.top = mm(S.y - (S.capTop || 0));
  const b = el('div', 'colblock', pos);
  if (toRight) b.style.textAlign = 'right';
  const col = el('div', 'col', { fontSize: mm(S.size), color: S.color });
  const OPT = { 'Н': -0.044 };
  const RO = S.rOpt || {};
  T.col.forEach((line, i) => {
    const st = toRight ? (RO[i] ? { marginRight: -RO[i] + 'em' } : null) : (OPT[line[0]] ? { marginLeft: OPT[line[0]] + 'em' } : null);
    col.append(el('p', '', st, line));
  });
  b.append(col);
  const lw = S.logoH * CFG.logoAspect;
  const lg = img(CFG.logo, 'logo white', { position: 'relative', display: 'block', height: mm(S.logoH), width: mm(lw),
    marginTop: mm(S.gap - STACK_M.colBaseBelow * S.size + (S.dLogo || 0)) });
  if (toRight) { lg.style.marginLeft = 'auto'; if (S.logoR) lg.style.marginRight = mm(-S.logoR); }
  else if (S.logoL) lg.style.marginLeft = mm(-S.logoL);
  b.append(lg);
  const ts = { marginTop: mm(S.gap - STACK_M.tagCapTop * S.tagSize + (S.dTag || 0)), fontSize: mm(S.tagSize), color: S.color };
  if (toRight && RO.tag) ts.marginRight = -RO.tag + 'em';
  b.append(el('p', 'tag', ts, T.tag));
  head.append(b);
}
// Раскладка «логотип сверху, текст снизу» (Миша, 26.12, ночь, шапка 2 «Смех»): включается полем stack.logoTop.
// Логотип слева вверху: левый край краски S.x, верх краски S.logoTop (на линии верха прописных «2027»).
// Заголовок и подзаголовок слева внизу тем же левым краем S.x: базовая линия подзаголовка S.base, от базовой последней
// строки заголовка до верха прописных подзаголовка S.tagGap мм. Остальные варианты эту ветку не задевают.
function buildSplit(head, V) {
  const S = V.stack, lw = S.logoH * CFG.logoAspect;
  head.append(img(CFG.logo, 'logo white', { left: mm(S.x + LOGO_PAINT.left * S.logoH), top: mm(S.logoTop + LOGO_PAINT.top * S.logoH),
    height: mm(S.logoH), width: mm(lw) }));
  // S.dBase, S.dTag — поправки метрик шрифта по замеру краски (мм): базовая подзаголовка и просвет до него
  const b = el('div', 'colblock', { left: mm(S.x), bottom: mm(HEAD.H - S.base - (1 - STACK_M.tagBase) * S.tagSize - (S.dBase || 0)) });
  const col = el('div', 'col', { fontSize: mm(S.size), color: S.color });
  const OPT = { 'Н': -0.044 };
  T.col.forEach((line) => col.append(el('p', '', OPT[line[0]] ? { marginLeft: OPT[line[0]] + 'em' } : null, line)));
  b.append(col);
  b.append(el('p', 'tag', { marginTop: mm(S.tagGap - STACK_M.colBaseBelow * S.size - STACK_M.tagCapTop * S.tagSize + (S.dTag || 0)),
    fontSize: mm(S.tagSize), color: S.color }, T.tag));
  head.append(b);
}
function headGuides(h) {
  const b = HEAD.bleed;
  h.append(el('div', 'guide trim', { left: mm(b), top: mm(b), width: mm(297), height: mm(210) }));
  h.append(el('div', 'guide safe', { left: mm(b + 2), top: mm(b + 2), width: mm(293), height: mm(210 - 2 - 10) }));
  h.append(el('div', 'guide zone', { left: 0, top: mm(b + 200), width: mm(301), height: mm(12) }));
  h.append(el('div', 'guide eyelet', { left: mm(b + 148.5 - 3), top: mm(b + 10 - 3), width: mm(6), height: mm(6) }));
}

// ---------- Полоса ----------
// Сетка всех трёх полос (мм файла 301×62, рез по x 2–299):
//   ось картинки cx = 52 (щиты, фото, логотип), левая линия текста tx = 104,
//   правая линия R = 265,5 — зеркало левого края логотипа (35,5): поля полосы 3 слева и справа по 33,5 мм от реза,
//   текст полос 1 и 2 кончается на той же линии R, QR полосы 3 — тоже.
// По высоте: 0–5 под сеткой, 5–10 тень сетки, 10–50 значимое, 50–60 пружина. Центр текста, QR и логотипа — на 27 мм,
// под текстом на 46,5 мм — сквозной мотив: три волны из логотипа (тот же шаг, что у волн логотипа полосы 3).
const ZONE = { cx: 52, tx: 104, R: 265.5, mid: 27, waveY: 46.5 };
// Кегли заголовков подобраны так, что самая длинная строка полос 1 и 2 кончается ровно на R (замер в README).
const H2 = { size: 9.18, ls1: -0.0247, ls2: -0.0234 };
// Щиты в реальной пропорции: высота корпуса 361 мм (24 модуля) и 236 мм (18). Круг критика 25.12: антенна PRO упиралась
// в сетку (верх на 6 мм). Теперь верх антенны на 10,0 мм (5 мм до сетки), низ корпусов на 46,8 мм (3,2 мм до пружины;
// при низе 47,5 до пружины было бы 2,5 мм, меньше нормы 3 мм). Тень кончается до 50 мм.
// Доли «корпус / вся картинка» и «ширина / высота» измерены по альфе рендеров (антенна сверху).
const BLOK = {
  b24: { body: 2528 / 2963, aspect: 1953 / 2963, crop: [89, 89, 2041, 3051] },   // px: x0 y0 x1 y1
  b18: { body: 1743 / 2190, aspect: 2631 / 2190, crop: [79, 79, 2709, 2268] },
  h24: 36.8, gap: 5, base: 46.8,
};
function blokImg(src, crop, nat, box) {
  // показываем только рамку crop из картинки nat=[w,h], вписанную в box (left, top, width, height в мм)
  const [x0, y0, x1, y1] = crop, k = box.width / (x1 - x0);
  const wrap = el('div', 'blokbox', { left: mm(box.left), top: mm(box.top), width: mm(box.width), height: mm(box.height) });
  wrap.append(img(src, 'blok', { width: mm(nat[0] * k), height: mm(nat[1] * k), left: mm(-x0 * k), top: mm(-y0 * k) }));
  return wrap;
}
// Сквозной мотив — волна логотипа, которая успокаивается в ровную линию воды: «техника под контролем»
// (на шапке «Прыжка» та же строка стоит на линии воды). Линия 100 % белая, 0,45 мм.
// В SVG логотипа шаг волны 1000 ед., размах 190, расстояние между линиями 113, толщина 71.
// Логотип в полосе 3 шириной 33 мм → 1000 ед. = 6,47 мм; здесь тот же масштаб: первые две волны — цитата логотипа,
// дальше размах плавно гаснет до нуля за CALM.fade волны, и линия идёт ровно до правой линии R.
// ?wave=calm — три линии, как в логотипе; ?wave=logo — три волны без затухания (пробы, отклонены).
const CALM = { waves: 2, fade: 2.5, lines: 3 };
function waves(x0, x1, cy) {
  const mode = Q.get('wave') || 'single';
  const u = 33 / 5101, P = 1000 * u, A0 = 95 * u, d = 113 * u, sw = 71 * u;
  const w = x1 - x0, step = P / 16;
  const amp = (x) => {
    if (mode === 'logo') return A0;
    const xw = x / P;
    if (xw <= CALM.waves) return A0;
    const t = Math.min(1, (xw - CALM.waves) / CALM.fade);
    return A0 * (1 + Math.cos(Math.PI * t)) / 2;
  };
  const ks = (mode === 'calm' || mode === 'logo') ? [-1, 0, 1] : [0];
  let paths = '';
  for (const k of ks) {
    const y = 4 + k * d;
    let p = '';
    for (let x = 0; x <= w + 1e-6; x += step) {
      const yy = y - amp(x) * Math.sin(2 * Math.PI * x / P);
      p += (p ? ' L ' : 'M ') + x.toFixed(3) + ' ' + yy.toFixed(3);
    }
    paths += `<path d="${p}" fill="none" stroke="#fff" stroke-width="${sw.toFixed(3)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="8mm" viewBox="0 0 ${w} 8">${paths}</svg>`;
  return el('div', 'wave', { left: mm(x0), top: mm(cy - 4), width: mm(w), height: mm(8) }, svg);
}
function buildStrip(n, theme = 'deep') {
  const s = el('div', 'strip ' + theme);
  const Z = ZONE;
  const note = Q.get('note') !== '0' && Q.get('view') !== 'strip-print';
  const txt = () => el('div', 'txt', { left: mm(Z.tx), top: mm(Z.mid - 17), height: mm(34), width: mm(Z.R - Z.tx + 20) });
  if (n === 1) {
    const B = BLOK;
    const h24 = B.h24, w24 = h24 * B.b24.aspect, body24 = h24 * B.b24.body;
    const body18 = body24 * 236 / 361, h18 = body18 / B.b18.body, w18 = h18 * B.b18.aspect;
    const W = w18 + B.gap + w24, x18 = Z.cx - W / 2, x24 = x18 + w18 + B.gap;
    s.append(blokImg(Q.get('blok18') || CFG.blok18, B.b18.crop, [2789, 2348], { left: x18, top: B.base - h18, width: w18, height: h18 }));
    s.append(blokImg(Q.get('blok24') || CFG.blok24, B.b24.crop, [2131, 3141], { left: x24, top: B.base - h24, width: w24, height: h24 }));
    if (CFG.blokIsPlaceholder && note) s.append(el('p', 'blnote', { left: mm(Z.cx - 30), top: mm(51.2), width: mm(60) }, 'рендер блока заменим'));
    const t = txt();
    t.append(el('h2', '', { fontSize: mm(H2.size), letterSpacing: H2.ls1 + 'em' }, T.s1.h.join('<br>')));
    t.append(el('p', 'sub', null, T.s1.sub));
    s.append(t);
  } else if (n === 2) {
    const p = el('div', 'pic', { width: mm(Z.tx + 8) });
    p.append(img(Q.get('photo2') || CFG.photo2, ''));
    p.append(el('div', 'pictop'));             // мозаика стены гаснет к верху и не уходит под численник
    s.append(p);
    const t = txt();
    t.append(el('h2', '', { fontSize: mm(H2.size), letterSpacing: H2.ls2 + 'em' }, T.s2.h.join('<br>')));
    s.append(t);
  } else {
    const lw = 33, lh = lw / CFG.logoAspect;
    s.append(img(CFG.logo, 'slogo white', { left: mm(Z.cx - lw / 2), top: mm(Z.mid - lh / 2), width: mm(lw), height: mm(lh) }));
    const t = txt();
    t.classList.add('contacts');
    t.append(el('p', 'phone', null, T.phone));
    t.append(el('p', 'links', null, T.site));
    s.append(t);
    const qs = 30;
    const q = el('div', 'qr', { left: mm(Z.R - qs), top: mm(Z.mid - qs / 2), width: mm(qs), height: mm(qs) });
    q.append(img(Q.get('qr') === 'square' ? CFG.qrSquare : CFG.qr));
    s.append(q);
  }
  s.append(waves(Z.tx, Z.R, Z.waveY));
  if (Q.get('guides')) {
    s.append(el('div', 'guide zone', { left: 0, top: 0, width: mm(301), height: mm(5) }));
    s.append(el('div', 'guide zone shadow', { left: 0, top: mm(5), width: mm(301), height: mm(5) }));
    s.append(el('div', 'guide safe', { left: mm(4), top: mm(10), width: mm(293), height: mm(40) }));
    s.append(el('div', 'guide zone', { left: 0, top: mm(50), width: mm(301), height: mm(10) }));
    s.append(el('div', 'guide trim', { left: mm(2), top: mm(5), width: mm(297), height: mm(55) }));
    for (const x of [35.5, Z.tx, Z.R]) s.append(el('div', 'guide axis', { left: mm(x), top: 0, width: 0, height: mm(62) }));
  }
  return s;
}

// ---------- Кроп фото после загрузки ----------
function applyCrops(root) {
  const report = [];
  root.querySelectorAll('img[data-crop]').forEach((i) => {
    const c = JSON.parse(i.dataset.crop);
    const iw = i.naturalWidth, ih = i.naturalHeight;
    const s = Math.max(c.W / iw, c.H / ih) * c.z; // мм на пиксель
    const dw = iw * s, dh = ih * s;
    Object.assign(i.style, { width: mm(dw), height: mm(dh), left: mm((c.W - dw) * c.x / 100), top: mm((c.H - dh) * c.y / 100) });
    report.push({ v: c.v, dpi: Math.round(25.4 / s), cropPx: [Math.round(c.W / s), Math.round(c.H / s)] });
  });
  return report;
}

// ---------- Макет: обрезанные по резу шапка и видимая часть полосы ----------
function trimmedHead(v) {
  const w = el('div', 'm-piece m-head', { width: mm(297), height: mm(210) });
  const h = buildHead(v);
  Object.assign(h.style, { position: 'absolute', left: mm(-2), top: mm(-2) });
  w.append(h);
  return w;
}
function block(k, grid, theme) {
  const b = el('div', 'm-piece m-block', { width: mm(297), height: mm(200) });
  const sv = el('div', 'm-strip', { top: mm(140), height: mm(60) });
  const s = buildStrip(k, theme);
  Object.assign(s.style, { position: 'absolute', left: mm(-2), top: 0 });
  sv.append(s);
  b.append(sv);
  b.append(img(CFG.gridDir + grid + '-' + k + '.png', 'm-grid'));
  return b;
}

// Пружина wire-o на стыке: дырки на обоих листах и двойные витки поверх
function spring(yU, gap, color = 'white') {
  const top = yU - 8, H = gap + 16;
  const pitch = 8.467, x0 = 10, x1 = 287;
  const n = Math.floor((x1 - x0) / pitch) + 1, start = (297 - (n - 1) * pitch) / 2;
  const hu = 8 - 4.6, hl = 8 + gap + 4.6;
  const wire = color === 'white' ? { main: '#F7F8FA', edge: '#9DA3AD', hi: '#FFFFFF' } : { main: '#2A2C31', edge: '#0E0F12', hi: '#6A6E78' };
  let holes = '', wires = '', shadows = '';
  for (let i = 0; i < n; i++) {
    const cx = start + i * pitch;
    holes += `<rect x="${cx - 1.9}" y="${hu - 1.05}" width="3.8" height="2.1" rx=".7" fill="#3b3d42" opacity=".78"/>`;
    holes += `<rect x="${cx - 1.9}" y="${hl - 1.05}" width="3.8" height="2.1" rx=".7" fill="#3b3d42" opacity=".78"/>`;
    for (const d of [-0.75, 0.75]) {
      const x = cx + d;
      shadows += `<line x1="${x + .5}" y1="${hu + .2}" x2="${x + .5}" y2="${hl + .9}" stroke="rgba(0,0,0,.28)" stroke-width="1" stroke-linecap="round"/>`;
      wires += `<line x1="${x}" y1="${hu - .2}" x2="${x}" y2="${hl + .2}" stroke="${wire.edge}" stroke-width=".95" stroke-linecap="round"/>`;
      wires += `<line x1="${x}" y1="${hu - .2}" x2="${x}" y2="${hl + .2}" stroke="${wire.main}" stroke-width=".62" stroke-linecap="round"/>`;
      wires += `<line x1="${x - .12}" y1="${hu + .4}" x2="${x - .12}" y2="${hl - .4}" stroke="${wire.hi}" stroke-width=".18" stroke-linecap="round" opacity=".9"/>`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="${H}mm" viewBox="0 0 297 ${H}">
    <defs><filter id="bl" x="-5%" y="-50%" width="110%" height="200%"><feGaussianBlur stdDeviation=".35"/></filter></defs>
    ${holes}<g filter="url(#bl)">${shadows}</g>${wires}</svg>`;
  return el('div', 'm-spring', { top: mm(top), height: mm(H) }, svg);
}

// Люверс Ø6 мм с гвоздём
function eyelet(cx, cy) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="14mm" height="14mm" viewBox="-7 -7 14 14">
    <defs>
      <radialGradient id="rim" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#D5D8DE"/><stop offset="1" stop-color="#8E949E"/></radialGradient>
      <radialGradient id="nail" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#E9EBEE"/><stop offset=".5" stop-color="#9AA0A8"/><stop offset="1" stop-color="#555A62"/></radialGradient>
      <filter id="sh" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".45"/></filter>
    </defs>
    <circle cx=".35" cy=".55" r="4.6" fill="rgba(0,0,0,.3)" filter="url(#sh)"/>
    <circle r="4.5" fill="url(#rim)"/>
    <circle r="3" fill="#D9D6D0"/>
    <circle r="3" fill="none" stroke="rgba(0,0,0,.35)" stroke-width=".6"/>
    <circle cx=".25" cy="-1.0" r="1.75" fill="rgba(0,0,0,.35)" filter="url(#sh)"/>
    <circle cx="0" cy="-1.25" r="1.6" fill="url(#nail)"/>
  </svg>`;
  return el('div', 'm-eyelet', { left: mm(cx - 7), top: mm(cy - 7) }, svg);
}

// Календарь целиком: шапка, три подложки с сетками и полосами, три пружины, люверс
function calendar(v, grid, springColor = 'white') {
  const V = VARIANTS[v];
  const c = el('div', 'm-cal', { width: mm(297), height: mm(MOCK.headH + 3 * MOCK.blockH + 3 * MOCK.gap) });
  const h = trimmedHead(v); h.style.top = 0; c.append(h);
  for (let k = 1; k <= 3; k++) {
    const b = block(k, grid || V.grid, V.theme);
    b.style.top = mm(MOCK.headH + MOCK.gap + (k - 1) * (MOCK.blockH + MOCK.gap));
    c.append(b);
  }
  for (let k = 0; k < 3; k++) c.append(spring(MOCK.headH + k * (MOCK.blockH + MOCK.gap), MOCK.gap, springColor));
  c.append(eyelet(148.5, 10));
  return c;
}

// ---------- Ожидание загрузки ----------
async function settle() {
  await document.fonts.ready;
  for (const w of [500, 600, 650, 700, 800]) await document.fonts.load(`${w} 20px "Inter Tight"`, 'Дарите настроение 2027 Aquaservice +7');
  const imgs = [...document.images];
  await Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = r; i.onerror = r; }))));
  await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
  const bad = imgs.filter((i) => !i.naturalWidth).map((i) => i.src);
  const report = applyCrops(document);
  for (const f of PENDING) f();
  // рамки логотипа и строк шапки в мм файла (для замера контраста и разметки)
  const boxes = [];
  const hd = document.querySelector('.head');
  if (hd && Q.get('view') === 'head') {
    const R0 = hd.getBoundingClientRect(), k = R0.width / HEAD.W;
    const add = (name, e) => { const r = e.getBoundingClientRect(); boxes.push({ name, x0: (r.left - R0.left) / k, y0: (r.top - R0.top) / k, x1: (r.right - R0.left) / k, y1: (r.bottom - R0.top) / k, color: getComputedStyle(e).color }); };
    hd.querySelectorAll('.logo').forEach((e) => add('logo', e));
    hd.querySelectorAll('.year').forEach((e) => add('2027', e));
    hd.querySelectorAll('.col p').forEach((e) => add(e.textContent, e));
    hd.querySelectorAll('.tag').forEach((e) => add('tag', e));
  }
  window.REPORT = { bad, crops: report, boxes };
  document.title = 'ready';
}
