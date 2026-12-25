// 3D-модель блока Aquaservice в навесном щите IP65 серии D (N18-D и N24-D). Отдельная от сайта и не используется:
// на сайте щит IP40 (site/src/assets/js/block3d.js). API то же: buildBlock, setExplode, createStage, userData.parts
// (back, rail, mods, cover, frame, door), W, H, D. Начинка (модули, контроллер из STEP, раскладка LAYOUTS) скопирована
// из block3d.js 24.12; если там поменяется начинка, перенести сюда.
// Единицы — сантиметры, ось z от стены к лицу щита.
// Корпус построен по фото и чертежу серии: светло-серое основание со ступенчатой боковиной и выбивками, почти белая
// рамка с широкими полосами сверху и снизу, дымчатая дверца на петлях слева, замки справа. Внутри ниши рамки —
// уступ с винтами, чёрная прокладка и белая панель с окнами под ряды модулей. Размеры корпусов — BOXES.
// Модули собираются из простых тел, надписи рисуются на canvas.
// Контроллер — сетка настоящего прибора из заводского STEP (assets/3d/pr200.bin), логотип и название
// прибора из неё вырезаны. Если файл не загрузился, контроллер рисуется упрощённо, как раньше.
// three.js берём у сайта; страница открывается с сервера от корня репозитория
import * as THREE from '../../../site/src/assets/js/vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../../../site/src/assets/js/vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from '../../../site/src/assets/js/vendor/RoomEnvironment.js';

const M = 1.75; // ширина одного модуля DIN, см
const PX = 90;  // пикселей текстуры на сантиметр

// состав версий по рядам DIN-рейки: [тип, ширина в модулях, 1 — модуль, который добавляет эта версия].
// Базовая и Plus — щит на 18 модулей в один ряд (N18-D); PRO и PRO Cl (со станцией дозации) — щит на 24 модуля
// (N24-D), две рейки по 12. Ряды собраны, как у электрика: сверху контроллер, модуль связи и реле, которыми он включает
// насосы; снизу химия — модули pH и Redox, блок питания 24 В и у PRO Cl блок питания 12 В датчика хлора (cl);
// сам датчик стоит на трубе, в щите его нет. Свободное место на рейке закрыто заглушкой (blank), как в настоящем щите.
// Состав по спискам на /bloki: базовая — контроллер и одно промежуточное реле; Plus — второе реле;
// PRO — модули pH и Redox и блок питания 24 В; PRO Cl — PRO и блок питания 12 В.
// Модуль связи (gsm) — опция к любой версии, на всех картинках он одинаковый.
const LAYOUTS = {
  aquaservice: [[['ctrl', 7], ['gsm', 3], ['relay', 1], ['blank', 7]]],
  plus: [[['ctrl', 7], ['gsm', 3], ['relay', 1], ['relay', 1, 1], ['blank', 6]]],
  pro: [
    [['ctrl', 7], ['gsm', 3], ['relay', 1], ['relay', 1]],
    [['ph', 2, 1], ['rx', 2, 1], ['psu', 1, 1], ['blank', 7]],
  ],
  'pro-cl': [
    [['ctrl', 7], ['gsm', 3], ['relay', 1], ['relay', 1]],
    [['ph', 2], ['rx', 2], ['psu', 1], ['cl', 1, 1], ['blank', 6]],
  ],
};
const ROW = 12.5; // шаг между рейками в двухрядном щите, см (по чертежу N24-D — 125 мм)
// плашка на верхней полосе рамки; у базовой версии её нет, слово AQUASERVICE уже стоит у логотипа
const TAGS = { plus: 'PLUS', pro: 'PRO', 'pro-cl': 'PRO Cl' };

const C = {
  base: 0x9ea3a7,   // основание, светло-серый пластик около RAL 7035
  frame: 0xe9ebec,  // рамка, почти белая
  panel: 0xf6f7f8,  // панель с окнами
  module: 0xdfe3e9,
  moduleDark: 0x2a2f38,
  navy: '#102A83',
  rail: 0xb9c0c9,
};

// ---------- текстуры ----------
function canvasTex(wcm, hcm, draw) {
  const c = document.createElement('canvas');
  c.width = Math.round(wcm * PX);
  c.height = Math.round(hcm * PX);
  const g = c.getContext('2d');
  g.scale(PX, PX);
  draw(g, wcm, hcm);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const rr = (g, x, y, w, h, r) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};

function frontCtrl(font, line1, line2) {
  const w = 7 * M, h = 4.5;
  const map = canvasTex(w, h, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#343a45');
    grd.addColorStop(1, '#262b33');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    // марка
    g.fillStyle = '#c9d2e3';
    g.font = `600 0.3px ${font}`;
    g.letterSpacing = '0.04px';
    g.fillText('AQUASERVICE', 0.55, 0.62);
    // рамка экрана
    g.fillStyle = '#14171c';
    rr(g, 0.45, 0.85, 6.5, 2.75, 0.12);
    g.fill();
    // кнопки
    const labels = [['ALT', '▲', 'OK'], ['ESC', '▼', 'SEL']];
    labels.forEach((row, r) =>
      row.forEach((l, i) => {
        const x = 7.45 + i * 1.5, y = 1.0 + r * 1.35;
        g.fillStyle = '#3f4753';
        rr(g, x, y, 1.25, 1.0, 0.16);
        g.fill();
        g.fillStyle = '#e3e8f0';
        g.font = `600 0.3px ${font}`;
        g.letterSpacing = '0px';
        g.textAlign = 'center';
        g.fillText(l, x + 0.625, y + 0.6);
        g.textAlign = 'left';
      })
    );
    // светодиоды
    g.fillStyle = '#7a8291';
    g.font = `500 0.2px ${font}`;
    g.fillText('RUN', 7.45, 3.9);
    g.fillText('ALARM', 8.4, 3.9);
  });
  // свечение: экран и светодиоды
  const emit = canvasTex(w, h, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    const lcd = g.createLinearGradient(0, 1.0, 0, 3.45);
    lcd.addColorStop(0, '#c4f27a');
    lcd.addColorStop(1, '#9fdc4c');
    g.fillStyle = lcd;
    rr(g, 0.62, 1.02, 6.16, 2.41, 0.06);
    g.fill();
    g.fillStyle = '#1d3a12';
    g.font = `600 0.62px ${font}`;
    g.letterSpacing = '0.02px';
    g.fillText(line1, 0.9, 2.0);
    g.fillText(line2, 0.9, 3.05);
    g.fillStyle = '#58f58c';
    g.beginPath();
    g.arc(8.05, 3.83, 0.11, 0, 7);
    g.fill();
  });
  return { map, emit, w, h };
}

// accent: модуль, который добавляет версия, — фасад фирменного синего цвета, чтобы разница версий читалась на картинке
function frontSimple(mods, font, kind, accent = false) {
  const w = mods * M, h = 4.5;
  const leds = [];
  const ink = accent ? '#ffffff' : '#2c3340';
  const map = canvasTex(w, h, (g) => {
    g.fillStyle = accent ? C.navy : '#e4e7ec';
    g.fillRect(0, 0, w, h);
    g.fillStyle = accent ? 'rgba(255,255,255,.22)' : '#c9ced6';
    g.fillRect(0, 0, w, 0.08);
    g.fillRect(0, h - 0.08, w, 0.08);
    g.fillStyle = ink;
    g.textAlign = 'center';
    if (kind === 'gsm') {
      g.font = `700 0.5px ${font}`;
      g.fillText('GSM', w / 2, 1.5);
      g.font = `500 0.22px ${font}`;
      ['PWR', 'NET', 'DATA'].forEach((l, i) => g.fillText(l, 1.05 + i * 1.6, 3.55));
      [1.05, 2.65, 4.25].forEach((x) => leds.push([x, 3.0]));
    } else if (kind === 'relay') {
      g.font = `700 0.34px ${font}`;
      g.fillText('K', w / 2, 1.3);
      g.fillStyle = accent ? 'rgba(255,255,255,.22)' : '#c7ccd4';
      rr(g, 0.4, 2.2, w - 0.8, 1.4, 0.1);
      g.fill();
      leds.push([w / 2, 1.75]);
    } else {
      const t = { ph: 'pH', rx: 'Rx', psu: '24V', cl: '12V' }[kind];
      g.font = `700 0.7px ${font}`;
      g.fillText(t, w / 2, 1.9);
      g.fillStyle = accent ? '#0a1a55' : '#1f2430';
      g.beginPath();
      g.arc(w / 2, 3.2, 0.42, 0, 7);
      g.fill();
      g.fillStyle = '#9aa2b0';
      g.beginPath();
      g.arc(w / 2, 3.2, 0.2, 0, 7);
      g.fill();
      leds.push([w / 2, 0.55]);
    }
  });
  const emit = canvasTex(w, h, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    leds.forEach(([x, y], i) => {
      g.fillStyle = i === 2 ? '#ffb347' : '#56f08a';
      g.beginPath();
      g.arc(x, y, 0.12, 0, 7);
      g.fill();
    });
  });
  return { map, emit, w, h };
}

function terminalsTex(mods, font) {
  const w = mods * M, h = 2.1;
  return canvasTex(w, h, (g) => {
    g.fillStyle = '#cfd4db';
    g.fillRect(0, 0, w, h);
    const n = Math.max(2, Math.round(mods * 1.6));
    const step = w / n;
    for (let i = 0; i < n; i++) {
      const x = i * step + step / 2;
      g.fillStyle = '#20242b';
      rr(g, x - step * 0.36, 0.35, step * 0.72, 0.85, 0.06);
      g.fill();
      g.fillStyle = '#8f98a6';
      g.beginPath();
      g.arc(x, 0.78, step * 0.24, 0, 7);
      g.fill();
      g.strokeStyle = '#4b525e';
      g.lineWidth = 0.05;
      g.beginPath();
      g.moveTo(x - step * 0.16, 0.78);
      g.lineTo(x + step * 0.16, 0.78);
      g.stroke();
      g.fillStyle = '#7b8393';
      g.font = `500 0.22px ${font}`;
      g.textAlign = 'center';
      g.fillText(String(i + 1), x, 1.7);
    }
  });
}

async function logoImage(url) {
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => {});
  return img;
}

// наша наклейка на верхней полосе рамки вместо наклейки производителя корпуса: знак и слово AQUASERVICE слева,
// плашка версии справа. Рисуется в размер полосы: hcm — высота, все размеры от неё
function stripTex(wcm, hcm, font, variant, logo) {
  const s = hcm / 2.2;
  return canvasTex(wcm, hcm, (g) => {
    g.clearRect(0, 0, wcm, hcm);
    g.fillStyle = C.navy;
    rr(g, 0.7 * s, 0.45 * s, 1.3 * s, 1.3 * s, 0.14 * s);
    g.fill();
    if (logo?.naturalWidth) g.drawImage(logo, 0.83 * s, 0.58 * s, 1.04 * s, 1.04 * s * (logo.naturalHeight / logo.naturalWidth));
    g.fillStyle = C.navy;
    g.font = `700 ${0.52 * s}px ${font}`;
    g.letterSpacing = `${0.03 * s}px`;
    g.fillText('AQUASERVICE', 2.3 * s, 1.28 * s);
    const v = TAGS[variant];
    if (!v) return;
    // плашка крупнее надписи у логотипа: название версии должно читаться и на маленькой картинке,
    // в том числе строчная l с хвостиком в «PRO Cl»
    g.letterSpacing = `${0.05 * s}px`;
    g.font = `600 ${0.62 * s}px ${font}`;
    const tw = g.measureText(v).width + 0.9 * s;
    g.strokeStyle = C.navy;
    g.lineWidth = 0.07 * s;
    rr(g, wcm - 0.7 * s - tw, 0.5 * s, tw, 1.15 * s, 0.575 * s);
    g.stroke();
    g.textAlign = 'center';
    g.fillText(v, wcm - 0.7 * s - tw / 2, 1.3 * s);
  });
}

// заглушка свободного места на рейке: отламываемая полоса с риской через каждый модуль
function blankTex(wcm, hcm) {
  return canvasTex(wcm, hcm, (g) => {
    g.fillStyle = '#eceef1';
    g.fillRect(0, 0, wcm, hcm);
    for (let x = M; x < wcm - 0.2; x += M) {
      g.fillStyle = 'rgba(40,50,70,.14)';
      g.fillRect(x - 0.02, 0.3, 0.04, hcm - 0.6);
      g.fillStyle = 'rgba(255,255,255,.8)';
      g.fillRect(x + 0.02, 0.3, 0.03, hcm - 0.6);
    }
  });
}


// ---------- контроллер из STEP ----------
// pr200.bin: [u32 длина шапки][шапка JSON][координаты u16, квантованы в габарит][индексы u16 по группам].
// Шапка: bbox в мм, groups — [материал, вершин, индексов], plugs — габариты съёмных клеммников.
const PR_URL = new URL('../../../site/src/assets/3d/pr200.bin', import.meta.url);
let prLoad = null;
function loadPR() {
  prLoad ??= fetch(PR_URL)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('pr200.bin ' + r.status))))
    .then((buf) => {
      const hl = new DataView(buf).getUint32(0, true);
      const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
      const [x0, y0, z0, x1, y1, z1] = head.bbox;
      const lo = [x0, y0, z0], k = [(x1 - x0) / 65535, (y1 - y0) / 65535, (z1 - z0) / 65535];
      let off = 4 + hl;
      const pos = head.groups.map(([, nv]) => { const a = new Uint16Array(buf, off, nv * 3); off += nv * 6; return a; });
      const geo = {};
      head.groups.forEach(([name, nv, ni], gi) => {
        const q = pos[gi], p = new Float32Array(nv * 3);
        for (let i = 0; i < nv * 3; i++) p[i] = lo[i % 3] + q[i] * k[i % 3];
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(p, 3));
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, off, ni), 1));
        off += ni * 2;
        g.computeVertexNormals();
        geo[name] = g;
      });
      return { bbox: head.bbox, plugs: head.plugs || [], geo };
    });
  return prLoad;
}

// знакосинтезирующий ЖКИ 16×2, как у прибора: знак 5×7 точек в ячейке 5×8.
// Таблица: символ и 7 строк по 5 точек (цифра в base32). Чего нет в таблице, растрируется из шрифта страницы.
const LCD_GLYPHS = '0ehjlphe14c4444e2eh1248v3v2421he426aiv225vgu11he668guhhe7v1248888ehhehhe9ehhf12c,0000c48.00000cc-000v000:0cc0cc0°ciic000%op248j3/01248g0+044v440а00e1fhfб78guhheв00uhuhuг00vggggд006aavhе00ehvgeж00llellз00eh6heи00hjlphйa4hjlphк00ikokiл007999hм00hrlhhн00hhvhhо00ehhheп00vhhhhр00uhuggс00eggheт00v4444у00hhf1eф04elle4х00ha4ahц00iiiv1ч00hhf11ш00llllvщ00lllv1ъ00o8e9eы00hhplpь00gguhuэ00eh7heю00iltliя00fhf9hАehhvhhhБvgguhhuВuhhuhhuГvggggggД6aaaavhЕvgguggvИhhjlphhКhikokihЛ799999hМhrllhhhНhhhvhhhОehhhhheПvhhhhhhРuhhugggСehgggheТv444444Уhhhf1heХhha4ahh';
const GLYPH = new Map();
for (let i = 0; i < LCD_GLYPHS.length; i += 8) GLYPH.set(LCD_GLYPHS[i], [...LCD_GLYPHS.slice(i + 1, i + 8)].map((c) => parseInt(c, 32)));
const LATIN = { A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х', a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у' };
function glyph(ch, font) {
  ch = LATIN[ch] || ch;
  if (ch === ' ') return [0, 0, 0, 0, 0, 0, 0];
  if (GLYPH.has(ch)) return GLYPH.get(ch);
  const c = document.createElement('canvas');
  c.width = 50; c.height = 70;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.font = `600 64px ${font}`;
  g.textAlign = 'center';
  g.fillText(ch, 25, 64);
  const d = g.getImageData(0, 0, 50, 70).data, rows = [];
  for (let r = 0; r < 7; r++) {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      let s = 0;
      for (let y = r * 10; y < r * 10 + 10; y++) for (let x = i * 10; x < i * 10 + 10; x++) s += d[(y * 50 + x) * 4 + 3];
      if (s / 25500 > 0.35) v |= 16 >> i;
    }
    rows.push(v);
  }
  GLYPH.set(ch, rows);
  return rows;
}

// экран 60×14 мм: зелёная подсветка, тёмные точки знаков, бледные места незажжённых точек
function lcdTex(lines, font) {
  const w = 60, h = 14, S = 20; // мм, пикселей на мм
  const c = document.createElement('canvas');
  c.width = w * S; c.height = h * S;
  const g = c.getContext('2d');
  g.scale(S, S);
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#b8f560');
  grd.addColorStop(1, '#9ae646');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  const p = 0.6, dot = 0.52, cw = 6 * p, rh = 9.4 * p; // шаг точки, точка, шаг знака и строки
  const x0 = (w - 16 * cw + p) / 2, y0 = (h - rh - 8 * p) / 2;
  lines.slice(0, 2).forEach((line, r) => {
    [...line.padEnd(16).slice(0, 16)].forEach((ch, col) => {
      const rows = glyph(ch, font);
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 5; i++) {
          const on = j < 7 && rows[j] & (16 >> i);
          g.fillStyle = on ? '#123008' : 'rgba(30,80,0,0.06)';
          g.fillRect(x0 + col * cw + i * p, y0 + r * rh + j * p, dot, dot);
        }
    });
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// верх съёмного клеммника 2×5,08: два винта в гнёздах
function plugTex() {
  return canvasTex(1.02, 1.83, (g, w, h) => {
    g.fillStyle = '#cfd4db';
    g.fillRect(0, 0, w, h);
    for (const x of [w / 4, (3 * w) / 4]) {
      g.fillStyle = '#20242b';
      rr(g, x - 0.2, h / 2 - 0.27, 0.4, 0.54, 0.05);
      g.fill();
      g.fillStyle = '#8f98a6';
      g.beginPath();
      g.arc(x, h / 2, 0.15, 0, 7);
      g.fill();
      g.strokeStyle = '#4b525e';
      g.lineWidth = 0.035;
      g.beginPath();
      g.moveTo(x - 0.1, h / 2);
      g.lineTo(x + 0.1, h / 2);
      g.stroke();
    }
  });
}

// контроллер в группе модуля: ширина w, задняя плоскость модулей z0, лицо вровень с соседями (z0 + 5.8)
function prController(pr, w, z0, font, lcd) {
  const [x0, y0, , x1, y1, z1] = pr.bbox;
  const s = 0.1, sx = w / (x1 - x0); // мм → см, по ширине чуть ужато под 7 модулей
  const grp = new THREE.Group();
  grp.scale.set(sx, s, s);
  // по высоте центр корпуса (без клеммников) на оси бокса
  grp.position.set(-((x0 + x1) / 2) * sx, -(89.7 / 2) * s, z0 + 5.8 - z1 * s);
  const mats = {
    body: new THREE.MeshStandardMaterial({ color: 0xd9dde3, roughness: 0.55, side: THREE.DoubleSide }),
    key: new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.42, side: THREE.DoubleSide }),
    ink: new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.5, side: THREE.DoubleSide }),
    mark: new THREE.MeshStandardMaterial({ color: 0x7d8694, roughness: 0.5, side: THREE.DoubleSide }),
    led: new THREE.MeshStandardMaterial({ color: 0xa89c92, roughness: 0.3, side: THREE.DoubleSide }),
  };
  for (const [name, m] of Object.entries(mats)) if (pr.geo[name]) grp.add(new THREE.Mesh(pr.geo[name], m));
  // экран: в STEP окно ЖКИ 60×14 мм на глубине 45,8 мм
  const t = lcdTex(lcd, font);
  // экран светится сам: цвет текстуры без освещения и тонокоррекции, иначе зелёный выцветает до салатового
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  scr.position.set(38, 53.35, 45.85);
  grp.add(scr);
  // клеммники по габаритам из STEP
  const top = new THREE.MeshStandardMaterial({ map: plugTex(), roughness: 0.6 });
  const side = new THREE.MeshStandardMaterial({ color: 0xcfd4db, roughness: 0.6 });
  for (const [a, b, c, d, e, f] of pr.plugs) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(d - a, e - b, f - c), [side, side, side, side, top, side]);
    m.position.set((a + d) / 2, (b + e) / 2, (c + f) / 2);
    grp.add(m);
  }
  return grp;
}

// ---------- корпус ----------
// Корпус описан числами (см), чтобы переложить модель на другой щит: размеры и форма — в SERIES_D и BOXES,
// геометрия ниже строится только из них. Ось z от стены к лицу щита.
// Серия D по таблице и чертежу N24-D и фото N18-D, N24-D: светло-серое основание (около RAL 7035) со скосами на углах,
// уклоном стенок к стене и выбивками сверху, снизу и на боковинах; почти белая рамка: широкие полосы сверху и снизу,
// узкие полоски по бокам, сбоку шов с основанием идёт уступом (у верха и низа глубже, посередине ближе к стене).
// В нише рамки уступ с винтами, чёрная прокладка и белая панель с окнами под ряды модулей; нишу закрывает
// дымчатая дверца-ванночка с внутренней ступенькой, на петлях слева, поворотные замки справа напротив реек.
export const SERIES_D = {
  chamfer: [3.0, 1.8],     // скос углов на виде спереди: по ширине и по высоте
  edge: 0.45,              // скругление рёбер скоса
  seam: [6.6, 10.6],       // шов основания и рамки от стены: посередине боковины и у верха и низа
  seamY: [3.5, 7.7],       // уступ шва на боковине: от верха (низа) до начала и до конца наклона
  draft: 0.35,             // уклон стенок основания: у стены уже на столько с каждой стороны
  backR: 0.5,              // скругление заднего ребра основания
  wall: 0.3,               // толщина стенок
  band: 5.3,               // высота верхней и нижней полос рамки
  side: 0.9,               // ширина боковых полосок рамки
  round: [0.6, 2.0, 1.1],  // скругление переднего ребра рамки: сбоку, сверху и снизу (полосы выпуклые), в глубину
  bulge: 0.35,             // выпуклость полос: насколько середина полосы выше её краёв
  niche: 2.3,              // глубина ниши под дверцу: от лица полос до уступа
  ledge: 0.3,              // толщина уступа ниши
  gasket: [2.0, 11.6],     // прокладка: запас по ширине к окнам, высота при одном ряду (на каждый следующий + шаг рядов)
  door: [3.3, 1.6, 2.0],   // дверца: отступ внутренней ступеньки от края по ширине и высоте, глубина ванночки
  lockIn: 2.6,             // замок от правого края дверцы
  rib: 0.19,               // валик по шву основания и рамки
  knockZ: [3.8, 7.9],      // ряды выбивок сверху и снизу: крупные и мелкие, от стены
  sideKnock: [2.8, 3.8, 1.6], // выбивки на боковинах: от стены, от верха (низа), радиус
  sidePad: [1.2, 3.7, 8.7, 3.6], // площадки на боковинах: от стены до, глубина, от верха (низа), зазор между двумя
};
// таблица серии: A — высота, B — ширина, C — глубина
export const BOXES = {
  n18: { ...SERIES_D, name: 'N18-D', A: 25.9, B: 42.8, C: 14.4, rows: 1, mods: 18,
    big: [[-9, 2.05], [-2.6, 1.65], [2.6, 1.65], [9, 2.05]], small: [6, 6.1, 1.1], screwsY: [0] },
  n24: { ...SERIES_D, name: 'N24-D', A: 38.4, B: 31.9, C: 14.4, rows: 2, mods: 12,
    big: [[-10.4, 2.05], [-5.2, 1.65], [0, 1.65], [5.2, 1.65], [10.4, 2.05]], small: [6, 4.4, 1.1], screwsY: [4.2, -4.2] },
};
const VARIANT_BOX = { aquaservice: 'n18', plus: 'n18', pro: 'n24', 'pro-cl': 'n24' };

// контур корпуса на виде спереди: восьмиугольник со скошенными углами и скруглёнными рёбрами скоса.
// Точки против часовой стрелки, у каждой внешняя нормаль. ys — лишние точки на боковинах, по ним идёт уступ шва.
function outline(w, h, [cx, cy], rc, ys = [], arc = 4) {
  const X = w / 2, Y = h / 2;
  const P = [[X, -Y + cy], [X, Y - cy], [X - cx, Y], [-X + cx, Y], [-X, Y - cy], [-X, -Y + cy], [-X + cx, -Y], [X - cx, -Y]];
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const [px, py] = P[i], [ax, ay] = P[(i + 7) % 8], [bx, by] = P[(i + 1) % 8];
    const l1 = Math.hypot(px - ax, py - ay), d1x = (px - ax) / l1, d1y = (py - ay) / l1;
    const l2 = Math.hypot(bx - px, by - py), d2x = (bx - px) / l2, d2y = (by - py) / l2;
    const turn = Math.acos(Math.min(1, d1x * d2x + d1y * d2y));
    const tl = rc * Math.tan(turn / 2);
    const t1x = px - d1x * tl, t1y = py - d1y * tl;
    const ox = t1x - d1y * rc, oy = t1y + d1x * rc; // центр скругления, внутрь от первой стороны
    const a0 = Math.atan2(t1y - oy, t1x - ox);
    for (let k = 0; k <= arc; k++) {
      const a = a0 + (turn * k) / arc;
      pts.push({ x: ox + rc * Math.cos(a), y: oy + rc * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) });
    }
    // правая боковина идёт вверх после угла 0, левая вниз после угла 4
    if (i === 0) [...ys].sort((a, b) => a - b).forEach((y) => pts.push({ x: X, y, nx: 1, ny: 0 }));
    if (i === 4) [...ys].sort((a, b) => b - a).forEach((y) => pts.push({ x: -X, y, nx: -1, ny: 0 }));
  }
  return pts;
}

// прямоугольник со скруглёнными углами, точки против часовой стрелки с нормалями
function rrect(w, h, r, seg = 5) {
  const X = w / 2 - r, Y = h / 2 - r, pts = [];
  for (const [ox, oy, a0] of [[X, -Y, -Math.PI / 2], [X, Y, 0], [-X, Y, Math.PI / 2], [-X, -Y, Math.PI]])
    for (let k = 0; k <= seg; k++) {
      const a = a0 + (Math.PI / 2) * (k / seg);
      pts.push({ x: ox + r * Math.cos(a), y: oy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) });
    }
  return pts;
}

// поверхность по сечениям: rings — [{ pts, z, a }], у всех сечений одинаковое число точек;
// a — наклон нормали (0 — вбок, π/2 — вперёд, −π/2 — назад). zf(p, z) — поправка глубины точки (уступ шва).
// inner — поверхность смотрит внутрь контура.
function loft(rings, inner = false, zf = null) {
  const pos = [], nrm = [], idx = [], m = rings[0].pts.length, s = inner ? -1 : 1;
  for (const { pts, z, a } of rings) {
    const ca = Math.cos(a), sa = Math.sin(a);
    for (const p of pts) {
      pos.push(p.x, p.y, zf ? zf(p, z) : z);
      nrm.push(s * p.nx * ca, s * p.ny * ca, s * sa);
    }
  }
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < m; j++) {
      const a = i * m + j, b = i * m + ((j + 1) % m), c = b + m, d = a + m;
      if (inner) idx.push(a, c, b, a, d, c);
      else idx.push(a, b, c, a, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

const v2 = (pts) => pts.map((p) => new THREE.Vector2(p.x, p.y));
function shape(pts, holes = []) {
  const sh = new THREE.Shape(v2(pts));
  for (const h of holes) sh.holes.push(new THREE.Path(v2(h)));
  return sh;
}
// плоская грань на глубине z, back — смотрит назад
function plate(pts, holes, z, back = false) {
  const g = new THREE.ShapeGeometry(shape(pts, holes));
  g.translate(0, 0, z);
  if (back) {
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
    g.attributes.normal.array.forEach((v, i, a) => (a[i] = -v));
  }
  return g;
}
// плита толщиной d с отверстиями и мягкими рёбрами, лицо на глубине z
function slab(pts, holes, d, z, bev = 0.05) {
  const g = new THREE.ExtrudeGeometry(shape(pts, holes), { depth: Math.max(d - 2 * bev, 0.01), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, z - d + bev);
  return g;
}

// выпуклая полоса рамки: поверхность над плоским лицом между скруглённым ребром (y1) и проёмом дверцы (y0),
// по краям сходит в ноль. hgt(x, y) — высота над лицом, xb(y) — полуширина лица на этой высоте (скос углов)
function bulgeGeo(y0, y1, xb, hgt, nx = 64, ny = 14) {
  const pos = [], nrm = [], uv = [], idx = [], e = 1e-3;
  for (let j = 0; j <= ny; j++) {
    const y = y0 + ((y1 - y0) * j) / ny, X = xb(y);
    for (let i = 0; i <= nx; i++) {
      const x = -X + (2 * X * i) / nx, h = hgt(x, y);
      const dx = (hgt(x + e, y) - hgt(x - e, y)) / (2 * e), dy = (hgt(x, y + e) - hgt(x, y - e)) / (2 * e);
      const l = Math.hypot(dx, dy, 1);
      pos.push(x, y, h);
      nrm.push(-dx / l, -dy / l, 1 / l);
      uv.push(i / nx, j / ny);
    }
  }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 2, d = a + nx + 1;
      idx.push(a, b, c, a, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// выбивка под кабельный ввод: кольцо-канавка, внутренний поясок и чуть выпуклый диск; лежит в плоскости xz
function knockout(r, mat) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.085, 6, 44), mat);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(r * 0.72, 0.055, 6, 40), mat);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.74, 0.07, 40), mat);
  ring.rotation.x = ring2.rotation.x = Math.PI / 2;
  disc.position.y = 0.02;
  g.add(ring, ring2, disc);
  return g;
}

// поворотный замок: тёмное кольцо, белая ручка с гребнем; сзади — кулачок
function lock(white, dark) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.5, 0.45, 40), dark);
  ring.rotation.x = Math.PI / 2;
  ring.position.z = 0.22;
  const prof = [[0, 0], [1.0, 0], [1.02, 0.7], [0.98, 0.95], [0.85, 1.08], [0, 1.1]].map(([x, y]) => new THREE.Vector2(x, y));
  const knob = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), white);
  knob.rotation.x = Math.PI / 2;
  knob.position.z = 0.42;
  const grip = new THREE.Mesh(new RoundedBoxGeometry(0.5, 1.95, 0.55, 3, 0.2), white);
  grip.position.z = 1.52 + 0.2;
  grip.rotation.z = 0.5;
  const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.5, 24), white);
  cam.rotation.x = Math.PI / 2;
  cam.position.z = -1.05;
  g.add(ring, knob, grip, cam);
  return g;
}

// ---------- сборка модели ----------
// box — ключ BOXES или свой объект с теми же полями; без него щит выбирается по числу рядов версии
export async function buildBlock({ variant = 'aquaservice', box, font = 'sans-serif', logoUrl, lcd = [' Малый бассейн', 'Насос-1-Норма'], accent = false } = {}) {
  const rows = LAYOUTS[variant] || LAYOUTS.aquaservice;
  const B = typeof box === 'object' ? box : BOXES[box || VARIANT_BOX[variant] || (rows.length > 1 ? 'n24' : 'n18')];
  const n = Math.max(...rows.map((row) => row.reduce((s, [, m]) => s + m, 0))); // модулей в ряду
  if (n > B.mods || rows.length > B.rows) console.warn(`3D: ${variant} не помещается в ${B.name}`);
  const W = B.B, H = B.A, D = B.C;
  const rowY = rows.map((_, r) => ((rows.length - 1) / 2 - r) * ROW); // центр каждой рейки по высоте
  const [logo, pr] = await Promise.all([
    logoUrl ? logoImage(logoUrl) : null,
    loadPR().catch((e) => { console.warn('3D: контроллер упрощённый', e); return null; }),
  ]);

  const root = new THREE.Group();
  const parts = {}; // для разбора на части
  const anchors = {}; // точки для подписей

  const basePl = new THREE.MeshStandardMaterial({ color: C.base, roughness: 0.62 }); // матовый, без лака: иначе верх выбеливают блики потолка
  const framePl = new THREE.MeshPhysicalMaterial({ color: C.frame, roughness: 0.45, clearcoat: 0.2, clearcoatRoughness: 0.4 });
  const panelPl = new THREE.MeshStandardMaterial({ color: C.panel, roughness: 0.5 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.45 });
  const modMat = new THREE.MeshStandardMaterial({ color: C.module, roughness: 0.55 });
  const metal = new THREE.MeshStandardMaterial({ color: C.rail, metalness: 0.9, roughness: 0.35 });

  // общие размеры: шов, ниша, прокладка, окна
  const [S0, S1] = B.seam, t = B.wall, ch = B.chamfer, rc = B.edge;
  const y1 = H / 2 - B.seamY[0], y2 = H / 2 - B.seamY[1];
  const ys = [y1 + 0.5, y1, y1 - 0.5, y2 + 0.5, y2, y2 - 0.5].flatMap((y) => [y, -y]);
  // глубина шва в точке контура: на боковине посередине S0, к верху и низу по наклону до S1
  const seamZ = (p) => {
    const yy = Math.abs(p.y);
    if (Math.abs(p.nx) < 0.99 || yy >= y1) return S1;
    return yy <= y2 ? S0 : S0 + ((S1 - S0) * (yy - y2)) / (y1 - y2);
  };
  const Wd = W - 2 * B.side, Hd = H - 2 * B.band; // проём ниши под дверцу
  const zL = D - B.niche; // лицо уступа ниши
  const gW = n * M + 2 * B.gasket[0], gH = B.gasket[1] + (rows.length - 1) * ROW; // прокладка снаружи
  const open = rrect(gW - 0.6, gH - 0.6, 0.7); // проём под панель внутри прокладки
  const zP = zL - 0.12; // лицо панели
  const slotW = n * M + 0.3, slotH = 4.7;
  const z0 = zP + 0.3 - 5.8; // задняя плоскость модулей: лица модулей чуть выше панели, внутри рамок окон

  // ---- основание: ванночка со скругленным задним ребром, уклоном стенок и уступом шва на боковинах
  const back = new THREE.Group();
  {
    const taper = (z) => B.draft * (1 - z / S1);
    const ring = (z, inset, a) => ({ pts: outline(W - 2 * (taper(z) + inset), H - 2 * (taper(z) + inset), ch, rc, ys), z, a });
    const zf = (p, z) => Math.min(z, seamZ(p));
    const outer = [];
    for (let k = 0; k <= 4; k++) {
      const th = -Math.PI / 2 + (Math.PI / 2) * (k / 4);
      outer.push(ring(B.backR * (1 + Math.sin(th)), B.backR * (1 - Math.cos(th)), th));
    }
    outer.push(ring(S1, 0, 0));
    const inner = [ring(t, t, 0), ring(S1, t, 0)];
    const geos = [
      loft(outer, false, zf),
      loft(inner, true, zf),
      loft([{ ...outer.at(-1), a: Math.PI / 2 }, { ...inner.at(-1), a: Math.PI / 2 }], false, zf), // торец стенок по шву
      plate(outer[0].pts, [], 0, true),
      plate(inner[0].pts, [], t),
    ];
    for (const g of geos) back.add(new THREE.Mesh(g, basePl));
    // выбивки: на верхней и нижней гранях два ряда, крупные у стены и мелкие ближе к рамке; на боковинах по две
    const tilt = Math.atan(B.draft / S1);
    const put = (k, x, z, top) => {
      k.position.set(x, (top ? 1 : -1) * (H / 2 - taper(z)), z);
      k.rotation.x = top ? -tilt : Math.PI + tilt;
      back.add(k);
    };
    const [sn, step, sr] = B.small;
    for (const top of [true, false]) {
      for (const [x, r] of B.big) put(knockout(r, basePl), x, B.knockZ[0], top);
      for (let i = 0; i < sn; i++) put(knockout(sr, basePl), (i - (sn - 1) / 2) * step, B.knockZ[1], top);
    }
    const [kz, ky, kr] = B.sideKnock;
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const k = knockout(kr, basePl);
        k.rotation.z = -sx * Math.PI / 2;
        k.position.set(sx * (W / 2 - taper(kz)), sy * (H / 2 - ky), kz);
        back.add(k);
      }
    // площадки на боковинах (по чертежу): обвод скруглённым валиком; высокий корпус — две площадки, низкий — одна
    {
      const [pz, pd, pt, gap] = B.sidePad, span = H - 2 * pt;
      const pads = span > 15 ? [[H / 2 - pt, H / 2 - pt - (span - gap) / 2], [-H / 2 + pt + (span - gap) / 2, -H / 2 + pt]] : [[span / 2, -span / 2]];
      for (const sx of [-1, 1])
        for (const [ya, yb] of pads) {
          const pts = rrect(pd, ya - yb, 0.8, 4).map((p) => {
            const z = pz + pd / 2 + p.x, y = (ya + yb) / 2 + p.y;
            return new THREE.Vector3(sx * (W / 2 - taper(z) + 0.01), y, z);
          });
          back.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 120, 0.07, 6, true), basePl));
        }
    }
    // держатели DIN-реек по концам и бобышки под винты рамки
    const post = new RoundedBoxGeometry(1.2, 3.0, z0 - 0.75 - t, 2, 0.15);
    for (const y of rowY)
      for (const sx of [-1, 1]) {
        const p = new THREE.Mesh(post, basePl);
        p.position.set(sx * (n * M / 2 + 0.3), y, t + (z0 - 0.75 - t) / 2);
        back.add(p);
      }
    const boss = new THREE.CylinderGeometry(0.75, 0.85, zL - B.ledge - t, 20);
    for (const y of B.screwsY)
      for (const sx of [-1, 1]) {
        const b = new THREE.Mesh(boss, basePl);
        b.rotation.x = Math.PI / 2;
        b.position.set(sx * (gW / 2 + 1.4), y, t + (zL - B.ledge - t) / 2);
        back.add(b);
      }
  }

  // ---- DIN-рейки
  const railG = new THREE.Group();
  for (const y of rowY) {
    const rail = new THREE.Mesh(new RoundedBoxGeometry(n * M + 1.4, 3.5, 0.75, 2, 0.08), metal);
    rail.position.set(0, y, z0 - 0.375);
    railG.add(rail);
  }
  root.add(back, railG);
  parts.back = back;
  parts.rail = railG;

  // ---- модули
  const modsG = new THREE.Group();
  const blanks = []; // свободные места на рейке: [левый край, правый край, центр ряда]
  let idx = 0;
  rows.forEach((row, r) => {
    const y = rowY[r];
    let x = -(n * M) / 2;
    const count = row.filter(([k]) => k !== 'blank').length;
    let j = 0; // номер модуля в ряду: при разборе модули ряда расходятся от его середины
    row.forEach(([kind, m, added]) => {
      const id = idx++;
      if (kind === 'blank') { blanks.push([x, Math.min(x + m * M, slotW / 2), y]); x += m * M; return; }
      const w = m * M - 0.06;
      const g = new THREE.Group();
      g.userData.kind = kind;
      g.userData.sp = j++ - (count - 1) / 2;
      if (kind === 'ctrl' && pr) {
        g.add(prController(pr, w, z0, font, lcd));
        g.position.set(x + (m * M) / 2, y, 0);
        modsG.add(g);
        anchors[`${kind}${id}`] = new THREE.Vector3(g.position.x, y + 2.25, z0 + 5.8);
        x += m * M;
        return;
      }
      const body = new THREE.Mesh(new RoundedBoxGeometry(w, 9, 4.4, 2, 0.12), modMat);
      body.position.z = z0 + 2.2;
      g.add(body);
      const f = kind === 'ctrl' ? frontCtrl(font, ...lcd) : frontSimple(m, font, kind, accent && !!added);
      const frontMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: f.map, emissiveMap: f.emit, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: kind === 'ctrl' ? 0.35 : 0.55 });
      const sideMat = kind === 'ctrl' ? new THREE.MeshStandardMaterial({ color: 0x30353f, roughness: 0.4 }) : modMat;
      const front = new THREE.Mesh(new RoundedBoxGeometry(w, 4.5, 1.4, 2, 0.1), [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat]);
      front.position.z = z0 + 4.4 + 0.7;
      g.add(front);
      // кнопки контроллера
      if (kind === 'ctrl') {
        const bMat = new THREE.MeshStandardMaterial({ color: 0x4a5361, roughness: 0.4 });
        for (let r = 0; r < 2; r++)
          for (let i = 0; i < 3; i++) {
            const b = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.9, 0.22, 2, 0.08), [bMat, bMat, bMat, bMat, new THREE.MeshStandardMaterial({ map: f.map, roughness: 0.4 }), bMat]);
            const bx = -w / 2 + 7.45 + i * 1.5 + 0.625, by = 2.25 - (1.0 + r * 1.35 + 0.5);
            b.position.set(bx, by, z0 + 5.8 + 0.1);
            const uv = b.geometry.attributes.uv;
            const u0 = (7.45 + i * 1.5 + 0.05) / (7 * M), u1 = (7.45 + i * 1.5 + 1.2) / (7 * M);
            const v0 = 1 - (1.0 + r * 1.35 + 0.95) / 4.5, v1 = 1 - (1.0 + r * 1.35 + 0.05) / 4.5;
            for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (v1 - v0));
            g.add(b);
          }
      }
      // клеммы сверху и снизу
      const tMat = new THREE.MeshStandardMaterial({ map: terminalsTex(m, font), roughness: 0.6 });
      for (const s of [1, -1]) {
        const tp = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, 2.1), tMat);
        tp.position.set(0, s * 3.3, z0 + 4.41);
        if (s < 0) tp.rotation.z = Math.PI;
        g.add(tp);
      }
      g.position.set(x + (m * M) / 2, y, 0);
      modsG.add(g);
      anchors[`${kind}${id}`] = new THREE.Vector3(g.position.x, y + 2.25, z0 + 5.8);
      x += m * M;
    });
  });
  root.add(modsG);
  parts.mods = modsG;

  // ---- панель с окнами под ряды модулей: стоит в проёме прокладки, у окон рамки-бортики, свободные места закрыты заглушками
  const coverG = new THREE.Group();
  {
    const slots = rowY.map((y) => rrect(slotW, slotH, 0.15).map((p) => ({ ...p, y: p.y + y })));
    const pl = new THREE.Mesh(slab(rrect(gW - 0.66, gH - 0.66, 0.67), slots, 0.25, zP), panelPl);
    coverG.add(pl);
    for (const y of rowY) {
      const bz = new THREE.Mesh(slab(rrect(slotW + 1.5, slotH + 1.5, 0.5), [rrect(slotW, slotH, 0.15)], 0.34, zP + 0.34, 0.1), panelPl);
      bz.position.y = y;
      coverG.add(bz);
    }
    blanks.forEach(([l, r, y]) => {
      const tex = blankTex(r - l, slotH - 0.06);
      const sm = new THREE.MeshStandardMaterial({ color: 0xeceef1, roughness: 0.55 });
      const bl = new THREE.Mesh(new RoundedBoxGeometry(r - l - 0.04, slotH - 0.06, 0.5, 2, 0.05), [sm, sm, sm, sm, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }), sm]);
      bl.position.set((l + r) / 2, y, zP + 0.3 - 0.25);
      coverG.add(bl);
    });
  }
  root.add(coverG);
  parts.cover = coverG;

  // ---- рамка: оболочка от шва до лица, ниша под дверцу, уступ, прокладка, винты, валик по шву, наша наклейка
  const frameG = new THREE.Group();
  {
    const [rx, ry, rz] = B.round;
    const zf = (p, z) => Math.max(z, seamZ(p));
    const ring = (w, h, z, a) => ({ pts: outline(w, h, ch, rc, ys), z, a });
    const outer = [ring(W, H, S0, 0), ring(W, H, D - rz, 0)];
    for (let k = 1; k <= 6; k++) {
      const th = (Math.PI / 2) * (k / 6);
      outer.push(ring(W - 2 * rx * (1 - Math.cos(th)), H - 2 * ry * (1 - Math.cos(th)), D - rz + rz * Math.sin(th), th));
    }
    const inner = [ring(W - 2 * t, H - 2 * t, S0, 0), ring(W - 2 * t, H - 2 * t, zL - B.ledge, 0)];
    const doorway = rrect(Wd, Hd, 0.6);
    const geos = [
      loft(outer, false, zf),
      loft(inner, true, zf),
      loft([{ ...outer[0], a: Math.PI / 2 }, { ...inner[0], a: Math.PI / 2 }], true, zf), // торец по шву
      plate(outer.at(-1).pts, [doorway], D), // лицо: полосы и боковые полоски
      loft([{ pts: doorway, z: zL, a: 0 }, { pts: doorway, z: D, a: 0 }], true), // стенки ниши
      plate(doorway, [open], zL), // уступ
      loft([{ pts: open, z: zL - B.ledge, a: 0 }, { pts: open, z: zL, a: 0 }], true),
      plate(inner[0].pts, [open], zL - B.ledge, true),
    ];
    for (const g of geos) frameG.add(new THREE.Mesh(g, framePl));
    // валик по шву с основанием
    const seamPts = outline(W, H, ch, rc, ys).map((p) => new THREE.Vector3(p.x + p.nx * 0.06, p.y + p.ny * 0.06, seamZ(p) + 0.05));
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts, true, 'centripetal'), 700, B.rib, 8, true), framePl);
    frameG.add(rib);
    // прокладка по проёму панели
    const gk = new THREE.Mesh(slab(rrect(gW, gH, 1.0), [open], 0.14, zL + 0.14, 0.03), rubber);
    frameG.add(gk);
    // винты рамки и отверстия по углам уступа
    const capMat = new THREE.MeshStandardMaterial({ color: 0xe9ebee, roughness: 0.35 });
    for (const y of B.screwsY)
      for (const sx of [-1, 1]) {
        const s = new THREE.Group();
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.22, 28), capMat);
        head.rotation.x = Math.PI / 2;
        s.add(head);
        for (const rz2 of [0, Math.PI / 2]) {
          const slot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.06), dark);
          slot.position.z = 0.1;
          slot.rotation.z = rz2 + 0.3;
          s.add(slot);
        }
        s.position.set(sx * (gW / 2 + 1.4), y, zL + 0.11);
        frameG.add(s);
      }
    const holeMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.7 });
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), holeMat);
        h.position.set(sx * (gW / 2 + 1.25), sy * (gH / 2 - 0.25), zL + 0.005);
        frameG.add(h);
      }
    // выпуклые полосы сверху и снизу: над плоским лицом между скруглённым ребром и проёмом дверцы
    const top = H / 2 - ry, bot = Hd / 2;
    const xr = W / 2 - rx, yc = H / 2 - ry - ch[1]; // лицо по ширине и начало скоса углов на нём
    const xb = (y) => xr - (Math.abs(y) > yc ? (ch[0] * (Math.abs(y) - yc)) / ch[1] : 0) - 0.05;
    const fall = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
    const hgt = (x, y) => B.bulge * Math.sin(Math.PI * Math.min(1, Math.max(0, (Math.abs(y) - bot) / (top - bot)))) * fall((xb(y) - Math.abs(x)) / 1.2);
    for (const sy of [1, -1]) {
      const g = bulgeGeo(sy > 0 ? bot : -top, sy > 0 ? top : -bot, xb, hgt);
      g.translate(0, 0, D);
      frameG.add(new THREE.Mesh(g, framePl));
    }
    // наша наклейка на верхней полосе вместо наклейки производителя корпуса, лежит по выпуклости
    const sh = Math.min(2.9, top - bot - 0.7), sw = W - 2 * ch[0] - 1.2, sy0 = (top + bot) / 2;
    const sg = new THREE.PlaneGeometry(sw, sh, 48, 8);
    const sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setZ(i, hgt(sp.getX(i), sp.getY(i) + sy0) + 0.012);
    sg.computeVertexNormals();
    const strip = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: stripTex(sw, sh, font, variant, logo), transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 }));
    strip.position.set(0, sy0, D);
    frameG.add(strip);
  }
  root.add(frameG);
  parts.frame = frameG;

  // антенна модуля связи — в ближайшей к нему крупной выбивке сверху
  const gsm = modsG.children.find((g) => g.userData.kind === 'gsm');
  if (gsm) {
    const ant = new THREE.Group();
    const rubberA = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.7 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.9, 24), new THREE.MeshStandardMaterial({ color: 0xc9a85a, metalness: 0.9, roughness: 0.3 }));
    const stick = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 5.2, 6, 20), rubberA);
    stick.position.y = 3.2;
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.25, 6), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.8, roughness: 0.35 }));
    nut.position.y = -0.4;
    ant.add(base, stick, nut);
    const [kx] = B.big.reduce((a, b) => (Math.abs(b[0] - gsm.position.x) < Math.abs(a[0] - gsm.position.x) ? b : a));
    const kz = B.knockZ[0];
    ant.position.set(kx, H / 2 - B.draft * (1 - kz / S1) + 0.55, kz);
    ant.rotation.z = -0.1;
    back.add(ant);
    anchors.antenna = new THREE.Vector3(ant.position.x, H / 2 + 6, ant.position.z);
  }

  // ---- дверца: дымчатая ванночка с внутренней ступенькой, на петлях слева; замки справа напротив реек
  const hinge = new THREE.Group();
  {
    const hz = D - 1.2;
    hinge.position.set(-Wd / 2 - 0.05, 0, hz);
    // дымчатый поликарбонат: окно светлее и прозрачнее, борт и ступенька плотнее (свет идёт через толщу вдоль стенки)
    const smoke = (color, opacity) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.05, metalness: 0, transparent: true, opacity, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide, depthWrite: false });
    const doorMat = smoke(0x353b42, 0.5), winMat = smoke(0x4a525b, 0.3), lineMat = smoke(0x1c2025, 0.75);
    const g = new THREE.Group();
    g.position.x = Wd / 2 + 0.05;
    const [ix, iy, dd] = B.door;
    const edge = rrect(Wd - 0.1, Hd - 0.1, 0.55), step = rrect(Wd - 2 * ix, Hd - 2 * iy, 0.9);
    const rim = new THREE.Mesh(plate(edge, [step], D - 0.3 - hz), doorMat);
    const win = new THREE.Mesh(slab(step, [], 0.32, D - hz, 0.1), winMat);
    const skirt = new THREE.Mesh(loft([{ pts: edge, z: D - dd - hz, a: 0 }, { pts: edge, z: D - 0.3 - hz, a: 0 }]), doorMat);
    // тёмные кромки: по краю окна и по краю борта, как на фото, где толщина пластика видна торцом
    const line = (pts, z, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, z)), true, 'centripetal'), 200, r, 6, true), lineMat);
    const edges = [line(step, D - 0.16 - hz, 0.07), line(edge, D - 0.3 - hz, 0.06), line(edge, D - dd - hz, 0.06)];
    for (const m of [rim, win, skirt, ...edges]) m.renderOrder = 2;
    g.add(skirt, rim, win, ...edges);
    const white = new THREE.MeshStandardMaterial({ color: 0xf2f3f4, roughness: 0.32 });
    for (const y of rowY) {
      const l = lock(white, dark);
      l.position.set(Wd / 2 - B.lockIn, y, D - hz);
      g.add(l);
    }
    g.traverse((o) => (o.userData.noShadow = true)); // дверца тени не бросает: на снимке от замков пятна
    hinge.add(g);
  }
  root.add(hinge);
  parts.door = hinge;

  anchors.box = new THREE.Vector3(W / 2, -H / 2 + 2, D / 2);
  anchors.door = new THREE.Vector3(W / 2 - 1, H / 2 - 2, D + 2);

  // тени: все детали принимают, отбрасывают только непрозрачные (дымчатая дверца и наклейка нет)
  root.traverse((o) => {
    if (!o.isMesh) return;
    const tr = [].concat(o.material).some((m) => m.transparent);
    o.castShadow = !tr && !o.userData.noShadow;
    o.receiveShadow = true;
  });

  // базовые позиции для анимаций
  for (const k of ['back', 'rail', 'mods', 'cover', 'frame']) parts[k].userData.z = parts[k].position.z;
  root.userData = { W, H, D, parts, anchors, n, rows: rows.length, box: B, z: { panel: zP, ledge: zL, modules: z0 } };
  return root;
}

// разбор: 0 — собран, 1 — слои разнесены вперёд: основание, рейки с модулями, панель, рамка с дверцей
export function setExplode(block, e, open = 0) {
  const { parts } = block.userData;
  const k = e * e * (3 - 2 * e);
  parts.back.position.z = -10 * k;
  parts.rail.position.z = 1.5 * k;
  parts.mods.position.z = 1.5 * k;
  parts.cover.position.z = 9 * k;
  parts.frame.position.z = 17 * k;
  parts.door.userData.z0 ??= parts.door.position.z;
  parts.door.position.z = parts.door.userData.z0 + 17 * k;
  parts.door.rotation.y = -Math.max(open, 0) * 1.95;
  parts.mods.children.forEach((g, i, a) => {
    g.userData.x0 ??= g.position.x;
    g.position.x = g.userData.x0 + (g.userData.sp ?? i - (a.length - 1) / 2) * 0.35 * k;
  });
}


// ---------- сцена ----------
export function createStage(canvas, { fov = 28, shadow = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-25, 35, 45);
  // мягкие тени от ключевого света: без них ниша рамки и окна панели не читаются
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  key.shadow.blurSamples = 16;
  const rim = new THREE.DirectionalLight(0x8fc4ff, 1.6);
  rim.position.set(40, 10, -30);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(30, -10, 30);
  scene.add(key, rim, fill);
  const camera = new THREE.PerspectiveCamera(fov, 1, 1, 400);
  // мягкая тень-пятно
  let blob;
  if (shadow) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(8,20,60,0.42)');
    grd.addColorStop(1, 'rgba(8,20,60,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    scene.add(blob);
  }
  let fw = 0, fh = 0;
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === fw && h === fh)) return; // тот же размер: не сбрасываем холст
    fw = w; fh = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  fit();
  return { THREE, renderer, scene, camera, blob, fit };
}
