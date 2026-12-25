// 3D-модель блока Aquaservice в навесном щите IP40 (белый ABS, тонированная прозрачная дверца): щит на 18 модулей в один ряд
// и на 24 модуля в два ряда. Внутри контроллер, модуль связи, реле и модули химии на DIN-рейках.
// Единицы — сантиметры, ось z от стены к лицу щита. Модули собираются из простых тел, надписи рисуются на canvas.
// Контроллер — сетка настоящего прибора из заводского STEP (assets/3d/pr200.bin), логотип и название
// прибора из неё вырезаны. Если файл не загрузился, контроллер рисуется упрощённо, как раньше.
// Корпус построен по фото и чертежам щита, размеры и форма — в SERIES и BOXES ниже.
import * as THREE from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const M = 1.75; // ширина одного модуля DIN, см
const PX = 90;  // пикселей текстуры на сантиметр

// состав версий по рядам DIN-рейки: [тип, ширина в модулях, 1 — модуль, который добавляет эта версия].
// Базовая и Plus — щит на 18 модулей в один ряд; PRO и PRO Cl (со станцией дозации) — щит на 24 модуля,
// две рейки по 12. Ряды собраны, как у электрика: сверху контроллер, модуль связи и реле, которыми он включает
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
const ROW = 12.5; // шаг между рейками в двухрядном щите, см
// плашка на корпусе; у базовой версии её нет, слово AQUASERVICE уже стоит у логотипа
const TAGS = { plus: 'PLUS', pro: 'PRO', 'pro-cl': 'PRO Cl' };


const C = {
  shell: 0xf3f4f5,  // крышка, белый ABS
  panel: 0xeef0f2,  // панель с окнами в крышке
  base: 0xe2e5e8,   // плита-основание у стены
  module: 0xdfe3e9,
  moduleDark: 0x2a2f38,
  navy: '#102A83',
  rail: 0xb9c0c9,
  smoke: 0x2a3036,  // дымчатая дверца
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
const PR_URL = new URL('../3d/pr200.bin', import.meta.url);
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
// Навесной щит IP40 из белого ABS. У стены — плита-основание с рейками на стойках и шиной N/PE, её видно
// полоской у стены. На неё надета глубокая крышка: лицо выгнуто дугой в плане (середина впереди краёв), сверху
// и снизу полосы, между ними проём во всю ширину. В проёме за дверцей — полоски с винтами по бокам и панель
// с окном под каждый ряд модулей; под окном выгнутая полоса-козырёк. Дверца из тонированного прозрачного пластика
// во всю ширину, заходит бортиками на боковины, у боковых краёв рёбра, петли слева, маленькая тёмная защёлка справа.
// Всё в сантиметрах, z от стены к лицу. Форма серии — SERIES, щиты — BOXES (A высота, B ширина, C глубина).
export const SERIES = {
  bowR: 66,           // радиус дуги лица в плане (по виду сбоку на чертеже): у 24 модулей середина впереди краёв на 1,5 см, у 18 — на 2,9
  base: 0.5,          // плита-основание: видимая полоска у стены
  band: 4.7,          // верхняя и нижняя полосы крышки над и под дверцей
  R: 0.45,            // скругление рёбер крышки
  strip: [2.4, 3.2],  // полоски по бокам проёма: слева (петли) и справа (защёлка)
  stripIn: 0.65,      // полоски и края полос утоплены от лица боковин
  panelIn: 1.0,       // панель с окнами утоплена от полосок
  win: 5.0,           // высота окна под модули
  visor: [4.2, 0.85], // козырёк под окном: высота и вынос вперёд посередине
  rowShift: 0.9,      // ряды выше середины проёма
  door: [0.22, 1.3],  // дверца: толщина и глубина бортиков на боковинах
  latch: [1.25, 0.65], // защёлка: от правого края, радиус; по высоте — на уровне выемки на правой полоске (notch)
  screw: [1.2, 1.7, 1.0],   // винты панели: от левого и правого края проёма, от верха и низа проёма
};
export const BOXES = {
  // slots — прорези на правой полоске, notch — выемка под защёлку: доли высоты проёма от верха
  // hinges — петель на дверце
  n18: { ...SERIES, A: 23.6, B: 39.6, C: 11.2, rows: 1, mods: 18, slots: [0.53], notch: 0.3, hinges: 2 },
  n24: { ...SERIES, A: 36.1, B: 28.7, C: 11.2, rows: 2, mods: 12, slots: [0.25, 0.75], notch: 0.5, hinges: 3 },
};
const VARIANT_BOX = { aquaservice: 'n18', plus: 'n18', pro: 'n24', 'pro-cl': 'n24' };
const DOOR_TINT = [0.7, 0.36]; // плотность тонированного листа дверцы: закрытой и открытой

// скруглённый прямоугольник: точки против часовой стрелки с внешними нормалями
function rrect(w, h, r, seg = 5) {
  const X = w / 2 - r, Y = h / 2 - r, pts = [];
  for (const [ox, oy, a0] of [[X, -Y, -Math.PI / 2], [X, Y, 0], [-X, Y, Math.PI / 2], [-X, -Y, Math.PI]])
    for (let k = 0; k <= seg; k++) {
      const a = a0 + (Math.PI / 2) * (k / seg);
      pts.push({ x: ox + r * Math.cos(a), y: oy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) });
    }
  return pts;
}
// поверхность по сечениям вдоль z: rings — [{ pts, z }], нормали из контура; inner — смотрит внутрь
function loftZ(rings, inner = false) {
  const pos = [], nrm = [], idx = [], m = rings[0].pts.length, s = inner ? -1 : 1;
  for (const { pts, z } of rings) for (const p of pts) { pos.push(p.x, p.y, z); nrm.push(s * p.nx, s * p.ny, 0); }
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < m; j++) {
      const a = i * m + j, b = i * m + ((j + 1) % m), c = b + m, d = a + m;
      if (inner) idx.push(a, c, b, a, d, c);
      else idx.push(a, b, c, a, c, d);
    }
  return geo(pos, nrm, idx);
}
function geo(pos, nrm, idx, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
const v2 = (pts) => pts.map((p) => new THREE.Vector2(p.x, p.y));
function shape(pts, holes = []) {
  const sh = new THREE.Shape(v2(pts));
  for (const h of holes) sh.holes.push(new THREE.Path(v2(h)));
  return sh;
}
// плоская грань на глубине z
function plate(pts, holes, z) {
  const g = new THREE.ShapeGeometry(shape(pts, holes));
  g.translate(0, 0, z);
  return g;
}
// плита толщиной d с отверстиями и мягкими рёбрами, лицо на глубине z
function slab(pts, holes, d, z, bev = 0.05) {
  const g = new THREE.ExtrudeGeometry(shape(pts, holes), { depth: Math.max(d - 2 * bev, 0.01), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, z - d + bev);
  return g;
}
// горизонтальная грань из контура в плане (точки {x, z}, обход любой): up — смотрит вверх
function capY(pts, y, up) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, up ? -p.z : p.z))));
  g.rotateX(up ? -Math.PI / 2 : Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}
// поверхность-рельеф z = h(x, y) над прямоугольником [x0, x1] × [y0, y1]
function heightGeo(x0, x1, y0, y1, h, nx = 64, ny = 12) {
  const pos = [], nrm = [], idx = [], e = 1e-3;
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const x = x0 + ((x1 - x0) * i) / nx, y = y0 + ((y1 - y0) * j) / ny;
      const dx = (h(x + e, y) - h(x - e, y)) / (2 * e), dy = (h(x, y + e) - h(x, y - e)) / (2 * e), l = Math.hypot(dx, dy, 1);
      pos.push(x, y, h(x, y));
      nrm.push(-dx / l, -dy / l, 1 / l);
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
    }
  return geo(pos, nrm, idx);
}

// контур крышки в плане: боковина от стены, скруглённый угол, выгнутое лицо, угол, боковина.
// Точки {x, z, nx, nz} слева направо, нормали наружу. side — только боковина с углом (left или right).
function planProfile(B, W, D, part = 'all') {
  const R = B.bowR, r = B.R, zf = (x) => D - (R - Math.sqrt(R * R - x * x));
  const slope = (x) => -x / Math.sqrt(R * R - x * x);
  // угол слева: дуга от направления −x до нормали лица в точке стыка
  const ae = Math.PI / 2 + Math.atan(slope(-(W / 2 - r)));
  const xa = -W / 2 + r + r * Math.cos(ae), cz = zf(xa) - r * Math.sin(ae), cx = -W / 2 + r;
  const left = [{ x: -W / 2, z: B.base, nx: -1, nz: 0 }];
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI + (ae - Math.PI) * (k / 8);
    left.push({ x: cx + r * Math.cos(a), z: cz + r * Math.sin(a), nx: Math.cos(a), nz: Math.sin(a) });
  }
  const front = [];
  for (let k = 1; k < 48; k++) {
    const x = xa + (-2 * xa * k) / 48, s = slope(x), l = Math.hypot(s, 1);
    front.push({ x, z: zf(x), nx: -s / l, nz: 1 / l });
  }
  const right = left.map((p) => ({ x: -p.x, z: p.z, nx: -p.nx, nz: p.nz })).reverse();
  const out = part === 'left' ? left : part === 'right' ? right : [...left, ...front, ...right];
  return { pts: out, zf, xa, cz, cx, ae };
}
const inset = (pts, d) => pts.map((p) => ({ x: p.x - p.nx * d, z: p.z - p.nz * d, nx: p.nx, nz: p.nz }));

// полоса крышки (верхняя s = 1 или нижняя s = −1): прямой участок от проёма и скругление в крышку-грань
function bandGeo(B, W, H, D, s) {
  const { pts } = planProfile(B, W, D), r = B.R, Hd = H - 2 * B.band;
  const y0 = s * (H / 2 - r), pos = [], nrm = [], idx = [], m = pts.length;
  const rings = [[Hd / 2 * s, 0], [y0, 0]];
  for (let k = 1; k <= 8; k++) rings.push([null, (Math.PI / 2) * (k / 8)]);
  for (const [yy, f] of rings) {
    const y = yy ?? y0 + s * r * Math.sin(f), d = r * (1 - Math.cos(f));
    for (const p of pts) {
      pos.push(p.x - p.nx * d, y, p.z - p.nz * d);
      nrm.push(p.nx * Math.cos(f), s * Math.sin(f), p.nz * Math.cos(f));
    }
  }
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j, b = a + 1, c = b + m, d = a + m;
      if (s > 0) idx.push(a, b, c, a, c, d);
      else idx.push(a, c, b, a, d, c);
    }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo(pos, nrm, idx)));
  // крышка-грань сверху (снизу): внутри контура, отступившего на радиус, до стены
  const top = inset(pts, r);
  g.add(new THREE.Mesh(capY([...top, { x: W / 2 - r, z: B.base }, { x: -W / 2 + r, z: B.base }], s * H / 2, s > 0)));
  return g;
}

// дверца: выгнутый лист во всю ширину с бортиками на боковины, толщина t.
// sheet — лицевая поверхность с развёрткой (u — длина по контуру в см, v — высота), edge — торцы по периметру.
// s — длины по контуру: начало и конец левого скругления, начало и конец правого, вся длина
function doorGeo(B, W, D, h) {
  const t = B.door[0], fl = B.door[1];
  const { pts, cz } = planProfile(B, W, D);
  const outer = pts.slice(1, -1); // без точек у стены: бортик короче боковины
  outer.unshift({ x: -W / 2, z: cz - fl, nx: -1, nz: 0 });
  outer.push({ x: W / 2, z: cz - fl, nx: 1, nz: 0 });
  const inner = inset(outer, t);
  const len = [0];
  for (let i = 1; i < outer.length; i++) len.push(len[i - 1] + Math.hypot(outer[i].x - outer[i - 1].x, outer[i].z - outer[i - 1].z));
  const L = len[len.length - 1];
  const pos = [], nrm = [], uv = [], idx = [], m = outer.length;
  for (const y of [-h / 2, h / 2])
    outer.forEach((p, i) => { pos.push(p.x, y, p.z); nrm.push(p.nx, 0, p.nz); uv.push(len[i] / L, (y + h / 2) / h); });
  for (let j = 0; j < m - 1; j++) idx.push(j, j + 1, j + 1 + m, j, j + 1 + m, j + m);
  const sheet = geo(pos, nrm, idx, uv);
  // торцы: сверху, снизу и на концах бортиков
  const ring = [...outer, ...inner.slice().reverse()].map((p) => ({ x: p.x, z: p.z }));
  const ends = [];
  for (const [o, n] of [[outer[0], inner[0]], [outer[m - 1], inner[m - 1]]]) {
    const e = new THREE.PlaneGeometry(Math.hypot(o.x - n.x, o.z - n.z) || t, h);
    e.rotateY(-Math.atan2(n.z - o.z, n.x - o.x)); // ширина по отрезку от внешней точки к внутренней
    e.translate((o.x + n.x) / 2, 0, (o.z + n.z) / 2);
    ends.push(e);
  }
  // концы левого и правого скругления по контуру: точки 1…9 и m−10…m−2
  const s = [len[1], len[9], len[m - 10], len[m - 2], L];
  return { sheet, edges: [capY(ring, h / 2, true), capY(ring, -h / 2, false), ...ends], s, L };
}

// рисунок дверцы поверх тонированного листа: рёбра вдоль боковых краёв, плотная кромка сверху и снизу,
// светлая полоска у кромки и блик на изгибе. wcm — длина развёртки, hcm — высота, s — из doorGeo
function doorTex(wcm, hcm, s) {
  const k = 40; // пикселей на сантиметр
  const c = document.createElement('canvas');
  c.width = Math.round(wcm * k);
  c.height = Math.round(hcm * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  const ink = (a) => `rgba(28,33,38,${a})`, frost = (a) => `rgba(222,228,234,${a})`, lite = (a) => `rgba(255,255,255,${a})`;
  // рёбра: бортик, изгиб и ещё 1,8 см лица у каждого края — полоса плотнее листа, поперечные рёбра через 5 мм со светлой гранью
  for (const [x0, x1] of [[0, s[1] + 1.8], [s[2] - 1.8, wcm]]) {
    g.fillStyle = ink(0.12);
    g.fillRect(x0, 0, x1 - x0, hcm);
    for (let y = 0.7; y < hcm - 0.7; y += 0.5) {
      g.fillStyle = lite(0.42);
      g.fillRect(x0, y, x1 - x0, 0.11);
      g.fillStyle = ink(0.14);
      g.fillRect(x0, y + 0.11, x1 - x0, 0.08);
    }
    // граница полосы рёбер на лице
    g.fillStyle = frost(0.4);
    g.fillRect(x0 === 0 ? x1 - 0.1 : x0, 0, 0.1, hcm);
  }
  // кромка сверху и снизу: плотная светлая полоса, по самому краю блик, с внутренней стороны тонкая тень
  for (const [y, dy] of [[0, 1], [hcm, -1]]) {
    g.fillStyle = frost(0.5);
    g.fillRect(0, Math.min(y, y + dy * 0.55), wcm, 0.55);
    g.fillStyle = lite(0.75);
    g.fillRect(0, Math.min(y, y + dy * 0.1), wcm, 0.1);
    g.fillStyle = ink(0.2);
    g.fillRect(0, Math.min(y + dy * 0.55, y + dy * 0.63), wcm, 0.08);
  }
  // концы бортиков плотнее и светлее
  g.fillStyle = frost(0.6);
  g.fillRect(0, 0, 0.3, hcm);
  g.fillRect(wcm - 0.3, 0, 0.3, hcm);
  // блик посередине каждого изгиба
  for (const x of [(s[0] + s[1]) / 2, (s[2] + s[3]) / 2]) {
    const gr = g.createLinearGradient(x - 0.4, 0, x + 0.4, 0);
    gr.addColorStop(0, lite(0));
    gr.addColorStop(0.5, lite(0.7));
    gr.addColorStop(1, lite(0));
    g.fillStyle = gr;
    g.fillRect(x - 0.4, 0, 0.8, hcm);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------- сборка модели ----------
// box — ключ BOXES или свой объект с теми же полями; без него щит выбирается по версии
export async function buildBlock({ variant = 'aquaservice', box, font = 'sans-serif', logoUrl, lcd = [' Малый бассейн', 'Насос-1-Норма'], accent = false } = {}) {
  const rows = LAYOUTS[variant] || LAYOUTS.aquaservice;
  const n = Math.max(...rows.map((row) => row.reduce((s, [, m]) => s + m, 0))); // модулей в ряду
  const B = typeof box === 'object' ? box : BOXES[box] || BOXES[VARIANT_BOX[variant]] || (rows.length > 1 ? BOXES.n24 : BOXES.n18);
  const W = B.B, H = B.A, D = B.C;
  const Hd = H - 2 * B.band; // высота проёма под дверцей
  const rowY = rows.map((_, r) => ((rows.length - 1) / 2 - r) * ROW + B.rowShift); // центр каждой рейки по высоте
  const prof = planProfile(B, W, D);
  const zs = prof.zf(W / 2); // лицо у боковин
  const t = B.door[0];
  const zStrip = zs - B.stripIn; // полоски по бокам проёма
  const zP = zStrip - B.panelIn; // панель с окнами
  const zFace = zP + 0.35; // лица модулей чуть впереди панели, в окне
  const z0 = zFace - 5.8; // задняя плоскость модулей
  const zRail = z0 - 0.75;
  const [logo, pr] = await Promise.all([
    logoUrl ? logoImage(logoUrl) : null,
    loadPR().catch((e) => { console.warn('3D: контроллер упрощённый', e); return null; }),
  ]);

  const root = new THREE.Group();
  const parts = {}; // для разбора на части
  const anchors = {}; // точки для подписей

  // пластик двусторонний: стенки корпуса — одиночные поверхности, и сквозь щели у окон и панели
  // иначе была бы видна изнанка боковин, то есть фон за щитом
  const shellPl = new THREE.MeshPhysicalMaterial({ color: C.shell, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.25, side: THREE.DoubleSide });
  const panelPl = new THREE.MeshPhysicalMaterial({ color: C.panel, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4, side: THREE.DoubleSide });
  const basePl = new THREE.MeshStandardMaterial({ color: C.base, roughness: 0.5, side: THREE.DoubleSide });
  const modMat = new THREE.MeshStandardMaterial({ color: C.module, roughness: 0.55 });
  const metal = new THREE.MeshStandardMaterial({ color: C.rail, metalness: 0.9, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.45 });

  // ---- основание: плита у стены, стойки реек и винтов крышки, шина N/PE
  const back = new THREE.Group();
  back.add(new THREE.Mesh(slab(rrect(W, H, B.R, 4), [], B.base, B.base, 0.06), basePl));
  // бортик основания: на него садится крышка, в собранном щите его не видно
  {
    const o = rrect(W - 0.6, H - 0.6, 0.4, 4), i = rrect(W - 1.1, H - 1.1, 0.2, 4), zt = B.base + 0.9;
    back.add(new THREE.Mesh(loftZ([{ pts: o, z: B.base }, { pts: o, z: zt }]), basePl));
    back.add(new THREE.Mesh(loftZ([{ pts: i, z: B.base }, { pts: i, z: zt }], true), basePl));
    back.add(new THREE.Mesh(plate(o, [i], zt), basePl));
  }
  const postX = n * M / 2 + 0.9;
  for (const y of rowY)
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new RoundedBoxGeometry(1.4, 3.0, zRail - B.base, 2, 0.15), basePl);
      p.position.set(sx * postX, y, (zRail + B.base) / 2);
      back.add(p);
    }
  const scr = [[-W / 2 + B.screw[0], 1], [W / 2 - B.screw[1], 1]].flatMap(([x]) => [Hd / 2 - B.screw[2], -Hd / 2 + B.screw[2]].map((y) => [x, y]));
  for (const [x, y] of scr) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, zStrip - B.base - 0.05, 16), basePl);
    p.rotation.x = Math.PI / 2;
    p.position.set(x, y, (zStrip + B.base) / 2);
    back.add(p);
  }
  // шина N/PE: серая гребёнка с винтами клемм над верхней рейкой, за верхней полосой крышки
  {
    const bw = Math.min(n * M + 1, W - 6), by = Hd / 2 + 1.2;
    const bar = new THREE.Mesh(new RoundedBoxGeometry(bw, 1.5, 1.4, 2, 0.12), new THREE.MeshStandardMaterial({ color: 0x9aa1aa, roughness: 0.5 }));
    bar.position.set(0, by, zRail + 0.2);
    back.add(bar);
    const brass = new THREE.MeshStandardMaterial({ color: 0xc8a75a, metalness: 0.85, roughness: 0.35 });
    const cnt = Math.floor((bw - 1) / 0.9);
    const scrG = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 12), brass, cnt);
    const mtx = new THREE.Matrix4(), rot = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    for (let i = 0; i < cnt; i++) {
      mtx.makeTranslation(-bw / 2 + 0.5 + i * 0.9 + 0.45, by, zRail + 0.95).multiply(rot);
      scrG.setMatrixAt(i, mtx);
    }
    back.add(scrG);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new RoundedBoxGeometry(1.1, 1.5, zRail - 0.5 - B.base, 2, 0.12), basePl);
      p.position.set(sx * (bw / 2 - 0.8), by, (zRail - 0.5 + B.base) / 2);
      back.add(p);
    }
  }
  // DIN-рейки
  const railG = new THREE.Group();
  for (const y of rowY) {
    const rail = new THREE.Mesh(new RoundedBoxGeometry(n * M + 1.4, 3.5, 0.75, 2, 0.08), metal);
    rail.position.set(0, y, zRail + 0.375);
    railG.add(rail);
  }
  root.add(back, railG);
  parts.back = back;
  parts.rail = railG;

  // модули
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
      if (kind === 'blank') { blanks.push([x - 0.03, x + m * M + 0.2, y]); x += m * M; return; }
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
            // часть текстуры фасада на лицевой грани кнопки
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
        const t = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, 2.1), tMat);
        t.position.set(0, s * 3.3, z0 + 4.41);
        if (s < 0) t.rotation.z = Math.PI;
        g.add(t);
      }
      g.position.set(x + (m * M) / 2, y, 0);
      modsG.add(g);
      anchors[`${kind}${id}`] = new THREE.Vector3(g.position.x, y + 2.25, z0 + 5.8);
      x += m * M;
    });
  });
  root.add(modsG);
  parts.mods = modsG;

  // ---- крышка: полосы, боковины в проёме, полоски с винтами, панель с окнами и козырьками, заглушки, наклейка
  const coverG = new THREE.Group();
  const add = (g, mat = shellPl) => { const m = new THREE.Mesh(g, mat); coverG.add(m); return m; };
  for (const s of [1, -1]) {
    const band = bandGeo(B, W, H, D, s);
    band.children.forEach((m) => (m.material = shellPl));
    coverG.add(band);
  }
  // боковины в проёме утоплены на толщину дверцы: её бортики ложатся заподлицо с полосами
  for (const side of ['left', 'right']) {
    const p = inset(planProfile(B, W, D, side).pts, t + 0.06); // зазор под бортиком дверцы, иначе поверхности совпадают
    const pos = [], nrm = [], idx = [], m = p.length;
    for (const y of [-Hd / 2, Hd / 2]) for (const q of p) { pos.push(q.x, y, q.z); nrm.push(q.nx, 0, q.nz); }
    for (let j = 0; j < m - 1; j++) idx.push(j, j + 1, j + 1 + m, j, j + 1 + m, j + m);
    add(geo(pos, nrm, idx));
    // торец боковины у проёма: от края угла назад до полосок
    const e = p[side === 'left' ? m - 1 : 0];
    const sx = side === 'left' ? 1 : -1;
    const lip = new THREE.PlaneGeometry(e.z - zStrip + 0.02, Hd);
    lip.rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2);
    lip.translate(e.x, 0, (e.z + zStrip) / 2);
    add(lip);
  }
  // края полос в проёме: от лица назад до полосок
  {
    const p = prof.pts.filter((q) => q.z > zStrip);
    const left = { x: -W / 2, z: zStrip }, right = { x: W / 2, z: zStrip };
    const ring = [left, ...p, right];
    add(capY(ring, Hd / 2, false));
    add(capY(ring, -Hd / 2, true));
  }
  // полоски по бокам проёма и утопленная панель
  const xa = Math.abs(prof.xa) + 0.02; // край проёма у угла
  const fx0 = -W / 2 + B.strip[0], fx1 = W / 2 - B.strip[1], fw = fx1 - fx0, fcx = (fx0 + fx1) / 2;
  const fh = Hd - 0.9;
  const field = rrect(fw, fh, 0.5, 4).map((p) => ({ ...p, x: p.x + fcx }));
  const opening = [{ x: -xa, y: -Hd / 2 }, { x: xa, y: -Hd / 2 }, { x: xa, y: Hd / 2 }, { x: -xa, y: Hd / 2 }];
  add(plate(opening, [field], zStrip), panelPl);
  add(loftZ([{ pts: field, z: zP - 0.12 }, { pts: field, z: zStrip }], true), panelPl); // заходит за скруглённый край панели
  const slotW = n * M + 0.4;
  const wins = rowY.map((y) => rrect(slotW, B.win, 0.25, 3).map((p) => ({ ...p, y: p.y + y })));
  add(slab(field, wins, 0.25, zP, 0.04), panelPl);
  // козырёк под окном: от нижнего края окна выгибается вперёд, сильнее посередине; снизу торец назад к панели
  const vb = (x) => { const u = (x - fcx) / (fw / 2); return B.visor[1] * (0.3 + 0.7 * Math.max(0, 1 - u * u)); };
  for (const y of rowY) {
    const yt = y - B.win / 2 - 0.02, yb = yt - B.visor[0];
    const hgt = (x, yy) => vb(x) * Math.pow(Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, (yt - yy) / B.visor[0]))), 0.75);
    const v = heightGeo(fx0 + 0.02, fx1 - 0.02, yb, yt, hgt, 72, 14);
    v.translate(0, 0, zP);
    add(v, panelPl);
    // торец козырька снизу
    const pos = [], nrm = [], idx = [];
    for (let i = 0; i <= 72; i++) {
      const x = fx0 + 0.02 + ((fw - 0.04) * i) / 72;
      pos.push(x, yb, zP, x, yb, zP + vb(x));
      nrm.push(0, -1, 0, 0, -1, 0);
      if (i < 72) { const a = 2 * i; idx.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    }
    add(geo(pos, nrm, idx), panelPl);
  }
  // заглушки свободного места: вровень с лицами модулей, с рисками по модулям.
  // У каждой детали один материал: сцена «что внутри» делает крышку прозрачной, клонируя материалы
  blanks.forEach(([l, r, y]) => {
    const w = r - l - 0.2, x = l + 0.1 + w / 2;
    const bl = new THREE.Mesh(new RoundedBoxGeometry(w, 4.5, 0.8, 2, 0.06), panelPl);
    bl.position.set(x, y, zFace - 0.4);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, 4.38), new THREE.MeshStandardMaterial({ map: blankTex(w - 0.12, 4.38), roughness: 0.5 }));
    face.position.set(x, y, zFace + 0.005);
    coverG.add(bl, face);
  });
  // винты панели: белые колпачки со шлицем
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f6, roughness: 0.3 });
  for (const [x, y] of scr) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.16, 24), capMat);
    c.rotation.x = Math.PI / 2;
    c.position.set(x, y, zStrip + 0.08);
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.04), dark);
    sl.position.set(x, y, zStrip + 0.17);
    sl.rotation.z = 0.35;
    coverG.add(c, sl);
  }
  // ответные прорези защёлки и выемка на правой полоске
  const rx = W / 2 - B.strip[1] / 2 - 0.15;
  for (const f of B.slots) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.8), dark);
    s.position.set(rx, Hd / 2 - f * Hd, zStrip + 0.01);
    coverG.add(s);
  }
  {
    const nt = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), new THREE.MeshStandardMaterial({ color: 0xd9dcdf, roughness: 0.6 }));
    nt.position.set(rx + 0.2, Hd / 2 - B.notch * Hd, zStrip + 0.005);
    coverG.add(nt);
  }
  // наша наклейка на верхней полосе вместо наклейки производителя корпуса, лежит по дуге лица
  {
    const yb0 = Hd / 2, yt0 = H / 2 - B.R;
    const sh = Math.min(2.6, yt0 - yb0 - 0.9), sw = W - 2 * B.R - 1.4, sy = (yb0 + yt0) / 2;
    const sg = new THREE.PlaneGeometry(sw, sh, 48, 1);
    const sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setZ(i, prof.zf(sp.getX(i)) + 0.04);
    sg.computeVertexNormals();
    const strip = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: stripTex(sw, sh, font, variant, logo), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    strip.position.y = sy;
    strip.userData.noShadow = true;
    coverG.add(strip);
  }
  root.add(coverG);
  parts.cover = coverG;

  // антенна модуля связи: выходит через верх крышки
  const gsm = modsG.children.find((g) => g.userData.kind === 'gsm');
  if (gsm) {
    const ant = new THREE.Group();
    const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.7 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.9, 24), new THREE.MeshStandardMaterial({ color: 0xc9a85a, metalness: 0.9, roughness: 0.3 }));
    const stick = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 5.2, 6, 20), rubber);
    stick.position.y = 3.2;
    ant.add(base, stick);
    ant.position.set(gsm.position.x + 0.5, H / 2 + 0.45, D * 0.5);
    ant.rotation.z = -0.12;
    back.add(ant);
    anchors.antenna = new THREE.Vector3(ant.position.x, H / 2 + 6, ant.position.z);
  }

  // ---- дверца: тонированный прозрачный лист во всю ширину, петли слева, защёлка справа.
  // Лист один, без внутренней поверхности: два слоя дымки складываются и открытая дверца выглядит сплошной.
  // Плотность листа меняется с открытием (setExplode): закрытая заметно тонирована, но начинка читается,
  // открытая светлая, сквозь неё видно фон, как на фото. Рёбра, кромка и блик — рисунком поверх листа.
  const hinge = new THREE.Group();
  {
    const hgt = Hd - 0.12, dg = doorGeo(B, W, D, hgt);
    const ax = -W / 2 + t / 2, az = prof.cz - B.door[1] / 2; // ось петель в левом бортике
    hinge.position.set(ax, 0, az);
    const smoke = new THREE.MeshPhysicalMaterial({ name: 'smoke', color: C.smoke, roughness: 0.05, metalness: 0, transparent: true, opacity: DOOR_TINT[0], clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide, depthWrite: false });
    const relief = new THREE.MeshStandardMaterial({ map: doorTex(dg.L, hgt, dg.s), transparent: true, roughness: 0.3, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const edgeMat = new THREE.MeshPhysicalMaterial({ color: 0xdde4ea, roughness: 0.15, transparent: true, opacity: 0.85, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
    const g = new THREE.Group();
    g.position.set(-ax, 0, -az);
    const sheet = new THREE.Mesh(dg.sheet, smoke);
    sheet.renderOrder = 2;
    const over = new THREE.Mesh(dg.sheet, relief);
    over.renderOrder = 3;
    g.add(sheet, over);
    for (const e of dg.edges) {
      const m = new THREE.Mesh(e, edgeMat);
      m.renderOrder = 3;
      g.add(m);
    }
    // защёлка: тёмная круглая кнопка с гребнем
    const lx = W / 2 - B.latch[0], ly = Hd / 2 - B.notch * Hd, lz = prof.zf(lx);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(B.latch[1], B.latch[1] + 0.04, 0.32, 32), dark);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(lx, ly, lz + 0.16);
    const ridge = new THREE.Mesh(new RoundedBoxGeometry(0.28, B.latch[1] * 1.5, 0.28, 2, 0.1), dark);
    ridge.position.set(lx, ly, lz + 0.4);
    g.add(knob, ridge);
    // петли: на оси в левом бортике чередуются втулка дверцы (серая) и палец крышки (белый), выступают за бортик
    const hingeMat = new THREE.MeshStandardMaterial({ color: 0x59616a, roughness: 0.3 });
    const kn = (h) => new THREE.CylinderGeometry(0.42, 0.42, h, 24);
    const hy = B.hinges === 3 ? [Hd / 2 - 2.6, 0, -Hd / 2 + 2.6] : [Hd / 2 - 2.4, -Hd / 2 + 2.4];
    for (const y of hy) {
      const sleeve = new THREE.Mesh(kn(1.3), hingeMat);
      sleeve.position.set(0, y + 0.66, 0);
      hinge.add(sleeve);
      const pin = new THREE.Mesh(kn(1.3), shellPl);
      pin.position.set(ax, y - 0.66, az);
      coverG.add(pin);
    }
    g.traverse((o) => (o.userData.noShadow = true)); // дверца тени не бросает
    hinge.add(g);
    hinge.userData.tint = (open) => {
      const k = Math.min(1, Math.max(0, open / 0.3));
      smoke.opacity = DOOR_TINT[0] + (DOOR_TINT[1] - DOOR_TINT[0]) * k * k * (3 - 2 * k);
    };
  }
  root.add(hinge);
  parts.door = hinge;

  anchors.box = new THREE.Vector3(W / 2, -H / 2 + 2, D / 2);
  anchors.door = new THREE.Vector3(W / 2 - 1, Hd / 2 - 2, D + 0.5);

  // тени: все детали принимают, отбрасывают только непрозрачные
  root.traverse((o) => {
    if (!o.isMesh) return;
    const tr = [].concat(o.material).some((m) => m.transparent);
    o.castShadow = !tr && !o.userData.noShadow;
    o.receiveShadow = true;
  });

  // базовые позиции для анимаций
  for (const k of ['back', 'rail', 'mods', 'cover']) parts[k].userData.z = parts[k].position.z;
  root.userData = { W, H, D, parts, anchors, n, rows: rows.length, box: B, z: { panel: zP, strip: zStrip, modules: z0 } };
  return root;
}

// разбор: 0 — собран, 1 — детали разнесены вперёд. Дверца уезжает вместе с крышкой: она на её петлях
export function setExplode(block, e, open = 0) {
  const { parts } = block.userData;
  const k = e * e * (3 - 2 * e);
  parts.back.position.z = -8 * k;
  parts.rail.position.z = -8 * k;
  parts.mods.position.z = 3 * k;
  parts.cover.position.z = 14 * k;
  parts.door.position.z = parts.door.userData.z0 ?? (parts.door.userData.z0 = parts.door.position.z);
  parts.door.position.z = parts.door.userData.z0 + 14 * k;
  parts.door.rotation.y = -Math.max(open, 0) * 1.95;
  parts.door.userData.tint?.(Math.max(open, 0));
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
