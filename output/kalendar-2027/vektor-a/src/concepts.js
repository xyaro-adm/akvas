/* Три векторные концепции календаря Аквасервиса 2027, направление «графика из мира бассейна».
   Каждая концепция: head() — SVG шапки 301×214 мм (с вылетами), strip(n) — SVG полосы 301×62 мм.
   Координаты в мм, в системе файла (рез начинается с 2 мм). */

const BRAND = '#102A83';
const T = {
  year: '2027',
  tag: 'Строим бассейны и делаем для них автоматику',
  phone: '+7 905 017-00-01',
  site: 'aquaservice.pro',
};
// Тексты полос: одна тема на полосу, до 8 слов
const TXT = {
  1: { h: ['Строим бассейны', 'и монтируем оборудование'] },
  2: { h: ['Обслуживаем бассейны', 'круглый год'] },
  3: { h: ['Контроллер для бассейна'], sub: 'Фильтрация, нагрев, долив, химия' },
};

// ---------- утилиты ----------
function rng(seed) { // mulberry32: одинаковый «случайный» рисунок при каждой сборке
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const f2 = (v) => +v.toFixed(3);
function logo(x, y, h, color) {
  const s = h / LOGO.h;
  return `<g color="${color}" transform="translate(${f2(x)} ${f2(y)}) scale(${s}) translate(${-LOGO.x} ${-LOGO.y})">${LOGO.body}</g>`;
}
const logoW = (h) => h * LOGO.w / LOGO.h;
function tx(x, y, s, size, weight, fill, extra = '') {
  return `<text x="${f2(x)}" y="${f2(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" ${extra}>${s}</text>`;
}
function svgOpen(W, H, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>`;
}
// QR из матрицы QR (assets/qr.js). style: 'square' | 'tile' (модули-плитки с затиркой)
function qr(x, y, size, { color = BRAND, bg = '#fff', quiet = 2, style = 'square', radius = 1.6, grout = 0.16 } = {}) {
  const n = QR.length, m = size / (n + 2 * quiet);
  let out = `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(size)}" height="${f2(size)}" rx="${radius}" fill="${bg}"/>`;
  let d = '';
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (QR[j][i] !== '1') continue;
    const px = x + (i + quiet) * m, py = y + (j + quiet) * m;
    if (style === 'tile') d += `M${f2(px + grout / 2)} ${f2(py + grout / 2)}h${f2(m - grout)}v${f2(m - grout)}h${f2(-(m - grout))}z`;
    else d += `M${f2(px)} ${f2(py)}h${f2(m + 0.02)}v${f2(m + 0.02)}h${f2(-(m + 0.02))}z`;
  }
  return out + `<path d="${d}" fill="${color}"/>`;
}

// ---------- пиксельный шрифт 5×7, как на ЖК-экране контроллера ----------
const PX = {
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '0': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  'p': ['00000', '00000', '11110', '10001', '11110', '10000', '10000'],
  'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  '.': ['00', '00', '00', '00', '00', '11', '11'],
  ' ': ['0', '0', '0', '0', '0', '0', '0'],
};
function pixels(str, gap = 1) { // → { cells: Set('c,r'), w }
  const cells = new Set(); let c = 0;
  [...str].forEach((ch, k) => {
    const g = PX[ch];
    g.forEach((row, r) => [...row].forEach((v, i) => { if (v === '1') cells.add((c + i) + ',' + r); }));
    c += g[0].length + (k < str.length - 1 ? gap : 0);
  });
  return { cells, w: c };
}

// =====================================================================================
// А1 «МОЗАИКА»: «2027» выложено плиткой на дне чаши; плитка — тот же пиксель, что на экране контроллера
// =====================================================================================
const MOZ = {
  light: ['#DDF2F8', '#D0ECF5', '#C3E5F1', '#B5DDEC', '#D7EFF7', '#ACD8EA', '#CBE9F4'],
  blue: ['#102A83', '#102A83', '#102A83', '#13308D', '#0D2475', '#17368F'],
  grout: '#93C6DA',
};
function mosaicTiles({ x0, y0, p, g, cols, rows, on, seed, rr = 0.7, light = MOZ.light, blue = MOZ.blue, skip }) {
  const r = rng(seed), t = p - g;
  let out = '';
  for (let j = rows[0]; j <= rows[1]; j++) for (let i = cols[0]; i <= cols[1]; i++) {
    if (skip && skip(i, j)) continue;
    const isOn = on && on.has(i + ',' + j);
    const fill = isOn ? pick(r, blue) : pick(r, light);
    out += `<rect x="${f2(x0 + i * p + g / 2)}" y="${f2(y0 + j * p + g / 2)}" width="${f2(t)}" height="${f2(t)}" rx="${rr}" fill="${fill}"/>`;
  }
  return out;
}
function grate({ x, y, w, h, vertical = true, pitch = 3, bar = 1.9 }) {
  // переливная решётка: светлые планки поперёк лотка, под ними тёмная вода
  let out = `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" fill="#3E7C9E"/>`;
  if (vertical) { // лоток горизонтальный, планки вертикальные
    for (let px = x - pitch; px < x + w + pitch; px += pitch) out += `<rect x="${f2(px)}" y="${f2(y + 0.5)}" width="${bar}" height="${f2(h - 1)}" rx=".35" fill="#F3F7F9"/>`;
    out += `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height=".55" fill="#C9D6DE"/><rect x="${f2(x)}" y="${f2(y + h - .55)}" width="${f2(w)}" height=".55" fill="#C9D6DE"/>`;
  } else {
    for (let py = y - pitch; py < y + h + pitch; py += pitch) out += `<rect x="${f2(x + 0.5)}" y="${f2(py)}" width="${f2(w - 1)}" height="${bar}" rx=".35" fill="#F3F7F9"/>`;
    out += `<rect x="${f2(x)}" y="${f2(y)}" width=".55" height="${f2(h)}" fill="#C9D6DE"/><rect x="${f2(x + w - .55)}" y="${f2(y)}" width=".55" height="${f2(h)}" fill="#C9D6DE"/>`;
  }
  return out;
}

// Контроллер в плоской графике: корпус на DIN-рейку, клеммы сверху и снизу, экран из «плитки», кнопки
function device(x, y, w, text) {
  const h = w * 0.66, r = 1.8;
  let s = `<rect x="${f2(x + .6)}" y="${f2(y + .9)}" width="${f2(w)}" height="${f2(h)}" rx="${r}" fill="#0B2A4A" fill-opacity=".12"/>`;
  s += `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" rx="${r}" fill="#F6F8FB" stroke="#B9C5D8" stroke-width=".35"/>`;
  // клеммные ряды
  const tH = h * 0.16, n = 10, pitch = (w - 6) / n;
  for (const ty of [y + 1.4, y + h - 1.4 - tH]) {
    s += `<rect x="${f2(x + 2.2)}" y="${f2(ty)}" width="${f2(w - 4.4)}" height="${f2(tH)}" rx=".6" fill="#DCE3ED"/>`;
    for (let i = 0; i < n; i++) s += `<circle cx="${f2(x + 3 + pitch * (i + .5))}" cy="${f2(ty + tH / 2)}" r="${f2(tH * .28)}" fill="#AEBBD0"/>`;
  }
  // экран
  const { cells, w: cw } = pixels(text, 2);
  const d = (w * 0.62) / (cw + 2), sw = d * (cw + 2), sh = d * 9;
  const sx = x + (w - sw) / 2 - w * 0.06, sy = y + h * 0.27;
  s += `<rect x="${f2(sx - 1.3)}" y="${f2(sy - 1.3)}" width="${f2(sw + 2.6)}" height="${f2(sh + 2.6)}" rx="1" fill="${BRAND}"/>`;
  s += `<rect x="${f2(sx)}" y="${f2(sy)}" width="${f2(sw)}" height="${f2(sh)}" fill="${MOZ.grout}"/>`;
  const on = new Set([...cells].map((k) => { const [c, r] = k.split(',').map(Number); return (c + 1) + ',' + (r + 1); }));
  s += mosaicTiles({ x0: sx, y0: sy, p: d, g: d * .14, cols: [0, cw + 1], rows: [0, 8], on, seed: 41, rr: d * .12 });
  // кнопки и светодиод справа от экрана
  const bx = sx + sw + 3.4;
  [0, 1, 2].forEach((i) => { s += `<rect x="${f2(bx)}" y="${f2(sy + i * (sh / 3) + .5)}" width="${f2(w * .1)}" height="${f2(sh / 3 - 1.4)}" rx=".7" fill="#C9D3E3"/>`; });
  s += `<circle cx="${f2(bx + w * .05)}" cy="${f2(sy - 2.6)}" r=".75" fill="#3DCB7A"/>`;
  // наклейка с логотипом, как на настоящих щитах
  const lg = h * 0.15;
  s += logo(sx - 1.3, sy + sh + 2.2, lg, BRAND);
  s += tx(sx - 1.3 + logoW(lg) + 1.6, sy + sh + 2.2 + lg * .68, 'Aquaservice', lg * .62, 650, BRAND, 'letter-spacing=".02"');
  return s;
}

const C1 = {
  key: 'mozaika', name: 'Мозаика',
  idea: '2027 выложен плиткой на дне чаши и теми же пикселями горит на экране нашего контроллера',
  grid: 'golubaya-serebro',
  head() {
    const p = 297 / 34, g = 0.72, X0 = 2, Y0 = 2;
    const rowsW = 17, waterB = Y0 + rowsW * p;   // низ воды ≈150,5 мм
    const grH = 10, deckT = waterB + grH;         // решётка 10 мм, ниже бортик
    const { cells, w } = pixels('2027', 2);       // 26 × 7 плиток
    const c0 = Math.round((34 - w) / 2), r0 = 5;
    const on = new Set([...cells].map((k) => { const [c, r] = k.split(',').map(Number); return (c + c0) + ',' + (r + r0); }));
    const defs = `
      <clipPath id="m-water"><rect x="0" y="0" width="301" height="${f2(waterB)}"/></clipPath>
      <linearGradient id="m-depth" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1B6FA8" stop-opacity=".26"/><stop offset=".6" stop-color="#1B6FA8" stop-opacity=".1"/><stop offset="1" stop-color="#1B6FA8" stop-opacity="0"/></linearGradient>
      <linearGradient id="m-deckshade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0B2A4A" stop-opacity=".10"/><stop offset="1" stop-color="#0B2A4A" stop-opacity="0"/></linearGradient>`;
    let s = svgOpen(301, 214, defs);
    // вода: затирка, плитка, глубина, каустика
    s += `<g clip-path="url(#m-water)"><rect width="301" height="${f2(waterB)}" fill="${MOZ.grout}"/>`;
    s += mosaicTiles({ x0: X0, y0: Y0, p, g, cols: [-1, 34], rows: [-1, rowsW - 1], on, seed: 27 });
    s += `<rect width="301" height="${f2(waterB)}" fill="url(#m-depth)"/>`;
    s += `<path d="${CAUSTIC.head}" fill="#fff" fill-opacity=".15" transform="translate(-1.2 -6.5) scale(1.01)" fill-rule="evenodd"/>`;
    s += `<path d="${CAUSTIC.head}" fill="#fff" fill-opacity=".55" transform="translate(0 -6)" fill-rule="evenodd"/></g>`;
    // переливная решётка и бортик
    s += grate({ x: 0, y: waterB, w: 301, h: grH });
    s += `<rect x="0" y="${f2(deckT)}" width="301" height="${f2(214 - deckT)}" fill="#fff"/>`;
    s += `<rect x="0" y="${f2(deckT)}" width="301" height="3" fill="url(#m-deckshade)"/>`;
    // логотип, строка, контакты на бортике
    const lh = 32, ly = deckT + 5.2;
    s += logo(14, ly, lh, BRAND);
    const tx0 = 14 + logoW(lh) + 9.5;
    s += `<rect x="${f2(tx0 - 4.8)}" y="${f2(ly + 3)}" width=".4" height="${lh - 6}" fill="#C8D2E6"/>`;
    s += tx(tx0, ly + 12.6, T.tag, 7.6, 680, BRAND, 'letter-spacing="-.14"');
    s += tx(tx0, ly + 24.8, `<tspan font-weight="700">${T.phone}</tspan><tspan fill="#5A6C9E" font-weight="500">  ·  ${T.site}</tspan>`, 6.7, 600, BRAND);
    // контроллер на бортике: на его экране тот же «2027» теми же пикселями, что и плитка на дне
    s += device(241, deckT + 4.6, 49, '2027');
    return s + '</svg>';
  },
  strip(n) {
    const q = 297 / 68, g = 0.42;       // плитка вдвое мельче, чем в шапке
    const panelR = 2 + 24 * q;          // правый край мозаики ≈106,8 мм
    const grW = 7, deckL = panelR + grW;
    const defs = `<clipPath id="ms-panel${n}"><rect x="0" y="0" width="${f2(panelR)}" height="62"/></clipPath>
      <linearGradient id="ms-depth${n}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1B6FA8" stop-opacity=".2"/><stop offset="1" stop-color="#1B6FA8" stop-opacity=".03"/></linearGradient>
      <linearGradient id="ms-shade${n}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0B2A4A" stop-opacity=".10"/><stop offset="1" stop-color="#0B2A4A" stop-opacity="0"/></linearGradient>`;
    let s = svgOpen(301, 62, defs);
    s += `<rect width="301" height="62" fill="#fff"/>`;
    let panel = `<rect width="${f2(panelR)}" height="62" fill="${MOZ.grout}"/>`;
    if (n === 1) {
      // плитку ещё кладут: ступенчатый край, затирки за ним нет, пара плиток лежит рядом
      const edge = [18, 17, 19, 16, 18, 17, 15, 17, 16, 18, 17, 19, 18, 16];
      panel = `<rect width="${f2(panelR)}" height="62" fill="#EEF2F4"/>`;
      for (let j = 0; j < 14; j++) panel += `<rect x="0" y="${f2(j * q)}" width="${f2(2 + edge[j] * q)}" height="${f2(q + .01)}" fill="${MOZ.grout}"/>`;
      panel += mosaicTiles({ x0: 2, y0: 0, p: q, g, cols: [-1, 23], rows: [0, 13], seed: 31, rr: .45, skip: (i, j) => i >= edge[j] });
      // гребёнка клея и россыпь плиток
      for (let j = 0; j < 14; j++) for (let k = 0; k < 3; k++) {
        const x = 2 + (edge[j] + 0.4 + k * 0.9) * q;
        if (x < panelR - 3) panel += `<rect x="${f2(x)}" y="${f2(j * q + .6)}" width="1.1" height="${f2(q - 1.2)}" rx=".5" fill="#D6DCE0"/>`;
      }
      const loose = [[88, 22, 14], [96, 33, -9], [84, 40, 22]];
      loose.forEach(([x, y, a], k) => {
        panel += `<g transform="rotate(${a} ${x} ${y})"><rect x="${x - 2.3}" y="${y - 2.3}" width="4.6" height="4.6" rx=".5" fill="rgba(0,0,0,.12)" transform="translate(.5 .7)"/><rect x="${x - 2.3}" y="${y - 2.3}" width="4.6" height="4.6" rx=".5" fill="${k === 1 ? BRAND : MOZ.light[k + 1]}"/></g>`;
      });
    } else if (n === 2) {
      panel += mosaicTiles({ x0: 2, y0: 0, p: q, g, cols: [-1, 23], rows: [0, 13], seed: 32, rr: .45 });
      panel += `<rect width="${f2(panelR)}" height="62" fill="url(#ms-depth${n})"/>`;
      panel += `<path d="${CAUSTIC.strip}" fill="#fff" fill-opacity=".55" fill-rule="evenodd"/>`;
    } else {
      // экран контроллера: та же мозаика, только мельче и в рамке дисплея; на экране «pH 7.2»
      panel = `<rect width="${f2(panelR)}" height="62" fill="#fff"/>`;
    }
    s += `<g clip-path="url(#ms-panel${n})">${panel}</g>`;
    if (n === 3) {
      const d = 2.86, sx = 9.6, sy = 16.2, cols = 30, rows = 10;  // экран 30×10 плиток
      const { cells, w } = pixels('pH 7.2', 1);
      const c0 = Math.floor((cols - w) / 2), r0 = 1;
      const on = new Set([...cells].map((k) => { const [c, r] = k.split(',').map(Number); return (c + c0) + ',' + (r + r0); }));
      const sw = cols * d, sh = rows * d;
      s += `<rect x="${f2(sx - 4.2)}" y="${f2(sy - 4.2)}" width="${f2(sw + 8.4)}" height="${f2(sh + 8.4)}" rx="2.6" fill="${BRAND}"/>`;
      s += `<clipPath id="ms-scr"><rect x="${sx}" y="${sy}" width="${f2(sw)}" height="${f2(sh)}" rx=".6"/></clipPath>`;
      s += `<g clip-path="url(#ms-scr)"><rect x="${sx}" y="${sy}" width="${f2(sw)}" height="${f2(sh)}" fill="${MOZ.grout}"/>`;
      s += mosaicTiles({ x0: sx, y0: sy, p: d, g: .32, cols: [0, cols - 1], rows: [0, rows - 1], on, seed: 33, rr: .3 });
      s += `<path d="${CAUSTIC.strip}" fill="#fff" fill-opacity=".3" fill-rule="evenodd" transform="translate(${sx} ${sy - 6}) scale(.62)"/></g>`;
      // кнопки и светодиод, как на корпусе контроллера
      s += `<circle cx="${f2(sx + sw + 1.9)}" cy="${f2(sy + 1.4)}" r=".7" fill="#5BE08A"/>`;
    }
    s += grate({ x: panelR, y: 0, w: grW, h: 62, vertical: false, pitch: 2.6, bar: 1.6 });
    s += `<rect x="${f2(deckL)}" y="0" width="3" height="62" fill="url(#ms-shade${n})"/>`;
    // текст
    const L = deckL + 10, D = TXT[n];
    if (n === 3) {
      s += tx(L, 26.2, D.h[0], 7.8, 700, BRAND, 'letter-spacing="-.18"');
      s += tx(L, 35.4, D.sub, 5.5, 550, '#2C3F86');
      s += tx(L, 44.6, `${T.phone}  ·  ${T.site}`, 4.3, 550, '#5A6C9E');
      s += qr(262, 14.5, 32, { style: 'tile', grout: .12, radius: 1.2 });
      s += `<rect x="262" y="14.5" width="32" height="32" rx="1.2" fill="none" stroke="#D5DEEA" stroke-width=".35"/>`;
    } else {
      s += tx(L, 25.6, D.h[0], 7.8, 700, BRAND, 'letter-spacing="-.18"');
      s += tx(L, 34.6, D.h[1], 7.8, 700, '#3A64C8', 'letter-spacing="-.18"');
      s += tx(L, 44.6, `${T.phone}  ·  ${T.site}`, 4.3, 550, '#5A6C9E');
      s += logo(266, 30 - 13.2, 26.4, BRAND);
    }
    return s + '</svg>';
  },
};

// =====================================================================================
// А2 «ШТИЛЬ»: три волны из логотипа — это три графика. Включили контроллер — и вода успокоилась
// =====================================================================================
function wavePath(x0, x1, y, amp, period, phase = 0, step = 0.5) {
  let d = '';
  for (let x = x0; x <= x1 + 1e-6; x += step) {
    const a = amp(x);
    const yy = y + a * Math.sin((2 * Math.PI * (x - x0)) / period + phase);
    d += (d ? 'L' : 'M') + f2(x) + ' ' + f2(yy);
  }
  return d;
}
const C2 = {
  key: 'shtil', name: 'Штиль',
  idea: 'Три волны логотипа стали графиками: включили контроллер, и вода успокоилась',
  grid: 'sinyaya',
  head() {
    // суперграфика: три линии логотипа во всю ширину (толщина линии к шагу — как в логотипе)
    const yc = 125, sp = 11.6, sw = 7.1, xm = 140, P = 80;
    const amp = (x) => {
      if (x <= xm) return 6.2 + 5.6 * Math.pow(Math.max(0, xm - x) / xm, 1.15);
      return 6.2 * Math.exp(-Math.pow((x - xm) / 15, 1.6));
    };
    const FG = '#fff', SOFT = '#A9C2FF';
    const defs = `<linearGradient id="sh-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#11308F"/><stop offset=".55" stop-color="#102A83"/><stop offset="1" stop-color="#0A1D5E"/></linearGradient>
      <radialGradient id="sh-calm" cx="78%" cy="57%" r="42%"><stop offset="0" stop-color="#3A64C8" stop-opacity=".42"/><stop offset="1" stop-color="#3A64C8" stop-opacity="0"/></radialGradient>`;
    let s = svgOpen(301, 214, defs);
    s += `<rect width="301" height="214" fill="url(#sh-bg)"/><rect width="301" height="214" fill="url(#sh-calm)"/>`;
    // сетка графика
    const gy0 = yc - 47, gy1 = yc + 44;
    for (let x = 2 + 10.4; x < 299; x += 10.4) s += `<rect x="${f2(x - .14)}" y="${gy0}" width=".28" height="${gy1 - gy0}" fill="#fff" fill-opacity=".09"/>`;
    for (const y of [gy0, gy1]) s += `<rect x="0" y="${y - .15}" width="301" height=".3" fill="#fff" fill-opacity=".22"/>`;
    // отметка «включили контроллер»: вертикаль и плашка
    s += `<rect x="${xm - .35}" y="${gy0 - 5}" width=".7" height="${gy1 - gy0 + 5}" fill="${FG}"/>`;
    const lw = 67.5, lh = 9.4, ly = gy0 - 5 - lh;
    s += `<rect x="${xm - .35}" y="${ly}" width="${lw}" height="${lh}" rx="1.4" fill="#fff"/>`;
    s += tx(xm + 3.4, ly + 6.55, 'Включили контроллер', 5.6, 700, BRAND, 'letter-spacing="-.06"');
    // три волны
    const phase = Math.PI * 0.62;
    for (let k = -1; k <= 1; k++) {
      s += `<path d="${wavePath(-4, 305, yc + k * sp, amp, P, phase)}" fill="none" stroke="${FG}" stroke-width="${sw}" stroke-linecap="butt" stroke-linejoin="round"/>`;
    }
    // подписи прямо в ровных линиях
    ['температура', 'pH', 'уровень'].forEach((l, i) => {
      s += tx(287.5, yc + (i - 1) * sp + 1.6, l, 4.6, 650, BRAND, 'text-anchor="end" letter-spacing=".05"');
    });
    // логотип и год
    s += logo(15, 15, 33, FG);
    s += tx(287.5, 55.5, T.year, 57, 650, FG, 'text-anchor="end" letter-spacing="-2.6"');
    // строка и контакты
    s += tx(15, 188, T.tag, 8, 680, FG, 'letter-spacing="-.14"');
    s += tx(287.5, 188, `<tspan font-weight="700">${T.phone}</tspan>`, 6.6, 600, FG, 'text-anchor="end"');
    s += tx(287.5, 197.4, T.site, 6.0, 550, SOFT, 'text-anchor="end"');
    return s + '</svg>';
  },
  strip(n) {
    // волна в полосах затихает сверху вниз: 1 — волнение, 2 — слабее, 3 — ровно (контроллер)
    const A = { 1: 5.4, 2: 2.6, 3: 0 }[n];
    const yc = 30, sp = 4.6, sw = 2.8, x1 = 98;
    let s = svgOpen(301, 62);
    s += `<rect width="301" height="62" fill="#fff"/>`;
    for (let k = -1; k <= 1; k++) {
      s += `<path d="${wavePath(-3, x1, yc + k * sp, () => A, 34, -0.6)}" fill="none" stroke="${BRAND}" stroke-width="${sw}" stroke-linecap="${n === 3 ? 'round' : 'butt'}"/>`;
    }
    if (n === 3) ['t°', 'pH', 'ур.'].forEach((l, i) => { s += tx(x1 + 4.2, yc + (i - 1) * sp + 1.35, l, 3.6, 650, '#3A64C8'); });
    s += `<rect x="113" y="16" width=".35" height="28" fill="#D3DBEE"/>`;
    const L = 121, D = TXT[n];
    if (n === 3) {
      s += tx(L, 26.2, D.h[0], 7.8, 700, BRAND, 'letter-spacing="-.18"');
      s += tx(L, 35.4, D.sub, 5.5, 550, '#2C3F86');
      s += tx(L, 44.6, `${T.phone}  ·  ${T.site}`, 4.3, 550, '#5A6C9E');
      s += qr(262, 14.5, 32, { radius: 1.8 });
      s += `<rect x="262" y="14.5" width="32" height="32" rx="1.8" fill="none" stroke="#D3DBEE" stroke-width=".35"/>`;
    } else {
      s += tx(L, 25.6, D.h[0], 7.8, 700, BRAND, 'letter-spacing="-.18"');
      s += tx(L, 34.6, D.h[1], 7.8, 700, '#3A64C8', 'letter-spacing="-.18"');
      s += tx(L, 44.6, `${T.phone}  ·  ${T.site}`, 4.3, 550, '#5A6C9E');
      s += logo(266, 30 - 13.2, 26.4, BRAND);
    }
    return s + '</svg>';
  },
};

// =====================================================================================
// А3 «ЧАШИ»: разрез грунта, в нём разные чаши, которые мы строим; вода во всех стоит по одной линии
// =====================================================================================
const AQUA = { top: '#93DBF4', bot: '#2E9FDA', line: '#8FD6F2', rail: '#3A64C8', shell: '#D7E3F7' };
// профили чаш: точки (x в мм от левого края, глубина в мм от уровня земли)
const BOWLS = {
  steps: { w: 40, pts: [[0, 0], [0, 8], [6, 8], [6, 15], [12, 15], [12, 22], [18, 22], [18, 33], [38.5, 33], [40, 31.5], [40, 0]] },
  sport: { w: 70, pts: [[0, 0], [0, 25], [1.5, 26.5], [36, 28], [68.5, 36], [70, 34.5], [70, 0]] },
  plunge: { w: 17, pts: [[0, 0], [0, 50], [1.5, 51.5], [15.5, 51.5], [17, 50], [17, 0]] },
  kids: { w: 30, pts: [[0, 0], [0, 10], [1.5, 11.5], [28.5, 11.5], [30, 10], [30, 0]] },
  dive: { w: 46, pts: [[0, 0], [0, 22], [1.5, 23.5], [15, 23.5], [24, 58], [25.5, 60], [44.5, 60], [46, 58.5], [46, 0]] },
  spa: { w: 25, pts: [[0, 0], [0, 11], [5.5, 11], [5.5, 24], [7, 25.5], [18, 25.5], [19.5, 24], [19.5, 11], [25, 11], [25, 0]] },
};
function bowlPts(x, G, b, sy = 1) { return b.pts.map(([px, d]) => [x + px * (b.sx || 1), G + (d === 0 ? -0.4 : d * sy)]); }
const P2 = (pts, close) => 'M' + pts.map(([a, c]) => f2(a) + ' ' + f2(c)).join('L') + (close ? 'Z' : '');
function levelMark(x, y, color, s = 1) {
  // условный знак уровня воды из строительных чертежей: треугольник остриём на линии и штрихи под ней
  return `<g transform="translate(${f2(x)} ${f2(y)}) scale(${s})"><path d="M-2.6 -4.4H2.6L0 0Z" fill="${color}"/>
    <rect x="-3.4" y="1.1" width="6.8" height=".55" fill="${color}"/><rect x="-2.1" y="2.5" width="4.2" height=".55" fill="${color}"/></g>`;
}
// одна чаша с облицовкой, водой и деталями; возвращает {cav, water, top}
function drawBowl(id, x, G, W, b, sy, kind) {
  const pts = bowlPts(x, G, b, sy);
  const cav = P2(pts, true);
  let s = `<path d="${cav}" fill="#fff"/>`;
  s += `<g clip-path="url(#${id})"><path d="${cav}" fill="url(#c-water)"/></g>`;
  s += `<path d="${P2(pts, false)}" fill="none" stroke="${AQUA.shell}" stroke-width="1.6" stroke-linejoin="round"/>`;
  const x1 = x + b.w * (b.sx || 1);
  // бортовой камень: маленькие свесы над водой
  s += `<rect x="${f2(x - 1.6)}" y="${f2(G - .1)}" width="3.2" height="1.5" rx=".4" fill="#fff"/><rect x="${f2(x1 - 1.6)}" y="${f2(G - .1)}" width="3.2" height="1.5" rx=".4" fill="#fff"/>`;
  // поверхность воды
  s += `<line x1="${f2(x + .8)}" y1="${W}" x2="${f2(x1 - .8)}" y2="${W}" stroke="#fff" stroke-width=".55"/>`;
  return s;
}
function rail(xw, G, side = 1, down = 16, h = 7, c = AQUA.rail) {
  // поручень лестницы: от бортика вверх, дугой над краем и вниз вдоль стенки
  const xo = xw - side * 4.2, xi = xw + side * 1.6;
  return `<path d="M${f2(xo)} ${f2(G)}V${f2(G - h + 2.6)}Q${f2(xo)} ${f2(G - h)} ${f2((xo + xi) / 2)} ${f2(G - h)}Q${f2(xi)} ${f2(G - h)} ${f2(xi)} ${f2(G - h + 2.6)}V${f2(G + down)}" fill="none" stroke="${c}" stroke-width="1.05" stroke-linecap="round"/>`
    + [6, 11.5].filter((d) => d < down).map((d) => `<line x1="${f2(xi)}" y1="${f2(G + d)}" x2="${f2(xw + side * .5)}" y2="${f2(G + d)}" stroke="${c}" stroke-width="1.05" stroke-linecap="round"/>`).join('');
}
const C3 = {
  key: 'chashi', name: 'Чаши',
  idea: 'Чаши строим разные, а уровень воды во всех держит наш контроллер',
  grid: 'sinyaya',
  head() {
    const G = 80, fb = 6, W = G + fb, sy = 1.18;
    const order = ['steps', 'sport', 'plunge', 'kids', 'dive', 'spa'];
    const total = order.reduce((a, k) => a + BOWLS[k].w, 0);
    const x0 = 14, x1 = 287, gap = (x1 - x0 - total) / (order.length - 1);
    const defs = `<linearGradient id="c-water" x1="0" x2="0" gradientUnits="userSpaceOnUse" y1="${W}" y2="${G + 70}"><stop offset="0" stop-color="${AQUA.top}"/><stop offset="1" stop-color="${AQUA.bot}"/></linearGradient>
      <clipPath id="c-below"><rect x="0" y="${W}" width="301" height="${214 - W}"/></clipPath>
      <linearGradient id="c-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#102A83"/><stop offset="1" stop-color="#0A1D5E"/></linearGradient>
      <pattern id="c-soil" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.2" height=".3" fill="#fff" fill-opacity=".06"/></pattern>`;
    let s = svgOpen(301, 214, defs);
    s += `<rect width="301" height="214" fill="#fff"/>`;
    s += `<rect x="0" y="${G}" width="301" height="${214 - G}" fill="url(#c-ground)"/><rect x="0" y="${G}" width="301" height="${214 - G}" fill="url(#c-soil)"/>`;
    let x = x0; const pos = {};
    order.forEach((k) => { pos[k] = x; s += drawBowl('c-below', x, G, W, BOWLS[k], sy, k); x += BOWLS[k].w + gap; });
    // линия уровня через весь разрез, пунктиром по грунту
    s += `<line x1="0" y1="${W}" x2="301" y2="${W}" stroke="${AQUA.line}" stroke-width=".5" stroke-dasharray="2.2 1.5"/>`;
    // детали, по которым чашу узнают сразу
    const sp = pos.sport, dv = pos.dive, st = pos.steps, pl = pos.plunge, sa = pos.spa;
    // стартовая тумба у спортивной
    s += `<path d="M${f2(sp - 9)} ${G}V${G - 5.2}L${f2(sp + .6)} ${G - 7.4}V${G}Z" fill="${BRAND}"/>`;
    s += rail(sp + BOWLS.sport.w, G, -1, 20);
    s += rail(pl + BOWLS.plunge.w, G, -1, 30);
    s += rail(st, G, 1, 6.5);
    // вышка-трамплин у ямы для прыжков
    s += `<rect x="${f2(dv - 7)}" y="${G - 5.4}" width="3.2" height="5.4" fill="${BRAND}"/><rect x="${f2(dv - 9)}" y="${G - 6.6}" width="${f2(9 + 17)}" height="1.4" rx=".6" fill="${BRAND}"/>`;
    // пузырьки в спа
    [[6, 8], [10, 15], [13, 6], [17, 12], [9.5, 21], [15, 19]].forEach(([dx, dy]) => { s += `<circle cx="${f2(sa + dx)}" cy="${f2(W + dy)}" r="${dy % 2 ? .9 : 1.2}" fill="none" stroke="#fff" stroke-width=".45" opacity=".9"/>`; });
    // круг в детском
    s += `<ellipse cx="${f2(pos.kids + 15)}" cy="${f2(W - .2)}" rx="5.6" ry="1.9" fill="#FF6B4A"/><ellipse cx="${f2(pos.kids + 15)}" cy="${f2(W - .2)}" rx="2.4" ry=".75" fill="#fff"/>`;
    // знак уровня и подпись
    s += levelMark(sp + 9, W, BRAND, 1);
    s += `<rect x="${f2(sp + 9 - .2)}" y="${G - 9.6}" width=".4" height="${f2(fb + 9.6 - 4.6)}" fill="${BRAND}"/>`;
    s += tx(sp + 9 - 1.2, G - 11.6, 'Уровень во всех чашах держит контроллер', 5.4, 650, BRAND, 'letter-spacing="-.05"');
    // логотип и год
    s += logo(15, 15, 33, BRAND);
    s += tx(287.5, 55.5, T.year, 57, 650, BRAND, 'text-anchor="end" letter-spacing="-2.6"');
    // строка и контакты на «грунте»
    s += tx(15, 180, T.tag, 8, 680, '#fff', 'letter-spacing="-.14"');
    s += tx(15, 192.5, `<tspan font-weight="700">${T.phone}</tspan><tspan fill="#A9C2FF" font-weight="500">  ·  ${T.site}</tspan>`, 6.4, 600, '#fff');
    return s + '</svg>';
  },
  strip(n) {
    const G = 10, fb = 3, W = G + fb;
    const k = { 1: 'steps', 2: 'sport', 3: 'dive' }[n];
    const b = Object.assign({}, BOWLS[k]);
    const sy = { 1: 1.05, 2: 1.0, 3: .6 }[n];
    b.sx = { 1: 1.6, 2: 1.2, 3: 1.75 }[n];
    const bw = b.w * b.sx, bx = (112 - bw) / 2;
    const defs = `<linearGradient id="c-water" x1="0" x2="0" gradientUnits="userSpaceOnUse" y1="${W}" y2="56"><stop offset="0" stop-color="${AQUA.top}"/><stop offset="1" stop-color="${AQUA.bot}"/></linearGradient>
      <clipPath id="cs-below${n}"><rect x="0" y="${W}" width="301" height="${62 - W}"/></clipPath>
      <pattern id="cs-soil${n}" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.2" height=".3" fill="#fff" fill-opacity=".06"/></pattern>`;
    let s = svgOpen(301, 62, defs);
    s += `<rect width="301" height="62" fill="${BRAND}"/><rect width="301" height="62" fill="url(#cs-soil${n})"/><rect width="301" height="${G}" fill="#fff"/>`;
    s += drawBowl(`cs-below${n}`, bx, G, W, b, sy, k);
    s += `<line x1="0" y1="${W}" x2="301" y2="${W}" stroke="${AQUA.line}" stroke-width=".5" stroke-dasharray="2.2 1.5"/>`;
    const L = 121, D = TXT[n];
    if (n === 3) {
      s += levelMark(bx + bw * .25, W, BRAND, .68);
      s += tx(L, 28.4, D.h[0], 7.8, 700, '#fff', 'letter-spacing="-.18"');
      s += tx(L, 37.4, D.sub, 5.5, 550, '#D7E2FF');
      s += tx(L, 46, `${T.phone}  ·  ${T.site}`, 4.3, 550, '#A9C2FF');
      s += qr(262, 16, 31, { radius: 1.8 });
    } else {
      s += tx(L, 27.8, D.h[0], 7.8, 700, '#fff', 'letter-spacing="-.18"');
      s += tx(L, 36.8, D.h[1], 7.8, 700, '#A9C2FF', 'letter-spacing="-.18"');
      s += tx(L, 46, `${T.phone}  ·  ${T.site}`, 4.3, 550, '#A9C2FF');
      s += logo(266, 31.5 - 13.2, 26.4, '#fff');
    }
    return s + '</svg>';
  },
};

const CONCEPTS = { 1: C1, 2: C2, 3: C3 };
