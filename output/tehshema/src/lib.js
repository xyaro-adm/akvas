// Общие детали техсхемы: материалы, текстуры на canvas, трубы с фитингами, краны, крепёж.
// Единицы — метры, ось Y вверх. Трубы ПВХ задаются наружным диаметром D (0.05 = d50).
import * as THREE from 'three';
import { RoundedBoxGeometry } from '/site/src/assets/js/vendor/RoundedBoxGeometry.js';

export { THREE };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- случайные числа с зерном: картинка собирается одинаково ----------
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- текстуры ----------
function tex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

// плитка: n×m плиток на текстуру, цвет с разбросом, шов
export function tileTex({ nx = 4, ny = 4, size = 1024, base = [233, 228, 218], jitter = 6, grout = '#c9c4ba', gw = 0.012, rnd = rng(7), noise = 5 } = {}) {
  return tex(size, size, (g, w, h) => {
    g.fillStyle = grout;
    g.fillRect(0, 0, w, h);
    const tw = w / nx, th = h / ny, gp = gw * Math.min(tw, th) * 2;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const k = (rnd() - 0.5) * 2 * jitter;
        g.fillStyle = `rgb(${base[0] + k},${base[1] + k},${base[2] + k * 0.9})`;
        g.fillRect(i * tw + gp / 2, j * th + gp / 2, tw - gp, th - gp);
      }
    speckle(g, w, h, noise, rnd);
  });
}

// мелкая зернистость поверх
function speckle(g, w, h, amt, rnd) {
  if (!amt) return;
  const d = g.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const k = (rnd() - 0.5) * amt;
    p[i] += k; p[i + 1] += k; p[i + 2] += k;
  }
  g.putImageData(d, 0, 0);
}

// ровная поверхность с лёгким шумом (стены, бетон, разрез грунта)
export function noiseTex({ size = 512, base = [240, 241, 243], amt = 6, dots = 0, dotCol = [0, 0, 0], rnd = rng(3) } = {}) {
  return tex(size, size, (g, w, h) => {
    g.fillStyle = `rgb(${base})`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < dots; i++) {
      const r = 0.6 + rnd() * 2.2, a = 0.08 + rnd() * 0.22;
      g.fillStyle = `rgba(${dotCol},${a})`;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, r, 0, Math.PI * 2);
      g.fill();
    }
    speckle(g, w, h, amt, rnd);
  });
}

// мозаика чаши: светлая бирюза, сверху вниз чуть глубже тоном; band — тёмный фриз у воды (доля высоты сверху)
export function mosaicTex({ w = 1024, h = 1024, nx = 20, ny = 20, top = [196, 233, 242], bot = [150, 210, 228], rnd = rng(11), band = 0 } = {}) {
  return tex(w, h, (g) => {
    g.fillStyle = '#e8f4f7';
    g.fillRect(0, 0, w, h);
    const tw = w / nx, th = h / ny;
    for (let j = 0; j < ny; j++) {
      const f = j / (ny - 1);
      for (let i = 0; i < nx; i++) {
        const k = (rnd() - 0.5) * 14;
        let c = top.map((v, n) => v + (bot[n] - v) * f + k);
        if (band && j < band * ny) c = [40 + k, 96 + k, 160 + k];
        g.fillStyle = `rgb(${c})`;
        g.fillRect(i * tw + 1.2, j * th + 1.2, tw - 2.4, th - 2.4);
      }
    }
  });
}

// карта нормалей ряби: сумма волн с целыми частотами (бесшовная)
export function rippleNormal({ size = 512, waves = 14, amp = 1, rnd = rng(21) } = {}) {
  const H = new Float32Array(size * size);
  const W = [];
  for (let k = 0; k < waves; k++) {
    const a = rnd() * Math.PI * 2, f = 2 + Math.floor(rnd() * (k < 5 ? 4 : 12));
    W.push({ fx: Math.round(Math.cos(a) * f), fy: Math.round(Math.sin(a) * f), ph: rnd() * 6.28, am: 1 / (1 + k * 0.35) });
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let v = 0;
      for (const w of W) v += w.am * Math.sin(((x * w.fx + y * w.fy) / size) * Math.PI * 2 + w.ph);
      H[y * size + x] = v;
    }
  return tex(size, size, (g) => {
    const d = g.createImageData(size, size), p = d.data;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const l = H[y * size + ((x - 1 + size) % size)], r = H[y * size + ((x + 1) % size)];
        const u = H[((y - 1 + size) % size) * size + x], b = H[((y + 1) % size) * size + x];
        const nx = (l - r) * amp, ny = (u - b) * amp, nz = 1;
        const L = Math.hypot(nx, ny, nz), i = (y * size + x) * 4;
        p[i] = (nx / L * 0.5 + 0.5) * 255; p[i + 1] = (ny / L * 0.5 + 0.5) * 255; p[i + 2] = (nz / L * 0.5 + 0.5) * 255; p[i + 3] = 255;
      }
    g.putImageData(d, 0, 0);
  }, { srgb: false });
}

// каустика на дне: светлая сетка от преломления (бесшовная, три слоя искажённых синусов)
export function causticTex({ size = 512, rnd = rng(5), gain = 1 } = {}) {
  const L = [];
  for (let k = 0; k < 3; k++) L.push({ a: rnd() * 6.28, f: 5 + k * 2, p: rnd() * 6.28, q: rnd() * 6.28 });
  return tex(size, size, (g) => {
    const d = g.createImageData(size, size), px = d.data;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (x / size) * Math.PI * 2, v = (y / size) * Math.PI * 2;
        let c = 0;
        for (const l of L) {
          const wu = u * l.f + 1.4 * Math.sin(v * 3 + l.p) + 0.7 * Math.sin(u * 2 + v * 2 + l.q);
          const wv = v * l.f + 1.4 * Math.sin(u * 3 + l.q) + 0.7 * Math.sin(u * 2 - v * 3 + l.p);
          const s = Math.abs(Math.sin(wu)) * Math.abs(Math.sin(wv));
          c += Math.pow(1 - Math.min(Math.abs(Math.sin(wu)), Math.abs(Math.sin(wv))), 9) * 0.7 + Math.pow(s, 12) * 0.2;
        }
        c = Math.min(1, c * gain);
        const i = (y * size + x) * 4;
        px[i] = px[i + 1] = px[i + 2] = c * 255; px[i + 3] = 255;
      }
    g.putImageData(d, 0, 0);
  });
}

// ---------- материалы ----------
export const COL = {
  navy: 0x102a83,
  handle: 0x1c3fa8,   // ручки кранов: фирменный синий чуть светлее, чтобы читался в тени
  pvc: 0x5d636b,      // труба ПВХ серая
  pvcFit: 0x4f555c,   // фитинги чуть темнее
  pvcValve: 0x6c727a,
  steel: 0xc9ced4,
  brass: 0xc8a64e,
  graphite: 0x3a3f47,
  white: 0xf4f5f6,
};
const cache = new Map();
export function mat(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
export const M = {
  pvc: () => mat('pvc', () => new THREE.MeshStandardMaterial({ color: COL.pvc, roughness: 0.42, metalness: 0 })),
  pvcFit: () => mat('pvcFit', () => new THREE.MeshStandardMaterial({ color: COL.pvcFit, roughness: 0.45 })),
  pvcValve: () => mat('pvcValve', () => new THREE.MeshStandardMaterial({ color: COL.pvcValve, roughness: 0.4 })),
  handle: () => mat('handle', () => new THREE.MeshStandardMaterial({ color: COL.handle, roughness: 0.35 })),
  steel: () => mat('steel', () => new THREE.MeshStandardMaterial({ color: COL.steel, roughness: 0.22, metalness: 0.9 })),
  brass: () => mat('brass', () => new THREE.MeshStandardMaterial({ color: COL.brass, roughness: 0.3, metalness: 0.85 })),
  graphite: () => mat('graphite', () => new THREE.MeshStandardMaterial({ color: COL.graphite, roughness: 0.5, metalness: 0.15 })),
  black: () => mat('black', () => new THREE.MeshStandardMaterial({ color: 0x1d2025, roughness: 0.6 })),
  white: () => mat('white', () => new THREE.MeshStandardMaterial({ color: COL.white, roughness: 0.45 })),
  cable: () => mat('cable', () => new THREE.MeshStandardMaterial({ color: 0x30353c, roughness: 0.55 })),
  galv: () => mat('galv', () => new THREE.MeshStandardMaterial({ color: 0xaab1b9, roughness: 0.35, metalness: 0.8 })),
};

// ---------- простые тела ----------
const UP = V(0, 1, 0);
export function mesh(geo, material, pos, parent) {
  const m = new THREE.Mesh(geo, material);
  if (pos) m.position.copy(pos);
  m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
export function box(w, h, d, material, pos, parent, r = 0) {
  const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d);
  return mesh(geo, material, pos, parent);
}
// бокс по границам [x0,x1]×[y0,y1]×[z0,z1]
export function bbox(x0, x1, y0, y1, z0, z1, material, parent, r = 0) {
  return box(x1 - x0, y1 - y0, z1 - z0, material, V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), parent, r);
}
// цилиндр вдоль оси dir (единичный вектор) с центром в pos
export function cyl(r, len, dir, pos, material, parent, { seg = 28, r2 = r, open = false } = {}) {
  const m = mesh(new THREE.CylinderGeometry(r2, r, len, seg, 1, open), material, pos, parent);
  m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  return m;
}
// цилиндр между двумя точками
export function rod(a, b, r, material, parent, opt) {
  const d = b.clone().sub(a);
  return cyl(r, d.length(), d.clone().normalize(), a.clone().add(b).multiplyScalar(0.5), material, parent, opt);
}

// ---------- трубы ----------
// pts — ломаная из отрезков по осям. На углах ставятся отводы ПВХ (короткий радиус, раструбы).
// opts.fit — материал фитингов, opts.R — радиус отвода в долях D, opts.sock — показывать раструбы
export function pipe(pts, D, material = M.pvc(), parent, { fit = M.pvcFit(), R = 0.85, sock = true, endSock = false } = {}) {
  const g = new THREE.Group();
  const r = D / 2, Rb = R * D, sl = sock ? 0.5 * D : 0, trim = Rb + sl * 0.6;
  const n = pts.length;
  const cut = pts.map(() => [0, 0]);
  for (let i = 1; i < n - 1; i++) {
    const a = pts[i].clone().sub(pts[i - 1]).normalize(), b = pts[i + 1].clone().sub(pts[i]).normalize();
    if (Math.abs(a.dot(b)) > 0.999) continue; // прямой проход
    cut[i - 1][1] = trim; cut[i][0] = trim;
    // отвод: дуга от -b к a относительно центра
    const c = pts[i].clone().add(b.clone().sub(a).multiplyScalar(Rb));
    const ax = b.clone().negate(), ay = a.clone(), az = a.clone().cross(b);
    const tor = mesh(new THREE.TorusGeometry(Rb, r * 1.13, 16, 14, Math.PI / 2), fit, c, g);
    tor.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, ay, az));
    if (sock) {
      const s1 = pts[i].clone().sub(a.clone().multiplyScalar(Rb + sl / 2));
      const s2 = pts[i].clone().add(b.clone().multiplyScalar(Rb + sl / 2));
      cyl(r * 1.2, sl, a, s1, fit, g, { seg: 24 });
      cyl(r * 1.2, sl, b, s2, fit, g, { seg: 24 });
    }
  }
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i], b = pts[i + 1], d = b.clone().sub(a), L = d.length();
    d.normalize();
    const s = a.clone().add(d.clone().multiplyScalar(cut[i][0])), e = b.clone().sub(d.clone().multiplyScalar(cut[i][1]));
    if (s.distanceTo(e) > 1e-4) rod(s, e, r, material, g, { seg: 24 });
  }
  if (endSock) {
    for (const [p, q] of [[pts[0], pts[1]], [pts[n - 1], pts[n - 2]]]) {
      const d = q.clone().sub(p).normalize();
      cyl(r * 1.2, sl, d, p.clone().add(d.clone().multiplyScalar(sl / 2)), fit, g, { seg: 24 });
    }
  }
  if (parent) parent.add(g);
  return g;
}

// тройник: корпус вдоль main (единичный), отвод в сторону branch; Db — диаметр отвода
export function tee(p, main, branch, D, parent, Db = D, fit = M.pvcFit()) {
  const g = new THREE.Group();
  cyl(D * 0.6, D * 2.1, main, p, fit, g, { seg: 24 });
  cyl(Db * 0.6, D * 0.55 + Db * 0.5, branch, p.clone().add(branch.clone().multiplyScalar((D * 0.55 + Db * 0.5) / 2)), fit, g, { seg: 24 });
  if (parent) parent.add(g);
  return g;
}

// муфта/переход на прямой трубе
export function coupling(p, axis, D, parent, len = 0.9, fit = M.pvcFit()) {
  return cyl(D * 0.6, D * len, axis, p, fit, parent, { seg: 24 });
}

// заглушка на конце
export function cap(p, axis, D, parent, fit = M.pvcFit()) {
  const g = new THREE.Group();
  cyl(D * 0.6, D * 0.55, axis, p.clone().add(axis.clone().multiplyScalar(D * 0.27)), fit, g);
  if (parent) parent.add(g);
  return g;
}

// базис по оси трубы и направлению ручки
function frame(axis, up) {
  const x = axis.clone().normalize();
  let y = up.clone().sub(x.clone().multiplyScalar(up.dot(x))).normalize();
  const z = x.clone().cross(y);
  return new THREE.Matrix4().makeBasis(x, y, z);
}

// кран шаровой ПВХ с разборными муфтами (американками) под диаметр трубы D.
// axis — ось трубы, up — куда смотрит шток с ручкой. Ручка вдоль трубы — кран открыт.
export function ballValve(p, axis, D, parent, { up = V(0, 1, 0), body = M.pvcValve(), handle = M.handle(), nut = M.pvcFit(), flip = 1 } = {}) {
  const g = new THREE.Group();
  const X = V(1, 0, 0), Y = V(0, 1, 0);
  // корпус: шар с поясом
  const sph = mesh(new THREE.SphereGeometry(D * 0.8, 28, 20), body, V(0, 0, 0), g);
  sph.scale.set(0.85, 1, 1);
  cyl(D * 0.74, D * 1.15, X, V(0, 0, 0), body, g);
  // гайки-американки (гранёные)
  for (const s of [-1, 1]) {
    cyl(D * 0.86, D * 0.5, X, V(s * D * 0.9, 0, 0), nut, g, { seg: 10 });
    cyl(D * 0.64, D * 0.55, X, V(s * D * 1.4, 0, 0), nut, g, { seg: 24 });
  }
  // шток и ручка-рычаг вдоль трубы
  cyl(D * 0.17, D * 0.5, Y, V(0, D * 0.95, 0), body, g, { seg: 14 });
  box(D * 1.9, D * 0.16, D * 0.42, handle, V(flip * D * 0.45, D * 1.22, 0), g, D * 0.06);
  box(D * 0.42, D * 0.3, D * 0.42, handle, V(0, D * 1.12, 0), g, D * 0.08);
  g.quaternion.setFromRotationMatrix(frame(axis, up));
  g.position.copy(p);
  if (parent) parent.add(g);
  return g;
}

// обратный клапан ПВХ с американками: корпус с прозрачной крышкой не делаем, просто удлинённый
export function checkValve(p, axis, D, parent, { up = V(0, 1, 0) } = {}) {
  const g = new THREE.Group();
  const X = V(1, 0, 0), Y = V(0, 1, 0);
  cyl(D * 0.78, D * 1.5, X, V(0, 0, 0), M.pvcValve(), g);
  box(D * 0.9, D * 0.5, D * 0.9, M.pvcValve(), V(0, D * 0.75, 0), g, D * 0.1); // крышка
  for (const s of [-1, 1]) {
    cyl(D * 0.86, D * 0.45, X, V(s * D * 0.95, 0, 0), M.pvcFit(), g, { seg: 10 });
    cyl(D * 0.64, D * 0.5, X, V(s * D * 1.4, 0, 0), M.pvcFit(), g);
  }
  g.quaternion.setFromRotationMatrix(frame(axis, up));
  g.position.copy(p);
  if (parent) parent.add(g);
  return g;
}

// латунный кран со стальным рычагом (водопровод, котловой контур)
export function brassValve(p, axis, D, parent, { up = V(0, 1, 0) } = {}) {
  const g = new THREE.Group();
  const X = V(1, 0, 0), Y = V(0, 1, 0);
  cyl(D * 0.75, D * 1.6, X, V(0, 0, 0), M.brass(), g, { seg: 6 });
  const s = mesh(new THREE.SphereGeometry(D * 0.85, 20, 14), M.brass(), V(0, 0, 0), g);
  s.scale.set(0.8, 1, 1);
  cyl(D * 0.18, D * 0.6, Y, V(0, D * 1.0, 0), M.steel(), g, { seg: 10 });
  box(D * 2.4, D * 0.14, D * 0.4, M.handle(), V(D * 0.7, D * 1.3, 0), g, D * 0.05);
  g.quaternion.setFromRotationMatrix(frame(axis, up));
  g.position.copy(p);
  if (parent) parent.add(g);
  return g;
}

// хомут на стене: шпилька от стены до трубы и кольцо. wallN — нормаль стены (от стены к трубе)
export function wallClamp(p, axis, D, wallN, dist, parent) {
  const g = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(D * 0.56, D * 0.07, 8, 24), M.galv(), p, g);
  ring.quaternion.setFromUnitVectors(V(0, 0, 1), axis.clone().normalize());
  const a = p.clone().sub(wallN.clone().multiplyScalar(dist)), b = p.clone().sub(wallN.clone().multiplyScalar(D * 0.55));
  rod(a, b, 0.006, M.galv(), g, { seg: 8 });
  const plate = cyl(0.018, 0.006, wallN, a.clone().add(wallN.clone().multiplyScalar(0.003)), M.galv(), g, { seg: 12 });
  if (parent) parent.add(g);
  return g;
}

// опора на пол: стойка из профиля, хомут, пятка
export function floorStand(p, axis, D, floorY, parent) {
  const g = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(D * 0.56, D * 0.07, 8, 24), M.galv(), p, g);
  ring.quaternion.setFromUnitVectors(V(0, 0, 1), axis.clone().normalize());
  const top = p.y - D * 0.56;
  bbox(p.x - 0.015, p.x + 0.015, floorY, top, p.z - 0.015, p.z + 0.015, M.galv(), g);
  bbox(p.x - 0.05, p.x + 0.05, floorY, floorY + 0.008, p.z - 0.05, p.z + 0.05, M.galv(), g);
  if (parent) parent.add(g);
  return g;
}

// кабель: ломаная со скруглёнными углами
export function cable(pts, r = 0.008, parent, material = M.cable(), rad = 0.05) {
  const path = new THREE.CurvePath();
  const P = pts.map((p) => p.clone());
  let cur = P[0];
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i];
    if (i < P.length - 1) {
      const c = P[i + 1];
      const d1 = b.clone().sub(a), d2 = c.clone().sub(b);
      const k = Math.min(rad, d1.length() / 2, d2.length() / 2);
      const p1 = b.clone().sub(d1.normalize().multiplyScalar(k)), p2 = b.clone().add(d2.normalize().multiplyScalar(k));
      if (cur.distanceTo(p1) > 1e-5) path.add(new THREE.LineCurve3(cur, p1));
      path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2));
      cur = p2;
    } else if (cur.distanceTo(b) > 1e-5) path.add(new THREE.LineCurve3(cur, b));
  }
  const len = path.getLength();
  const m = mesh(new THREE.TubeGeometry(path, Math.max(8, Math.ceil(len * 60)), r, 8, false), material, null, parent);
  return m;
}

// кронштейн трубы на стене: полоса от стены под трубой и хомут вокруг (не путать с датчиками сверху)
// wallN — нормаль стены (от стены к трубе), dist — от стены до оси трубы, axis — ось трубы
export function wallBracket(p, axis, D, wallN, dist, parent) {
  const g = new THREE.Group();
  const band = mesh(new THREE.TorusGeometry(D * 0.55, D * 0.09, 8, 28), M.galv(), p, g);
  band.quaternion.setFromUnitVectors(V(0, 0, 1), axis.clone().normalize());
  band.scale.z = 2.2;
  const yb = p.y - D * 0.55 - 0.012;
  const a = p.clone().sub(wallN.clone().multiplyScalar(dist)), b = p.clone().add(wallN.clone().multiplyScalar(D * 0.3));
  a.y = b.y = yb;
  const s = 0.024, d = b.clone().sub(a);
  box(Math.abs(d.x) + (Math.abs(d.x) > 0.001 ? 0 : s), 0.012, Math.abs(d.z) + (Math.abs(d.z) > 0.001 ? 0 : s), M.galv(), a.clone().add(b).multiplyScalar(0.5), g);
  const pl = a.clone().add(wallN.clone().multiplyScalar(0.003));
  box(Math.abs(wallN.x) > 0.5 ? 0.006 : 0.05, 0.07, Math.abs(wallN.z) > 0.5 ? 0.006 : 0.05, M.galv(), pl.add(V(0, 0.02, 0)), g);
  if (parent) parent.add(g);
  return g;
}

// розетка на стене вокруг трубы или кабеля: тонкое кольцо цвета стены. wallN — нормаль стены наружу из неё
export function rosette(p, wallN, D, parent, color = 0xdadde1) {
  const m = mat('ros' + color, () => new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
  const g = new THREE.Group();
  const r = mesh(new THREE.TorusGeometry(D * 0.5 + 0.012, 0.009, 8, 32), m, p.clone().add(wallN.clone().multiplyScalar(0.004)), g);
  r.quaternion.setFromUnitVectors(V(0, 0, 1), wallN.clone().normalize());
  r.scale.z = 0.5;
  if (parent) parent.add(g);
  return g;
}

// гофра для кабелей (серая, чуть толще кабеля)
export const conduitMat = () => mat('conduit', () => new THREE.MeshStandardMaterial({ color: 0x6f767e, roughness: 0.62 }));
export function conduit(pts, parent, r = 0.0095, rad = 0.04) {
  return cable(pts, r, parent, conduitMat(), rad);
}

// смотровое стекло на трубе: прозрачная вставка с американками (без пропускания света, чтобы не шумело)
export function sightGlass(p, axis, D, parent) {
  const g = new THREE.Group();
  const X = V(1, 0, 0);
  const glass = mat('sight', () => new THREE.MeshStandardMaterial({ color: 0xbfe4f0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.55 }));
  cyl(D * 0.66, D * 1.6, X, V(0, 0, 0), glass, g, { seg: 28 });
  cyl(D * 0.32, D * 1.62, X, V(0, 0, 0), mat('sightIn', () => new THREE.MeshStandardMaterial({ color: 0x5d8ea3, roughness: 0.3 })), g, { seg: 16 });
  for (const s of [-1, 1]) {
    cyl(D * 0.86, D * 0.42, X, V(s * D * 1.0, 0, 0), M.pvcFit(), g, { seg: 10 });
    cyl(D * 0.64, D * 0.5, X, V(s * D * 1.45, 0, 0), M.pvcFit(), g);
  }
  g.quaternion.setFromRotationMatrix(frame(axis, V(0, 1, 0)));
  g.position.copy(p);
  if (parent) parent.add(g);
  return g;
}
