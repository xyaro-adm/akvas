/* Календарь Аквасервиса 2027, векторные концепции B («сюжет и инженерия»).
   Общая часть: тексты, пути, палитра, рамка шапки и полосы, макет календаря на стене.
   Все координаты в мм. Шапка: файл 301×214 (рез 297×210, вылеты по 2 мм). Полоса: файл 301×62. */

// ---------- Тексты (одни на все концепции) ----------
const T = {
  year: '2027',
  line: 'Строим бассейны и делаем для них автоматику',
  phone: '+7 905 017-00-01',
  site: 'aquaservice.pro',
  strips: {
    1: { h: 'Строим бассейны', h2: 'и монтируем оборудование' },
    2: { h: 'Обслуживаем бассейны', h2: 'круглый год' },
    3: { h: 'Делаем контроллер для бассейна', h2: 'Управление с телефона' },
  },
};
T.contacts = `${T.phone}  ·  ${T.site}`;

// ---------- Пути ----------
const P = {
  logo: '../../../logo/aquaservice_logo_blue.svg', // векторный логотип; белый получаем фильтром
  logoAspect: 5101 / 4801,
  qr: '../../../qr/variants/qr-01-tochki.svg',     // QR на https://aquaservice.pro, белое поле внутри
  grids: 'assets/setki/',
};
const GRIDS = {
  serebro: 'Серебряная', 'golubaya-serebro': 'Голубая с серебром', sinyaya: 'Синяя',
  oranzhevaya: 'Оранжевая', zoloto: 'Золото', zelenaya: 'Зелёная', bezhevaya: 'Бежевая с золотом',
};

// ---------- Палитра ----------
const C = {
  navy: '#102A83', navy2: '#0C2069', deep: '#081A4F', ink: '#0C1424',
  blue: '#2F64E0', blue2: '#4C86F0', sky: '#EAF2FF', sky2: '#D6E6FF', tile: '#F3F6FC',
  water: '#3E8EF0', water2: '#6FB2FF', water3: '#A9D4FF', foam: '#FFFFFF',
  signal: '#FF5A1F', ok: '#22B573', lcd: '#B9E86A',
  sand: '#EFE4D2', sand2: '#E2D2B8', sand3: '#CDB894',
  grey: '#9AA3B2', grey2: '#C9D0DB', grey3: '#E4E8EF', pipe: '#5B6577', pipe2: '#7C8698',
  white: '#FFFFFF', onDeep: '#A9C2E0', accentOnDeep: '#9EBBFF',
};

// ---------- Утилиты ----------
const mm = (v) => v + 'mm';
const Q = new URLSearchParams(location.search);
function el(tag, cls, css, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (css) Object.assign(e.style, css);
  if (html != null) e.innerHTML = html;
  return e;
}
const f2 = (v) => Math.round(v * 100) / 100;
// Ширина строки в мм (шрифты к этому моменту загружены: см. loadFonts в page.html)
const _cv = document.createElement('canvas').getContext('2d');
function tw(str, s, w = 500, ls = -0.01) {
  _cv.font = `${w} 100px "Inter Tight"`;
  return _cv.measureText(str).width / 100 * s + ls * s * (str.length - 1);
}
async function loadFonts() {
  for (const w of [400, 500, 600, 650, 700, 800]) await document.fonts.load(`${w} 20px "Inter Tight"`, 'Строим 2027 Aquaservice +7 905 ёЁ');
}
// Текст SVG. o: {x, y, s (кегль, мм), w (вес), c (цвет), a (anchor), ls (трекинг, em), op}
function tx(str, o) {
  const a = o.a || 'start';
  return `<text x="${f2(o.x)}" y="${f2(o.y)}" font-size="${o.s}" font-weight="${o.w || 500}" fill="${o.c || C.ink}" text-anchor="${a}"` +
    ` letter-spacing="${o.ls != null ? o.ls * o.s : -0.01 * o.s}"${o.op != null ? ` opacity="${o.op}"` : ''}${o.extra || ''}>${str}</text>`;
}
// Логотип: синий или белый (фильтр делает белым всё непрозрачное)
function logo(x, y, h, white) {
  const w = h * P.logoAspect;
  return `<image href="${P.logo}" x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" preserveAspectRatio="xMidYMid meet"${white ? ' filter="url(#toWhite)"' : ''}/>`;
}
function qr(x, y, s, r = 1.6) {
  return `<g><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${r}" fill="#fff"/>` +
    `<image href="${P.qr}" x="${x + s * 0.02}" y="${y + s * 0.02}" width="${s * 0.96}" height="${s * 0.96}"/></g>`;
}
const DEFS = `<defs>
  <filter id="toWhite" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
    <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"/>
  </filter>
</defs>`;

// SVG-обёртка нужного размера в мм
function svgWrap(W, H, inner, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="Inter Tight, sans-serif">${DEFS}${defs}${inner}</svg>`;
}

// ---------- Шапка и полоса ----------
const HEAD = { W: 301, H: 214, b: 2, eyelet: { x: 150.5, y: 12, r: 3 } };
const STRIP = { W: 301, H: 62 };

function buildHead(cid) {
  const c = CONCEPTS[cid];
  const head = el('div', 'head', { width: mm(HEAD.W), height: mm(HEAD.H) });
  head.innerHTML = svgWrap(HEAD.W, HEAD.H, c.head(), c.defs ? c.defs() : '');
  if (Q.get('guides')) head.insertAdjacentHTML('beforeend', svgWrap(HEAD.W, HEAD.H, headGuides()));
  return head;
}
function buildStrip(cid, n) {
  const c = CONCEPTS[cid];
  const s = el('div', 'strip', { width: mm(STRIP.W), height: mm(STRIP.H) });
  s.innerHTML = svgWrap(STRIP.W, STRIP.H, c.strip(n), c.defs ? c.defs() : '');
  if (Q.get('guides')) s.insertAdjacentHTML('beforeend', svgWrap(STRIP.W, STRIP.H, stripGuides()));
  return s;
}
function headGuides() {
  const b = HEAD.b;
  return `<g fill="none" stroke-width=".3">
    <rect x="${b}" y="${b}" width="297" height="210" stroke="#ff2d55"/>
    <rect x="${b + 2}" y="${b + 2}" width="293" height="198" stroke="#00d084" stroke-dasharray="1.5 1"/>
    <rect x="0" y="${b + 200}" width="301" height="12" fill="rgba(255,45,85,.22)" stroke="none"/>
    <circle cx="${HEAD.eyelet.x}" cy="${HEAD.eyelet.y}" r="3" fill="rgba(255,45,85,.3)" stroke="#ff2d55"/>
  </g>`;
}
function stripGuides() {
  return `<g fill="none" stroke-width=".3">
    <rect x="0" y="0" width="301" height="5" fill="rgba(255,45,85,.22)" stroke="none"/>
    <rect x="0" y="5" width="301" height="5" fill="rgba(255,200,0,.25)" stroke="none"/>
    <rect x="4" y="10" width="293" height="40" stroke="#00d084" stroke-dasharray="1.5 1"/>
    <rect x="0" y="50" width="301" height="10" fill="rgba(255,45,85,.22)" stroke="none"/>
    <rect x="2" y="5" width="297" height="55" stroke="#ff2d55"/>
  </g>`;
}

// ---------- Макет на стене (по шаблону ../src/lib.js) ----------
const MOCK = { headH: 210, blockH: 200, gridH: 145, gap: 2.5 };
function trimmedHead(cid) {
  const w = el('div', 'm-piece m-head', { width: mm(297), height: mm(210) });
  const h = buildHead(cid);
  Object.assign(h.style, { position: 'absolute', left: mm(-2), top: mm(-2) });
  w.append(h);
  return w;
}
function block(cid, k, grid) {
  const b = el('div', 'm-piece m-block', { width: mm(297), height: mm(200) });
  const sv = el('div', 'm-strip', { top: mm(140), height: mm(60) });
  const s = buildStrip(cid, k);
  Object.assign(s.style, { position: 'absolute', left: mm(-2), top: 0 });
  sv.append(s);
  b.append(sv);
  const g = el('img', 'm-grid'); g.src = P.grids + grid + '-' + k + '.png';
  b.append(g);
  return b;
}
// Пружина wire-o на стыке (из ../src/lib.js)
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
// Люверс Ø6 мм с гвоздём (из ../src/lib.js)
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
function calendar(cid, grid, springColor = 'white') {
  const c = el('div', 'm-cal', { width: mm(297), height: mm(MOCK.headH + 3 * MOCK.blockH + 3 * MOCK.gap) });
  const h = trimmedHead(cid); h.style.top = 0; c.append(h);
  for (let k = 1; k <= 3; k++) {
    const b = block(cid, k, grid);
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
  for (const w of [400, 500, 600, 700, 800]) await document.fonts.load(`${w} 20px "Inter Tight"`, 'Строим 2027 Aquaservice +7 905');
  const imgs = [...document.images];
  await Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = r; i.onerror = r; }))));
  await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
  // <image> внутри SVG: ждём, пока подгрузятся
  await new Promise((r) => setTimeout(r, 400));
  window.REPORT = { bad: imgs.filter((i) => !i.naturalWidth).map((i) => i.src) };
  document.title = 'ready';
}

const CONCEPTS = {};

// ---------- Контроллер Aquaservice спереди (вектор по нашему 3D-рендеру с сайта) ----------
// x, y — левый верхний угол корпуса, w — ширина корпуса (высота 1,25 w), antenna — антенна сверху справа
function controller(x, y, w, o = {}) {
  const h = w * 1.25, k = w / 20; // всё в долях ширины 20
  const s = (v) => f2(v * k);
  const lcd = o.lcd || ['', ''];
  return `<g transform="translate(${f2(x)} ${f2(y)})">
    ${o.antenna !== false ? `<line x1="${s(15.5)}" y1="${s(0.5)}" x2="${s(15.5)}" y2="${s(-6.5)}" stroke="#1B1F27" stroke-width="${s(0.9)}" stroke-linecap="round"/>
    <rect x="${s(14.9)}" y="${s(-0.6)}" width="${s(1.2)}" height="${s(1.2)}" fill="#B8862E"/>` : ''}
    <rect x="${s(0.5)}" y="${s(0.6)}" width="${s(20)}" height="${f2(h)}" rx="${s(1)}" fill="#000" opacity=".12"/>
    <rect x="0" y="0" width="${s(20)}" height="${f2(h)}" rx="${s(1)}" fill="#FBFCFE" stroke="#B9C2D0" stroke-width="${s(0.25)}"/>
    <rect x="${s(19)}" y="0" width="${s(1)}" height="${f2(h)}" rx="${s(.5)}" fill="#E3E8EF"/>
    <rect x="${s(1.6)}" y="${s(2.2)}" width="${s(1.6)}" height="${s(1.6)}" rx="${s(.2)}" fill="${C.navy}"/>
    <rect x="${s(3.7)}" y="${s(2.7)}" width="${s(5)}" height="${s(.6)}" rx="${s(.3)}" fill="${C.navy}"/>
    <rect x="${s(14.2)}" y="${s(2.1)}" width="${s(4)}" height="${s(1.8)}" rx="${s(.9)}" fill="none" stroke="${C.navy}" stroke-width="${s(.25)}"/>
    <rect x="${s(1.2)}" y="${s(5.2)}" width="${s(17.6)}" height="${s(5.6)}" rx="${s(.3)}" fill="#EEF1F5" stroke="#C9D0DB" stroke-width="${s(.15)}"/>
    <rect x="${s(1.9)}" y="${s(5.9)}" width="${s(7.2)}" height="${s(2.4)}" rx="${s(.25)}" fill="${C.lcd}" stroke="#7FA94A" stroke-width="${s(.12)}"/>
    ${lcd[0] ? `<text x="${s(2.3)}" y="${s(7)}" font-size="${s(.95)}" font-weight="600" fill="#2F4A14" font-family="Inter Tight">${lcd[0]}</text>` : `<rect x="${s(2.3)}" y="${s(6.4)}" width="${s(5)}" height="${s(.5)}" fill="#3D5A1E" opacity=".7"/>`}
    ${lcd[1] ? `<text x="${s(2.3)}" y="${s(8)}" font-size="${s(.95)}" font-weight="600" fill="#2F4A14" font-family="Inter Tight">${lcd[1]}</text>` : `<rect x="${s(2.3)}" y="${s(7.4)}" width="${s(3.6)}" height="${s(.5)}" fill="#3D5A1E" opacity=".7"/>`}
    <rect x="${s(1.9)}" y="${s(9)}" width="${s(1.4)}" height="${s(1)}" rx="${s(.2)}" fill="#fff" stroke="#C9D0DB" stroke-width="${s(.1)}"/>
    <rect x="${s(3.6)}" y="${s(9)}" width="${s(1.4)}" height="${s(1)}" rx="${s(.2)}" fill="#fff" stroke="#C9D0DB" stroke-width="${s(.1)}"/>
    <rect x="${s(5.3)}" y="${s(9)}" width="${s(1.4)}" height="${s(1)}" rx="${s(.2)}" fill="#fff" stroke="#C9D0DB" stroke-width="${s(.1)}"/>
    <rect x="${s(9.6)}" y="${s(6)}" width="${s(1.2)}" height="${s(1)}" rx="${s(.2)}" fill="#fff" stroke="#C9D0DB" stroke-width="${s(.1)}"/>
    <rect x="${s(9.6)}" y="${s(8.6)}" width="${s(1.2)}" height="${s(1)}" rx="${s(.2)}" fill="#fff" stroke="#C9D0DB" stroke-width="${s(.1)}"/>
    <rect x="${s(11.6)}" y="${s(5.6)}" width="${s(4)}" height="${s(4.6)}" rx="${s(.2)}" fill="#F7F9FB" stroke="#C9D0DB" stroke-width="${s(.12)}"/>
    <circle cx="${s(12.6)}" cy="${s(9.2)}" r="${s(.28)}" fill="${C.ok}"/>
    <circle cx="${s(13.6)}" cy="${s(9.2)}" r="${s(.28)}" fill="${C.ok}"/>
    <circle cx="${s(14.6)}" cy="${s(9.2)}" r="${s(.28)}" fill="#F2B233"/>
    <rect x="${s(16.1)}" y="${s(5.6)}" width="${s(1.1)}" height="${s(4.6)}" rx="${s(.2)}" fill="#F7F9FB" stroke="#C9D0DB" stroke-width="${s(.12)}"/>
    <rect x="${s(17.4)}" y="${s(5.6)}" width="${s(1.1)}" height="${s(4.6)}" rx="${s(.2)}" fill="#F7F9FB" stroke="#C9D0DB" stroke-width="${s(.12)}"/>
    <rect x="${s(1.2)}" y="${s(14.6)}" width="${s(17.6)}" height="${s(5.4)}" rx="${s(.3)}" fill="#EEF1F5" stroke="#C9D0DB" stroke-width="${s(.15)}"/>
    <rect x="${s(1.7)}" y="${s(15.1)}" width="${s(2.6)}" height="${s(4.4)}" rx="${s(.2)}" fill="#fff" stroke="#C9D0DB" stroke-width="${s(.1)}"/>
    <rect x="${s(4.5)}" y="${s(15.1)}" width="${s(2.6)}" height="${s(4.4)}" rx="${s(.2)}" fill="#fff" stroke="#C9D0DB" stroke-width="${s(.1)}"/>
    <rect x="${s(7.3)}" y="${s(15.1)}" width="${s(1.6)}" height="${s(4.4)}" rx="${s(.2)}" fill="#fff" stroke="#C9D0DB" stroke-width="${s(.1)}"/>
    <rect x="${s(9.1)}" y="${s(15.1)}" width="${s(1.6)}" height="${s(4.4)}" rx="${s(.2)}" fill="${C.navy}"/>
    <circle cx="${s(3)}" cy="${s(18.2)}" r="${s(.5)}" fill="none" stroke="#1B1F27" stroke-width="${s(.25)}"/>
    <circle cx="${s(5.8)}" cy="${s(18.2)}" r="${s(.5)}" fill="none" stroke="#1B1F27" stroke-width="${s(.25)}"/>
    <circle cx="${s(9.9)}" cy="${s(18.2)}" r="${s(.4)}" fill="none" stroke="#fff" stroke-width="${s(.22)}"/>
  </g>`;
}
