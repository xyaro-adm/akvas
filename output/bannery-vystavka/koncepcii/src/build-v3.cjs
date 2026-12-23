// Третий круг, K2 «Глубина»: ролл-апы «Контроллер» и «Строительство» (teksty.md, раздел 00, дословно).
// Каждый понятен сам по себе: заголовок прямо называет, что предлагают, никаких стрелок к соседу или к столу.
// node build-v3.cjs → src/k2-v3-*.html, ../k2-glubina/k2-v3-kontroller.png, k2-v3-stroitelstvo.png,
//                     вид с 5 м (1 px ≈ 3 мм) и лист ../k2-glubina/list-v3.png
// Высоты от пола при кассете 100 мм: y мм от верха видимого поля → h = 2100 − y.
//   главное 1,4–1,9 м (y 200–700) · призыв, QR, контакты 1,0–1,3 м (y 800–1100) · ниже 0,9 м (y > 1200) только картинки
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const SRC = __dirname, OUT = path.resolve(__dirname, '../k2-glubina');

// ---------- источник фото: ОДНА строка. Восстановленные кадры: '../../foto-v2/' ----------
const FOTO = process.env.FOTO || '../../foto-v2/';
// имена файлов; если в новой папке другое расширение (.png, .tif), файл найдётся по имени без расширения
const FILES = {
  baza: 'baza-otdyha-voda.jpg', sport: 'sport-25m.jpg',
  plenka: 'montazh-plenka.jpg', obvyazka: 'tehpom-filtry.jpg', shchit: 'shchit-front.jpg',
};
function foto(key) {
  const dir = path.resolve(SRC, FOTO), f = FILES[key];
  if (fs.existsSync(path.join(dir, f))) return FOTO + f;
  const stem = f.replace(/\.[^.]+$/, '');
  const alt = fs.existsSync(dir) && fs.readdirSync(dir).find((n) => n.replace(/\.[^.]+$/, '') === stem);
  if (!alt) throw new Error(`нет фото ${f} в ${dir}`);
  return FOTO + alt;
}

const A = {
  logo: '../../../../site/src/assets/img/logo-white.svg',
  qr: '../../../qr/qr-aquaservice-pro-blue.svg', // ведёт на https://aquaservice.pro
  box: 'assets/box-pro-cl-front.png', // 3718 × 4263, рендер PRO Cl (render_box.cjs), антенна сверху до 18 % высоты
  caustics: 'assets/caustics.png',
};

// ---------- тексты: teksty.md, раздел 00 ----------
const PHONE = '+7\u00A0905\u00A0017-00-01';
const CONTACT = `${PHONE} · aquaservice.pro`;
const T = {
  kontroller: {
    head: 'Контроллер<br>для бассейна',
    sub: 'Фильтрация, нагрев, долив и химия.<br>Управление с телефона',
    points: [
      ['clock', 'Фильтрация и нагрев по расписанию'],
      ['drop', 'Долив воды'],
      ['flask', 'Химия: pH, Redox, хлор'],
      ['stop', 'Сухой ход — остановит насос'],
      ['floor', 'Вода на полу — включит дренаж'],
      ['phone', 'Аварии сразу в телефоне'],
    ],
    proof: 'Сделали для своих бассейнов. Строим их 20 лет',
    cta: 'Контроллер работает на стенде.<br>Попробуйте',
    qrCap: 'Комплектации и схема подключения',
  },
  stroitelstvo: {
    head: '20 лет строим<br>бассейны',
    sub: 'Строим, монтируем оборудование и обслуживаем.<br>Контроллер сделали для своих объектов',
    photos: {
      baza: 'Бассейн на базе отдыха',
      sport: 'Муниципальный бассейн, ванна 25×16 м, 650 м³',
      plenka: 'Монтаж плёнки в чаше',
      obvyazka: 'Техпомещение: фильтры и обвязка',
      shchit: 'Щит управления с контроллером Aquaservice',
    },
    qrCap: 'Наши объекты',
  },
};
// неразрывный пробел после коротких слов и между числом и единицей
const np = (s) => s.replace(/(^|[\s(«>])(в|к|с|и|а|на|не|до|для|по|от|из|у|о|за|без|при|под|над|их) /gi, '$1$2\u00A0')
  .replace(/(\d) (м³|м|мм|см|°C|лет)(?=[\s,.;:<]|$)/g, '$1\u00A0$2').replace(/ — /g, '\u00A0— ');

// ---------- иконки пунктов: простые линии, 48 × 48 ----------
const WAVE = (y) => `M9 ${y}c2.5-2.4 5-2.4 7.5 0s5 2.4 7.5 0 5-2.4 7.5 0 5 2.4 7.5 0`;
const ICON = {
  clock: '<circle cx="24" cy="24" r="15"/><path d="M24 15.5v9l6.5 4"/>',
  drop: '<path d="M24 8.5c-5.8 7-10.2 12.8-10.2 18.4a10.2 10.2 0 0 0 20.4 0C34.2 21.3 29.8 15.5 24 8.5z"/><path d="M24 22.5v9.5M19.2 27.2h9.6"/>',
  flask: '<path d="M19 8.5h10M21.3 8.5v10.8L12.4 35a3.4 3.4 0 0 0 3 5h17.2a3.4 3.4 0 0 0 3-5l-8.9-15.7V8.5"/><path d="M15.8 30.5h16.4"/>',
  stop: '<circle cx="24" cy="24" r="15"/><rect x="18.3" y="18.3" width="11.4" height="11.4" rx="1.6" fill="currentColor" stroke="none"/>',
  floor: `<path d="${WAVE(13)}"/><path d="${WAVE(21)}"/><path d="M8 33h11.5M28.5 33H40"/><path d="M24 27v13.5M19.6 36.2 24 40.6l4.4-4.4"/>`,
  phone: '<rect x="15" y="7" width="18" height="34" rx="4.2"/><path d="M21.4 35.2h5.2"/><circle cx="34.5" cy="11.5" r="5.6" fill="#FF5A1F" stroke="#2F64E0" stroke-width="2.6"/>',
};
const icon = (k) => `<span class="ic"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg></span>`;

// ---------- схема бассейна в разрезе внизу «Строительства»: чаша, обвязка, техпомещение со щитом ----------
// картинка ниже 0,9 м, без текста; линии как на чертеже, вода — волна из логотипа
const WAVE_D = 'M 856.0,3474.0 C 1079.0,3385.0 1246.2,3386.1 1360.5,3473.5 C 1495.1,3576.4 1659.5,3579.4 1846.0,3479.5 C 2027.5,3382.3 2186.6,3396.8 2350.5,3489.5 C 2512.9,3581.4 2704.2,3577.9 2886.5,3490.5 C 3067.7,3403.6 3246.5,3410.1 3454.5,3497.0 C 3633.1,3571.6 3825.4,3569.2 4004.0,3493.0 C 4217.1,3402.1 4413.0,3383.0 4612.0,3476.0';
function logoWave(x0, x1, y, amp = 1, rep = 1) {
  const n = WAVE_D.match(/-?\d+\.?\d*/g).map(Number), p = [];
  for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]);
  const sx0 = p[0][0], sx1 = p[p.length - 1][0], ym = (p[0][1] + p[p.length - 1][1]) / 2;
  const span = (x1 - x0) / rep, k = span / (sx1 - sx0);
  let d = '';
  for (let r = 0; r < rep; r++) {
    const f = (q) => `${(x0 + r * span + (q[0] - sx0) * k).toFixed(1)},${(y + (q[1] - ym) * k * amp).toFixed(1)}`;
    if (!r) d += `M${f(p[0])}`;
    for (let i = 1; i < p.length; i += 3) d += ` C${f(p[i])} ${f(p[i + 1])} ${f(p[i + 2])}`;
  }
  return d;
}
function schema(y0) {
  // локальные координаты: x 0…850 мм, y от уровня борта (0) вниз
  const L = '#A9C2E0', P = '#6F9BFF';
  const inner = [[96, 6], [96, 190], [320, 190], [420, 320], [560, 320], [560, 6]];
  const outer = [[78, 0], [78, 208], [312, 208], [412, 338], [578, 338], [578, 0]];
  const pl = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const shell = `${pl(outer)} L${560},0 L560,6 ${inner.slice().reverse().map(([x, y]) => `L${x},${y}`).join(' ')} L96,0 Z`;
  const water = `${logoWave(96, 560, 16, 0.55, 2)} L560,320 L420,320 L320,190 L96,190 Z`;
  return `<svg class="abs schema" style="left:0;top:${y0 - 60}mm;width:850mm;height:${2060 - y0}mm" viewBox="0 -60 850 ${2060 - y0}">
  <defs>
    <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v9" stroke="${L}" stroke-width="1.3" opacity=".55"/></pattern>
    <linearGradient id="wat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5B8CFA" stop-opacity=".62"/><stop offset="1" stop-color="#2F64E0" stop-opacity=".32"/></linearGradient>
    <clipPath id="wclip"><path d="${water}"/></clipPath>
    <radialGradient id="scr" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9FC2FF" stop-opacity=".55"/><stop offset="1" stop-color="#9FC2FF" stop-opacity="0"/></radialGradient>
  </defs>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-10,0 H78 M578,0 H860" stroke="${L}" stroke-width="3" opacity=".7"/>
    <path d="${shell}" fill="url(#hatch)" stroke="${L}" stroke-width="2.6" opacity=".85"/>
    <path d="${water}" fill="url(#wat)" stroke="none"/>
    <image href="${A.caustics}" x="96" y="0" width="464" height="330" preserveAspectRatio="xMidYMid slice" clip-path="url(#wclip)" opacity=".5" style="mix-blend-mode:screen"/>
    <path d="${logoWave(96, 560, 16, 0.55, 2)}" stroke="#C3D8FF" stroke-width="3.4"/>
    <path d="M60,-2 h18 M578,-2 h18" stroke="${L}" stroke-width="5" stroke-dasharray="3 3" opacity=".8"/>
    <path d="M132,0 V-34 a14,14 0 0 1 28,0 V70 M152,0 V-34 a14,14 0 0 1 28,0 V70" stroke="${L}" stroke-width="3" opacity=".9"/>
    <path d="M140,28 h28 M140,52 h28" stroke="${L}" stroke-width="2.4" opacity=".7"/>
    <!-- техпомещение -->
    <path d="M640,40 V540 H835" stroke="${L}" stroke-width="2.6" opacity=".6"/>
    <path d="M640,540 h195" stroke="url(#hatch)" stroke-width="14" opacity=".9"/>
    <rect x="662" y="250" width="78" height="280" rx="38" stroke="${L}" stroke-width="3" fill="rgba(91,140,250,.16)"/>
    <path d="M674,530 v8 M728,530 v8" stroke="${L}" stroke-width="3"/>
    <circle cx="790" cy="504" r="26" stroke="${L}" stroke-width="3" fill="rgba(91,140,250,.16)"/>
    <path d="M790,478 h26 v-8" stroke="${L}" stroke-width="3"/>
    <!-- трубы: донный слив → насос → фильтр → возврат в чашу -->
    <path d="M500,338 V504 H764" stroke="${P}" stroke-width="7"/>
    <path d="M816,470 V390 H740" stroke="${P}" stroke-width="7"/>
    <path d="M701,250 V130 H578" stroke="${P}" stroke-width="7"/>
    <circle cx="500" cy="332" r="7" fill="${P}" stroke="none"/><circle cx="571" cy="130" r="7" fill="${P}" stroke="none"/>
    <!-- щит управления на стене техпомещения -->
    <circle cx="793" cy="182" r="76" fill="url(#scr)" stroke="none"/>
    <rect x="764" y="140" width="58" height="84" rx="5" fill="#EEF3FB" stroke="none"/>
    <rect x="771" y="150" width="44" height="17" rx="2" fill="#2F64E0" stroke="none"/>
    <path d="M774,182 h10 M790,182 h10 M774,194 h10 M790,194 h10" stroke="#9AA6B8" stroke-width="4"/>
    <circle cx="822" cy="140" r="7" fill="#FF5A1F" stroke="#0A1C57" stroke-width="2.4"/>
    <path d="M793,224 V474" stroke="${L}" stroke-width="2" stroke-dasharray="5 5" opacity=".8"/>
  </g></svg>`;
}

// ---------- страницы ----------
const LIM = 1200; // ниже этой линии (0,90 м от пола) только картинки и фон
const CSS = `
  .bg { background: radial-gradient(90% 50% at 50% 60%, rgba(41,121,255,.46) 0%, rgba(41,121,255,0) 70%), linear-gradient(180deg, #11308F 0%, #0A1C57 58%, #081A4F 100%); }
  .caus { position:absolute; inset:0; background: url(${A.caustics}) center/100% 100%; mix-blend-mode: screen; opacity:.2;
    -webkit-mask: linear-gradient(180deg, rgba(0,0,0,.45) 0%, rgba(0,0,0,.1) 30%, rgba(0,0,0,.5) 58%, #000 100%); }
  .logo { position:absolute; left: 382.5mm; top: 50mm; height: 80mm; }
  .head { position:absolute; left:0; width:850mm; top: 168mm; margin:0; text-align:center; color:#fff;
    font-size: 118mm; line-height:.9; font-weight: 640; letter-spacing: -.05em; }
  .sub { position:absolute; left:70mm; width:710mm; top: 398mm; margin:0; text-align:center; color: rgba(255,255,255,.86);
    font-size: 27mm; line-height:1.17; font-weight: 440; letter-spacing: -.012em; }
  /* призыв: QR слева, текст справа, группа по центру */
  .cta { position:absolute; left:0; width:850mm; top: 846mm; height: 130mm; display:flex; justify-content:center; align-items:center; gap: 26mm; }
  .qr-plate { width:130mm; height:130mm; border-radius: 11mm; background:#fff; display:grid; place-items:center; overflow:hidden;
    box-shadow: 0 24mm 40mm -22mm rgba(0,0,0,.55); }
  .qr-plate img { width:130mm; height:130mm; display:block; }
  .cta-t { flex:none; color:#fff; font-size: 31mm; line-height:1.06; font-weight: 640; letter-spacing:-.03em; }
  .cta-t .c { margin-top: 12mm; font-size: 22mm; font-weight: 520; letter-spacing:-.01em; color: var(--on-deep-2); white-space:nowrap; }
  .qrc { position:absolute; width: 190mm; text-align:center; font-size: 14.5mm; line-height:1.18; font-weight: 480; color: var(--on-deep-2); }
  /* «Контроллер»: пункты ровным списком с иконками */
  .list { position:absolute; left:0; width:850mm; top: 488mm; display:flex; justify-content:center; }
  .list ul { margin:0; padding:0; list-style:none; display:flex; flex-direction:column; gap: 8mm; }
  .list li { display:flex; align-items:center; gap: 16mm; height: 42mm; color:#fff; font-size: 27.5mm; font-weight: 520; letter-spacing:-.015em; white-space:nowrap; }
  .ic { flex:none; width:42mm; height:42mm; border-radius:50%; background: #2F64E0; color:#fff; display:grid; place-items:center;
    box-shadow: 0 0 0 1.4mm rgba(169,194,224,.28); }
  .ic svg { width: 30mm; height: 30mm; display:block; }
  .proof { position:absolute; left:0; width:850mm; top: 800mm; text-align:center; color: var(--on-deep-2); font-size: 24mm; font-weight: 540; letter-spacing:-.01em; }
  .glow { position:absolute; border-radius:50%; background: radial-gradient(closest-side, rgba(130,175,255,.5), rgba(130,175,255,.14) 55%, rgba(130,175,255,0)); }
  .box { position:absolute; display:block; filter: drop-shadow(0 26mm 30mm rgba(0,0,0,.45)); }
  /* «Строительство»: фото крупно, подпись под каждым */
  .photo { position:absolute; overflow:hidden; border-radius: 7mm; box-shadow: 0 0 0 1.6mm rgba(255,255,255,.88), 0 30mm 50mm -30mm rgba(0,0,0,.6); }
  .photo img { width:100%; height:100%; object-fit:cover; display:block; filter: brightness(1.06) saturate(1.05); }
  .cap { position:absolute; color:#fff; font-size: 16mm; line-height:1.18; font-weight: 500; letter-spacing:-.005em; }
  .cap.s { font-size: 14.5mm; }
`;
const page = (title, body) => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="common.css"><style>${CSS}</style></head><body>
<div class="page"><div class="bg"></div><div class="caus"></div><div class="vis">${body}</div></div>
<script>/* проверка: текст (.imp) не ниже ${LIM} мм видимого поля; разрешение фото по факту */
window.__check = () => { const mm = 96 / 25.4, vis = document.querySelector('.vis').getBoundingClientRect().top; const bad = [];
  document.querySelectorAll('.imp').forEach((e) => { const b = (e.getBoundingClientRect().bottom - vis) / mm; if (b > ${LIM} + 1) bad.push((e.className + ' ' + e.textContent.slice(0, 24)).trim() + ' ' + Math.round(b)); });
  const dpi = [...document.querySelectorAll('.photo img')].map((i) => { const r = i.getBoundingClientRect(); const w = r.width / mm, h = r.height / mm;
    const k = Math.max(w / i.naturalWidth, h / i.naturalHeight); return i.src.split('/').pop() + ' ' + Math.round(w) + '×' + Math.round(h) + ' мм ' + Math.round(25.4 / k) + ' dpi'; });
  const box = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round((r.top - vis) / mm), Math.round((r.bottom - vis) / mm)]; };
  const caps = [...document.querySelectorAll('.cap')].map((e) => Math.round((e.getBoundingClientRect().bottom - vis) / mm));
  return { bad, dpi, y: { caps: caps.length ? Math.max(...caps) : null, head: box('.head'), sub: box('.sub'), list: box('.list ul'), proof: box('.proof'), cta: box('.cta'), qrc: box('.qrc') } }; };</script></body></html>`;
const head = (t) => `<img class="logo" src="${A.logo}" alt="AQUA SERVICE"><h1 class="head imp">${np(t.head)}</h1><p class="sub imp">${np(t.sub)}</p>`;
const qr = `<div class="qr-plate"><img src="${A.qr}" alt="QR aquaservice.pro"></div>`;

function kontroller() {
  const t = T.kontroller;
  const BW = 720, BX = (850 - BW) / 2 + 8, BY = 1078; // бокс: антенна сверху, корпус с ≈ BY + 0,18 · высоты
  return page('K2 v3 · Контроллер', head(t)
    + `<div class="list"><ul class="imp">${t.points.map(([k, s]) => `<li>${icon(k)}<span>${np(s)}</span></li>`).join('')}</ul></div>`
    + `<div class="proof imp">${np(t.proof)}</div>`
    + `<div class="glow" style="left:-40mm;top:${BY + 60}mm;width:930mm;height:930mm"></div>`
    + `<img class="box" src="${A.box}" style="left:${BX}mm;top:${BY}mm;width:${BW}mm" alt="">`
    + `<div class="cta imp">${qr}<div class="cta-t"><div>${np(t.cta)}</div><div class="c">${CONTACT}</div></div></div>`
    + `<div class="qrc imp" id="qrc">${np(t.qrCap)}</div>`
    + `<script>/* подпись под QR, по центру плашки */ { const q = document.querySelector('.qr-plate').getBoundingClientRect(), mm = 96 / 25.4, v = document.querySelector('.vis').getBoundingClientRect();
      const c = document.getElementById('qrc'); c.style.left = ((q.left + q.width / 2 - v.left) / mm - 95) + 'mm'; c.style.top = ((q.bottom - v.top) / mm + 7) + 'mm'; }</script>`);
}

function stroitelstvo() {
  const t = T.stroitelstvo, C = t.photos;
  const X0 = 50, W = 750, G = 12;
  const ph = (k, x, y, w, h, pos) => `<div class="photo" style="left:${x}mm;top:${y}mm;width:${w}mm;height:${h}mm"><img src="${foto(k)}" style="object-position:${pos}" alt=""></div>`;
  const cap = (k, x, y, w, s = '') => `<div class="cap imp ${s}" style="left:${x + 2}mm;top:${y}mm;width:${w - 4}mm">${np(C[k])}</div>`;
  // два больших: 480–770, подписи 779–798; призыв с QR 846–976; три поменьше: 996–1158, подписи 1166–1200
  const BW = (W - G) / 2, BY = 480, BH = 290;
  const SW = (W - 2 * G) / 3, SY = 996, SH = 162;
  return page('K2 v3 · Строительство', head(t)
    + ph('baza', X0, BY, BW, BH, '30% 46%') + cap('baza', X0, BY + BH + 9, BW)
    + ph('sport', X0 + BW + G, BY, BW, BH, '44% 60%') + cap('sport', X0 + BW + G, BY + BH + 9, BW)
    + `<div class="cta imp">${qr}<div class="cta-t"><div>${np(t.qrCap)}</div><div class="c">${CONTACT}</div></div></div>`
    + [['plenka', '58% 50%'], ['obvyazka', '50% 46%'], ['shchit', '50% 24%']].map(([k, pos], i) => ph(k, X0 + i * (SW + G), SY, SW, SH, pos) + cap(k, X0 + i * (SW + G), SY + SH + 8, SW, 's')).join('')
    + (process.env.SCHEMA === '0' ? '' : schema(1300)));
}

// ---------- рендер ----------
const PX_MM = 96 / 25.4, SCALE = 1.4; // 850 × 2000 мм → 1190 × 2800 px
async function shoot(b, name, doc) {
  const f = path.join(SRC, `k2-v3-${name}.html`);
  fs.writeFileSync(f, doc);
  const p = await b.newPage({ viewport: { width: Math.ceil(850 * PX_MM), height: Math.ceil(2160 * PX_MM) }, deviceScaleFactor: SCALE / PX_MM });
  await p.goto('file://' + f);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForLoadState('networkidle');
  await p.waitForTimeout(200);
  const r = await p.evaluate(() => window.__check());
  const png = path.join(OUT, `k2-v3-${name}.png`);
  await p.screenshot({ path: png, clip: { x: 0, y: 10 * PX_MM, width: 850 * PX_MM, height: 2000 * PX_MM } });
  await p.close();
  console.log(`ok ${name}${r.bad.length ? ' | НИЖЕ 0,9 м: ' + r.bad.join(', ') : ''}\n   y: ${JSON.stringify(r.y)}${r.dpi.length ? '\n   ' + r.dpi.join('; ') : ''}`);
  return png;
}

// вид с 5 м: 1 px ≈ 3 мм, 850 × 2000 мм → 283 × 667 px (уменьшение готового PNG в браузере, со сглаживанием)
async function far(b, png) {
  const out = png.replace(/\.png$/, '-5m.png');
  const p = await b.newPage({ viewport: { width: 283, height: 667 }, deviceScaleFactor: 1 });
  await p.setContent(`<html><body style="margin:0"><img src="data:image/png;base64,${fs.readFileSync(png).toString('base64')}" style="width:283px;height:667px;display:block;image-rendering:auto"></body></html>`);
  await p.waitForTimeout(100);
  await p.screenshot({ path: out });
  await p.close();
  return out;
}

async function sheet(b, pngs, fars) {
  const W = 560, H = Math.round(W * 2000 / 850);
  const name = ['«Контроллер»', '«Строительство»'];
  const cell = (i) => `<div class="pair"><figure><figcaption><b>${name[i]}</b> 850 × 2000 мм</figcaption><img class="full" src="${path.basename(pngs[i])}"></figure>
    <figure class="far"><figcaption><b>Вид с 5 м</b><br>1 px ≈ 3 мм, масштаб 100 %</figcaption><img src="${path.basename(fars[i])}"></figure></div>`;
  const doc = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="../src/common.css"><style>
    body{width:max-content;height:auto;margin:0;background:#E9EDF3;font-family:'Inter Tight'}
    .top{padding:44px 60px 0;white-space:nowrap;font-size:38px;font-weight:640;letter-spacing:-.03em;color:#102A83}
    .top span{font-size:22px;font-weight:460;color:#4F5A68;letter-spacing:0;margin-left:18px}
    .wrap{padding:34px 60px 60px;display:flex;gap:90px}
    .pair{display:flex;gap:34px;align-items:flex-start}
    figure{margin:0}
    figcaption{height:58px;font-size:19px;line-height:1.25;color:#4F5A68}
    figcaption b{color:#102A83;font-weight:650}
    img.full{display:block;width:${W}px;height:${H}px;box-shadow:0 18px 40px -22px rgba(8,26,79,.45)}
    .far{width:283px} .far figcaption{white-space:nowrap}
    .far img{display:block;width:283px;height:667px;image-rendering:auto;box-shadow:0 12px 28px -18px rgba(8,26,79,.45)}
  </style></head><body><div class="top">K2 «Глубина» · третий круг <span>каждый ролл-ап понятен сам по себе; справа от каждого — как он виден с 5 м</span></div>
  <div class="wrap">${cell(0)}${cell(1)}</div></body></html>`;
  const f = path.join(OUT, '_list-v3.html');
  fs.writeFileSync(f, doc);
  const p = await b.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1 });
  await p.goto('file://' + f);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForLoadState('networkidle');
  await p.screenshot({ path: path.join(OUT, 'list-v3.png'), fullPage: true });
  await p.close();
  fs.unlinkSync(f);
}

(async () => {
  const b = await chromium.launch();
  const pngs = [await shoot(b, 'kontroller', kontroller()), await shoot(b, 'stroitelstvo', stroitelstvo())];
  const fars = [];
  for (const p of pngs) fars.push(await far(b, p));
  await sheet(b, pngs, fars);
  console.log('ok list-v3.png');
  await b.close();
})();
