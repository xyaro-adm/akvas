/* Календарь Аквасервиса 2027, «Трио Стандарт (М)». Шаблоны шапки и полос + сборка макетов.
   Все координаты в мм. Шапка: файл 301×214 (вылеты 2 мм). Полоса: файл 301×62. */

// ---------- Настройки ----------
const CFG = {
  // исходные кадры 3520×2336 (в output не копируем): можно подменить параметром ?photos=/путь/
  photoDir: '/tmp/claude-0/s/979590799962/scratchpad/cal/gen/',
  gridDir: 'assets/setki/',
  logo: '../../logo/aquaservice_logo_blue.svg',      // векторный логотип; белый получаем фильтром (одна заливка → белая)
  logoAspect: 5101 / 4801,
  qr: '../../qr/variants/qr-01-tochki.svg',          // QR «точки» на https://aquaservice.pro, белое поле внутри SVG
  device: '../../../site/src/assets/img/blok-pro-cl.webp', // контроллер, рендер нашей 3D-модели с сайта (835×473, фон прозрачный)
};

// ---------- Тексты (черновик Миши, дословно) ----------
const T = {
  year: '2027',
  tagline: 'Монтаж · автоматизация · обслуживание бассейнов',
  contacts: '8 (4742) 225-997 · aquaservice.pro',
};

// ---------- Варианты шапки ----------
// photo — кадр; y — вертикальный сдвиг кропа в % (0 — верх кадра, 100 — низ); x — горизонтальный, z — увеличение (1 = кадр во всю ширину, ~297 dpi).
// fade — высота затемнения над плашкой, мм. grid — цвет сетки в макете календаря.
const VARIANTS = {
  1: { title: 'Брат и сестра прыгают в бассейн', photo: '02.png', main: '01.png', x: 100, y: 0, z: 1.06, fade: 36, grid: 'sinyaya' },
  2: { title: 'Девочка смеётся, капли в контровом свете', photo: '04.png', main: '04.png', x: 50, y: 32, z: 1, fade: 36, grid: 'sinyaya' },
  3: { title: 'Семья на краю бассейна на закате', photo: '05.png', main: '05.png', x: 50, y: 40, z: 1, fade: 36, grid: 'sinyaya' },
  4: { title: 'Мальчик прыгает «бомбочкой»', photo: '07.png', main: '07.png', x: 50, y: 30, z: 1, fade: 36, grid: 'golubaya-serebro' },
  5: { title: 'Зима: крытый бассейн в доме', photo: '10.png', main: '10.png', x: 50, y: 100, z: 1, fade: 30, grid: 'golubaya-serebro' },
  6: { title: 'Вид сверху: дети на надувных кругах', photo: '12.png', main: '12.png', x: 50, y: 50, z: 1, fade: 36, grid: 'golubaya-serebro' },
};
const GRIDS = { 'golubaya-serebro': 'Голубая с серебром', sinyaya: 'Синяя' };

// ---------- Полосы ----------
const STRIPS = {
  1: { h: ['Строим бассейны', 'и монтируем оборудование'], pic: 'assets/polosy/1-tehpomeshchenie.jpg', pos: '30% 50%' },
  2: { h: ['Обслуживаем бассейны', 'круглый год'], pic: 'assets/polosy/2-zima.jpg', pos: '50% 50%' },
  3: { h: ['Контроллер Aquaservice:', 'весь бассейн в одном устройстве'], sub: 'Сам ведёт фильтрацию, нагрев, долив и химию', device: true, qr: true },
};

// ---------- Геометрия ----------
const HEAD = { W: 301, H: 214, bleed: 2, bandTop: 174 };          // плашка с текстом с 174 мм файла (172 мм от реза)
const STRIP = { W: 301, H: 62, under: 5 };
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

// ---------- Шапка ----------
function buildHead(v, opt = {}) {
  // ?photo=01.png&x=..&y=..&z=..&fade=.. в адресе — подобрать кроп, не трогая VARIANTS
  const ov = {};
  for (const k of ['photo', 'x', 'y', 'z', 'fade']) if (Q.has(k)) ov[k] = k === 'photo' ? Q.get(k) : +Q.get(k);
  const V = Object.assign({}, VARIANTS[v], opt, ov);
  const head = el('div', 'head');
  const phH = HEAD.bandTop + 2;
  const ph = el('div', 'ph', { height: mm(phH) });
  const photo = img(photoDir() + V.photo);
  ph.append(photo);
  head.append(ph);
  // кроп считаем после загрузки: кадр покрывает окно 301×phH, z — доп. увеличение, x/y — сдвиг в %
  photo.dataset.crop = JSON.stringify({ W: HEAD.W, H: phH, x: V.x, y: V.y, z: V.z, v });
  head.append(el('div', 'fade', { top: mm(HEAD.bandTop - V.fade), height: mm(V.fade + 0.5) }));
  const band = el('div', 'band', { top: mm(HEAD.bandTop) });
  head.append(band);
  // логотип (белый), разделитель, подпись и контакты, год
  const lh = 24.6, lw = lh * CFG.logoAspect; // «SERVICE» в логотипе ≈ 7 pt
  head.append(img(CFG.logo, 'logo', { left: mm(12), top: mm(176.6), height: mm(lh), width: mm(lw) }));
  head.append(el('div', 'div', { left: mm(12 + lw + 7.2), top: mm(179.4), height: mm(19) }));
  const tx = 12 + lw + 14.2;
  head.append(el('p', 'tag', { left: mm(tx), top: mm(181.25), fontSize: mm(6.4) }, T.tagline));
  head.append(el('p', 'cont', { left: mm(tx), top: mm(190.8), fontSize: mm(5.0) }, T.contacts));
  head.append(el('p', 'year', { right: mm(12), top: mm(174.7), fontSize: mm(29) }, T.year));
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

// ---------- Полоса ----------
function buildStrip(n) {
  const S = STRIPS[n];
  const s = el('div', 'strip');
  if (S.pic) {
    const p = el('div', 'pic');
    p.append(img(S.pic, '', { objectPosition: S.pos }));
    s.append(p);
  }
  if (S.device) {
    const dh = 39.6, dw = dh * 835 / 473; // по альфе: антенна сверху с 10,9 мм, корпус кончается на 49,3 мм
    const dx = 2 + (108 - 2 - dw) / 2;     // по центру левой колонки, как фото в полосах 1–2
    s.append(el('div', 'glow', { left: mm(dx + dw / 2 - 62), top: mm(-8), width: mm(124), height: mm(78) }));
    s.append(img(CFG.device, 'device', { left: mm(dx), top: mm(10.1), height: mm(dh), width: mm(dw) }));
  }
  const txL = 114, txR = 258;
  const t = el('div', 'txt', { left: mm(txL), width: mm(txR - txL) });
  t.append(el('h2', '', null, `${S.h[0]}<br><span class="l2">${S.h[1]}</span>`));
  if (S.sub) t.append(el('p', 'sub', null, S.sub));
  t.append(el('p', 'cont', null, T.contacts));
  s.append(t);
  // правая колонка: QR (полоса 3) или белый логотип того же размера (полосы 1–2)
  if (S.qr) {
    const q = el('div', 'qr', { left: mm(266), top: mm(16), width: mm(28), height: mm(28) });
    q.append(img(CFG.qr));
    s.append(q);
  } else {
    const lw = 28, lh = lw / CFG.logoAspect;
    s.append(img(CFG.logo, 'slogo', { left: mm(266), top: mm(30 - lh / 2), width: mm(lw), height: mm(lh) }));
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
function trimmedHead(v, opt) {
  const w = el('div', 'm-piece m-head', { width: mm(297), height: mm(210) });
  const h = buildHead(v, opt);
  Object.assign(h.style, { position: 'absolute', left: mm(-2), top: mm(-2) });
  w.append(h);
  return w;
}
function block(k, grid) {
  const b = el('div', 'm-piece m-block', { width: mm(297), height: mm(200) });
  const sv = el('div', 'm-strip', { top: mm(140), height: mm(60) });
  const s = buildStrip(k);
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
  const hu = 8 - 4.6, hl = 8 + gap + 4.6; // центры отверстий в координатах svg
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
  const c = el('div', 'm-cal', { width: mm(297), height: mm(MOCK.headH + 3 * MOCK.blockH + 3 * MOCK.gap) });
  const h = trimmedHead(v); h.style.top = 0; c.append(h);
  for (let k = 1; k <= 3; k++) {
    const b = block(k, grid);
    b.style.top = mm(MOCK.headH + MOCK.gap + (k - 1) * (MOCK.blockH + MOCK.gap));
    c.append(b);
  }
  for (let k = 0; k < 3; k++) {
    const yU = MOCK.headH + k * (MOCK.blockH + MOCK.gap);
    c.append(spring(yU, MOCK.gap, springColor));
  }
  c.append(eyelet(148.5, 10));
  return c;
}

// ---------- Ожидание загрузки ----------
async function settle() {
  await document.fonts.ready;
  await document.fonts.load('600 20px "Inter Tight"', 'Монтаж 2027 Aquaservice');
  await document.fonts.load('500 20px "Inter Tight"', '8 (4742) 225-997 · aquaservice.pro');
  const imgs = [...document.images];
  await Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = r; i.onerror = r; }))));
  await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
  const bad = imgs.filter((i) => !i.naturalWidth).map((i) => i.src);
  const report = applyCrops(document);
  window.REPORT = { bad, crops: report };
  document.title = 'ready';
}
