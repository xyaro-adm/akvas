// Техсхема бассейна Аквасервиса: частный скиммерный бассейн 6×3 м, техпомещение рядом и сауна за его стеной, изометрический разрез.
// Метры, Y вверх, ось X вдоль бассейна (вправо — к техпомещению), Z к зрителю. Настил на уровне y = 0.
// Грунт перед чашей снят (видно наружную стенку, скиммеры и трубы), между чашей и техпомещением открыта траншея
// (трубы противотока и возврата), у техпомещения сняты потолок и две стены, приямок рассечён по переднему срезу.
// Подставка ступенчатая: под чашей неглубоко, глубоко только под техпомещением.
// Схема воды: скиммеры 2 шт. и донный слив → свои линии с кранами → коллектор → насос с префильтром → ввод коагулянта →
// песочный фильтр с 6-позиционным вентилем → датчик температуры, электроды pH и Redox → теплообменник с байпасом
// (подключён противотоком) → обратный клапан → ввод pH → через 0,4 м ввод хлора → кран возврата → траншея → форсунки.
import { THREE, V, rng, mat, M, COL, box, bbox, cyl, rod, mesh, pipe, tee, coupling, cap, ballValve, checkValve, brassValve,
  floorStand, cable, tileTex, noiseTex, mosaicTex, rippleNormal, causticTex, wallBracket, rosette, conduit, sightGlass } from './lib.js';

// ---------- размеры ----------
export const P = { x0: -7.0, x1: -1.0, z0: -3.5, z1: -0.5, floor: -1.5, water: -0.18, wall: 0.25, slab: 0.3 }; // чаша (внутри)
export const S = { x0: -7.55, x1: 4.0, z0: -4.25, z1: 0.6, bot: -2.75, zr: -4.25 }; // zr — задний край за техпомещением (там сауна)   // весь макет
export const R = { x0: 0.6, x1: 3.75, z0: -2.0, z1: 0.35, floor: -2.1, wall: 0.25, slab: 0.25, stub: 0.2 }; // техпомещение (внутри)
const EXC = -1.68; // дно выемки перед чашей
const PX0 = P.x0 - P.wall, PX1 = P.x1 + P.wall, PZ0 = P.z0 - P.wall, PZ1 = P.z1 + P.wall, PB = P.floor - P.slab;
const RX0 = R.x0 - R.wall, RZ0 = R.z0 - R.wall, RB = R.floor - R.slab;
const YL = PB - 0.1;          // низ подставки под чашей (ступенчатый срез)
const YR = -0.95;             // ось возврата вдоль стен техпомещения и в траншее
const YBED = YR - 0.025;      // верх песка в траншее между чашей и техпомещением
const TRB = YBED - 0.03;      // дно траншеи

// диаметры труб
const d63 = 0.063, d50 = 0.05, d32 = 0.032, d25 = 0.025, d110 = 0.11, dn25 = 0.034;
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), NX = V(-1, 0, 0), NY = V(0, -1, 0), NZ = V(0, 0, -1);

// точки для выносок: имя → координата
export const anchors = {};
const A = (k, p) => (anchors[k] = p.clone());

// ---------- материалы поверхностей ----------
function surf() {
  const deckT = tileTex({ nx: 2, ny: 4, base: [216, 208, 193], jitter: 8, grout: '#bdb5a6', gw: 0.01, noise: 6, rnd: rng(2) });
  const copT = tileTex({ nx: 1, ny: 2, base: [234, 230, 222], jitter: 4, grout: '#cfc9bd', gw: 0.006, noise: 4, rnd: rng(4) });
  const floorT = tileTex({ nx: 4, ny: 4, base: [207, 212, 218], jitter: 5, grout: '#b3b9c0', gw: 0.012, noise: 4, rnd: rng(8) });
  const paintT = noiseTex({ base: [238, 239, 241], amt: 5 });
  const concT = noiseTex({ base: [184, 188, 194], amt: 9, dots: 900, dotCol: [90, 95, 105], rnd: rng(13) });
  const extT = formTex();
  const soilT = noiseTex({ base: [208, 189, 156], amt: 12, dots: 2600, dotCol: [120, 95, 60], rnd: rng(19) });
  const excT = noiseTex({ base: [196, 177, 144], amt: 14, dots: 3000, dotCol: [110, 88, 58], rnd: rng(23) });
  const mosT = mosaicTex({ nx: 20, ny: 20 });
  const friezeT = mosaicTex({ nx: 20, ny: 5, h: 256, top: [44, 98, 160], bot: [40, 90, 150], rnd: rng(31) });
  const caus = causticTex({ gain: 1.05 });
  const woodO = boardTex({ base: [176, 146, 116], seed: 51, grain: 0.12 }), woodI = boardTex({ base: [222, 208, 186], seed: 57, grain: 0.08 }); // приглушённое дерево: сауна второстепенна
  const woodC = noiseTex({ base: [200, 176, 146], amt: 8, rnd: rng(59) });
  const sm = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, ...o });
  return {
    deck: sm(deckT, { roughness: 0.8 }), deckS: 1.2,       // плитка 0,6×0,3
    cop: sm(copT, { roughness: 0.6 }), copS: 1.0,
    floor: sm(floorT, { roughness: 0.55 }), floorS: 1.2,   // плитка 0,3
    paint: sm(paintT, { roughness: 0.9 }), paintS: 2,
    conc: sm(concT), concS: 1.5,                            // разрез бетона
    ext: sm(extT), extS: 2.4,                               // наружная стенка чаши: щиты опалубки 1,2×0,6
    soil: sm(soilT, { roughness: 1 }), soilS: 1.6,          // разрез грунта
    exc: sm(excT, { roughness: 1 }), excS: 1.6,
    mosaic: sm(mosT, { roughness: 0.25, emissiveMap: caus, emissive: new THREE.Color(0x9fe9ff), emissiveIntensity: 0.38 }), mosS: 1.0, causS: 1.7,
    frieze: sm(friezeT, { roughness: 0.25 }),
    woodOut: sm(woodO, { roughness: 0.75 }), woodIn: sm(woodI, { roughness: 0.7 }), woodCut: sm(woodC, { roughness: 0.9 }), woodS: 1.92,
    caus,
  };
}

// обшивка из горизонтальных досок: текстура 1,92 м, 16 досок по 0,12 м
function boardTex({ base, seed = 51, grain = 0.18 }) {
  const t = noiseTex({ size: 1024, base, amt: 5, rnd: rng(seed) });
  const g = t.image.getContext('2d'), rnd = rng(seed + 1), h = 64;
  for (let j = 0; j < 16; j++) {
    const d = rnd() - 0.5;
    g.fillStyle = d > 0 ? `rgba(255,236,205,${d * 0.25})` : `rgba(90,55,25,${-d * 0.22})`;
    g.fillRect(0, j * h, 1024, h);
    g.lineWidth = 1.2;
    for (let k = 0; k < 6; k++) {
      g.strokeStyle = `rgba(110,68,30,${grain * (0.4 + rnd() * 0.6)})`;
      const y = j * h + 4 + rnd() * (h - 8), ph = rnd() * 6;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x * 0.012 + ph) * 2.2);
      g.stroke();
    }
    g.fillStyle = 'rgba(70,42,18,0.5)';
    g.fillRect(0, j * h, 1024, 3);
    g.fillRect(rnd() * 1024, j * h, 3, h);
  }
  t.needsUpdate = true;
  return t;
}

// бетон стенки чаши со швами щитов опалубки и следами стяжек: текстура 2,4×2,4 м, щиты 1,2×0,6
function formTex() {
  const t = noiseTex({ size: 1024, base: [170, 175, 181], amt: 12, dots: 2600, dotCol: [80, 85, 95], rnd: rng(17) });
  const g = t.image.getContext('2d');
  g.strokeStyle = 'rgba(128,134,142,0.4)';
  g.lineWidth = 2;
  for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 512, 0); g.lineTo(i * 512, 1024); g.stroke(); }
  for (let j = 0; j <= 4; j++) { g.beginPath(); g.moveTo(0, j * 256); g.lineTo(1024, j * 256); g.stroke(); }
  g.fillStyle = 'rgba(110,116,124,0.6)';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(128 + i * 256, 128 + j * 256, 4, 0, 7); g.fill(); }
  t.needsUpdate = true;
  return t;
}

// UV в мировых координатах: грань с нормалью по Y — (x, z), по X — (z, y), по Z — (x, y); s — размер текстуры, м
function worldUV(geo, s) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u / s, v / s);
  }
  uv.needsUpdate = true;
  return geo;
}
// бокс по границам с материалами граней [+x, -x, +y, -y, +z, -z] и мировыми UV
function block(x0, x1, y0, y1, z0, z1, mats, scales, parent) {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  // у каждой грани свой масштаб: делим на группы
  const s = Array.isArray(scales) ? scales : Array(6).fill(scales);
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let f = 0; f < 6; f++)
    for (let i = f * 4; i < f * 4 + 4; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      let u, v;
      if (ay > 0.5) { u = p.getX(i); v = p.getZ(i); } else if (ax > 0.5) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
      uv.setXY(i, u / s[f], v / s[f]);
    }
  const m = new THREE.Mesh(geo, mats);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
// плоскость: нормаль по оси (±x, ±y, ±z), границы
function plane(axis, at, a0, a1, b0, b1, material, s, parent, uv2) {
  const w = a1 - a0, h = b1 - b0;
  const geo = new THREE.PlaneGeometry(w, h);
  const m = new THREE.Mesh(geo, material);
  const c = [(a0 + a1) / 2, (b0 + b1) / 2];
  if (axis === '+y' || axis === '-y') { m.rotation.x = axis === '+y' ? -Math.PI / 2 : Math.PI / 2; m.position.set(c[0], at, c[1]); }
  if (axis === '+z' || axis === '-z') { m.rotation.y = axis === '+z' ? 0 : Math.PI; m.position.set(c[0], c[1], at); }
  if (axis === '+x' || axis === '-x') { m.rotation.y = axis === '+x' ? Math.PI / 2 : -Math.PI / 2; m.position.set(at, c[1], c[0]); }
  // мировые UV: a — первая координата, b — вторая
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const lx = pos.getX(i), ly = pos.getY(i);
    let A_, B_;
    if (axis === '+y') { A_ = c[0] + lx; B_ = c[1] - ly; }
    else if (axis === '-y') { A_ = c[0] + lx; B_ = c[1] + ly; }
    else if (axis === '+z') { A_ = c[0] + lx; B_ = c[1] + ly; }
    else if (axis === '-z') { A_ = c[0] - lx; B_ = c[1] + ly; }
    else if (axis === '+x') { A_ = c[0] - lx; B_ = c[1] + ly; }
    else { A_ = c[0] + lx; B_ = c[1] + ly; }
    uv.setXY(i, A_ / s, B_ / s);
  }
  if (uv2) {
    // второй набор: для каустики свой масштаб
    const u2 = new Float32Array(uv.count * 2);
    for (let i = 0; i < uv.count; i++) { u2[i * 2] = uv.getX(i) * s / uv2; u2[i * 2 + 1] = uv.getY(i) * s / uv2; }
    geo.setAttribute('uv1', new THREE.BufferAttribute(u2, 2));
  }
  m.receiveShadow = true;
  m.castShadow = false;
  parent.add(m);
  return m;
}

// ---------- участок: грунт, настил, чаша ----------
function buildSite(root, T) {
  const g = new THREE.Group();
  root.add(g);
  const soil = T.soil, deck = T.deck, ext = T.ext, conc = T.conc;
  const SO = [soil, soil, deck, soil, soil, soil];
  const sc = [T.soilS, T.soilS, T.deckS, T.soilS, T.soilS, T.soilS];
  // грунт с настилом сверху. Под чашей подставка до YL, под техпомещением до S.bot
  const EX = [soil, soil, T.exc, soil, soil, soil], es = [T.soilS, T.soilS, T.excS, T.soilS, T.soilS, T.soilS];
  block(S.x0, PX0, YL, 0, S.z0, S.z1, SO, sc, g);                    // слева от чаши
  block(PX0, PX1, YL, 0, S.z0, PZ0, SO, sc, g);                      // за чашей
  block(PX1, RX0, YL, 0, S.z0, PZ0, SO, sc, g);                      // за траншеей
  block(PX1, RX0, YL, TRB, PZ0, PZ1, EX, es, g);                     // под траншеей между чашей и техпомещением
  block(RX0, S.x1, S.bot, 0, S.zr, RZ0, SO, sc, g);                  // за техпомещением
  block(PX0, RX0, YL, EXC, PZ1, S.z1, EX, es, g);                    // под выемкой
  block(PX0, PX1, YL, PB, PZ0, PZ1, [soil, soil, soil, soil, soil, soil], T.soilS, g);  // под чашей
  // чаша: плита и стенки
  const W = [ext, ext, conc, conc, ext, ext], ws = T.extS;
  block(PX0, PX1, PB, P.floor, PZ0, PZ1, [conc, conc, conc, conc, ext, conc], ws, g);
  block(PX0, PX1, PB, -0.05, P.z1, PZ1, W, ws, g);           // передняя
  block(PX0, PX1, P.floor, -0.05, PZ0, P.z0, W, ws, g);      // задняя
  block(PX0, P.x0, P.floor, -0.05, P.z0, P.z1, W, ws, g);    // левая
  block(P.x1, PX1, P.floor, -0.05, P.z0, P.z1, W, ws, g);    // правая
  // отделка чаши: мозаика ниже воды (с каустикой), фриз у воды
  const e = 0.002, fz = -0.32;
  const mos = T.mosaic;
  plane('+y', P.floor + e, P.x0, P.x1, P.z0, P.z1, mos, T.mosS, g, T.causS);
  plane('+z', P.z0 + e, P.x0, P.x1, P.floor, fz, mos, T.mosS, g, T.causS);
  plane('-z', P.z1 - e, P.x0, P.x1, P.floor, fz, mos, T.mosS, g, T.causS);
  plane('+x', P.x0 + e, P.z0, P.z1, P.floor, fz, mos, T.mosS, g, T.causS);
  plane('-x', P.x1 - e, P.z0, P.z1, P.floor, fz, mos, T.mosS, g, T.causS);
  const fr = T.frieze;
  plane('+z', P.z0 + e, P.x0, P.x1, fz, -0.05, fr, 1, g);
  plane('-z', P.z1 - e, P.x0, P.x1, fz, -0.05, fr, 1, g);
  plane('+x', P.x0 + e, P.z0, P.z1, fz, -0.05, fr, 1, g);
  plane('-x', P.x1 - e, P.z0, P.z1, fz, -0.05, fr, 1, g);
  // бортовой камень с напуском в чашу
  const cp = T.cop, o = 0.03, cw = 0.35, ct = 0.062;
  const CP = [cp, cp, cp, cp, cp, cp];
  block(P.x0 - cw, P.x1 + cw, -0.05, ct - 0.05, -0.53, 0.0, CP, T.copS, g);             // передний: шире, в нём крышки скиммеров
  block(P.x0 - cw, P.x1 + cw, -0.05, ct - 0.05, P.z0 - cw, P.z0 + o, CP, T.copS, g);    // задний
  block(P.x0 - cw, P.x0 + o, -0.05, ct - 0.05, P.z0 + o, P.z1 - o, CP, T.copS, g);      // левый
  block(P.x1 - o, P.x1 + cw, -0.05, ct - 0.05, P.z0 + o, P.z1 - o, CP, T.copS, g);      // правый
  return g;
}

// ---------- вода ----------
function buildWater(root, T) {
  const nrm = rippleNormal({ amp: 0.55 });
  nrm.repeat.set(2.2, 1.1);
  const water = new THREE.MeshPhysicalMaterial({
    color: 0xe6fbff, roughness: 0.03, metalness: 0, transmission: 1, thickness: 0.3, ior: 1.333,
    attenuationColor: new THREE.Color(0x46bcd8), attenuationDistance: 0.42,
    normalMap: nrm, normalScale: new THREE.Vector2(0.35, 0.35), specularIntensity: 1, envMapIntensity: 1.1,
  });
  const geo = new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0);
  const m = new THREE.Mesh(geo, water);
  m.rotation.x = -Math.PI / 2;
  m.position.set((P.x0 + P.x1) / 2, P.water, (P.z0 + P.z1) / 2);
  m.receiveShadow = true;
  root.add(m);
  return m;
}

// ---------- закладные чаши ----------
// скиммер: горловина в стенке, стакан с корзиной за стенкой, крышка в бортике; выход снизу
function skimmer(root, x, { topup = false } = {}) {
  const g = new THREE.Group();
  root.add(g);
  const wh = M.white(), dark = mat('mouth', () => new THREE.MeshStandardMaterial({ color: 0x24313a, roughness: 0.8 }));
  // горловина: от внутренней грани до стакана
  bbox(x - 0.16, x + 0.16, -0.31, -0.06, P.z1 - 0.005, -0.2, wh, g, 0.01);
  bbox(x - 0.12, x + 0.12, -0.27, -0.1, P.z1 - 0.008, P.z1 + 0.02, dark, g);   // окно (заслонка)
  bbox(x - 0.175, x + 0.175, -0.33, -0.04, P.z1 - 0.012, P.z1 - 0.004, wh, g, 0.006); // рамка
  // стакан
  const zc = -0.13;
  cyl(0.135, 0.5, Y, V(x, -0.3, zc), wh, g, { seg: 40 });
  cyl(0.142, 0.03, Y, V(x, -0.08, zc), wh, g, { seg: 40 });
  cyl(0.142, 0.03, Y, V(x, -0.52, zc), wh, g, { seg: 40 });
  // выход снизу и патрубок
  cyl(0.034, 0.08, Y, V(x, -0.59, zc), wh, g);
  // крышка в бортике
  bbox(x - 0.155, x + 0.155, 0.011, 0.016, zc - 0.155, zc + 0.155, wh, g, 0.004);
  cyl(0.118, 0.012, Y, V(x, 0.018, zc), mat('lid', () => new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.5 })), g, { seg: 40 });
  if (topup) cyl(0.022, 0.07, Z, V(x + 0.07, -0.36, zc + 0.155), wh, g); // штуцер автодолива
  return { out: V(x, -0.63, zc), top: V(x, 0.02, zc), topup: V(x + 0.07, -0.36, zc + 0.19), body: V(x, -0.3, zc + 0.14) };
}
// форсунка возврата на задней стенке
function inlet(root, x, y) {
  const g = new THREE.Group();
  root.add(g);
  const fl = cyl(0.055, 0.016, Z, V(x, y, P.z0 + 0.008), M.white(), g, { seg: 32 });
  const eye = mesh(new THREE.SphereGeometry(0.03, 20, 14), M.steel(), V(x, y, P.z0 + 0.02), g);
  mesh(new THREE.SphereGeometry(0.009, 10, 8), M.black(), V(x, y, P.z0 + 0.048), g);
  return g;
}
// донный слив: решётка на дне
function mainDrain(root, x, z) {
  const g = new THREE.Group();
  root.add(g);
  bbox(x - 0.13, x + 0.13, P.floor, P.floor + 0.012, z - 0.13, z + 0.13, M.white(), g, 0.004);
  for (let i = -4; i <= 4; i++) bbox(x - 0.1, x + 0.1, P.floor + 0.012, P.floor + 0.016, z + i * 0.022 - 0.006, z + i * 0.022 + 0.006, mat('grate', () => new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.4 })), g);
  return g;
}
// лестница из нержавейки на задней стенке
function ladder(root, x) {
  const g = new THREE.Group();
  root.add(g);
  const st = M.steel(), r = 0.021, w = 0.5;
  for (const s of [-1, 1]) {
    const xx = x + (s * w) / 2;
    const pts = [V(xx, 0.012, P.z0 - 0.2), V(xx, 0.75, P.z0 - 0.2), V(xx, 0.75, P.z0 + 0.12), V(xx, -1.0, P.z0 + 0.12), V(xx, -1.0, P.z0 + 0.03)];
    tubeBend(pts, r, st, g, 0.12);
    cyl(0.035, 0.01, Y, V(xx, 0.017, P.z0 - 0.2), st, g);
  }
  for (const y of [-0.42, -0.68, -0.94]) bbox(x - w / 2, x + w / 2, y - 0.015, y + 0.012, P.z0 + 0.05, P.z0 + 0.2, st, g, 0.006);
  return g;
}
function tubeBend(pts, r, material, parent, rad) {
  const path = new THREE.CurvePath();
  let cur = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (i < pts.length - 1) {
      const c = pts[i + 1], d1 = b.clone().sub(a), d2 = c.clone().sub(b);
      const k = Math.min(rad, d1.length() / 2, d2.length() / 2);
      const p1 = b.clone().sub(d1.normalize().multiplyScalar(k)), p2 = b.clone().add(d2.normalize().multiplyScalar(k));
      path.add(new THREE.LineCurve3(cur, p1));
      path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2));
      cur = p2;
    } else path.add(new THREE.LineCurve3(cur, b));
  }
  return mesh(new THREE.TubeGeometry(path, 120, r, 14, false), material, null, parent);
}

// ---------- техпомещение ----------
// приямок у передней стены: доходит до переднего среза, там рассечён (видно насос и поплавок сбоку); стенка над ним срезана
function buildRoom(root, T) {
  const g = new THREE.Group();
  root.add(g);
  const pa = T.paint, cc = T.conc, fl = T.floor, so = T.soil;
  const pit = { x0: 3.05, x1: 3.6, z0: 0.05, z1: S.z1, zi1: R.z1, b: R.floor - 0.5 }, pw = 0.06;
  // левая стена (к траншее): внутри покраска, снаружи бетон, торцы — разрез
  block(RX0, R.x0, RB, 0, RZ0, S.z1, [pa, T.ext, cc, cc, cc, cc], [T.paintS, T.extS, T.concS, T.concS, T.concS, T.concS], g);
  // задняя стена
  block(R.x0, S.x1, RB, 0, RZ0, R.z0, [cc, cc, cc, cc, pa, cc], [T.concS, T.concS, T.concS, T.concS, T.paintS, T.concS], g);
  // передняя и правая стены срезаны у пола; над приямком передняя стена срезана до пола
  const sy = R.floor + R.stub, FW = [cc, cc, cc, cc, cc, pa], fws = [T.concS, T.concS, T.concS, T.concS, T.concS, T.paintS];
  block(R.x0, pit.x0 - pw, RB, sy, R.z1, S.z1, FW, fws, g);
  block(pit.x1 + pw, S.x1, RB, sy, R.z1, S.z1, FW, fws, g);
  block(R.x1, S.x1, RB, sy, R.z0, R.z1, [cc, pa, cc, cc, cc, cc], [T.concS, T.paintS, T.concS, T.concS, T.concS, T.concS], g);
  // пол с вырезом под приямок
  const FL = [cc, cc, fl, cc, cc, cc], fs = [T.concS, T.concS, T.floorS, T.concS, T.concS, T.concS];
  const zp = pit.z0 - pw;
  block(R.x0, R.x1, RB, R.floor, R.z0, zp, FL, fs, g);
  block(R.x0, pit.x0 - pw, RB, R.floor, zp, R.z1, FL, fs, g);
  block(pit.x1 + pw, R.x1, RB, R.floor, zp, R.z1, FL, fs, g);
  // стенки и дно приямка (бетон)
  const PC = [cc, cc, cc, cc, cc, cc];
  block(pit.x0 - pw, pit.x1 + pw, pit.b - pw, R.floor, zp, pit.z0, PC, T.concS, g);
  block(pit.x0 - pw, pit.x0, pit.b - pw, R.floor, pit.z0, pit.z1, PC, T.concS, g);
  block(pit.x1, pit.x1 + pw, pit.b - pw, R.floor, pit.z0, pit.z1, PC, T.concS, g);
  block(pit.x0, pit.x1, pit.b - pw, pit.b, pit.z0, pit.z1, PC, T.concS, g);
  // грунт под полом, с вырезом под приямок
  const SOI = [so, so, so, so, so, so];
  block(RX0, S.x1, S.bot, RB, RZ0, zp, SOI, T.soilS, g);
  block(RX0, pit.x0 - pw, S.bot, RB, zp, S.z1, SOI, T.soilS, g);
  block(pit.x1 + pw, S.x1, S.bot, RB, zp, S.z1, SOI, T.soilS, g);
  block(pit.x0 - pw, pit.x1 + pw, S.bot, pit.b - pw, zp, S.z1, SOI, T.soilS, g);
  return pit;
}

// ---------- оборудование ----------
// насос с префильтром. Локально: ось двигателя +x, вход в префильтр с −x, выход вверх из улитки.
// rot — поворот вокруг Y (π/2: двигатель к −z), s — масштаб корпуса, mL — длина двигателя, rp — радиус патрубков
function pump(root, x, z, plinthTop, { rot = 0, s = 1, mL = 0.3, rp = 0.04, boxAt = 0.45 } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  root.add(g);
  const body = mat('pumpBody', () => new THREE.MeshStandardMaterial({ color: 0x2f343b, roughness: 0.45, metalness: 0.1 }));
  const lid = mat('pumpLid', () => new THREE.MeshStandardMaterial({ color: 0x9fb4c2, roughness: 0.12, metalness: 0.15 }));
  const y0 = plinthTop, cy = y0 + 0.2 * s;
  cyl(0.105 * s, 0.27 * s, Y, V(0, y0 + 0.165 * s, 0), body, g, { seg: 40 });
  cyl(0.112 * s, 0.035 * s, Y, V(0, y0 + 0.31 * s, 0), body, g, { seg: 40 });
  cyl(0.094 * s, 0.02 * s, Y, V(0, y0 + 0.335 * s, 0), lid, g, { seg: 40 });
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; box(0.03 * s, 0.03 * s, 0.02 * s, body, V(Math.cos(a) * 0.11 * s, y0 + 0.33 * s, Math.sin(a) * 0.11 * s), g, 0.006); }
  cyl(rp, 0.07 * s, X, V(-0.13 * s, cy, 0), body, g);
  cyl(0.125 * s, 0.11 * s, X, V(0.17 * s, cy - 0.01 * s, 0), body, g, { seg: 40 });
  cyl(rp * 0.9, 0.12 * s, Y, V(0.17 * s, cy + 0.15 * s, 0), body, g);
  const motor = mat('motor', () => new THREE.MeshStandardMaterial({ color: 0x3b4149, roughness: 0.35, metalness: 0.3 }));
  const m0 = 0.23 * s, mc = m0 + mL / 2;
  cyl(0.097 * s, mL, X, V(mc, cy - 0.01 * s, 0), motor, g, { seg: 40 });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; box(mL * 0.9, 0.012 * s, 0.012 * s, motor, V(mc, cy - 0.01 * s + Math.sin(a) * 0.098 * s, Math.cos(a) * 0.098 * s), g); }
  const fanX = m0 + mL + 0.03 * s;
  cyl(0.088 * s, 0.06 * s, X, V(fanX, cy - 0.01 * s, 0), body, g, { seg: 40 });
  const tx = m0 + mL * boxAt;
  box(0.11 * s, 0.06 * s, 0.09 * s, body, V(tx, cy + 0.11 * s, 0), g, 0.01);
  box(m0 + mL, 0.04 * s, 0.2 * s, body, V((m0 + mL) / 2, y0 + 0.02 * s, 0), g, 0.008);
  g.updateMatrixWorld(true);
  const W = (p) => g.localToWorld(p);
  return { in: W(V(-0.165 * s, cy, 0)), out: W(V(0.17 * s, cy + 0.21 * s, 0)), term: W(V(tx, cy + 0.14 * s, 0)), end: fanX + 0.03 * s, cy, g };
}

// песочный фильтр с верхним 6-позиционным вентилем: порты «от насоса» (−x), «в бассейн» (−z), «канализация» (+x)
function sandFilter(root, x, z, floorY) {
  const g = new THREE.Group();
  root.add(g);
  const r = 0.3, h = 0.86;
  const blue = mat('filter', () => new THREE.MeshPhysicalMaterial({ color: 0x5b626b, roughness: 0.3, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.18 }));   // графит: синим в техпомещении остаётся только щит
  const prof = [];
  prof.push(new THREE.Vector2(0.001, 0));
  prof.push(new THREE.Vector2(r * 0.86, 0));
  prof.push(new THREE.Vector2(r * 0.97, 0.03));
  prof.push(new THREE.Vector2(r, 0.09));
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; prof.push(new THREE.Vector2(r - 0.09 + Math.cos(a) * 0.09, h - 0.2 + Math.sin(a) * 0.09)); }
  prof.push(new THREE.Vector2(r - 0.1, h - 0.1));
  for (let i = 1; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; prof.push(new THREE.Vector2((r - 0.1) * Math.cos(a) * 0.9 + 0.11 * (1 - Math.cos(a)), h - 0.1 + Math.sin(a) * 0.08)); }
  prof.push(new THREE.Vector2(0.12, h - 0.02));
  prof.push(new THREE.Vector2(0.001, h - 0.02));
  const bodyY = floorY + 0.1;
  mesh(new THREE.LatheGeometry(prof, 56), blue, V(x, bodyY, z), g);
  const base = mat('fbase', () => new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.6 }));
  cyl(r * 0.92, 0.1, Y, V(x, floorY + 0.05, z), base, g, { seg: 48, r2: r * 0.8 });
  for (let k = 0; k < 6; k++) cyl(r * 0.925, 0.008, Y, V(x, floorY + 0.015 + k * 0.014, z), base, g, { seg: 48 });
  cyl(0.025, 0.04, X, V(x + r * 0.92, floorY + 0.14, z), base, g);
  const vb = mat('mpv', () => new THREE.MeshStandardMaterial({ color: 0x3a4049, roughness: 0.4 }));
  const vy = bodyY + h + 0.05;
  cyl(0.13, 0.06, Y, V(x, bodyY + h - 0.01, z), vb, g, { seg: 40 });
  cyl(0.115, 0.11, Y, V(x, vy, z), vb, g, { seg: 40 });
  cyl(0.1, 0.05, Y, V(x, vy + 0.08, z), M.white(), g, { seg: 40 });
  cyl(0.02, 0.06, Y, V(x, vy + 0.13, z), vb, g);
  box(0.26, 0.03, 0.06, M.handle(), V(x + 0.02, vy + 0.165, z), g, 0.012);
  cyl(0.008, 0.05, V(0.5, 1, 0.5).normalize(), V(x + 0.07, vy + 0.1, z + 0.07), M.brass(), g);
  cyl(0.03, 0.018, V(0.45, 0.4, 0.8).normalize(), V(x + 0.09, vy + 0.135, z + 0.1), M.steel(), g, { seg: 28 });
  cyl(0.026, 0.004, V(0.45, 0.4, 0.8).normalize(), V(x + 0.0942, vy + 0.1388, z + 0.1075), M.white(), g, { seg: 28 });
  const port = (dir) => cyl(0.034, 0.08, dir, V(x, vy, z).add(dir.clone().multiplyScalar(0.14)), vb, g);
  port(NX); port(NZ); port(X);
  return { inP: V(x - 0.18, vy, z), retP: V(x, vy, z - 0.18), wasteP: V(x + 0.18, vy, z), top: V(x, vy + 0.17, z), vy };
}

// кожухотрубный теплообменник на кронштейнах: вода бассейна снизу у торцов (pL, pR), котловой контур сверху (hL, hR)
function heatExchanger(root, x0, x1, y, z, wallZ) {
  const g = new THREE.Group();
  root.add(g);
  const r = 0.065;
  cyl(r, x1 - x0, X, V((x0 + x1) / 2, y, z), M.steel(), g, { seg: 40 });
  for (const xe of [x0, x1]) {
    cyl(r + 0.008, 0.03, X, V(xe + (xe === x0 ? 0.015 : -0.015), y, z), M.steel(), g, { seg: 40 });
    const dome = mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.steel(), V(xe, y, z), g);
    dome.rotation.z = xe === x0 ? Math.PI / 2 : -Math.PI / 2;
    dome.scale.set(1, 0.5, 1);
  }
  for (const xb of [x0 + 0.12, x1 - 0.12]) {
    const ring = mesh(new THREE.TorusGeometry(r + 0.006, 0.006, 8, 32), M.galv(), V(xb, y, z), g);
    ring.rotation.y = Math.PI / 2;
    bbox(xb - 0.01, xb + 0.01, y - 0.012, y + 0.012, wallZ, z - r, M.galv(), g);
  }
  const pL = V(x0 + 0.08, y - r, z), pR = V(x1 - 0.08, y - r, z);
  cyl(0.031, 0.05, Y, pL.clone().add(V(0, -0.02, 0)), M.steel(), g);
  cyl(0.031, 0.05, Y, pR.clone().add(V(0, -0.02, 0)), M.steel(), g);
  const hL = V(x0 + 0.1, y + r, z), hR = V(x1 - 0.1, y + r, z);
  cyl(0.02, 0.05, Y, hL.clone().add(V(0, 0.02, 0)), M.steel(), g);
  cyl(0.02, 0.05, Y, hR.clone().add(V(0, 0.02, 0)), M.steel(), g);
  return { pL: pL.add(V(0, -0.045, 0)), pR: pR.add(V(0, -0.045, 0)), hL: hL.add(V(0, 0.045, 0)), hR: hR.add(V(0, 0.045, 0)) };
}

// циркуляционный насос котлового контура (на вертикальной трубе), клеммная коробка смотрит к зрителю
function circPump(root, p) {
  const g = new THREE.Group();
  root.add(g);
  cyl(0.032, 0.13, Y, p, M.graphite(), g, { seg: 24 });
  cyl(0.05, 0.1, Z, p.clone().add(V(0, 0, 0.05)), mat('circ', () => new THREE.MeshStandardMaterial({ color: 0x5b636d, roughness: 0.35, metalness: 0.4 })), g, { seg: 32 });
  box(0.07, 0.06, 0.05, M.graphite(), p.clone().add(V(0, 0.05, 0.05)), g, 0.008);
  return { term: p.clone().add(V(0, 0.08, 0.05)) };
}

// держатель электрода (хомут-врезка) с электродом сверху на горизонтальной трубе. Электрод непрозрачный
function probe(root, p, D, kind) {
  const g = new THREE.Group();
  root.add(g);
  const r = D / 2;
  const band = mesh(new THREE.TorusGeometry(r + 0.004, 0.008, 8, 28), M.pvcFit(), p, g);
  band.rotation.y = Math.PI / 2;
  bbox(p.x - 0.03, p.x + 0.03, p.y + r - 0.005, p.y + r + 0.02, p.z - 0.032, p.z + 0.032, M.pvcFit(), g, 0.006);
  if (kind === 'temp') {
    cyl(0.009, 0.05, Y, p.clone().add(V(0, r + 0.045, 0)), M.steel(), g);
    cyl(0.013, 0.02, Y, p.clone().add(V(0, r + 0.08, 0)), M.black(), g);
    return { top: p.clone().add(V(0, r + 0.09, 0)) };
  }
  cyl(0.016, 0.04, Y, p.clone().add(V(0, r + 0.04, 0)), M.pvcFit(), g);
  cyl(0.0068, 0.1, Y, p.clone().add(V(0, r + 0.1, 0)), mat('elec', () => new THREE.MeshStandardMaterial({ color: 0xdfe6ea, roughness: 0.3 })), g);
  cyl(0.0105, 0.035, Y, p.clone().add(V(0, r + 0.165, 0)), kind === 'ph' ? mat('capPh', () => new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.4 })) : mat('capRx', () => new THREE.MeshStandardMaterial({ color: 0x7a5a2a, roughness: 0.4 })), g);
  return { top: p.clone().add(V(0, r + 0.185, 0)) };
}

// клапан впрыска на трубе: dir — куда он смотрит от трубы (вниз, вверх, к стене)
function injector(root, p, D, dir = Y) {
  const g = new THREE.Group();
  root.add(g);
  const r = D / 2;
  const band = mesh(new THREE.TorusGeometry(r + 0.004, 0.007, 8, 28), M.pvcFit(), p, g);
  band.rotation.y = Math.PI / 2;
  const at = (k) => p.clone().add(dir.clone().multiplyScalar(k));
  cyl(0.02, 0.026, dir, at(r + 0.006), M.pvcFit(), g, { seg: 16 });
  cyl(0.012, 0.045, dir, at(r + 0.04), mat('inj', () => new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.4 })), g);
  cyl(0.008, 0.02, dir, at(r + 0.072), M.black(), g);
  return { tip: at(r + 0.082) };
}

// перистальтический дозирующий насос на задней стене: всас снизу слева, напор сверху справа, питание снизу
function dosingPump(root, x, y, wallZ, accent) {
  const g = new THREE.Group();
  root.add(g);
  bbox(x - 0.075, x + 0.075, y - 0.1, y + 0.1, wallZ, wallZ + 0.1, M.white(), g, 0.012);
  cyl(0.045, 0.02, Z, V(x, y + 0.025, wallZ + 0.11), mat('dhead', () => new THREE.MeshStandardMaterial({ color: 0xdfe3e7, roughness: 0.3 })), g, { seg: 32 });
  cyl(0.042, 0.012, Z, V(x, y + 0.025, wallZ + 0.124), mat('dcover', () => new THREE.MeshStandardMaterial({ color: 0xc9d6de, roughness: 0.12, metalness: 0.1 })), g, { seg: 32 });
  cyl(0.013, 0.02, Z, V(x, y + 0.025, wallZ + 0.135), accent, g, { seg: 16 });
  bbox(x - 0.05, x + 0.05, y - 0.075, y - 0.04, wallZ + 0.1, wallZ + 0.104, mat('dpanel', () => new THREE.MeshStandardMaterial({ color: 0x2b3340, roughness: 0.4 })), g);
  bbox(x - 0.075, x + 0.075, y + 0.085, y + 0.1, wallZ + 0.1, wallZ + 0.102, accent, g);
  cyl(0.006, 0.02, Y, V(x - 0.035, y - 0.11, wallZ + 0.06), M.pvcFit(), g, { seg: 10 });
  cyl(0.006, 0.02, Y, V(x + 0.035, y + 0.11, wallZ + 0.06), M.pvcFit(), g, { seg: 10 });
  return { suck: V(x - 0.035, y - 0.12, wallZ + 0.06), push: V(x + 0.035, y + 0.12, wallZ + 0.06), term: V(x, y - 0.1, wallZ + 0.03) };
}

// канистра с реагентом на поддоне: крышка с заборной трубкой и датчиком уровня (кабель к щиту — «канистра пустая»)
function canister(root, x, z, floorY, capMat) {
  const g = new THREE.Group();
  root.add(g);
  const hdpe = mat('hdpe', () => new THREE.MeshStandardMaterial({ color: 0xeceeea, roughness: 0.62 }));
  const w = 0.2, d = 0.22, h = 0.3;
  bbox(x - w / 2, x + w / 2, floorY, floorY + h, z - d / 2, z + d / 2, hdpe, g, 0.025);
  bbox(x - 0.07, x + 0.0, floorY + h - 0.01, floorY + h + 0.03, z - 0.02, z + 0.02, hdpe, g, 0.012);
  cyl(0.032, 0.035, Y, V(x + 0.05, floorY + h + 0.017, z - 0.03), capMat, g, { seg: 24 });
  cyl(0.011, 0.04, Y, V(x + 0.05, floorY + h + 0.055, z - 0.03), M.black(), g, { seg: 14 });   // головка датчика уровня
  return { cap: V(x + 0.035, floorY + h + 0.035, z - 0.05), lvl: V(x + 0.05, floorY + h + 0.075, z - 0.03) };
}

// поддон под канистры: тёмный пластик с бортиком
function tray(root, x0, x1, z0, z1, floorY) {
  const m = mat('tray', () => new THREE.MeshStandardMaterial({ color: 0x3d444d, roughness: 0.55 }));
  const h = 0.07, t = 0.012;
  bbox(x0, x1, floorY, floorY + 0.012, z0, z1, m, root, 0.004);
  bbox(x0, x1, floorY, floorY + h, z0, z0 + t, m, root, 0.004);
  bbox(x0, x1, floorY, floorY + h, z1 - t, z1, m, root, 0.004);
  bbox(x0, x0 + t, floorY, floorY + h, z0, z1, m, root, 0.004);
  bbox(x1 - t, x1, floorY, floorY + h, z0, z1, m, root, 0.004);
  return floorY + 0.012;
}

// дренажный погружной насос
function drainPump(root, x, z, y0) {
  const g = new THREE.Group();
  root.add(g);
  const ss = M.steel();
  cyl(0.085, 0.26, Y, V(x, y0 + 0.16, z), ss, g, { seg: 36 });
  cyl(0.09, 0.03, Y, V(x, y0 + 0.015, z), M.black(), g, { seg: 36 });
  cyl(0.06, 0.03, Y, V(x, y0 + 0.305, z), M.black(), g, { seg: 28 });
  cyl(0.02, 0.06, Y, V(x + 0.03, y0 + 0.34, z), M.black(), g);
  for (let k = 0; k < 6; k++) bbox(x - 0.07 + k * 0.026, x - 0.06 + k * 0.026, y0 + 0.035, y0 + 0.07, z + 0.07, z + 0.09, M.black(), g);
  return { out: V(x + 0.03, y0 + 0.37, z), cab: V(x - 0.03, y0 + 0.32, z) };
}

// поплавок затопления: висит на своём кабеле, кабель закреплён хомутом на напорной трубе
function floatSwitch(root, p, tilt = 1.0) {
  const g = new THREE.Group();
  root.add(g);
  const f = mesh(new THREE.CapsuleGeometry(0.028, 0.06, 6, 16), mat('float', () => new THREE.MeshStandardMaterial({ color: 0xe8e9eb, roughness: 0.4 })), p, g);
  f.rotation.z = tilt;
  const top = p.clone().add(V(-Math.sin(tilt) * 0.055, Math.cos(tilt) * 0.055, 0));
  return { top };
}

// датчик воды на полу: шайба с двумя контактами, кабель уходит в пол
function floorSensor(root, x, z, floorY) {
  const g = new THREE.Group();
  root.add(g);
  cyl(0.042, 0.018, Y, V(x, floorY + 0.009, z), mat('fsens', () => new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.5 })), g, { seg: 32 });
  cyl(0.03, 0.004, Y, V(x, floorY + 0.02, z), mat('fsensTop', () => new THREE.MeshStandardMaterial({ color: COL.navy, roughness: 0.4 })), g, { seg: 28 });
  for (const dx of [-0.022, 0.022]) cyl(0.004, 0.01, Y, V(x + dx, floorY + 0.004, z + 0.034), M.steel(), g, { seg: 8 });
  return { cab: V(x, floorY + 0.01, z - 0.042), top: V(x, floorY + 0.022, z) };
}

// канализационная воронка с разрывом струи
function sewerFunnel(root, x, z, floorY) {
  const g = new THREE.Group();
  root.add(g);
  const sew = mat('sewer', () => new THREE.MeshStandardMaterial({ color: 0x8e959d, roughness: 0.5 }));
  cyl(d110 / 2, 0.36, Y, V(x, floorY + 0.18, z), sew, g, { seg: 32 });
  cyl(d110 / 2 + 0.006, 0.05, Y, V(x, floorY + 0.03, z), sew, g, { seg: 32 });
  const fun = mesh(new THREE.CylinderGeometry(0.12, d110 / 2 + 0.004, 0.13, 40, 1, true), sew, V(x, floorY + 0.425, z), g);
  fun.material = mat('sewerD', () => new THREE.MeshStandardMaterial({ color: 0x8e959d, roughness: 0.5, side: THREE.DoubleSide }));
  const rim = mesh(new THREE.TorusGeometry(0.12, 0.007, 8, 40), sew, V(x, floorY + 0.49, z), g);
  rim.rotation.x = Math.PI / 2;
  mesh(new THREE.CircleGeometry(0.05, 24), M.black(), V(x, floorY + 0.37, z), g).rotation.x = -Math.PI / 2;
  return { top: V(x, floorY + 0.49, z) };
}

// кабель-канал (короб) по границам
function duct(x0, x1, y0, y1, z0, z1, parent) {
  return bbox(x0, x1, y0, y1, z0, z1, mat('trunk', () => new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.5 })), parent, 0.004);
}

// противоток в ближней короткой стенке (x = P.x1): лицевая панель внутри чаши смотрит в −x (с общего вида её закрывает
// стенка), закладной корпус снаружи стенки виден в траншее. Патрубки d75: напор сверху вбок (+x), всас снизу вниз.
function counterflow(root, z) {
  const g = new THREE.Group();
  root.add(g);
  const x = P.x1 - 0.003, wh = M.white();
  const dark = mat('cfDark', () => new THREE.MeshStandardMaterial({ color: 0x24313a, roughness: 0.7 }));
  bbox(x - 0.016, x, -0.88, -0.34, z - 0.17, z + 0.17, wh, g, 0.014);
  cyl(0.066, 0.022, NX, V(x - 0.026, -0.49, z), M.steel(), g, { seg: 40 });
  cyl(0.047, 0.012, NX, V(x - 0.04, -0.49, z), dark, g, { seg: 32 });
  bbox(x - 0.02, x - 0.014, -0.84, -0.64, z - 0.12, z + 0.12, dark, g, 0.006);
  // закладной корпус снаружи
  const xo = PX1, t = 0.09;
  bbox(xo - 0.01, xo + t, -0.86, -0.4, z - 0.16, z + 0.16, wh, g, 0.02);
  bbox(xo + t - 0.004, xo + t + 0.006, -0.82, -0.44, z - 0.12, z + 0.12, mat('cfLabel', () => new THREE.MeshStandardMaterial({ color: 0xe3e6ea, roughness: 0.5 })), g, 0.004);
  const pP = V(xo + t + 0.03, -0.5, z), pS = V(xo + t / 2, -0.9, z);
  cyl(0.046, 0.06, X, V(xo + t + 0.02, -0.5, z), wh, g, { seg: 28 });
  cyl(0.046, 0.06, Y, V(xo + t / 2, -0.875, z), wh, g, { seg: 28 });
  return { plate: V(x - 0.02, -0.6, z), body: V(xo + t, -0.6, z + 0.12), jet: V(x - 0.03, -0.49, z), pPress: pP, pSuck: pS };
}
// пена от струи противотока на воде у форсунки: пятно светлее воды, мягко сходит на нет
function jetFoam(root, x1, z) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), rnd = rng(91);
  for (let i = 0; i < 2600; i++) {
    const u = Math.pow(rnd(), 0.75), v = (rnd() - 0.5) * (0.35 + 0.65 * u);
    const px = 512 - u * 512, py = 128 + v * 240, r = 1 + rnd() * 3.5 * (1 - u * 0.6);
    const a = 0.22 * (1 - u) * (1 - Math.abs(v) * 1.6);
    if (a <= 0) continue;
    g.fillStyle = `rgba(255,255,255,${a})`;
    g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.75), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.9 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x1 - 0.65, P.water + 0.004, z);
  m.renderOrder = 2;
  root.add(m);
  return V(x1 - 0.35, P.water + 0.01, z);
}
// аварийный перелив: решётка в стенке чуть выше уровня воды, снаружи труба d50 вниз в дренажный колодец
function overflowInlet(root, z) {
  const g = new THREE.Group();
  root.add(g);
  bbox(P.x1 - 0.012, P.x1 - 0.002, -0.16, -0.06, z - 0.07, z + 0.07, M.white(), g, 0.006);
  return g;
}
// пьезокнопка противотока в бортике
function piezo(root, x, z) {
  const g = new THREE.Group();
  root.add(g);
  const y = 0.012;
  cyl(0.046, 0.008, Y, V(x, y + 0.004, z), M.steel(), g, { seg: 36 });
  cyl(0.03, 0.01, Y, V(x, y + 0.01, z), mat('piezo', () => new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.3 })), g, { seg: 32 });
  cyl(0.011, 0.004, Y, V(x, y + 0.016, z), mat('piezoDot', () => new THREE.MeshStandardMaterial({ color: COL.navy, roughness: 0.4 })), g, { seg: 20 });
  return V(x, y + 0.016, z);
}
// сауна за стеной техпомещения (на уровне участка): сняты крыша и передняя стенка, видны полки и электрокаменка,
// пульт снаружи на правой стенке, от него кабель в землю к щиту
function sauna(root, T, x0, x1, z0, z1) {
  const g = new THREE.Group();
  root.add(g);
  const H = 1.95, t = 0.1, y0 = 0.06;
  const wo = T.woodOut, wi = T.woodIn, wc = T.woodCut, s = T.woodS;
  bbox(x0 - 0.04, x1 + 0.04, 0, y0, z0 - 0.04, z1 + 0.04, mat('plinthC', () => new THREE.MeshStandardMaterial({ color: 0xa9adb3, roughness: 0.9 })), g, 0.01);
  block(x0 + t, x1 - t, y0, y0 + 0.04, z0 + t, z1 - t, [wc, wc, wi, wi, wc, wc], s, g);                 // пол
  block(x0, x1, y0, H, z0, z0 + t, [wc, wc, wc, wo, wi, wo], s, g);                                     // задняя
  block(x0, x0 + t, y0, H, z0 + t, z1, [wi, wo, wc, wo, wc, wo], s, g);                                 // левая
  block(x1 - t, x1, y0, H, z0 + t, z1, [wo, wi, wc, wo, wc, wo], s, g);                                 // правая
  block(x0 + t, x1 - t, y0, y0 + 0.42, z1 - t, z1, [wc, wc, wc, wo, wo, wi], s, g);                     // передняя, срезана
  const slat = mat('slat', () => new THREE.MeshStandardMaterial({ map: T.woodIn.map, color: 0xf2e8d8, roughness: 0.7 }));
  const zi0 = z0 + t, xa = x0 + t + 0.02, xb = x1 - t - 0.62;
  // полки: верхняя у задней стенки, нижняя ступенью перед ней
  const benches = [[y0 + 0.92, zi0, zi0 + 0.6], [y0 + 0.47, zi0 + 0.6, zi0 + 1.02]];
  for (const [y, za, zb] of benches) {
    for (let zz = za + 0.01; zz + 0.085 <= zb + 0.001; zz += 0.1) bbox(xa, xb, y - 0.03, y, zz, zz + 0.085, slat, g, 0.008);
    for (const xx of [xa + 0.05, (xa + xb) / 2, xb - 0.1]) bbox(xx, xx + 0.05, y0, y - 0.03, zb - 0.07, zb - 0.02, wo, g);
    bbox(xa, xb, y - 0.1, y - 0.03, zb - 0.07, zb - 0.02, wo, g);
  }
  for (let yy = y0 + 1.15; yy < y0 + 1.62; yy += 0.11) bbox(xa, xb, yy, yy + 0.07, zi0, zi0 + 0.025, slat, g, 0.006); // спинка
  // электрокаменка с камнями и ограждением
  const hx = x1 - t - 0.3, hz = (z0 + z1) / 2 + 0.05;
  const st = mat('heater', () => new THREE.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.35, metalness: 0.8 }));
  bbox(hx - 0.19, hx + 0.19, y0 + 0.04, y0 + 0.62, hz - 0.17, hz + 0.17, st, g, 0.015);
  bbox(hx - 0.2, hx + 0.2, y0 + 0.62, y0 + 0.66, hz - 0.18, hz + 0.18, st, g, 0.01);
  bbox(hx - 0.15, hx - 0.05, y0 + 0.12, y0 + 0.16, hz + 0.17, hz + 0.18, mat('hpanel', () => new THREE.MeshStandardMaterial({ color: 0x2b3340, roughness: 0.4 })), g);
  // камни: гладкие окатыши (сплюснутые сферы), без граней
  const rnd = rng(77), greys = [0x7a7e83, 0x8d9196, 0x6c7075, 0x9a9995].map((c, i) => mat('stone' + i, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })));
  const stoneGeo = new THREE.IcosahedronGeometry(1, 2);
  for (let i = 0; i < 40; i++) {
    const r = 0.034 + rnd() * 0.022;
    const m = mesh(stoneGeo, greys[i % 4], V(hx + (rnd() - 0.5) * 0.3, y0 + 0.69 + rnd() * 0.1, hz + (rnd() - 0.5) * 0.26), g);
    m.scale.set(r * (1 + rnd() * 0.3), r * (0.62 + rnd() * 0.2), r * (0.9 + rnd() * 0.3));
    m.rotation.set((rnd() - 0.5) * 0.6, rnd() * 3, (rnd() - 0.5) * 0.6);
    m.castShadow = true;
  }
  for (const zz of [hz - 0.28, hz + 0.28]) {
    for (const yy of [y0 + 0.25, y0 + 0.55]) bbox(hx - 0.26, x1 - t, yy, yy + 0.06, zz - 0.012, zz + 0.012, slat, g, 0.006);
    bbox(hx - 0.26, hx - 0.22, y0 + 0.04, y0 + 0.62, zz - 0.015, zz + 0.015, wo, g);
  }
  for (const yy of [y0 + 0.25, y0 + 0.55]) bbox(hx - 0.27, hx - 0.25, yy, yy + 0.06, hz - 0.28, hz + 0.28, slat, g);
  // ведро с ковшом на нижней полке
  const bx = xa + 0.4, bz = zi0 + 0.8, by = y0 + 0.47;
  cyl(0.11, 0.19, Y, V(bx, by + 0.095, bz), wo, g, { seg: 28, r2: 0.12 });
  for (const yy of [by + 0.04, by + 0.15]) cyl(0.118, 0.016, Y, V(bx, yy, bz), M.steel(), g, { seg: 28 });
  rod(V(bx + 0.02, by + 0.2, bz), V(bx + 0.18, by + 0.32, bz + 0.05), 0.008, wo, g);
  // пульт каменки снаружи на правой стенке, кабель в гофре вниз по стенке в цоколь (дальше к щиту, скрыт)
  const pz = z1 - 0.4, py = 1.4;
  bbox(x1, x1 + 0.05, py - 0.12, py + 0.12, pz - 0.09, pz + 0.09, M.white(), g, 0.01);
  bbox(x1 + 0.05, x1 + 0.053, py - 0.02, py + 0.07, pz - 0.06, pz + 0.06, mat('hpanel'), g);
  conduit([V(x1 + 0.012, py - 0.12, pz), V(x1 + 0.012, y0 - 0.005, pz)], g, 0.008);
  return { heater: V(hx, y0 + 0.5, hz + 0.17), panel: V(x1 + 0.05, py, pz), center: V((x0 + x1) / 2, 1.0, (z0 + z1) / 2) };
}

// фильтр грубой очистки (косой) и электромагнитный клапан на водопроводе
function strainer(root, p, axis) {
  const g = new THREE.Group();
  root.add(g);
  cyl(0.02, 0.07, axis, p, M.brass(), g, { seg: 6 });
  cyl(0.014, 0.05, V(0, -1, 0).add(axis.clone().multiplyScalar(0.7)).normalize(), p.clone().add(V(0, -0.025, 0)).add(axis.clone().multiplyScalar(0.012)), M.brass(), g);
  return g;
}
function solenoid(root, p, axis) {
  const g = new THREE.Group();
  root.add(g);
  box(0.06, 0.04, 0.045, M.brass(), p, g, 0.008);
  cyl(0.018, 0.04, axis, p, M.brass(), g, { seg: 6 });
  // катушка вперёд (+x — к комнате)
  cyl(0.024, 0.05, X, p.clone().add(V(0.05, 0, 0)), M.black(), g, { seg: 24 });
  box(0.03, 0.035, 0.035, M.black(), p.clone().add(V(0.09, 0, 0)), g, 0.005);
  return { term: p.clone().add(V(0.105, 0, 0)) };
}

// ---------- сборка ----------
export async function buildScene({ korpus = '/output/korpus-3d/src/korpus-ip40.js', font = '"Inter Tight"' } = {}) {
  const root = new THREE.Group();
  const T = surf();
  buildSite(root, T);
  const water = buildWater(root, T);
  const pit = buildRoom(root, T);
  const eq = new THREE.Group();
  root.add(eq);
  const sand = mat('sand', () => new THREE.MeshStandardMaterial({ map: noiseTex({ base: [232, 219, 186], amt: 10, dots: 900, dotCol: [170, 140, 90], rnd: rng(41) }), roughness: 1 }));
  const cz = R.z0 + 0.012, cx = R.x0 + 0.012;      // кабели и гофра у задней и левой стены

  // --- чаша: скиммеры (перед), форсунки (зад), донный слив, лестница у дальнего торца, противоток в ближнем торце
  const sk1 = skimmer(eq, -4.6), sk2 = skimmer(eq, -1.95, { topup: true });
  const inl = [-5.6, -4.0, -2.4].map((x) => (inlet(eq, x, -0.5), V(x, -0.5, P.z0)));
  mainDrain(eq, -4.0, -2.0);
  ladder(eq, -6.2);
  const cfz = -2.0;
  const cf = counterflow(eq, cfz);
  const foam = jetFoam(eq, P.x1, cfz);
  const pz_ = piezo(eq, P.x1 + 0.12, -1.3);   // на бортике в 0,7 м от форсунки
  A('cf', cf.body); A('cfJet', foam); A('piezo', pz_);
  A('skimmer', sk1.top); A('skimmer2', sk2.top); A('inlet', inl[0]); A('inlet2', inl[2]); A('inlet3', inl[1]);

  // --- линии всаса в выемке перед чашей. Донный слив выходит из стенки напротив слива (x = −4,0) и идёт ближе всех к стенке,
  // линии скиммеров переходят над ним. У дна выемки три трубы в ряд на песке, в техпомещение через гильзы
  const yS = -1.6, zD = -0.15, zS1 = -0.005, zS2 = 0.14, zH = 0.275;
  const xm = R.x0 + 0.45;           // коллектор вдоль Z
  const xv = R.x0 + 0.22;           // краны на линиях
  bbox(PX0, RX0, EXC, EXC + 0.045, PZ1, 0.36, sand, eq);
  pipe([sk1.out, V(sk1.out.x, yS + 0.2, sk1.out.z), V(sk1.out.x, yS + 0.2, zS1), V(sk1.out.x, yS, zS1), V(xm, yS, zS1)], d50, M.pvc(), eq);
  pipe([sk2.out, V(sk2.out.x, yS + 0.2, sk2.out.z), V(sk2.out.x, yS + 0.2, zS2), V(sk2.out.x, yS, zS2), V(xm, yS, zS2)], d50, M.pvc(), eq);
  pipe([V(-4.0, yS, PZ1 - 0.05), V(-4.0, yS, zD), V(xm - 0.08, yS, zD)], d50, M.pvc(), eq);
  rosette(V(-4.0, yS, PZ1), Z, d50, eq, 0xa9aeb4);
  for (const z of [zD, zS1, zS2]) { rosette(V(R.x0, yS, z), X, d50, eq); rosette(V(RX0, yS, z), NX, d50, eq, 0xa9aeb4); }
  A('drain', V(-4.0, yS + 0.04, PZ1 + 0.03)); A('skimLine', V(-3.0, yS + 0.03, zS1)); A('drainLine', V(-3.2, yS + 0.03, zD));

  // --- техпомещение: краны на линиях, коллектор d63 вдоль левой стены к передней, по передней части пола и назад
  // к насосу фильтрации (двигатель к задней стене, вентилятор в 0,3 м от неё). Середина пола свободна под насос противотока
  const zP1 = -1.12, plTop = yS - 0.2, xP1 = 2.1;
  bbox(xP1 - 0.17, xP1 + 0.17, R.floor, plTop, zP1 - 0.62, zP1 + 0.16, T.floor, eq, 0.012);
  const p1 = pump(eq, xP1, zP1, plTop, { rot: Math.PI / 2 });
  for (const z of [zD, zS1, zS2]) ballValve(V(xv, yS, z), X, d50, eq);
  pipe([V(xm - 0.08, yS, zD), V(xm, yS, zD), V(xm, yS, zH), V(xP1, yS, zH), V(xP1, yS, p1.in.z)], d63, M.pvc(), eq);
  coupling(V(xm - 0.09, yS, zD), X, d63, eq, 0.7);
  tee(V(xm, yS, zS1), Z, NX, d63, eq, d50);
  tee(V(xm, yS, zS2), Z, NX, d63, eq, d50);
  ballValve(V(1.82, yS, zH), X, d63, eq);
  floorStand(V(xm, yS, 0.07), Z, d63, R.floor, eq);
  floorStand(V(1.45, yS, zH), X, d63, R.floor, eq);
  floorStand(V(xP1, yS, -0.2), Z, d63, R.floor, eq);
  A('valves', V(xv, yS + 0.07, zS1)); A('manifold', V(1.5, yS + 0.04, zH)); A('pump', p1.term.clone().add(V(0.02, 0.0, 0.08)));

  // --- насос → ввод коагулянта → песочный фильтр
  const fx = 2.62, zF = p1.out.z;
  const fl = sandFilter(eq, fx, zF, R.floor);
  pipe([p1.out, V(p1.out.x, fl.vy, zF), V(fl.inP.x, fl.vy, zF)], d50, M.pvc(), eq);
  coupling(V(p1.out.x, p1.out.y + 0.04, zF), Y, d50, eq, 1.1);
  const xK = (p1.out.x + fl.inP.x) / 2;
  const ijK = injector(eq, V(xK, fl.vy, zF), d50, NZ);   // сзади трубы, к стене: трубка коагулянта приходит в канале-консоли от стены
  A('filter', V(fx + 0.21, R.floor + 0.55, zF + 0.2)); A('mpv', fl.top); A('injCoag', V(xK, fl.vy + 0.04, zF));

  // --- промывка: смотровое стекло, линия в канализационную воронку (разрыв струи)
  // воронка справа от фильтра; правый задний угол свободен под химию, к ней подход спереди без труб
  const xFn = 2.97, zFn = -0.72;
  const fn = sewerFunnel(eq, xFn, zFn, R.floor);
  const xw = xFn, zw = zFn - 0.06;
  pipe([fl.wasteP, V(xw, fl.vy, zF), V(xw, fl.vy, zw), V(xw, fn.top.y + 0.09, zw)], d50, M.pvc(), eq);
  sightGlass(V(xw, fl.vy, -1.08), Z, d50, eq);
  floorStand(V(xw, fl.vy, -0.93), Z, d50, R.floor, eq);
  A('sewer', V(xFn + 0.1, R.floor + 0.3, zFn + 0.06)); A('waste', V(xw + 0.03, fl.vy + 0.03, -0.95)); A('sight', V(xw + 0.03, fl.vy + 0.04, -1.08));

  // --- приямок под решёткой во всю площадь, рассечён передним срезом: дренажный насос, поплавок на кабеле, напорная в воронку
  const dp = drainPump(eq, 3.28, 0.32, pit.b);
  const yDr = R.floor + 0.72, xd = dp.out.x;
  pipe([dp.out, V(xd, yDr, dp.out.z), V(xFn, yDr, dp.out.z), V(xFn, yDr, zFn + 0.06), V(xFn, fn.top.y + 0.09, zFn + 0.06)], d32, M.pvc(), eq);
  floorStand(V(xFn, yDr, -0.25), Z, d32, R.floor, eq);
  checkValve(V(xd, R.floor + 0.22, dp.out.z), Y, d32, eq, { up: X });
  ballValve(V(xd, R.floor + 0.45, dp.out.z), Y, d32, eq, { up: X });
  const gr = mat('pitGrate', () => new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.4, metalness: 0.6 }));
  for (const [a, b] of [[pit.x0, pit.x0 + 0.025], [pit.x1 - 0.025, pit.x1]]) bbox(a, b, R.floor - 0.03, R.floor, pit.z0, pit.z1, gr, eq);
  for (const [a, b] of [[pit.z0, pit.z0 + 0.025], [pit.z1 - 0.025, pit.z1]]) bbox(pit.x0, pit.x1, R.floor - 0.03, R.floor, a, b, gr, eq);
  for (let zz = pit.z0 + 0.06; zz < pit.z1 - 0.03; zz += 0.055) if (Math.abs(zz - dp.out.z) > 0.03) bbox(pit.x0, pit.x1, R.floor - 0.025, R.floor, zz - 0.004, zz + 0.004, gr, eq);
  for (let xx = pit.x0 + 0.12; xx < pit.x1 - 0.05; xx += 0.13) bbox(xx - 0.003, xx + 0.003, R.floor - 0.03, R.floor - 0.004, pit.z0, pit.z1, gr, eq);
  const fsw = floatSwitch(eq, V(3.47, pit.b + 0.12, 0.44), 1.15);
  const clampP = V(xd + 0.02, pit.b + 0.42, dp.out.z);
  mesh(new THREE.TorusGeometry(d32 * 0.6, 0.005, 8, 20), M.black(), V(xd, pit.b + 0.42, dp.out.z), eq).rotation.x = Math.PI / 2;
  cable([clampP, fsw.top], 0.004, eq);
  // кабели приямка: в полу в гофре от задней стены (короб вниз), выходят из стенки приямка
  const pc = V(3.5, R.floor - 0.07, pit.z0 + 0.004);
  conduit([pc.clone().add(V(0, 0, -0.01)), pc.clone().add(V(0, 0, 0.05))], eq, 0.011);
  const pe = pc.clone().add(V(0, 0, 0.05));
  cable([pe, V(pe.x, pe.y - 0.04, pe.z + 0.02), V(dp.cab.x, pe.y - 0.04, pe.z + 0.02), dp.cab], 0.005, eq, M.cable(), 0.03);
  cable([pe, V(pe.x, clampP.y + 0.01, pe.z + 0.06), V(clampP.x, clampP.y + 0.01, clampP.z), clampP], 0.004, eq, M.cable(), 0.03);
  const fsn = floorSensor(eq, 2.88, 0.02, R.floor);
  conduit([fsn.cab, V(fsn.cab.x, R.floor + 0.012, fsn.cab.z - 0.04), V(fsn.cab.x, R.floor - 0.02, fsn.cab.z - 0.04)], eq, 0.006, 0.015);
  rosette(V(fsn.cab.x, R.floor, fsn.cab.z - 0.04), Y, 0.012, eq, 0xb3b9c0);
  A('drainPump', V(dp.out.x - 0.06, pit.b + 0.2, pit.z1)); A('flood', fsw.top.clone().add(V(0.03, -0.04, 0.1))); A('floorSensor', fsn.top);

  // --- возврат: из фильтра к задней стене, вдоль неё влево: датчики, теплообменник с байпасом, обратный клапан, ввод pH;
  // за углом по левой стене: ввод хлора, кран, через стену в траншею
  const zB = R.z0 + 0.17, xc = R.x0 + 0.17, zRx = -1.28;
  pipe([fl.retP, V(fx, fl.vy, zB), V(fx, YR, zB), V(xc, YR, zB), V(xc, YR, zRx), V(-0.45, YR, zRx), V(-0.45, YR, PZ0 - 0.03)], d50, M.pvc(), eq);
  rosette(V(R.x0, YR, zRx), X, d50, eq); rosette(V(RX0, YR, zRx), NX, d50, eq, 0xa9aeb4);
  wallBracket(V(2.0, YR, zB), X, d50, Z, zB - R.z0, eq);
  wallBracket(V(xc, YR, -1.35), Z, d50, X, xc - R.x0, eq);
  // датчик температуры, электроды pH и Redox — под щитом, до теплообменника и до ввода химии
  const tS = probe(eq, V(2.17, YR, zB), d50, 'temp');
  const rx = probe(eq, V(2.255, YR, zB), d50, 'rx');
  const ph = probe(eq, V(2.34, YR, zB), d50, 'ph');
  A('tsens', tS.top); A('ph', ph.top); A('rx', rx.top);
  // теплообменник над трубой: тройники, краны на стояках, кран байпаса между ними.
  // Вода бассейна входит справа (xb) и выходит слева (xa); подача котла слева, обратка справа — противоток
  const hx0 = 1.18, hx1 = 1.88, yH = YR + 0.42;
  const hx = heatExchanger(eq, hx0, hx1, yH, zB, R.z0);
  const xa = hx.pL.x, xb = hx.pR.x;
  pipe([V(xb, YR, zB), V(xb, hx.pR.y, zB)], d50, M.pvc(), eq);
  pipe([V(xa, YR, zB), V(xa, hx.pL.y, zB)], d50, M.pvc(), eq);
  tee(V(xb, YR, zB), X, Y, d50, eq);
  tee(V(xa, YR, zB), X, Y, d50, eq);
  ballValve(V(xb, (YR + hx.pR.y) / 2, zB), Y, d50, eq, { up: Z });
  ballValve(V(xa, (YR + hx.pL.y) / 2, zB), Y, d50, eq, { up: Z });
  ballValve(V((xa + xb) / 2, YR, zB), X, d50, eq, { up: Z });
  A('hx', V((hx0 + hx1) / 2, yH + 0.07, zB)); A('bypass', V((xa + xb) / 2, YR + 0.05, zB + 0.05));
  // котловой контур: подача (красная метка, с циркуляционным насосом) в левый торец — где выходит вода бассейна,
  // обратка (синяя) из правого. Обе трубы уходят в заднюю стену через гильзы с розетками
  const yTop = -0.2;
  const boil = mat('boilerPipe', () => new THREE.MeshStandardMaterial({ color: 0xbfc5cc, roughness: 0.3, metalness: 0.85 }));
  const hS = hx.hL, hRt = hx.hR;
  pipe([hS, V(hS.x, yTop, zB), V(hS.x, yTop, R.z0 - 0.05)], dn25, boil, eq, { fit: boil, sock: false, R: 1.4 });
  pipe([hRt, V(hRt.x, yTop, zB), V(hRt.x, yTop, R.z0 - 0.05)], dn25, boil, eq, { fit: boil, sock: false, R: 1.4 });
  for (const xx of [hS.x, hRt.x]) rosette(V(xx, yTop, R.z0), Z, dn25, eq);
  const cp = circPump(eq, V(hS.x, -0.34, zB));
  brassValve(V(hS.x, -0.42, zB), Y, dn25, eq, { up: Z });
  brassValve(V(hRt.x, -0.38, zB), Y, dn25, eq, { up: Z });
  const redM = mat('red', () => new THREE.MeshStandardMaterial({ color: 0xc9473d, roughness: 0.5 })), bluM = mat('blu', () => new THREE.MeshStandardMaterial({ color: 0x3b6fc4, roughness: 0.5 }));
  cyl(dn25 / 2 + 0.004, 0.03, Y, V(hS.x, -0.26, zB), redM, eq);
  cyl(dn25 / 2 + 0.004, 0.03, Y, V(hRt.x, -0.28, zB), bluM, eq);
  A('boiler', V(hRt.x, -0.3, zB)); A('circ', cp.term);
  // обратный клапан после теплообменника, ввод pH; за углом ввод хлора (по трубе 0,41 м от pH), кран возврата
  checkValve(V(1.1, YR, zB), X, d50, eq, { up: Y });
  const ijPh = injector(eq, V(0.97, YR, zB), d50, NY);
  const ijCl = injector(eq, V(xc, YR, -1.62), d50, NY);   // снизу трубы, на виду; трубка к нему идёт по стенам
  ballValve(V(xc, YR, -1.385), Z, d50, eq, { up: Y });   // кран ближе к стене, ручка вверх: не сливается с синей трубкой хлора
  A('checkHX', V(1.1, YR + 0.05, zB)); A('injPh', ijPh.tip); A('injCl', ijCl.tip); A('retValve', V(xc + 0.05, YR + 0.06, -1.385));

  // --- траншея: песок, возврат к форсункам, противоток d75, кабель пьезокнопки, аварийный перелив
  bbox(PX1, RX0, TRB, YBED, PZ0, PZ1, sand, eq);
  A('retTrench', V(-0.45, YR + 0.03, -2.4));
  // насос противотока 2,2 кВт: крупнее насоса фильтрации, двигатель длиннее, патрубки d75.
  // Стоит посреди пола на подставке 0,2 м двигателем вправо, вход смотрит на левую стену: всас из стены опускается к нему
  // отдельно от коллектора, патрубок на виду
  const dCF = 0.075, yC = YBED + dCF / 2, xP2 = 1.08, zP2 = -0.72, plTop2 = R.floor + 0.25;
  const p2 = pump(eq, xP2, zP2, plTop2, { rot: 0, s: 1.15, mL: 0.46, rp: 0.05 });
  bbox(p2.in.x - 0.03, xP2 + p2.end + 0.03, R.floor, plTop2, zP2 - 0.17, zP2 + 0.17, T.conc, eq, 0.01);
  const zCs = zP2, zCp = -1.0, xDr = R.x0 + 0.15;
  const xs = PX1 + 0.045, xp = PX1 + 0.185;
  pipe([cf.pSuck, V(xs, yC, cfz), V(xs, yC, zCs), V(xDr, yC, zCs), V(xDr, p2.cy, zCs), p2.in], dCF, M.pvc(), eq);
  pipe([cf.pPress, V(xp, cf.pPress.y, cfz), V(xp, yC, cfz), V(xp, yC, zCp), V(p2.out.x, yC, zCp), V(p2.out.x, yC, zP2), p2.out], dCF, M.pvc(), eq);
  ballValve(V(xDr, -1.3, zCs), Y, dCF, eq, { up: Z });
  ballValve(V(p2.out.x, -1.2, zP2), Y, dCF, eq, { up: Z });
  coupling(V(p2.out.x, p2.out.y + 0.05, p2.out.z), Y, dCF, eq, 1.0);
  coupling(V(p2.in.x - 0.04, p2.cy, zP2), X, dCF, eq, 1.0);
  for (const z of [zCs, zCp]) { rosette(V(R.x0, yC, z), X, dCF, eq); rosette(V(RX0, yC, z), NX, dCF, eq, 0xa9aeb4); }
  A('cfPump', p2.term.clone().add(V(0.12, 0.02, 0.06))); A('cfValves', V(xDr + 0.05, -1.3, zCs)); A('cfValves2', V(p2.out.x + 0.05, -1.2, zP2)); A('cfTrench', V(xp, yC + 0.04, -1.5));
  // кабель пьезокнопки: в стенке чаши вниз, снаружи в гофре по стенке и поверх трубы всаса противотока, в техпомещение
  {
    const yt = yC + dCF / 2 + 0.012, zc = -1.3, zi = -0.36;
    conduit([V(PX1 + 0.012, -0.12, zc), V(PX1 + 0.012, yt, zc), V(xs, yt, zc), V(xs, yt, zi), V(R.x0 + 0.012, yt, zi), V(cx, -1.33, zi)], eq);
    rosette(V(R.x0, yt, zi), X, 0.019, eq); rosette(V(RX0, yt, zi), NX, 0.019, eq, 0xa9aeb4);
  }
  // аварийный перелив: из стенки чаши у верха воды, снаружи труба d50 вниз в дренаж (ливнёвку)
  {
    const zo = -3.05, xo = PX1 + 0.12;
    overflowInlet(eq, zo);
    pipe([V(PX1 - 0.02, -0.11, zo), V(xo, -0.11, zo), V(xo, YBED + 0.01, zo)], d50, M.pvc(), eq);
    cyl(d110 / 2, 0.06, Y, V(xo, YBED + 0.0, zo), mat('sewer'), eq, { seg: 28 });
    rosette(V(PX1, -0.11, zo), X, d50, eq, 0xa9aeb4);
    A('overflow', V(xo + 0.03, -0.45, zo));
  }

  // --- станция дозации в правом углу у задней стены: поддон, три канистры с датчиками уровня, три насоса на стене над ними.
  // Перед ней свободно до воронки (0,8 м), моторы насосов дальше 0,8 м
  const red = mat('capRed', () => new THREE.MeshStandardMaterial({ color: 0xc23b33, roughness: 0.45 }));
  const blu = mat('capBlue', () => new THREE.MeshStandardMaterial({ color: 0x2457c5, roughness: 0.45 }));
  const amb = mat('capAmber', () => new THREE.MeshStandardMaterial({ color: 0xd99a1e, roughness: 0.45 }));
  const tubeM = (k, c) => mat('tube' + k, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 }));
  const trayTop = tray(eq, 3.03, R.x1 - 0.02, R.z0 + 0.03, R.z0 + 0.36, R.floor);
  const dy = -1.2, dw = R.z0;
  const D = [
    { k: 'kg', x: 3.15, cap: amb, tube: tubeM('kg', 0xd9a024) },
    { k: 'cl', x: 3.385, cap: blu, tube: tubeM('cl', 0x2f63d0) },
    { k: 'ph', x: 3.62, cap: red, tube: tubeM('ph', 0xc8483e) },
  ];
  for (const d of D) {
    d.p = dosingPump(eq, d.x, dy, dw, d.cap);
    d.c = canister(eq, d.x, R.z0 + 0.19, trayTop, d.cap);
    // заборная трубка: из крышки вверх к всасу насоса
    cable([d.c.cap, V(d.c.cap.x, d.c.cap.y + 0.06, d.c.cap.z), V(d.p.suck.x, d.c.cap.y + 0.06, d.p.suck.z + 0.02), V(d.p.suck.x, d.p.suck.y, d.p.suck.z + 0.02), d.p.suck], 0.0045, eq, d.tube, 0.02);
    // датчик уровня: кабель в гофре к коробу
    conduit([d.c.lvl, V(d.c.lvl.x, -1.5, d.c.lvl.z), V(d.c.lvl.x, -1.5, R.z0 + 0.02), V(d.c.lvl.x, -1.39, R.z0 + 0.02)], eq, 0.006, 0.025);
    // питание насоса: из короба вверх
    conduit([V(d.x, -1.33, R.z0 + 0.02), d.p.term], eq, 0.0075, 0.02);
  }
  // напорные трубки в одном сером канале: от насосов коротко вверх в канал над насосами, по каналу вниз (перед кабельным коробом),
  // по задней стене под коробом и за угол по левой стене. Цветные трубки видны только у насосов, канистр и вводов.
  // Коагулянт: стояк канала у стены и консоль канала от стены под трубу насос → фильтр, конец консоли на хомуте трубы.
  // pH: стояк канала вверх по задней стене под ввод. Хлор: стояк канала вверх по левой стене под ввод
  {
    const [kg, cl, phd] = D;
    const chM = mat('tubeCh', () => new THREE.MeshStandardMaterial({ color: 0x7b828a, roughness: 0.6 }));
    const zW = R.z0, xW = R.x0, ch = 0.03, cd = 0.05;      // высота и глубина канала: глубже кабельного короба (0,04), проходит перед ним
    const yTop = -1.0, yLow = -1.65, xR = 2.98;           // канал над насосами, канал под коробом, ось спуска
    const yP = ijPh.tip.y - 0.035, zCl = ijCl.tip.z;
    bbox(xR - ch / 2, 3.70, yTop - ch / 2, yTop + ch / 2, zW, zW + 0.07, chM, eq, 0.004);      // над насосами: по глубине как выходы насосов
    bbox(xR - ch / 2, xR + ch / 2, yLow - ch / 2, yTop - ch / 2, zW, zW + cd, chM, eq, 0.004);  // спуск
    bbox(xW, xR + ch / 2, yLow - ch / 2, yLow + ch / 2, zW, zW + cd, chM, eq, 0.004);          // по задней стене
    bbox(xW, xW + cd, yLow - ch / 2, yLow + ch / 2, zW + cd, zCl + ch / 2, chM, eq, 0.004);    // по левой стене
    bbox(ijPh.tip.x - ch / 2, ijPh.tip.x + ch / 2, yLow + ch / 2, yP + ch / 2, zW, zW + cd, chM, eq, 0.004);   // стояк к pH
    bbox(xW, xW + cd, yLow + ch / 2, yP + ch / 2, zCl - ch / 2, zCl + ch / 2, chM, eq, 0.004);                 // стояк к хлору
    const xS = xK, yS2 = fl.vy, zE = ijK.tip.z - 0.035;    // консоль к коагулянту: от стены на высоте трубы прямо в ввод
    bbox(xS - ch / 2, xS + ch / 2, yLow + ch / 2, yS2 + ch / 2, zW, zW + cd, chM, eq, 0.004);   // стояк консоли по стене
    bbox(xS - ch / 2, xS + ch / 2, yS2 - ch / 2, yS2 + ch / 2, zW + cd, zE, chM, eq, 0.004);     // консоль от стены
    // конец консоли на хомуте трубы насос → фильтр: хомут, лапка к трубе и планка к боку консоли
    const xh = xS - 0.045;
    const hm = mesh(new THREE.TorusGeometry(d50 * 0.56, d50 * 0.07, 8, 24), M.galv(), V(xh, fl.vy, zF), eq);
    hm.quaternion.setFromUnitVectors(V(0, 0, 1), X);
    bbox(xh - 0.006, xh + 0.006, yS2 - 0.006, yS2 + 0.006, zE - 0.03, zF - d50 * 0.56, M.galv(), eq);
    bbox(xh - 0.006, xS - ch / 2, yS2 - 0.006, yS2 + 0.006, zE - 0.03, zE - 0.018, M.galv(), eq);
    // цветные трубки: из насосов прямо вверх в канал; из канала к вводам
    for (const d of D) cable([d.p.push, V(d.p.push.x, yTop - ch / 2 + 0.004, d.p.push.z)], 0.0045, eq, d.tube, 0.01);
    cable([V(xS, yS2, zE - 0.004), ijK.tip], 0.0045, eq, kg.tube, 0.01);
    cable([V(ijPh.tip.x, yP, zW + cd - 0.004), V(ijPh.tip.x, yP, zB), ijPh.tip], 0.0045, eq, phd.tube, 0.015);
    cable([V(xW + cd - 0.004, yP, zCl), V(ijCl.tip.x, yP, zCl), ijCl.tip], 0.0045, eq, cl.tube, 0.015);
    A('tubeCh', V(2.0, yLow + 0.02, zW + cd));
  }
  A('dosing', V(3.385, dy + 0.1, dw + 0.11)); A('canister', V(3.44, trayTop + 0.2, R.z0 + 0.31));

  // --- вентиляция техпомещения: решётка вытяжки высоко на задней стене над станцией дозации (химия хранится здесь)
  {
    const zg = R.z0, x0 = 3.4, x1 = 3.7, y0 = -0.34, y1 = -0.12;
    const fr = mat('ventFr', () => new THREE.MeshStandardMaterial({ color: 0xb9bfc6, roughness: 0.45, metalness: 0.3 }));
    bbox(x0 + 0.012, x1 - 0.012, y0 + 0.012, y1 - 0.012, zg, zg + 0.006, mat('ventIn', () => new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.9 })), eq);
    bbox(x0, x1, y0, y0 + 0.016, zg, zg + 0.018, fr, eq); bbox(x0, x1, y1 - 0.016, y1, zg, zg + 0.018, fr, eq);
    bbox(x0, x0 + 0.016, y0, y1, zg, zg + 0.018, fr, eq); bbox(x1 - 0.016, x1, y0, y1, zg, zg + 0.018, fr, eq);
    for (let y = y0 + 0.035; y < y1 - 0.02; y += 0.026) { const l = box(x1 - x0 - 0.03, 0.004, 0.02, fr, V((x0 + x1) / 2, y, zg + 0.012), eq); l.rotation.x = 0.6; }
    A('vent', V(x1 - 0.02, y0 + 0.02, zg + 0.02));
  }

  // --- водопровод и автодолив: сверху по левой стене, кран, фильтр, электромагнитный клапан, обратный клапан, ПВХ d25 к скиммеру
  const zW = 0.24, xW = R.x0 + 0.07;
  const ppr = mat('ppr', () => new THREE.MeshStandardMaterial({ color: 0xeef0f1, roughness: 0.45 }));
  pipe([V(R.x0 - 0.05, -0.08, zW), V(xW, -0.08, zW), V(xW, -0.8, zW)], d25, ppr, eq, { fit: ppr });
  rosette(V(R.x0, -0.08, zW), X, d25, eq);
  brassValve(V(xW, -0.32, zW), Y, d25, eq, { up: X });
  strainer(eq, V(xW, -0.47, zW), Y);
  const sv = solenoid(eq, V(xW, -0.64, zW), Y);
  const yB25 = EXC + 0.045 + 0.0135;
  pipe([V(xW, -0.8, zW), V(xW, -1.24, zW), V(RX0 - 0.12, -1.24, zW), V(RX0 - 0.12, yB25, zW), V(sk2.topup.x, yB25, zW), V(sk2.topup.x, sk2.topup.y, zW), V(sk2.topup.x, sk2.topup.y, sk2.topup.z - 0.02)], d25, M.pvc(), eq);
  checkValve(V(xW, -0.93, zW), Y, d25, eq, { up: X });
  rosette(V(R.x0, -1.24, zW), X, d25, eq); rosette(V(RX0, -1.24, zW), NX, d25, eq, 0xa9aeb4);
  wallBracket(V(xW, -0.2, zW), Y, d25, X, xW - R.x0, eq);
  wallBracket(V(xW, -1.1, zW), Y, d25, X, xW - R.x0, eq);
  A('water', V(xW, -0.22, zW)); A('solenoid', sv.term); A('checkTop', V(xW + 0.03, -0.93, zW)); A('topup', V(sk2.topup.x, -0.8, zW));

  // --- щит на задней стене посередине, прямо на стене; кабели входят снизу.
  // 26.12: синяя панель за щитом (navyPanel) убрана — заказчик забраковал приём «блок на синем прямоугольнике» (лупа стенда 2).
  // Щит выделяет только оранжевая рамка на стенде, на стене он держится на свете и своей тени
  const SH = { x: 2.3, y: -0.42 };
  let shield = null;
  try {
    const mod = await import(korpus);
    const blk = await mod.buildBlock({ variant: 'pro', font, logoUrl: '/site/src/assets/img/logo-white.svg', lcd: [' Бассейн', 'Насос-1-Норма'] });
    blk.scale.setScalar(0.01);
    blk.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(blk);
    blk.position.set(SH.x - (bb.min.x + bb.max.x) / 2, SH.y - (bb.min.y + bb.max.y) / 2, R.z0 - bb.min.z + 0.001);   // задняя стенка корпуса на стене
    blk.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = !m.userData.noShadow; m.receiveShadow = true;
      // дымчатая дверца: в светлом окружении схемы лак отражает небо и дверца светлеет — приглушаем отражения
      for (const mm of [].concat(m.material)) if (mm.name === 'smoke') { mm.envMapIntensity = 0.18; mm.clearcoat = 0.5; mm.opacity = 0.78; }
    });
    eq.add(blk);
    blk.updateMatrixWorld(true);
    shield = new THREE.Box3().setFromObject(blk);
  } catch (e) {
    console.warn('щит не загрузился, ставлю простой', e);
    bbox(SH.x - 0.144, SH.x + 0.144, SH.y - 0.18, SH.y + 0.18, R.z0, R.z0 + 0.112, M.white(), eq, 0.01);
    shield = new THREE.Box3(V(SH.x - 0.144, SH.y - 0.18, R.z0), V(SH.x + 0.144, SH.y + 0.18, R.z0 + 0.112));
  }
  // 26.12: мягкая тень на стене вокруг щита (без панели белый корпус на светлой стене терял верхний и левый край).
  // Это размытое пятно на стене, не подложка: края нет, плотность к краям уходит в ноль
  {
    const mw = 0.07, w = shield.max.x - shield.min.x + 2 * mw, h = shield.max.y - shield.min.y + 2 * mw;
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
    const g = c.getContext('2d'), px = 512 / w;
    g.filter = `blur(${Math.round(0.022 * px)}px)`;
    g.fillStyle = 'rgba(20,28,40,0.42)';
    g.fillRect(mw * px - 0.004 * px, mw * px + 0.006 * px, (w - 2 * mw) * px + 0.008 * px, (h - 2 * mw) * px + 0.006 * px);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
    m.position.set((shield.min.x + shield.max.x) / 2, (shield.min.y + shield.max.y) / 2, R.z0 + 0.0008);
    m.renderOrder = 1;
    eq.add(m);
  }
  // мягкий свет на щит, чтобы он читался первым
  {
    const sp = new THREE.SpotLight(0xfff8ee, 1.3, 0, 0.42, 0.85, 2);
    sp.position.set(SH.x + 0.5, SH.y + 0.9, R.z0 + 1.3);
    sp.target.position.set(SH.x, SH.y - 0.05, R.z0);
    root.add(sp, sp.target);
  }
  A('shield', V(shield.max.x - 0.02, (shield.min.y + shield.max.y) / 2 + 0.06, shield.max.z));
  { let i = 0; for (const xx of [shield.min.x, shield.max.x]) for (const yy of [shield.min.y, shield.max.y]) for (const zz of [shield.min.z, shield.max.z]) A('shC' + i++, V(xx, yy, zz)); }

  // --- кабельные короба: горизонтальный под щитом по задней и левой стене, вертикальный от щита вниз,
  // к приямку вниз в пол. К насосам — из короба гофрой сверху к клеммной коробке. Сигнальные кабели электродов отдельно
  const yT0 = -1.39, yT1 = -1.33;
  duct(R.x0, R.x1 - 0.02, yT0, yT1, R.z0, R.z0 + 0.04, eq);
  duct(R.x0, R.x0 + 0.04, yT0, yT1, R.z0, 0.31, eq);
  duct(SH.x + 0.085, SH.x + 0.135, yT1, shield.min.y + 0.004, R.z0, R.z0 + 0.035, eq);   // вертикальный короб прямо на стене (панели больше нет)
  duct(3.08, 3.14, R.floor, yT0, R.z0, R.z0 + 0.04, eq);   // за левой канистрой, правее трубок
  rosette(V(3.55, R.floor, R.z0 + 0.04), Y, 0.05, eq, 0xb3b9c0);
  A('trunk', V(R.x0 + 0.04, yT1 + 0.01, -0.25)); A('ductV', V(SH.x + 0.11, -0.95, R.z0 + 0.05));
  // электроды и датчик температуры: короткие кабели в гофре прямо из низа щита
  for (const s of [tS, rx, ph]) {
    const yy = s.top.y + 0.06, zs = R.z0 + 0.06;
    conduit([V(s.top.x, shield.min.y + 0.002, zs), V(s.top.x, yy, zs), V(s.top.x, yy, s.top.z), s.top], eq, 0.0065, 0.025);
  }
  // насос фильтрации: из короба вперёд и сверху вниз к клеммной коробке
  conduit([V(xP1, -1.36, R.z0 + 0.04), V(xP1, -1.36, p1.term.z), V(xP1, p1.term.y + 0.035, p1.term.z)], eq, 0.0095);
  // насос противотока: с короба на левой стене гофра вниз в пол, в стяжке к подставке, из неё вверх к клеммной коробке
  {
    const zq = zP2 - 0.12, xk = p2.term.x, zk = zP2 - 0.15, yb = p2.term.y - 0.035;   // с короба на левой стене: на задней стене внизу канал трубок дозации
    conduit([V(R.x0 + 0.02, yT0, zq), V(R.x0 + 0.02, R.floor - 0.03, zq)], eq, 0.0095);
    rosette(V(R.x0 + 0.035, R.floor, zq), Y, 0.019, eq, 0xb3b9c0);
    conduit([V(xk, plTop2 - 0.03, zk), V(xk, yb, zk), V(xk, yb, zP2 - 0.05)], eq, 0.0095, 0.03);
    rosette(V(xk, plTop2, zk), Y, 0.019, eq, 0xa9aeb4);
  }
  // циркуляционный насос котла: от короба вверх по стене и к насосу
  { const xq = cp.term.x, yq = cp.term.y - 0.03; conduit([V(xq, yT1, cz), V(xq, yq, cz), V(xq, yq, cp.term.z - 0.02)], eq, 0.0075, 0.03); }   // по стене прямо вверх за насосом и одним коленом в заднюю стенку клеммной коробки
  // клапан долива: от короба вверх по левой стене к катушке
  conduit([V(cx, yT1, 0.16), V(cx, sv.term.y, 0.16), V(sv.term.x, sv.term.y, 0.16), V(sv.term.x, sv.term.y, sv.term.z - 0.015)], eq, 0.0075, 0.03);
  // датчик уровня в скиммере: из короба через стену, по песку в гофре к скиммеру
  {
    const zf = 0.3, yf = -1.47, yC2 = EXC + 0.045 + 0.0095;
    conduit([V(cx, yT0, zf), V(cx, yf, zf), V(RX0 - 0.07, yf, zf), V(RX0 - 0.07, yC2, zf), V(sk2.topup.x + 0.07, yC2, zf), V(sk2.topup.x + 0.07, -0.24, zf), V(sk2.topup.x + 0.07, -0.24, sk2.body.z + 0.01)], eq);
    rosette(V(R.x0, yf, zf), X, 0.019, eq);
    A('levelFloat', V(sk2.topup.x + 0.07, -0.6, zf));
  }

  // --- сауна за стеной техпомещения (приглушённая, меньше)
  const sa = sauna(root, T, 1.5, 3.25, -3.95, -2.6);
  // углы габаритов для проверки, что предметы целиком в кадре (сауна, приямок, техпомещение с основанием)
  const corners = (k, x0, x1, y0, y1, z0, z1) => { let i = 0; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) A(k + i++, V(x, y, z)); };
  corners('saC', 1.46, 3.33, 0, 1.97, -3.99, -2.56);
  corners('pitC', pit.x0 - 0.06, pit.x1 + 0.06, pit.b - 0.06, R.floor, pit.z0 - 0.06, S.z1);
  corners('rmC', RX0, S.x1, S.bot, 0, RZ0, S.z1);
  A('sauna', sa.heater); A('saunaPanel', sa.panel);

  // узлы для сайта (порядок как в NODES на главной)
  // точка щита на сайте — на белой стене справа от синей панели, чтобы не закрывать сам щит
  A('n1', V(SH.x + 0.3 + 0.42, SH.y + 0.03, R.z0 + 0.005));    // десктоп: точка 26–34 px справа от щита на белой стене (место прежнее, со времён синей панели)
  A('n1m', V(SH.x + 0.3 + 0.56, SH.y + 0.03, R.z0 + 0.005));   // мобильный кадр мельче: точка дальше от панели
  A('n2', V(fx - 0.02, R.floor + 0.55, zF + 0.3));
  A('n3', V((hx0 + hx1) / 2, yH, zB + 0.1));
  A('n4', V(-1.95, -0.36, sk2.body.z + 0.02));
  A('n5', V(3.385, R.floor + 0.3, R.z0 + 0.3));
  A('n6', V(cf.body.x, -0.85, cf.body.z - 0.21));   // низ корпуса противотока в траншее: от кнопки (7) не ближе 42 px при картинке 928 px
  A('n6f', foam);
  A('n6p', V(xP2, plTop2 + 0.4, zP2));   // тот же узел на насосе противотока — для мобильного кадра, где пена и кнопка сливаются
  A('n6m', V(xp, yC + 0.04, -1.5));   // мобильный кадр: на трубах противотока в траншее, ниже и правее кнопки
  A('n7', pz_);
  A('n8', V((pit.x0 + pit.x1) / 2, R.floor, (pit.z0 + pit.zi1) / 2));
  A('n9', sa.heater);
  return { root, water, anchors, shield };
}
