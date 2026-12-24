/* Общие детали: геометрия «Трио М», макет календаря на стене (пружины, люверс, сетки), направляющие.
   Пружина, люверс и стена перенесены из ../../src/lib.js (фото-версия), чтобы макеты выглядели одинаково. */

const HEAD = { W: 301, H: 214, B: 2 };   // файл шапки: рез 297×210 + вылеты 2 мм
const STRIP = { W: 301, H: 62 };         // файл полосы: 0–5 под сеткой, 5–10 тень, 10–50 поле, 50–60 пружина, 60–62 вылет
const MOCK = { W: 297, headH: 210, blockH: 200, gridH: 145, gap: 2.5 };
const EYE = { x: 150.5, y: 12, r: 3 };   // люверс в координатах файла шапки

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

// SVG-строку файла (в мм) превращаем в элемент нужного размера
function svgBox(svg, W, H) { return el('div', '', { width: mm(W), height: mm(H), position: 'relative' }, svg); }

// Направляющие: рез, безопасная зона, люверс, пружина
function headGuides() {
  const b = HEAD.B;
  return `<svg class="guides" width="301mm" height="214mm" viewBox="0 0 301 214">
    <rect x="${b}" y="${b}" width="297" height="210" fill="none" stroke="#ff2d55" stroke-width=".25"/>
    <rect x="${b + 2}" y="${b + 2}" width="293" height="198" fill="none" stroke="#00d084" stroke-width=".25" stroke-dasharray="1.2 .8"/>
    <rect x="0" y="${b + 200}" width="301" height="12" fill="rgba(255,45,85,.22)"/>
    <circle cx="${EYE.x}" cy="${EYE.y}" r="${EYE.r}" fill="rgba(255,45,85,.25)" stroke="#ff2d55" stroke-width=".3"/>
  </svg>`;
}
function stripGuides() {
  return `<svg class="guides" width="301mm" height="62mm" viewBox="0 0 301 62">
    <rect x="0" y="0" width="301" height="5" fill="rgba(255,45,85,.22)"/>
    <rect x="0" y="5" width="301" height="5" fill="rgba(255,200,0,.25)"/>
    <rect x="4" y="10" width="293" height="40" fill="none" stroke="#00d084" stroke-width=".25" stroke-dasharray="1.2 .8"/>
    <rect x="0" y="50" width="301" height="10" fill="rgba(255,45,85,.22)"/>
    <rect x="2" y="5" width="297" height="55" fill="none" stroke="#ff2d55" stroke-width=".25"/>
  </svg>`;
}

// ---------- Макет ----------
function trimmedHead(c) {
  const w = el('div', 'm-piece m-head', { width: mm(297), height: mm(210) });
  const h = svgBox(c.head(), 301, 214);
  Object.assign(h.style, { position: 'absolute', left: mm(-2), top: mm(-2) });
  w.append(h);
  return w;
}
function block(c, k) {
  const b = el('div', 'm-piece m-block', { width: mm(297), height: mm(200) });
  const sv = el('div', 'm-strip', { top: mm(140), height: mm(60) });
  const s = svgBox(c.strip(k), 301, 62);
  Object.assign(s.style, { position: 'absolute', left: mm(-2), top: 0 });
  sv.append(s);
  b.append(sv);
  b.append(img('assets/setki/' + c.grid + '-' + k + '.png', 'm-grid'));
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
function calendar(c, springColor = 'white') {
  const c0 = el('div', 'm-cal', { width: mm(297), height: mm(MOCK.headH + 3 * MOCK.blockH + 3 * MOCK.gap) });
  const h = trimmedHead(c); h.style.top = 0; c0.append(h);
  for (let k = 1; k <= 3; k++) {
    const b = block(c, k);
    b.style.top = mm(MOCK.headH + MOCK.gap + (k - 1) * (MOCK.blockH + MOCK.gap));
    c0.append(b);
  }
  for (let k = 0; k < 3; k++) c0.append(spring(MOCK.headH + k * (MOCK.blockH + MOCK.gap), MOCK.gap, springColor));
  c0.append(eyelet(148.5, 10));
  return c0;
}
// Шапка на стене: обрез, люверс и верх пружины
function headOnWall(c) {
  const box = el('div', 'drop', { width: mm(297), height: mm(216) });
  box.append(trimmedHead(c));
  const sp = spring(210, MOCK.gap, 'white');
  sp.style.clipPath = 'inset(0 0 calc(100% - 13.2mm) 0)';
  box.append(sp);
  box.append(eyelet(148.5, 10));
  return box;
}

async function settle() {
  await document.fonts.ready;
  for (const w of [400, 500, 600, 700, 800]) await document.fonts.load(`${w} 20px "Inter Tight"`, 'Строим 2027 Aquaservice +7 905');
  const imgs = [...document.images];
  await Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = r; i.onerror = r; }))));
  await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
  window.REPORT = { bad: imgs.filter((i) => !i.naturalWidth).map((i) => i.src) };
  document.title = 'ready';
}
