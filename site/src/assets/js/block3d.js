// 3D-модель блока Aquaservice: бокс на DIN-рейку, внутри контроллер, модуль связи, реле.
// Единицы — сантиметры. Модель собирается из простых тел, надписи рисуются на canvas.
import * as THREE from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const M = 1.75; // ширина одного модуля DIN, см
const PX = 90;  // пикселей текстуры на сантиметр

// состав версий: [тип, ширина в модулях, 1 — модуль, который добавляет эта версия]. Бокс 12 или 18 модулей,
// свободное место на рейке закрыто заглушкой (blank). Состав по спискам на /bloki:
// базовая — контроллер и одно промежуточное реле; Plus — второе реле; PRO — модули pH и Redox и блок питания 24 В;
// PRO Cl — PRO и блок питания 12 В для датчика хлора (cl); сам датчик стоит на трубе, в боксе его нет.
// Модуль связи (gsm) — опция к любой версии, на всех картинках он одинаковый.
const LAYOUTS = {
  aquaservice: [['ctrl', 7], ['gsm', 3], ['relay', 1], ['blank', 1]],
  plus: [['ctrl', 7], ['gsm', 3], ['relay', 1], ['relay', 1, 1]],
  pro: [['ctrl', 7], ['gsm', 3], ['ph', 2, 1], ['rx', 2, 1], ['psu', 1, 1], ['relay', 1], ['relay', 1], ['blank', 1]],
  'pro-cl': [['ctrl', 7], ['gsm', 3], ['ph', 2], ['rx', 2], ['psu', 1], ['cl', 1, 1], ['relay', 1], ['relay', 1]],
};
// плашка на корпусе; у базовой версии её нет, слово AQUASERVICE уже стоит у логотипа
const TAGS = { plus: 'PLUS', pro: 'PRO', 'pro-cl': 'PRO Cl' };

const C = {
  shell: 0xeef1f5,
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

function stripTex(wcm, font, variant, logo) {
  return canvasTex(wcm, 2.2, (g) => {
    g.clearRect(0, 0, wcm, 2.2);
    g.fillStyle = C.navy;
    rr(g, 0.7, 0.45, 1.3, 1.3, 0.14);
    g.fill();
    if (logo?.naturalWidth) g.drawImage(logo, 0.83, 0.58, 1.04, 1.04 * (logo.naturalHeight / logo.naturalWidth));
    g.fillStyle = C.navy;
    g.font = `700 0.52px ${font}`;
    g.letterSpacing = '0.03px';
    g.fillText('AQUASERVICE', 2.3, 1.28);
    const v = TAGS[variant];
    if (!v) return;
    // плашка крупнее надписи у логотипа: название версии должно читаться и на маленькой картинке,
    // в том числе строчная l с хвостиком в «PRO Cl»
    g.letterSpacing = '0.05px';
    g.font = `600 0.62px ${font}`;
    const tw = g.measureText(v).width + 0.9;
    g.strokeStyle = C.navy;
    g.lineWidth = 0.07;
    rr(g, wcm - 0.7 - tw, 0.5, tw, 1.15, 0.575);
    g.stroke();
    g.textAlign = 'center';
    g.fillText(v, wcm - 0.7 - tw / 2, 1.3);
  });
}

// ---------- сборка модели ----------
export async function buildBlock({ variant = 'aquaservice', font = 'sans-serif', logoUrl, lcd = ['AQUA SERVICE', 'pH 7.2  28.0°C'], accent = false } = {}) {
  const layout = LAYOUTS[variant] || LAYOUTS.aquaservice;
  const n = layout.reduce((s, [, m]) => s + m, 0);
  const W = n * M + 4.2, H = 21, D = 6.3;
  const logo = logoUrl ? await logoImage(logoUrl) : null;

  const root = new THREE.Group();
  const parts = {}; // для разбора на части
  const anchors = {}; // точки для подписей

  const plastic = new THREE.MeshPhysicalMaterial({ color: C.shell, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const modMat = new THREE.MeshStandardMaterial({ color: C.module, roughness: 0.55 });
  const metal = new THREE.MeshStandardMaterial({ color: C.rail, metalness: 0.9, roughness: 0.35 });

  // корпус
  const shell = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.7), plastic);
  shell.position.z = D / 2;
  const back = new THREE.Group();
  back.add(shell);
  // DIN-рейка
  const rail = new THREE.Mesh(new RoundedBoxGeometry(n * M + 1.4, 3.5, 0.75, 2, 0.08), metal);
  rail.position.z = 0.6 + 0.375;
  const railG = new THREE.Group();
  railG.add(rail);
  root.add(back, railG);
  parts.back = back;
  parts.rail = railG;

  // модули
  const modsG = new THREE.Group();
  let x = -(n * M) / 2;
  const z0 = 1.35; // задняя плоскость модулей
  const blanks = []; // свободные места на рейке: [левый край, правый край]
  layout.forEach(([kind, m, added], idx) => {
    if (kind === 'blank') { blanks.push([x - 0.03, x + m * M + 0.2]); x += m * M; return; }
    const w = m * M - 0.06;
    const g = new THREE.Group();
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
    g.position.x = x + (m * M) / 2;
    g.userData.kind = kind;
    modsG.add(g);
    anchors[`${kind}${idx}`] = new THREE.Vector3(g.position.x, 2.25, z0 + 5.8);
    x += m * M;
  });
  root.add(modsG);
  parts.mods = modsG;

  // лицевая крышка с прорезью под модули
  const coverG = new THREE.Group();
  const slotW = n * M + 0.3, slotH = 4.7, cw = W - 0.5, ch = H - 0.5, ct = 0.6;
  const piece = (w, h, px, py) => {
    const p = new THREE.Mesh(new RoundedBoxGeometry(w, h, ct, 2, 0.12), plastic);
    p.position.set(px, py, D + ct / 2);
    coverG.add(p);
  };
  const tb = (ch - slotH) / 2;
  piece(cw, tb, 0, slotH / 2 + tb / 2);
  piece(cw, tb, 0, -slotH / 2 - tb / 2);
  const side = (cw - slotW) / 2;
  piece(side, slotH + 0.2, -slotW / 2 - side / 2, 0);
  piece(side, slotH + 0.2, slotW / 2 + side / 2, 0);
  // заглушка свободного места: прорезь закрыта вровень с крышкой
  blanks.forEach(([l, r]) => piece(r - l, slotH + 0.2, (l + r) / 2, 0));
  // фирменная планка над прорезью
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(cw - 1, 2.2), new THREE.MeshStandardMaterial({ map: stripTex(cw - 1, font, variant, logo), transparent: true, roughness: 0.4 }));
  strip.position.set(0, slotH / 2 + 2.3, D + ct + 0.01);
  coverG.add(strip);
  // заглушки винтов
  const screwMat = new THREE.MeshStandardMaterial({ color: 0xe6e9ee, roughness: 0.3 });
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 24), screwMat);
      s.rotation.x = Math.PI / 2;
      s.position.set(sx * (cw / 2 - 0.8), sy * (ch / 2 - 0.8), D + ct + 0.04);
      coverG.add(s);
    }
  root.add(coverG);
  parts.cover = coverG;

  // антенна модуля связи
  const gsm = modsG.children.find((g) => g.userData.kind === 'gsm');
  if (gsm) {
    const ant = new THREE.Group();
    const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.7 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.9, 24), new THREE.MeshStandardMaterial({ color: 0xc9a85a, metalness: 0.9, roughness: 0.3 }));
    const stick = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 5.2, 6, 20), rubber);
    stick.position.y = 3.2;
    ant.add(base, stick);
    ant.position.set(gsm.position.x + 0.5, H / 2 + 0.45, D * 0.55);
    ant.rotation.z = -0.12;
    back.add(ant);
    anchors.antenna = new THREE.Vector3(ant.position.x, H / 2 + 6, ant.position.z);
  }

  // дверца из дымчатого пластика на петле слева
  const hinge = new THREE.Group();
  hinge.position.set(-W / 2, 0, D + ct + 1.45);
  const doorMat = new THREE.MeshPhysicalMaterial({ color: 0x6f86a0, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.2, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const fr = 1.1; // белая рамка дверцы
  const door = new THREE.Mesh(new RoundedBoxGeometry(W - fr * 1.2, H - fr * 1.2, 0.18, 2, 0.08), doorMat);
  door.position.x = W / 2;
  door.renderOrder = 2;
  const frame = (w, h, px, py) => {
    const f = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.4, 2, 0.15), plastic);
    f.position.set(px, py, 0);
    hinge.add(f);
  };
  frame(W, fr, W / 2, H / 2 - fr / 2);
  frame(W, fr, W / 2, -H / 2 + fr / 2);
  frame(fr, H - fr * 2 + 0.1, fr / 2, 0);
  frame(fr, H - fr * 2 + 0.1, W - fr / 2, 0);
  const latch = new THREE.Mesh(new RoundedBoxGeometry(0.7, 3.2, 0.5, 2, 0.2), plastic);
  latch.position.set(W - 0.55, 0, 0.35);
  hinge.add(door, latch);
  root.add(hinge);
  parts.door = hinge;

  anchors.box = new THREE.Vector3(W / 2, -H / 2 + 2, D / 2);
  anchors.door = new THREE.Vector3(W / 2 - 1, H / 2 - 2, D + 2);

  // базовые позиции для анимаций
  for (const k of ['back', 'rail', 'mods', 'cover']) parts[k].userData.z = parts[k].position.z;
  root.userData = { W, H, D, parts, anchors, n };
  return root;
}

// разбор: 0 — собран, 1 — детали разнесены вперёд
export function setExplode(block, e, open = 0) {
  const { parts } = block.userData;
  const k = e * e * (3 - 2 * e);
  parts.back.position.z = -8 * k;
  parts.rail.position.z = -8 * k;
  parts.mods.position.z = 3 * k;
  parts.cover.position.z = 12 * k;
  parts.door.position.z = parts.door.userData.z0 ?? (parts.door.userData.z0 = parts.door.position.z);
  parts.door.position.z = parts.door.userData.z0 + 21 * k;
  parts.door.rotation.y = -Math.max(open, 0) * 1.95;
  parts.mods.children.forEach((g, i, a) => {
    g.userData.x0 ??= g.position.x;
    g.position.x = g.userData.x0 + (i - (a.length - 1) / 2) * 0.35 * k;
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
