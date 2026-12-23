// Направление D1 «Чертёж». Ролл-ап — лист рабочей документации бассейнщика: миллиметровка, рамка, штамп,
// линии #102A83. У каждого варианта свой тип чертежа:
// 1А разнесённый вид бокса со спецификацией · 1Б мнемосхема с точками аварий · 1В схема «четыре прибора → один»
// 2А разрез чаши, труба идёт через весь лист к техпомещению · 2Б план ванны 25×16 м в масштабе 1:50
// 2В цепочка «чаша → щит → телефон», фото объекта внутри чертежа.
const fs = require('fs'), path = require('path');
const { P, np, PHONE, SITE, T, F, wave, ARR } = require('./lib.cjs');

const B = 'var(--brand)', AC = 'var(--accent)', SG = 'var(--signal)';
const anchors = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, 'assets', `line-${n}.json`), 'utf8'));

// ---------- общие куски листа ----------
const head = (t, sub) => `<img class="logo" src="${P.logoBlue}" alt=""><div class="label">${np(t.label)}${sub ? `<small>${sub}</small>` : ''}</div>`;
const stamp = (n, what) => `<div class="stamp">
  <div><img src="${P.logoBlue}" alt=""></div>
  <div><b>Аквасервис · ролл-ап ${n} из 2</b>${what}</div>
  <div><b>Лист</b>${n}</div>
  <div><b>Сайт</b>${SITE}</div></div>`;
const qr = (x, y, cap, tag = 'Сканируйте') => (x = Math.max(x, 613), `<div class="qr" style="left:${x}mm;top:${y}mm"><div class="pl"><img src="${P.qrBlue}" alt=""></div><p><b>${tag}</b>${np(cap)}</p></div>`);
const contact = (y, x = 45) => `<div class="contact" style="left:${x}mm;top:${y}mm">${PHONE} · ${SITE}</div>`;
const pts = (y, items, { w = 560, num = true, al = false, cls = '' } = {}) => `<ul class="pts ${cls}" style="top:${y}mm;width:${w}mm" data-fit="pts">${items.map((s, i) => `<li><i class="${al ? 'al' : ''}">${num ? i + 1 : ''}</i><span>${s}</span></li>`).join('')}</ul>`;

// svg-примитивы, координаты в мм видимого поля
const svg = (inner, defs = '') => `<svg class="draw" viewBox="0 0 850 2000" xmlns="http://www.w3.org/2000/svg"><defs>
<pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" stroke="#102A83" stroke-width="1.1"/></pattern>
<pattern id="hatchS" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#102A83" stroke-width=".8"/></pattern>
<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#102A83"/></marker>
${defs}</defs>${inner}</svg>`;
const frame = () => `<rect x="25" y="40" width="800" height="1920" fill="none" stroke="${B}" stroke-width="1.6"/>`;
const ln = (x1, y1, x2, y2, w = 2, c = B, extra = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const pl = (pts, w = 2, c = B, extra = '') => `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
const tx = (x, y, s, { size = 16, w = 650, c = AC, anchor = 'start', ls = 0.12, up = true, rot = 0 } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${w}" fill="${c}" text-anchor="${anchor}" letter-spacing="${ls * size}" ${rot ? `transform="rotate(${rot} ${x} ${y})"` : ''}>${up ? s.toUpperCase() : s}</text>`;
// позиция: кружок с номером
const bub = (x, y, n, { al = false, r = 24 } = {}) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="${al ? SG : '#fff'}" stroke="${al ? SG : B}" stroke-width="2.6"/>
  <text x="${x}" y="${y + r * 0.38}" font-size="${r * 1.08}" font-weight="700" fill="${al ? '#fff' : B}" text-anchor="middle">${n}</text></g>`;
const dot = (x, y, r = 4.5, c = B) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
// размерная линия с засечками 45°, надпись над линией
function dimH(x1, x2, y, label, { ext = 0, up = true, size = 20 } = {}) {
  const t = 7;
  return `<g stroke="${B}" stroke-width="1.1" fill="none">
    ${ext ? `<line x1="${x1}" y1="${y - (up ? -ext : ext)}" x2="${x1}" y2="${y + (up ? -8 : 8)}"/><line x1="${x2}" y1="${y - (up ? -ext : ext)}" x2="${x2}" y2="${y + (up ? -8 : 8)}"/>` : ''}
    <line x1="${x1 - 12}" y1="${y}" x2="${x2 + 12}" y2="${y}"/>
    <line x1="${x1 - t}" y1="${y + t}" x2="${x1 + t}" y2="${y - t}" stroke-width="2.2"/><line x1="${x2 - t}" y1="${y + t}" x2="${x2 + t}" y2="${y - t}" stroke-width="2.2"/></g>
    ${tx((x1 + x2) / 2, y - 8, label, { size, w: 600, c: B, anchor: 'middle', ls: 0.02, up: false })}`;
}
function dimV(x, y1, y2, label, { ext = 0, size = 20 } = {}) {
  const t = 7;
  return `<g stroke="${B}" stroke-width="1.1" fill="none">
    ${ext ? `<line x1="${x - ext}" y1="${y1}" x2="${x + 8}" y2="${y1}"/><line x1="${x - ext}" y1="${y2}" x2="${x + 8}" y2="${y2}"/>` : ''}
    <line x1="${x}" y1="${y1 - 12}" x2="${x}" y2="${y2 + 12}"/>
    <line x1="${x - t}" y1="${y1 + t}" x2="${x + t}" y2="${y1 - t}" stroke-width="2.2"/><line x1="${x - t}" y1="${y2 + t}" x2="${x + t}" y2="${y2 - t}" stroke-width="2.2"/></g>
    ${tx(x - 9, (y1 + y2) / 2, label, { size, w: 600, c: B, anchor: 'middle', ls: 0.02, up: false, rot: -90 })}`;
}
// символы мнемосхемы
const pump = (x, y, r = 38) => `<g stroke="${B}" stroke-width="2.6" fill="#fff"><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x - r * 0.55},${y - r * 0.62} L${x + r * 0.85},${y} L${x - r * 0.55},${y + r * 0.62} z" fill="none"/></g>`;
const valve = (x, y, s = 22) => `<g stroke="${B}" stroke-width="2.6" fill="#fff"><path d="M${x - s},${y - s * 0.7} L${x + s},${y + s * 0.7} L${x + s},${y - s * 0.7} L${x - s},${y + s * 0.7} z"/><line x1="${x}" y1="${y}" x2="${x}" y2="${y - s * 1.3}"/><rect x="${x - s * 0.55}" y="${y - s * 1.3 - 10}" width="${s * 1.1}" height="10"/></g>`;
const filter = (x, y, w = 78, h = 170) => `<g stroke="${B}" stroke-width="2.6" fill="#fff"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${w / 2}"/><line x1="${x - w / 2 + 8}" y1="${y + h * 0.12}" x2="${x + w / 2 - 8}" y2="${y + h * 0.12}" stroke-width="1.2" stroke-dasharray="6 5"/><rect x="${x - w / 2 + 10}" y="${y + h * 0.12}" width="${w - 20}" height="${h * 0.3}" fill="url(#hatchS)" stroke="none"/></g>`;
const heater = (x, y, w = 96, h = 70) => `<g stroke="${B}" stroke-width="2.6" fill="#fff"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="6"/>
  <polyline fill="none" points="${[...Array(7)].map((_, i) => `${x - w / 2 + 12 + i * (w - 24) / 6},${y + (i % 2 ? -h * 0.22 : h * 0.22)}`).join(' ')}"/></g>`;
// фото «видом» на листе
const view = (x, y, w, h, f, tag, cap, pos = 'center') => `<figure class="view" style="left:${x}mm;top:${y}mm;width:${w}mm;height:${h}mm;margin:0">
  <div class="ph" style="background-image:url(${P.foto(f.f)});background-position:${pos}"></div>${tag ? `<span class="tag">${tag}</span>` : ''}${cap ? `<figcaption>${np(cap)}</figcaption>` : ''}</figure>`;
// контурный рисунок бокса: файл, левый верхний угол и высота в мм → img + функция перевода точек
function line(n, x, y, h) {
  const A = anchors(n), [pw, ph] = A._size, k = h / ph, w = pw * k;
  return { html: `<img src="${P.a(`line-${n}.png`)}" style="position:absolute;left:${x}mm;top:${y}mm;height:${h}mm;width:${w}mm" alt="">`, w, at: (key) => [x + A[key][0] * k, y + A[key][1] * k], k };
}

// ---------- 1А: разнесённый вид со спецификацией ----------
function v1a() {
  const t = T['1a'];
  const D = line('line-explode-b', 50, 1262, 595);
  const at = D.at;
  const L = (key, bx, by, n) => { const [ax, ay] = at(key); return pl([[ax, ay], [bx, by]], 1.6) + dot(ax, ay, 5) + bub(bx, by, n); };
  const axis = (a, b) => { const [x1, y1] = at(a), [x2, y2] = at(b); return ln(x1, y1, x2, y2, 1.2, AC, 'stroke-dasharray="26 6 3 6"'); };
  return `
  ${svg(frame() + axis('axbT', 'axcT') + axis('axbB', 'axcB'))}
  ${D.html}
  ${svg(`
    ${L('antenna', 290, 1284, 4)}
    ${L('ctrl0', 433, 1284, 1)}
    ${L('relay2', 576, 1284, 3)}
    ${L('ph4', 300, 1790, 2)}
    ${tx(48, 1846, 'Разнесённый вид · Aquaservice PRO Cl', { size: 15 })}
  `)}
  ${head(t)}
  <h1 class="h" style="top:262mm;font-size:124mm">Контроллер,<br>который сам<br>управляет<br>бассейном</h1>
  <p class="sub" style="top:728mm;width:660mm">${np(t.sub)}</p>
  <p class="cta" style="top:830mm">Живой контроллер на&nbsp;стенде.<br>Попробуйте сами</p>
  ${pts(950, t.points.map(np))}
  ${qr(600, 950, t.qr)}
  ${contact(1192)}
  ${stamp(1, 'Контроллер Aquaservice')}`;
}

// ---------- 1Б: мнемосхема, на которой можно устроить аварию ----------
function v1b() {
  const t = T['1b'];
  const C = line('line-front', 612, 1250, 290);
  const [ax, ay] = C.at('antenna');
  // чаша
  const x0 = 60, x1 = 420, yt = 1200, yw = 1222, yb = 1330, wt = 16;
  const bowl = `
    <path d="M${x0 - wt},${yt} V${yb + wt} H${x1 + wt} V${yt} H${x1} V${yb} H${x0} V${yt} z" fill="url(#hatch)" stroke="${B}" stroke-width="2.4"/>
    <path d="${wave(x0, x1, yw, { amp: 0.8, rep: 2 })} L${x1},${yb} L${x0},${yb} z" fill="rgba(47,100,224,.10)" stroke="none"/>
    <path d="${wave(x0, x1, yw, { amp: 0.8, rep: 2 })}" fill="none" stroke="${B}" stroke-width="2.4"/>`;
  // трубы: донный слив → насос → фильтр → нагрев → возврат
  const pipes = `
    ${pl([[150, yb + wt], [150, 1720], [142, 1720]], 3.2)}
    ${pl([[150, 1720], [192, 1720]], 3.2)}
    ${pl([[268, 1720], [300, 1720], [300, 1600], [336, 1600]], 3.2)}
    ${pl([[336, 1600], [336, 1640]], 3.2)}
    ${pl([[374, 1700], [374, 1740], [430, 1740], [430, 1720], [452, 1720]], 3.2)}
    ${pl([[548, 1720], [575, 1720], [575, 1290], [x1 + wt, 1290]], 3.2)}
    ${pl([[560, 1178], [395, 1178], [395, yw - 6]], 3.2)}`;
  const equip = `${pump(230, 1720, 38)}${filter(355, 1685, 76, 170)}${heater(500, 1720, 96, 70)}${valve(490, 1178, 20)}`;
  // пол техпомещения, вода на полу, дренаж
  const floor = `
    <rect x="45" y="1800" width="760" height="22" fill="url(#hatch)"/>${ln(45, 1800, 805, 1800, 2.4)}
    <path d="M610,1798 C625,1786 660,1784 690,1790 C715,1795 740,1792 760,1798 Z" fill="rgba(47,100,224,.22)" stroke="${B}" stroke-width="1.6"/>
    ${[[640, 1760], [672, 1745], [705, 1765]].map(([x, y]) => `<path d="M${x},${y - 12} C${x + 7},${y - 2} ${x + 7},${y + 6} ${x},${y + 6} C${x - 7},${y + 6} ${x - 7},${y - 2} ${x},${y - 12} z" fill="rgba(47,100,224,.35)" stroke="${B}" stroke-width="1.4"/>`).join('')}`;
  // сигнальные линии от щита
  const sig = `<g stroke="${AC}" stroke-width="1.6" stroke-dasharray="9 7" fill="none">
    <polyline points="640,${1250 + 290} 640,1600 230,1600 230,1682"/>
    <polyline points="700,${1250 + 290} 700,1770"/>
    <polyline points="${612},1300 490,1300 490,1205"/></g>`;
  // связь
  const radio = [26, 46, 66].map((r) => `<path d="M${ax + r * 0.7},${ay - r * 0.7} A${r},${r} 0 0 1 ${ax + r * 0.7},${ay + r * 0.7}" transform="rotate(-90 ${ax} ${ay})" fill="none" stroke="${AC}" stroke-width="2.2" stroke-linecap="round"/>`).join('');
  return `
  ${svg(frame() + bowl + pipes + floor + sig + radio + equip + `
    ${tx(45, 1162, 'Мнемосхема · точки аварий', { size: 15 })}
    ${bub(230, 1655, 1, { al: true })}${bub(735, 1720, 2, { al: true })}${bub(545, 1135, 3, { al: true })}${bub(ax - 70, ay - 40, 4, { al: true })}
    ${tx(230, 1785, 'насос', { size: 14, anchor: 'middle' })}${tx(355, 1785, 'фильтр', { size: 14, anchor: 'middle' })}${tx(500, 1785, 'нагрев', { size: 14, anchor: 'middle' })}
    ${tx(240, 1286, 'чаша', { size: 14, anchor: 'middle', c: B })}${tx(578, 1186, 'долив', { size: 14, c: AC })}
  `)}
  ${C.html}
  ${head(t)}
  <h1 class="h" style="top:282mm;font-size:184mm;line-height:.86">Устройте<br>аварию</h1>
  ${svg(`<path d="M45,640 H330 L348,616 L372,664 L390,640 H${45 + 419 * 1.84 * 0.99}" fill="none" stroke="${SG}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>`)}
  <p class="sub" style="top:684mm;width:700mm">Перед вами живой контроллер.<br>${np('Задайте условия сами')}</p>
  <ul class="pts" style="top:790mm;width:560mm" data-fit="pts">${t.events.map(([a, b], i) => `<li><i class="al">${i + 1}</i><span><b>${a}</b>${ARR(2.8)}${b}</span></li>`).join('')}</ul>
  ${qr(600, 790, t.qr)}
  <p class="cta" style="top:1036mm">${t.cta}</p>
  ${contact(1092)}
  ${stamp(1, 'Контроллер Aquaservice')}`;
}

// ---------- 1В: четыре прибора → один контроллер ----------
function v1c() {
  const t = T['1c'];
  const C = line('line-front', 556, 1300, 410);
  const ghosts = ['Блок управления', 'Станция дозации', 'Блок переливной ёмкости', 'Блок аттракционов'];
  const gy = (i) => 1290 + i * 128, gw = 250, gh = 96;
  const box = ghosts.map((g, i) => `
    <rect x="60" y="${gy(i)}" width="${gw}" height="${gh}" rx="8" fill="#fff" stroke="${AC}" stroke-width="2" stroke-dasharray="10 7"/>
    <rect x="76" y="${gy(i) + 18}" width="54" height="24" fill="none" stroke="${AC}" stroke-width="1.6"/>
    ${[0, 1, 2].map((j) => `<circle cx="${150 + j * 18}" cy="${gy(i) + 30}" r="5" fill="none" stroke="${AC}" stroke-width="1.6"/>`).join('')}
    ${tx(76, gy(i) + 76, g, { size: 17, w: 600, c: AC, ls: 0, up: false })}
    ${pl([[60 + gw, gy(i) + gh / 2], [400, gy(i) + gh / 2], [400, 1505], [470, 1505]], 2.2, AC)}
    ${dot(400, gy(i) + gh / 2, 4.5, AC)}`).join('');
  return `
  ${svg(frame() + box + `
    ${pl([[470, 1505], [548, 1505]], 4, B, 'marker-end="url(#ar)"')}
    ${tx(60, 1268, 'Обычно: четыре прибора, четыре меню', { size: 15 })}
    ${tx(556, 1268, 'PRO: один контроллер', { size: 15, c: B })}
    ${tx(700, 1758, 'одно меню · одна схема', { size: 15, c: B, anchor: 'middle' })}
  `)}
  ${C.html}
  ${head(t)}
  <h1 class="h" style="top:300mm;font-size:128mm">Весь бассейн<br>в&nbsp;одном<br>контроллере</h1>
  <p class="sub" style="top:672mm;width:620mm">${np(t.sub)}</p>
  ${pts(790, t.points.map(np))}
  ${qr(600, 790, t.qr)}
  <p class="cta" style="top:1060mm">Пройдите меню<br>${np('на живом контроллере')}</p>
  ${contact(1160)}
  ${stamp(1, 'Контроллер Aquaservice')}`;
}

// ---------- 2А: разрез чаши, труба через весь лист ----------
function v2a() {
  const t = T['2a'];
  // разрез вверху листа
  const x0 = 70, x1 = 690, yt = 222, yw = 250, yb = 360, wt = 20;
  const sec = `
    <path d="M${x0 - wt},${yt} V${yb + wt} H${x1 + wt} V${yt} H${x1} V${yb} H${x0} V${yt} z" fill="url(#hatch)" stroke="${B}" stroke-width="2.4"/>
    <path d="M${x0 + 3},${yt + 2} V${yb - 3} H${x1 - 3} V${yt + 2}" fill="none" stroke="${AC}" stroke-width="3"/>
    <path d="${wave(x0, x1, yw, { amp: 0.7, rep: 3 })} L${x1},${yb} L${x0},${yb} z" fill="rgba(47,100,224,.10)"/>
    <path d="${wave(x0, x1, yw, { amp: 0.7, rep: 3 })}" fill="none" stroke="${B}" stroke-width="2.4"/>
    <path d="M${x0 + 26},${yt - 22} V${yb - 40} M${x0 + 56},${yt - 22} V${yb - 40} M${x0 + 26},${yt + 30} H${x0 + 56} M${x0 + 26},${yt + 62} H${x0 + 56}" fill="none" stroke="${B}" stroke-width="2.2"/>
    ${pl([[x1 + wt, yt + 30], [806, yt + 30], [806, 1240]], 6, B)}${pl([[x1 + wt, yt + 30], [806, yt + 30], [806, 1240]], 2.4, '#fff')}
    ${tx(x0 + 80, yt - 12, 'Разрез 1–1 · от чаши до автоматики', { size: 15 })}`;

  return `
  ${svg(frame() + sec + `
    ${pl([[806, 1240], [806, 1262], [770, 1262]], 2.4, B)}
    ${tx(380, yb + wt + 26, 'чаша и плёнка', { size: 14, anchor: 'middle' })}
  `)}
  ${head(t)}
  <h1 class="h" style="top:412mm;font-size:120mm">Мы<br>бассейнщики</h1>
  <p class="sub" style="top:662mm;width:700mm">Бассейны на фото построили мы,<br>${np('от чаши до автоматики')}</p>
  ${pts(778, t.points.map(np), { cls: 'dash', num: false })}
  ${qr(600, 778, t.qr)}
  <p class="cta" style="top:1060mm">${np('Свою автоматику')}<br>показываем рядом${ARR(3)}</p>
  ${contact(1162)}
  ${view(45, 1240, 725, 300, F.baza, 'Вид А', '', '50% 62%')}
  ${view(45, 1572, 235, 170, F.plenka, 'Б', F.plenka.cap, '40% 50%')}
  ${view(290, 1572, 235, 170, F.filtry, 'В', F.filtry.cap, '50% 45%')}
  ${view(535, 1572, 235, 170, F.sport, 'Г', 'Муниципальный бассейн. Большая ванна 25×16&nbsp;м, 650&nbsp;м³', '50% 50%')}
  ${stamp(2, 'Строительство и монтаж бассейнов')}`;
}

// ---------- 2Б: план ванны 25×16 м, М 1:50 ----------
function v2b() {
  const t = T['2b'];
  const s = 1 / 50 * 1000; // мм листа на метр
  const px = 440, py = 1292, pw = 16 * s, ph = 25 * s;
  const plan = `
    <rect x="${px - 12}" y="${py - 12}" width="${pw + 24}" height="${ph + 24}" fill="url(#hatch)" stroke="${B}" stroke-width="2.4"/>
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="#fff" stroke="${B}" stroke-width="2.4"/>
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="rgba(47,100,224,.10)"/>
    ${[0.3, 0.52, 0.74].map((f) => `<path d="${wave(px + 30, px + pw - 30, py + ph * f, { amp: 0.6, rep: 2 })}" fill="none" stroke="${AC}" stroke-width="1.6"/>`).join('')}
    ${dimH(px, px + pw, py - 40, '16 000', { ext: 26, up: true })}
    ${dimV(px + pw + 44, py, py + ph, '25 000', { ext: 30 })}
    ${tx(px + pw / 2, py + ph * 0.42 + 4, 'V = 650 м³', { size: 40, w: 700, c: B, anchor: 'middle', ls: -0.02, up: false })}
    ${tx(px + pw / 2, py + ph * 0.42 + 40, 'большая ванна', { size: 15, anchor: 'middle' })}
    ${tx(px, py + ph + 44, 'План · М 1:50', { size: 15 })}`;
  return `
  ${svg(frame() + plan)}
  ${head(t)}
  <h1 class="h" style="top:282mm;font-size:150mm">20 лет<br>строим<br>бассейны</h1>
  <p class="sub" style="top:705mm;width:700mm">${np('Самый большой наш объект —')}<br>${np('ванна 25×16 м на 650 м³')}</p>
  ${pts(815, t.points.map(np), { cls: 'dash', num: false })}
  ${qr(600, 815, t.qr)}
  ${view(45, 1292, 355, 266, F.sport, 'Фото', '', '50% 50%')}
  <p class="note" style="left:45mm;top:1578mm;width:355mm">${np('Муниципальный бассейн. Большая ванна 25×16 м, 650 м³. Строили мы, управляет Aquaservice PRO')}</p>
  <p class="cta" style="top:1098mm;font-size:37mm">${np('Покажем объекты')}<br>${np('и свяжем с инженером')}</p>
  ${contact(1192)}
  ${stamp(2, 'Строительство и монтаж бассейнов')}`;
}

// ---------- 2В: чаша → щит → телефон ----------
function v2c() {
  const t = T['2c'];
  const C = line('line-front', 470, 1255, 220);
  const [ax, ay] = C.at('antenna');
  // чаша с фото внутри
  const x0 = 62, x1 = 420, yt = 1270, yb = 1490, wt = 18;
  const bowl = `
    <clipPath id="water"><path d="${wave(x0, x1, yt + 24, { amp: 0.8, rep: 2 })} L${x1},${yb} L${x0},${yb} z"/></clipPath>
    <path d="M${x0 - wt},${yt} V${yb + wt} H${x1 + wt} V${yt} H${x1} V${yb} H${x0} V${yt} z" fill="url(#hatch)" stroke="${B}" stroke-width="2.4"/>
    <image href="${P.foto(F.lestnica.f)}" x="${x0}" y="${yt}" width="${x1 - x0}" height="${(x1 - x0) * 3069 / 4091}" preserveAspectRatio="xMidYMid slice" clip-path="url(#water)"/>
    <path d="${wave(x0, x1, yt + 24, { amp: 0.8, rep: 2 })}" fill="none" stroke="${B}" stroke-width="2.4"/>
    ${pl([[x1 + wt, yb - 40], [520, yb - 40], [520, 1255 + 220]], 6, B)}${pl([[x1 + wt, yb - 40], [520, yb - 40], [520, 1255 + 220]], 2.4, '#fff')}`;
  // телефон
  const fx = 640, fy = 1150, fw = 150, fh = 300;
  const phone = `
    <rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" rx="22" fill="#fff" stroke="${B}" stroke-width="2.6"/>
    <rect x="${fx + 10}" y="${fy + 26}" width="${fw - 20}" height="${fh - 52}" rx="6" fill="rgba(47,100,224,.06)" stroke="${B}" stroke-width="1.2"/>
    <rect x="${fx + 55}" y="${fy + 10}" width="40" height="7" rx="3.5" fill="${B}"/>
    ${[['Вода, °C', '28,1'], ['pH', '7,20'], ['Redox, мВ', '640']].map(([k, v], i) => `
      ${tx(fx + 22, fy + 62 + i * 72, k, { size: 13, w: 600, c: AC, ls: 0.04, up: false })}
      ${tx(fx + 22, fy + 98 + i * 72, v, { size: 30, w: 700, c: B, ls: -0.02, up: false })}`).join('')}`;
  const radio = [26, 48, 70].map((r) => `<path d="M${ax},${ay - r} A${r},${r} 0 0 1 ${ax + r},${ay}" fill="none" stroke="${AC}" stroke-width="2.2" stroke-linecap="round"/>`).join('');
  return `
  ${svg(frame() + bowl + phone + radio + `
    <path d="M${ax + 84},${ay - 40} C${ax + 110},${ay - 110} ${fx - 40},${fy + 40} ${fx - 8},${fy + 70}" fill="none" stroke="${AC}" stroke-width="2" stroke-dasharray="9 7" marker-end="url(#ar)"/>
    ${tx(x0 - wt, yt - 22, 'Объект', { size: 15 })}${tx(470, 1240, 'Щит', { size: 15 })}${tx(fx, fy - 18, 'Телефон', { size: 15 })}
    ${tx(fx + fw / 2, fy + fh + 30, 'пример экрана', { size: 13, anchor: 'middle', c: AC })}
  `)}
  ${C.html}
  ${head(t)}
  <h1 class="h" style="top:246mm;font-size:101mm;left:34mm;letter-spacing:-.058em">Строим<br>бассейны<br>и&nbsp;присматриваем<br>за&nbsp;ними</h1>
  <p class="sub" style="top:640mm;width:700mm">${np('Свои объекты видим в телефоне')}<br>${np('через наш контроллер')}</p>
  ${pts(752, t.points.map(np), { cls: 'dash', num: false })}
  ${qr(600, 752, t.qr)}
  <p class="cta" style="top:1012mm">${np('Тот самый контроллер')}<br>${np('стоит рядом, попробуйте')}</p>
  ${contact(1110)}
  ${view(45, 1590, 230, 190, F.plenka, '', '', '40% 50%')}
  ${view(290, 1590, 230, 190, F.filtry, '', '', '50% 45%')}
  ${view(535, 1590, 230, 190, F.shchit, '', '', '50% 30%')}
  <p class="note" style="left:45mm;top:1790mm;width:230mm;font-size:16.5mm">${np(F.plenka.cap)}</p>
  <p class="note" style="left:290mm;top:1790mm;width:230mm;font-size:16.5mm">${np(F.filtry.cap)}</p>
  <p class="note" style="left:535mm;top:1790mm;width:230mm;font-size:16.5mm">${np(F.shchit.cap)}</p>
  ${stamp(2, 'Строительство и монтаж бассейнов')}`;
}

module.exports = {
  id: 'd1', name: 'D1 «Чертёж»', folder: 'd1-chertezh', css: 'd1.css',
  title: 'Направление D1 «Чертёж»',
  idea: 'Ролл-ап как лист рабочей документации бассейнщика: миллиметровка, рамка, штамп, линии в фирменном синем. У каждого варианта свой тип чертежа. Такой лист свои читают с полувзгляда, а синих баннеров с водой рядом будет десяток.',
  notes: {
    '1a': 'Разнесённый вид бокса, позиции 1–4 = пункты',
    '1b': 'Мнемосхема, оранжевые точки 1–4 = аварии',
    '1c': 'Схема «четыре прибора → один контроллер»',
    '2a': 'Разрез чаши, труба ведёт через лист к фото',
    '2b': 'План ванны 25×16 м в масштабе 1:50',
    '2c': 'Чаша с фото → щит → телефон',
  },
  variants: { '1a': v1a, '1b': v1b, '1c': v1c, '2a': v2a, '2b': v2b, '2c': v2c },
};
