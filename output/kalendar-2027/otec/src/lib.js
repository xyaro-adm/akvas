/* Календарь Аквасервиса 2027 «Трио Стандарт (М)», концепция отца (25.12.2026).
   Шапка: картинка задаёт настроение, логотип крупнее в верхнем углу, «2027» мельче, столбик текста отца,
   после отступа мелко и еле заметно «Техника под контролем». Полосы: 1 автоматизация + блок, 2 монтаж и стройка, 3 контакты.
   Все координаты в мм. Шапка: файл 301×214 (рез 297×210 + вылеты 2 мм). Полоса: файл 301×62. */

// ---------- Файлы ----------
const CFG = {
  // исходные кадры Seedream 3520×2336 (в репозиторий не кладём, ссылки в ../../src/photos.txt); подменить: ?photos=/путь/
  photoDir: '/tmp/claude-0/s/979590799962/scratchpad/cal/gen/',
  gridDir: '../../src/assets/setki/',                      // сетки типографии (синяя, голубая с серебром)
  logo: '../../../logo/aquaservice_logo_blue.svg',         // векторный логотип, белый получаем фильтром
  logoAspect: 5101 / 4801,
  qr: '../../../qr/variants/qr-01-tochki.svg',             // QR «точки» на https://aquaservice.pro (белое поле внутри SVG)
  // ЗАМЕНЯЕМЫЙ СЛОЙ: блок управления в новом корпусе. Сейчас временно рендер щита серии D из output/korpus-3d/n24-pro-cl.png.
  // Когда придут рендеры нового корпуса (output/korpus-3d/print/), положить один PNG с прозрачным фоном поверх этого файла.
  blok: 'assets/blok.png',
  blokIsPlaceholder: true,                                  // true → на превью подпись «рендер блока заменим»
  photo2: '../../../bannery-vystavka/foto-v2/sport-25m.jpg', // полоса 2: муниципальный бассейн 25 м (фото отца, восстановленное)
  gravura: 'assets/gravura.svg',                            // линогравюра «Вектор C», собирается art.py
};

// ---------- Тексты отца (дословно, правим только типографику) ----------
const NB = '\u00A0';
const T = {
  col: ['Дарите настроение', 'Делитесь эмоциями', 'Наслаждайтесь\u2026'],
  tag: 'Техника под контролем',
  year: '2027',
  s1: { h: ['Системы управления и автоматизации'], sub: `От частных бассейнов до${NB}аквапарков` },
  s2: { h: ['Монтаж оборудования,', `строительство и${NB}обслуживание бассейнов`] },
  phone: `+7${NB}905${NB}017-00-01`,
  site: 'aquaservice.pro',
  mail: 'intservis@mail.ru',   // со слов отца, ещё не подтверждена
};

// ---------- Цвета ----------
const C = { navy: '#102A83', deep: '#081A4F', paper: '#F3EFE6', aqua: '#49C4D3', sky: '#9EBBFF', onDeep: '#A9C2E0' };

// ---------- Варианты шапки ----------
// photo: x/y — сдвиг кропа в % (0 — левый/верхний край кадра), z — увеличение (1 = кадр по высоте листа, ~277 dpi).
// tone: мягкие тонировки поверх фото (multiply), чтобы белый текст читался, но без плашек.
// col: левый верх столбика (x, y), кегль, цвет. tag: отступ после столбика, кегль, цвет.
const VARIANTS = {
  1: {
    key: 'pryzhok', title: 'Прыжок', note: 'фото, кадр 02',
    kind: 'photo', photo: '02.png', x: 12, y: 0, z: 1,
    tone: [
      'radial-gradient(135mm 112mm at 0mm 10mm, rgba(8,26,79,.6) 0%, rgba(8,26,79,.42) 50%, rgba(8,26,79,.12) 80%, rgba(8,26,79,0) 100%)',
    ],
    logo: { x: 14, y: 14, h: 30, color: 'white' },
    year: { x: 287, y: 14, size: 12.5, color: C.navy, align: 'right' },   // справа облака: год фирменным синим
    col: { x: 14, y: 51, size: 10, color: '#fff' },
    tag: { gap: 4.6, size: 3.2, color: 'rgba(255,255,255,.7)' },
    grid: 'sinyaya', theme: 'deep',
  },
  2: {
    key: 'smeh', title: 'Смех', note: 'фото, кадр 04',
    kind: 'photo', photo: '04.png', x: 50, y: 0, z: 1,
    tone: [
      'linear-gradient(90deg, rgba(6,40,60,.5) 0%, rgba(6,40,60,.34) 30%, rgba(6,40,60,0) 55%)',
    ],
    logo: { x: 14, y: 14, h: 30, color: 'white' },
    year: { x: 287, y: 14, size: 12.5, color: '#fff', align: 'right' },
    col: { x: 14, y: 94, size: 12.6, color: '#fff' },
    tag: { gap: 8, size: 3.4, color: 'rgba(255,255,255,.65)' },
    grid: 'sinyaya', theme: 'deep',
  },
  3: {
    key: 'prelomlenie', title: 'Преломление', note: 'вектор, круг C1',
    kind: 'refr',
    refr: { yw: 133.4, x: 13, base: 92, size: 23, lh: 24, weight: 800, track: -0.03, shift: 3, comp: 0.86 },
    logo: { x: 14, y: 14, h: 30, color: 'navy' },
    year: { x: 287, y: 14, size: 12.5, color: C.navy, align: 'right' },
    col: null,
    tag: { x: 14, y: 163, size: 3.4, color: 'rgba(169,194,224,.55)' },
    grid: 'sinyaya', theme: 'deep',
  },
  4: {
    key: 'gravyura', title: 'Гравюра', note: 'вектор, круг C6',
    kind: 'gravura', paper: C.paper,
    // оттиск по центру листа, под ним подпись как карандашом под эстампом: слева столбик отца, справа год
    art: { x: 62.5, y: 25, w: 176, h: 114.4 },
    logo: { x: 14, y: 14, h: 30, color: 'navy' },
    year: { x: 234.6, y: 151.6, size: 13, color: C.navy, align: 'right', font: 'serif' },
    col: { x: 67.4, y: 150, size: 11, color: C.navy, font: 'serif' },
    tag: { gap: 6, size: 2.7, color: 'rgba(16,42,131,.5)' },
    grid: 'sinyaya', theme: 'paper',
  },
};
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
  const V = VARIANTS[v];
  const head = el('div', 'head');
  if (V.kind === 'photo') {
    const ph = el('div', 'ph');
    const photo = img(photoDir() + V.photo);
    photo.dataset.crop = JSON.stringify({ W: HEAD.W, H: HEAD.H, x: V.x, y: V.y, z: V.z, v });
    ph.append(photo);
    head.append(ph);
    for (const g of V.tone || []) head.append(el('div', 'tone', { background: g }));
  } else if (V.kind === 'gravura') {
    head.style.background = V.paper;
    const a = V.art;
    head.append(img(CFG.gravura, 'art', { left: mm(a.x), top: mm(a.y), width: mm(a.w), height: mm(a.h) }));
  } else if (V.kind === 'refr') {
    refraction(head, V);
  }
  // логотип
  const L = V.logo, lw = L.h * CFG.logoAspect;
  head.append(img(CFG.logo, 'logo' + (L.color === 'white' ? ' white' : ''), { left: mm(L.x), top: mm(L.y), height: mm(L.h), width: mm(lw) }));
  // год
  const Y = V.year;
  const yc = { top: mm(Y.y), fontSize: mm(Y.size), color: Y.color };
  if (Y.align === 'right') yc.right = mm(HEAD.W - Y.x); else yc.left = mm(Y.x);
  head.append(el('p', 'year' + (Y.font === 'serif' ? ' serif' : ''), yc, T.year));
  // столбик и «Техника под контролем»
  if (V.col) {
    const c = V.col;
    const b = el('div', 'colblock', { left: mm(c.x), top: mm(c.y) });
    const col = el('div', 'col' + (c.font === 'serif' ? ' serif' : ''), { fontSize: mm(c.size), color: c.color });
    for (const line of T.col) col.append(el('p', '', null, line));
    b.append(col);
    b.append(el('p', 'tag', { marginTop: mm(V.tag.gap), fontSize: mm(V.tag.size), color: V.tag.color }, T.tag));
    head.append(b);
  } else {
    const t = V.tag;
    head.append(el('p', 'tag', { position: 'absolute', left: mm(t.x), top: mm(t.y), fontSize: mm(t.size), color: t.color }, T.tag));
  }
  if (Q.get('guides')) headGuides(head);
  return head;
}
function headGuides(h) {
  const b = HEAD.bleed;
  h.append(el('div', 'guide trim', { left: mm(b), top: mm(b), width: mm(297), height: mm(210) }));
  h.append(el('div', 'guide safe', { left: mm(b + 2), top: mm(b + 2), width: mm(293), height: mm(210 - 2 - 10) }));
  h.append(el('div', 'guide zone', { left: 0, top: mm(b + 200), width: mm(301), height: mm(12) }));
  h.append(el('div', 'guide eyelet', { left: mm(b + 148.5 - 3), top: mm(b + 10 - 3), width: mm(6), height: mm(6) }));
}

// ---------- «Преломление»: столбик режет линия воды ----------
// Две строки над водой, третья («Наслаждайтесь…») уходит в воду: под поверхностью она сдвинута, чуть сжата
// и колышется, как предмет в воде (приём шапки C1). «Техника под контролем» лежит под водой ровно: техника под контролем.
function refraction(head, V) {
  const s = PX();
  const cv = el('canvas', 'refr');
  cv.width = Math.round(HEAD.W * s); cv.height = Math.round(HEAD.H * s);
  head.append(cv);
  PENDING.push(() => drawRefraction(cv, V.refr, s));
}
function drawRefraction(cv, R, s) {
  const ctx = cv.getContext('2d');
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, HEAD.W, R.yw);
  ctx.fillStyle = C.navy; ctx.fillRect(0, R.yw, HEAD.W, HEAD.H - R.yw);
  const font = `${R.weight} ${R.size}px "Inter Tight"`;
  const setFont = (c) => { c.font = font; c.letterSpacing = (R.track * R.size) + 'px'; c.textBaseline = 'alphabetic'; };
  setFont(ctx);
  const bases = T.col.map((_, i) => R.base + i * R.lh);
  // строки над водой (последняя только до линии воды)
  ctx.fillStyle = C.navy;
  bases.forEach((b, i) => {
    if (i < bases.length - 1) { ctx.fillText(T.col[i], R.x, b); return; }
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, HEAD.W, R.yw); ctx.clip(); ctx.fillText(T.col[i], R.x, b); ctx.restore();
  });
  // подводная часть: маска строки → смещение и волна → бирюза поверх синего
  const b3 = bases[bases.length - 1];
  const m = document.createElement('canvas'); m.width = cv.width; m.height = cv.height;
  const mc = m.getContext('2d'); mc.setTransform(s, 0, 0, s, 0, 0); setFont(mc);
  mc.fillStyle = '#fff'; mc.fillText(T.col[T.col.length - 1], R.x, b3);
  const y0 = Math.floor(R.yw * s), y1 = Math.min(cv.height, Math.ceil((R.yw + (b3 + R.size * 0.3 - R.yw) * R.comp + 2) * s));
  const W = cv.width, H = y1 - y0;
  const src = mc.getImageData(0, 0, W, cv.height).data;
  const out = ctx.getImageData(0, y0, W, H);
  const o = out.data;
  const [ar, ag, ab] = [0x49, 0xC4, 0xD3];
  const amp = R.size / 19;
  for (let Y = 0; Y < H; Y++) {
    const dOut = (y0 + Y + 0.5) / s - R.yw;
    const d = dOut / R.comp;                     // глубина в исходной строке, мм
    const ys = (R.yw + d) * s - 0.5;
    const yi = Math.floor(ys), fy = ys - yi;
    if (yi < 0 || yi + 1 >= cv.height) continue;
    for (let X = 0; X < W; X++) {
      const x = (X + 0.5) / s;
      const dx = R.shift + amp * (Math.sin(d * 1.0 + x * 0.05) * (0.3 + d * 0.09) + Math.sin(d * 0.5 + 0.8) * 0.6);
      const xs = (x - dx) * s - 0.5;
      const xi = Math.floor(xs), fx = xs - xi;
      if (xi < 0 || xi + 1 >= W) continue;
      const a00 = src[(yi * W + xi) * 4 + 3], a10 = src[(yi * W + xi + 1) * 4 + 3];
      const a01 = src[((yi + 1) * W + xi) * 4 + 3], a11 = src[((yi + 1) * W + xi + 1) * 4 + 3];
      const a = ((a00 * (1 - fx) + a10 * fx) * (1 - fy) + (a01 * (1 - fx) + a11 * fx) * fy) / 255;
      if (a <= 0) continue;
      const k = (Y * W + X) * 4;
      o[k] = o[k] * (1 - a) + ar * a; o[k + 1] = o[k + 1] * (1 - a) + ag * a; o[k + 2] = o[k + 2] * (1 - a) + ab * a;
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.putImageData(out, 0, y0);
}

// ---------- Полоса ----------
// Сетка всех трёх полос: слева картинка (блок, фото, логотип) с центром в ZONE.cx, текст с ZONE.tx — одна линия на всех месяцах.
const ZONE = { cx: 60, tx: 126 };
// theme: deep (тёмно-синяя, к фото и «Преломлению») или paper (бумага, к «Гравюре»).
function buildStrip(n, theme = 'deep') {
  const s = el('div', 'strip ' + theme);
  const note = Q.get('note') !== '0' && Q.get('view') !== 'strip-print';
  if (n === 1) {
    // блок управления: заменяемый слой, вписывается в рамку 52×40 мм по низу
    const box = el('div', 'blokbox', { left: mm(ZONE.cx - 30), top: mm(9.5), width: mm(60), height: mm(41) });
    box.append(el('div', 'blokglow'));
    box.append(img(Q.get('blok') || CFG.blok, 'blok'));
    s.append(box);
    if (CFG.blokIsPlaceholder && note) s.append(el('p', 'blnote', { left: mm(ZONE.cx - 30), top: mm(51.2), width: mm(60) }, 'рендер блока заменим'));
    const t = el('div', 'txt', { left: mm(ZONE.tx), width: mm(289 - ZONE.tx) });
    t.append(el('h2', '', null, T.s1.h.join('<br>')));
    t.append(el('p', 'sub', null, T.s1.sub));
    s.append(t);
  } else if (n === 2) {
    if (theme === 'paper') duotoneFilter();
    const p = el('div', 'pic');
    p.append(img(CFG.photo2, '', { objectPosition: '50% 62%' }));
    s.append(p);
    const t = el('div', 'txt', { left: mm(ZONE.tx), width: mm(289 - ZONE.tx) });
    t.append(el('h2', '', null, `${T.s2.h[0]}<br><span class="l2">${T.s2.h[1]}</span>`));
    s.append(t);
  } else {
    const lw = 31, lh = lw / CFG.logoAspect;
    s.append(img(CFG.logo, 'slogo' + (theme === 'deep' ? ' white' : ''), { left: mm(ZONE.cx - lw / 2), top: mm(30 - lh / 2), width: mm(lw), height: mm(lh) }));
    const t = el('div', 'txt contacts', { left: mm(ZONE.tx), width: mm(250 - ZONE.tx) });
    t.append(el('p', 'phone', null, T.phone));
    t.append(el('p', 'links', null, `<span>${T.site}</span><span class="dot"></span><span>${T.mail}</span>`));
    s.append(t);
    const q = el('div', 'qr', { left: mm(257), top: mm(15), width: mm(30), height: mm(30) });
    q.append(img(CFG.qr));
    s.append(q);
  }
  if (Q.get('guides')) {
    s.append(el('div', 'guide zone', { left: 0, top: 0, width: mm(301), height: mm(5) }));
    s.append(el('div', 'guide zone shadow', { left: 0, top: mm(5), width: mm(301), height: mm(5) }));
    s.append(el('div', 'guide safe', { left: mm(4), top: mm(10), width: mm(293), height: mm(40) }));
    s.append(el('div', 'guide zone', { left: 0, top: mm(50), width: mm(301), height: mm(10) }));
    s.append(el('div', 'guide trim', { left: mm(2), top: mm(5), width: mm(297), height: mm(55) }));
  }
  return s;
}

// Фото в две краски (синий → бумага) для бумажных полос «Гравюры»: как оттиск, а не цветное фото
function duotoneFilter() {
  if (document.getElementById('duo')) return;
  const t = (a, b) => `${(a / 255).toFixed(4)} ${(b / 255).toFixed(4)}`;
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute"><filter id="duo" color-interpolation-filters="sRGB">
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncR type="table" tableValues="${t(16, 243)}"/><feFuncG type="table" tableValues="${t(42, 239)}"/><feFuncB type="table" tableValues="${t(131, 230)}"/></feComponentTransfer>
  </filter></svg>`);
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
  for (const w of [500, 600]) await document.fonts.load(`italic ${w} 20px "Cormorant"`, 'Дарите настроение 2027');
  const imgs = [...document.images];
  await Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = r; i.onerror = r; }))));
  await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
  const bad = imgs.filter((i) => !i.naturalWidth).map((i) => i.src);
  const report = applyCrops(document);
  for (const f of PENDING) f();
  window.REPORT = { bad, crops: report };
  document.title = 'ready';
}
