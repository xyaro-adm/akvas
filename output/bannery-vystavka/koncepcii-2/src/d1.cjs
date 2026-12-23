// Направление D1 «Чертёж». Ролл-ап — лист рабочей документации бассейнщика: миллиметровка, рамка, штамп,
// линии #102A83. У каждого варианта свой тип чертежа:
// 1А разнесённый вид бокса со спецификацией · 1Б мнемосхема с точками аварий · 1В схема «четыре прибора → один»
// 2А разрез чаши, труба идёт через весь лист к техпомещению · 2Б план ванны 25×16 м в масштабе 1:50
// 2В цепочка «чаша → щит → телефон», фото объекта внутри чертежа.
const fs = require('fs'), path = require('path');
const { P, np, PHONE, SITE, T, F, T2, F2, wave, ARR } = require('./lib.cjs');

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
// второй круг: рамка и штриховка плотнее
const frameK = () => `<rect x="25" y="40" width="800" height="1920" fill="none" stroke="${B}" stroke-width="2.6"/>`;
const HATCHK = `<pattern id="hatchK" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="10" stroke="#102A83" stroke-width="1.8"/></pattern>
<marker id="arK" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0.5 L9,5 L0,9.5 z" fill="#102A83"/></marker>`;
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
// второй круг: призыв и контакт на 1,0–1,3 м (h = 2110 − top), ниже 0,9 м только схема; линии толще, заливки плотнее, чтобы читалось с 4 м
function v1b() {
  const t = T['1b'];
  const K = (str) => str.replace(/stroke-width="2\.6"/g, 'stroke-width="4.4"');
  const C = line('line-front-k', 606, 1236, 310);
  const [ax, ay] = C.at('antenna');
  const W = 'rgba(47,100,224,.30)';
  // чаша
  const x0 = 60, x1 = 420, yt = 1200, yw = 1222, yb = 1330, wt = 18;
  const bowl = `
    <path d="M${x0 - wt},${yt} V${yb + wt} H${x1 + wt} V${yt} H${x1} V${yb} H${x0} V${yt} z" fill="url(#hatchK)" stroke="${B}" stroke-width="4"/>
    <path d="${wave(x0, x1, yw, { amp: 0.8, rep: 2 })} L${x1},${yb} L${x0},${yb} z" fill="${W}" stroke="none"/>
    <path d="${wave(x0, x1, yw, { amp: 0.8, rep: 2 })}" fill="none" stroke="${B}" stroke-width="4"/>`;
  const P6 = (pts) => pl(pts, 6.5);
  const pipes = `
    ${P6([[150, yb + wt], [150, 1720], [142, 1720]])}
    ${P6([[150, 1720], [192, 1720]])}
    ${P6([[268, 1720], [300, 1720], [300, 1600], [336, 1600]])}
    ${P6([[336, 1600], [336, 1640]])}
    ${P6([[374, 1700], [374, 1740], [430, 1740], [430, 1720], [452, 1720]])}
    ${P6([[548, 1720], [575, 1720], [575, 1290], [x1 + wt, 1290]])}
    ${P6([[560, 1178], [395, 1178], [395, yw - 6]])}`;
  const equip = K(`${pump(230, 1720, 40)}${filter(355, 1685, 80, 172)}${heater(500, 1720, 100, 72)}${valve(490, 1178, 22)}`);
  const floor = `
    <rect x="45" y="1800" width="760" height="24" fill="url(#hatchK)"/>${ln(45, 1800, 805, 1800, 4)}
    <path d="M606,1798 C622,1784 660,1782 690,1788 C718,1794 744,1790 766,1798 Z" fill="rgba(47,100,224,.45)" stroke="${B}" stroke-width="3"/>
    ${[[640, 1758], [672, 1742], [705, 1762]].map(([x, y]) => `<path d="M${x},${y - 14} C${x + 8},${y - 2} ${x + 8},${y + 7} ${x},${y + 7} C${x - 8},${y + 7} ${x - 8},${y - 2} ${x},${y - 14} z" fill="rgba(47,100,224,.55)" stroke="${B}" stroke-width="2.4"/>`).join('')}`;
  const sig = `<g stroke="${AC}" stroke-width="3.2" stroke-dasharray="12 8" fill="none">
    <polyline points="640,${1236 + 310} 640,1600 230,1600 230,1680"/>
    <polyline points="700,${1236 + 310} 700,1768"/>
    <polyline points="606,1300 490,1300 490,1208"/></g>`;
  const radio = [28, 50, 72].map((r) => `<path d="M${ax + r * 0.7},${ay - r * 0.7} A${r},${r} 0 0 1 ${ax + r * 0.7},${ay + r * 0.7}" transform="rotate(-90 ${ax} ${ay})" fill="none" stroke="${AC}" stroke-width="4.2" stroke-linecap="round"/>`).join('');
  const L = (x, y, s, o = {}) => tx(x, y, s, { size: 19, w: 700, ...o });
  return `
  ${svg(frameK() + bowl + pipes + floor + sig + radio + equip + `
    ${L(45, 1160, 'Мнемосхема · точки аварий', { size: 17 })}
    ${bub(230, 1652, 1, { al: true, r: 32 })}${bub(735, 1716, 2, { al: true, r: 32 })}${bub(552, 1132, 3, { al: true, r: 32 })}${bub(ax - 78, ay - 34, 4, { al: true, r: 32 })}
    ${L(230, 1790, 'насос', { anchor: 'middle' })}${L(355, 1790, 'фильтр', { anchor: 'middle' })}${L(500, 1790, 'нагрев', { anchor: 'middle' })}
    ${L(240, 1290, 'чаша', { anchor: 'middle', c: B })}${L(470, 1232, 'долив', { c: AC })}
  `, HATCHK)}
  ${C.html}
  ${head(t)}
  <h1 class="h" style="top:262mm;font-size:184mm;line-height:.86">Устройте<br>аварию</h1>
  ${svg(`<path d="M45,618 H330 L348,594 L372,642 L390,618 H${45 + 419 * 1.84 * 0.99}" fill="none" stroke="${SG}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>`)}
  <p class="sub" style="top:650mm;width:700mm">Перед вами живой контроллер.<br>${np('Задайте условия сами')}</p>
  <ul class="pts" style="top:744mm;width:560mm" data-fit="pts">${t.events.map(([a, b], i) => `<li><i class="al">${i + 1}</i><span><b>${a}</b>${ARR(2.8)}${b}</span></li>`).join('')}</ul>
  ${qr(600, 812, t.qr)}
  <p class="cta" style="top:968mm">${t.cta}</p>
  ${contact(1030)}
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

// ===================== второй круг: ролл-ап 2 доказывает контроллер (teksty.md, раздел 0) =====================
// Призыв, QR и контакт на 1,0–1,3 м (top 810–1110). Подписи к фото — экспликацией над чертежом, не ниже 0,9 м (top ≤ 1210);
// на самих фото только буквы видов. Линии и рамки толще, чем в первом круге.
const viewK = (...a) => view(...a).replace('class="view"', 'class="view k"');
const leg = (y, items) => `<ul class="leg" style="top:${y}mm">${items.map(([k, f]) => `<li><b>${k}</b><span>${np(f.cap)}</span></li>`).join('')}</ul>`;
const ptsK = (y, items) => pts(y, items.map((s) => np(s).replace(/650 м³/, '650&nbsp;м³')), { cls: 'dash k', num: false });
const ctaK = (y, html, size = 39) => `<p class="cta" style="top:${y}mm;font-size:${size}mm">${html}${ARR(3)}</p>`;
const label = (t, big) => `<img class="logo" src="${P.logoBlue}" alt=""><div class="label"${big ? ' style="font-size:30mm;font-weight:640"' : ''}>${np(t)}</div>`;

// 2-I «За этим контроллером — 20 лет стройки»: выноска от «этим» уходит за рамку к столу;
// внизу три вида стопкой за контурным боксом, пунктир проекций — то, что стоит «за» контроллером
function v2i() {
  const t = T2['2i'];
  const fs = 104, top = 214, lh = fs * 0.9;
  const ex = 34 + 343.7 * fs / 100 * 0.985 + 18, ey = top + lh * 0.55;
  const C = line('line-front-k', 548, 1330, 400);
  const cards = [[50, 1236, F2.sport2, 'А', '45% 50%'], [150, 1388, F2.plenka, 'Б', '30% 50%'], [250, 1540, F2.shchit, 'В', '50% 20%']];
  const cw = 360, ch = 270;
  const proj = cards.slice(0, 2).map(([x, y], i) => { const [nx, ny] = cards[i + 1]; return [[x + cw, y], [nx + cw, ny], [x, y + ch], [nx, ny + ch]]
    .filter((_, j) => j % 2 === 0).map(() => '').join('') + `${ln(x + cw, y, nx + cw, ny, 2, AC, 'stroke-dasharray="10 7"')}${ln(x, y + ch, nx, ny + ch, 2, AC, 'stroke-dasharray="10 7"')}`; }).join('');
  return `
  ${svg(frameK() + `
    ${dot(ex, ey, 9)}
    <path d="M${ex},${ey} H${812}" fill="none" stroke="${B}" stroke-width="7" stroke-linecap="round"/>
    <path d="M${806},${ey - 20} L${846},${ey} L${806},${ey + 20} z" fill="${B}"/>
    ${proj}
    ${ln(250 + cw, 1540 + ch / 2, 548 + 10, 1540 + ch / 2, 2, AC, 'stroke-dasharray="10 7"')}
    ${tx(48, 1222, 'Виды А–В за контроллером', { size: 17, w: 700 })}
  `, HATCHK)}
  ${cards.map(([x, y, f, k, pos]) => viewK(x, y, cw, ch, f, k, '', pos)).join('')}
  ${C.html}
  ${label(t.label)}
  <h1 class="h" style="top:${top}mm;font-size:${fs}mm;left:34mm;letter-spacing:-.058em">За&nbsp;этим<br>контроллером&#8239;—<br>20&nbsp;лет стройки</h1>
  <p class="sub" style="top:${top + lh * 3 + 34}mm;width:760mm">${np(t.sub)}</p>
  ${ptsK(612, t.points)}
  ${qr(613, 812, t.qr)}
  ${ctaK(856, `Он стоит рядом.<br>${np('Устройте ему аварию')}`)}
  ${contact(960)}
  ${leg(1076, [['А', F2.sport2], ['Б', F2.plenka], ['В', F2.shchit]])}
  ${stamp(2, 'Доказательство: стройка за контроллером')}`;
}

// 2-II «Наш контроллер управляет нашими бассейнами»: два «наш» связаны трубой на полях;
// внизу схема: от контурного бокса связь к двум планам бассейнов, в планах — фото объектов
function v2ii() {
  const t = T2['2ii'];
  const fs = 110, top = 210, lh = fs * 0.9, lx = 64;
  const y1 = top + lh * 0.5, y4 = top + lh * 3.5;
  const C = line('line-front-k', 52, 1300, 330);
  const [ax, ay] = C.at('antenna');
  // планы бассейнов: прямоугольник 25×16 и свободная форма; фото внутри через clipPath
  const pA = { x: 420, y: 1240, w: 380, h: 243 }, pB = { x: 420, y: 1560 };
  const bPath = `M${pB.x + 40},${pB.y} H${pB.x + 330} C${pB.x + 380},${pB.y} ${pB.x + 385},${pB.y + 60} ${pB.x + 370},${pB.y + 120} C${pB.x + 352},${pB.y + 200} ${pB.x + 300},${pB.y + 236} ${pB.x + 200},${pB.y + 236} H${pB.x + 40} C${pB.x + 6},${pB.y + 236} ${pB.x},${pB.y + 205} ${pB.x},${pB.y + 170} V${pB.y + 40} C${pB.x},${pB.y + 14} ${pB.x + 14},${pB.y} ${pB.x + 40},${pB.y} z`;
  const defs = `${HATCHK}<clipPath id="cA"><rect x="${pA.x}" y="${pA.y}" width="${pA.w}" height="${pA.h}"/></clipPath><clipPath id="cB"><path d="${bPath}"/></clipPath>`;
  const sig = `<g stroke="${AC}" stroke-width="3.4" stroke-dasharray="12 8" fill="none">
    <polyline points="${52 + C.w},${1400} 330,1400 330,${pA.y + pA.h / 2} ${pA.x - 16},${pA.y + pA.h / 2}"/>
    <polyline points="${52 + C.w},${1520} 330,1520 330,${pB.y + 118} ${pB.x - 16},${pB.y + 118}"/></g>
    <path d="M${pA.x - 30},${pA.y + pA.h / 2 - 12} L${pA.x - 6},${pA.y + pA.h / 2} L${pA.x - 30},${pA.y + pA.h / 2 + 12} z" fill="${AC}"/>
    <path d="M${pB.x - 30},${pB.y + 106} L${pB.x - 6},${pB.y + 118} L${pB.x - 30},${pB.y + 130} z" fill="${AC}"/>`;
  const radio = [28, 50, 72].map((r) => `<path d="M${ax + r * 0.7},${ay - r * 0.7} A${r},${r} 0 0 1 ${ax + r * 0.7},${ay + r * 0.7}" transform="rotate(-90 ${ax} ${ay})" fill="none" stroke="${AC}" stroke-width="4.2" stroke-linecap="round"/>`).join('');
  return `
  ${svg(frameK() + `
    <path d="M44,${y1} H${lx - 6} M44,${y1} V${y4} H${lx - 6}" fill="none" stroke="${AC}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    ${dot(44, y1, 8, AC)}${dot(44, y4, 8, AC)}
    <rect x="${pA.x - 14}" y="${pA.y - 14}" width="${pA.w + 28}" height="${pA.h + 28}" fill="url(#hatchK)" stroke="${B}" stroke-width="3"/>
    <rect x="${pA.x}" y="${pA.y}" width="${pA.w}" height="${pA.h}" fill="#fff"/>
    <image href="${P.foto(F2.sport.f)}" x="${pA.x - 40}" y="${pA.y - 20}" width="${pA.w + 80}" height="${(pA.w + 80) * 3504 / 4672}" preserveAspectRatio="xMidYMid slice" clip-path="url(#cA)"/>
    <rect x="${pA.x}" y="${pA.y}" width="${pA.w}" height="${pA.h}" fill="none" stroke="${B}" stroke-width="3"/>
    ${dimH(pA.x, pA.x + pA.w, pA.y - 34, '25 000', { size: 19 })}
    <path d="${bPath}" fill="#fff" stroke="${B}" stroke-width="18" stroke-opacity=".0"/>
    <image href="${P.foto(F2.baza.f)}" x="${pB.x - 60}" y="${pB.y - 40}" width="${520}" height="${520 * 3504 / 4532}" preserveAspectRatio="xMidYMid slice" clip-path="url(#cB)"/>
    <path d="${bPath}" fill="none" stroke="${B}" stroke-width="3.4"/>
    ${sig}${radio}
    <rect x="${pA.x + 10}" y="${pA.y + 10}" width="44" height="34" fill="${B}"/><text x="${pA.x + 32}" y="${pA.y + 35}" font-size="22" font-weight="700" fill="#fff" text-anchor="middle">А</text>
    <rect x="${pB.x + 30}" y="${pB.y + 12}" width="44" height="34" fill="${B}"/><text x="${pB.x + 52}" y="${pB.y + 37}" font-size="22" font-weight="700" fill="#fff" text-anchor="middle">Б</text>
    ${tx(52, 1270, 'Щит', { size: 17, w: 700 })}
    ${tx(48, 1222, 'Схема связи', { size: 17, w: 700 })}
  `, defs)}
  ${C.html}
  ${label(t.label, true)}
  <h1 class="h" style="top:${top}mm;font-size:${fs}mm;left:${lx}mm"><span style="color:var(--accent)">Наш</span><br>контроллер<br>управляет<br><span style="color:var(--accent)">нашими</span><br>бассейнами</h1>
  <p class="sub" style="top:${top + lh * 5 + 22}mm;width:770mm;font-size:28mm">${np(t.sub)}</p>
  ${ptsK(782, t.points)}
  ${qr(613, 812, t.qr)}
  ${ctaK(960, `${np('Тот же контроллер рядом,')}<br>попробуйте`, 36)}
  ${contact(1046)}
  ${leg(1112, [['А', F2.sport], ['Б', F2.baza]])}
  ${stamp(2, 'Доказательство: наш контроллер на наших объектах')}`;
}

// 2-III «Кто сделал этот контроллер? Те, кто 20 лет строит бассейны»: вопрос тонким, ответ жирным, кегль один;
// внизу разнесённый вид бокса — «сделали сами», рядом виды стройки
function v2iii() {
  const t = T2['2iii'];
  const fs = 110, top = 194, lh = fs * 0.9;
  const D = line('line-explode-b-k', 322, 1350, 380);
  return `
  ${svg(frameK() + `
    ${tx(330, 1300, 'Разнесённый вид · Aquaservice PRO Cl', { size: 17, w: 700 })}
  `, HATCHK)}
  ${D.html}
  ${viewK(50, 1312, 250, 300, F2.plenka, 'А', '', '30% 50%')}
  ${viewK(50, 1628, 250, 220, F2.filtry, 'Б', '', '50% 45%')}
  ${label('Аквасервис')}
  <h1 class="h" style="top:${top}mm;font-size:${fs}mm;font-weight:360;color:var(--accent);letter-spacing:-.035em">Кто сделал<br>этот<br>контроллер?</h1>
  <h1 class="h" style="top:${top + lh * 3 + 6}mm;font-size:${fs}mm;font-weight:780;letter-spacing:-.05em">Те, кто<br>20&nbsp;лет строит<br>бассейны</h1>
  <p class="sub" style="top:${top + lh * 6 + 20}mm;width:780mm;font-size:27mm">${np(t.sub)}</p>
  ${ptsK(860, t.points)}
  ${qr(613, 858, t.qr)}
  ${ctaK(1004, np('Контроллер справа, проверьте его'), 33)}
  ${contact(1054)}
  ${leg(1124, [['А', F2.plenka], ['Б', F2.filtry]])}
  ${stamp(2, 'Доказательство: кто сделал контроллер')}`;
}

// 2-IV «Строим бассейны. Голову делаем сами»: чертёж-«анатомия» — бокс-голова сверху, техпомещение и чаша ниже,
// скобки повторяют две половины заголовка; рядом фото щита, голова в нём обведена
function v2iv() {
  const t = T2['2iv'];
  const fs = 112, top = 212, lh = fs * 0.9;
  const C = line('line-front-k', 470, 1236, 250);
  const K = (str) => str.replace(/stroke-width="2\.6"/g, 'stroke-width="4.4"');
  const x0 = 360, x1 = 790, yt = 1700, yw = 1720, yb = 1810, wt = 16;
  const defs = `${HATCHK}<clipPath id="cW"><path d="${wave(x0, x1, yw, { amp: 0.7, rep: 2 })} L${x1},${yb} L${x0},${yb} z"/></clipPath>`;
  const body = `
    <path d="M${x0 - wt},${yt} V${yb + wt} H${x1 + wt} V${yt} H${x1} V${yb} H${x0} V${yt} z" fill="url(#hatchK)" stroke="${B}" stroke-width="4"/>
    <image href="${P.foto(F2.lestnica.f)}" x="${x0}" y="${yt - 40}" width="${x1 - x0}" height="${(x1 - x0) * 3069 / 4091}" preserveAspectRatio="xMidYMid slice" clip-path="url(#cW)"/>
    <path d="${wave(x0, x1, yw, { amp: 0.7, rep: 2 })}" fill="none" stroke="${B}" stroke-width="4"/>
    ${pl([[470 + C.w / 2, 1236 + 250], [470 + C.w / 2, 1540]], 3.2, AC, 'stroke-dasharray="12 8"')}
    ${pl([[420, 1560], [420, 1640], [460, 1640]], 6.5)}${pl([[540, 1640], [600, 1640]], 6.5)}${pl([[700, 1640], [740, 1640], [740, yt]], 6.5)}${pl([[420, 1560], [420, yt]], 6.5)}
    ${K(pump(500, 1640, 36))}${K(filter(650, 1610, 74, 150))}
    <rect x="${x0 + 12}" y="1740" width="44" height="34" fill="${B}"/><text x="${x0 + 34}" y="1765" font-size="22" font-weight="700" fill="#fff" text-anchor="middle">Б</text>`;
  const brk = (y1, y2, x, txt) => `<path d="M${x},${y1} h14 V${y2} h-14" fill="none" stroke="${AC}" stroke-width="4" stroke-linejoin="round"/>${tx(x + 22, (y1 + y2) / 2 + 7, txt, { size: 19, w: 750 })}`;
  return `
  ${svg(frameK() + body + `
    <path d="M646,1236 h14 V1486 h-14" fill="none" stroke="${AC}" stroke-width="4" stroke-linejoin="round"/>
    ${tx(674, 1330, 'голову', { size: 19, w: 750 })}${tx(674, 1358, 'делаем', { size: 19, w: 750 })}${tx(674, 1386, 'сами', { size: 19, w: 750 })}
    ${pl([[200, 1382], [470, 1330]], 3, AC, 'stroke-dasharray="12 8"')}
    ${tx(48, 1222, 'Голова и тело бассейна', { size: 17, w: 700 })}
  `, defs)}
  ${viewK(50, 1240, 300, 600, F2.shchit, 'А', '', '42% 10%')}
  ${svg(`<ellipse cx="140" cy="1382" rx="68" ry="42" fill="none" stroke="#fff" stroke-width="9"/><ellipse cx="140" cy="1382" rx="68" ry="42" fill="none" stroke="${AC}" stroke-width="5"/>`)}
  ${C.html}
  ${label(t.label, true)}
  <h1 class="h" style="top:${top}mm;font-size:${fs}mm">Строим<br>бассейны.<br><span style="color:var(--accent)">Голову</span><br>делаем сами</h1>
  <p class="sub" style="top:${top + lh * 4 + 24}mm;width:770mm;font-size:28mm">${np(t.sub)}</p>
  ${ptsK(712, t.points)}
  ${qr(613, 812, t.qr)}
  ${ctaK(900, `${np('Голова стоит рядом.')}<br>${np('Устройте ей аварию')}`, 37)}
  ${contact(992)}
  ${leg(1064, [['А', F2.shchit], ['Б', F2.lestnica]])}
  ${stamp(2, 'Доказательство: голову делаем сами')}`;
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
  title2: 'Направление D1 «Чертёж» · второй круг: ролл-ап 2 доказывает контроллер',
  idea2: 'Ролл-ап как лист рабочей документации бассейнщика, теперь контрастнее для 4 м: линии и рамки толще, сетки нет. Ролл-ап 2 доказывает контроллер, у каждого варианта свой чертёж. Подписи к фото собраны экспликацией над чертежом, на фото только буквы видов.',
  notes2: {
    '1b': 'Призыв и контакт на 1,0–1,3 м, линии схемы вдвое толще',
    '2i': 'Выноска от «этим» за рамку к столу, виды стопкой за боксом',
    '2ii': 'Два «наш» связаны на полях, схема связи к двум планам',
    '2iii': 'Вопрос тонким, ответ жирным; разнесённый вид бокса',
    '2iv': '«Анатомия»: голова-бокс над чашей, голова обведена в щите',
  },
  variants: { '1a': v1a, '1b': v1b, '1c': v1c, '2a': v2a, '2b': v2b, '2c': v2c, '2i': v2i, '2ii': v2ii, '2iii': v2iii, '2iv': v2iv },
};
