// Рендер щита IP40 PRO Cl под кадр «стало» (главная, блок «Было и стало»).
// NODE_PATH=/opt/node-tools/node_modules node output/korpus-3d/src/render-stalo.cjs [beauty lcd mask shade]
// Камера — output/shchit-stalo/src/camera.json (снята по кладке скриптом calib.py), сцена — render-stalo.html.
// Кадры пишутся в output/shchit-stalo/work/render/ (окно кадра view в k раз крупнее), сводит их compose.py.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const OUT = path.join(ROOT, 'output/shchit-stalo/work/render');
const cam = JSON.parse(fs.readFileSync(path.join(ROOT, 'output/shchit-stalo/src/camera.json')));

// --- всё в мм, система стены: X вправо, Y вверх, Z от стены; X = 0 — шов у u≈1006, Y = 0 — шов на горизонте
const box = { X: -265, Y: 5 };                 // центр щита на стене (361 × 287 × 112 мм)
const Ybot = box.Y - 361 / 2;
// окно кадра 1600×900 и увеличение: щит с антенной, гофры до низа кадра, насосы справа
const view = [600, 120, 940, 780], k = 3;
const tube = (x, r) => ({ r, pts: [[x, Ybot + 6, 52], [x, Ybot - 28, 49], [x, Ybot - 85, 30], [x, Ybot - 140, r + 1.5], [x, Ybot - 190, r + 1.5], [x, -1150, r + 1.5]] });
// магистраль по силуэту в кадре (output/shchit-stalo/src/pipefit.py): ось Y −462, 59 мм от стены, d50; тройник справа толще
const pipe = { Yc: -462, Zc: 59, segs: [[-1000, 345, 24.5], [345, 480, 29]] };
// насосы: в 1 блоке (400 мм) правее щита, на его высоте. Штуцеры снизу головки: у левого насоса левый — всас,
// правый — нагнетание; у правого наоборот. Трубки идут по стене «лесенкой», не пересекаясь: всас левого уходит
// левее всех и вниз за магистраль, нагнетания садятся на прямой участок трубы (X 272 и 318; хомут трубы у X≈125,
// тройник с X≈345), всас правого — прямо вниз за тройник
const P1 = 326, P2 = 451, PY = 20;
const drop = (x, z1) => [[x, -33, 79], [x, -52, 77], [x, -95, 52], [x, -150, 30], [x, -200, z1]];
const tubesP = {
  suction: [
    [...drop(312, 24), [312, -235, 16], [311, -252, 9], [300, -265, 6], [250, -265, 6], [238, -277, 5], [236, -300, 4], [236, -1150, 4]],
    [...drop(465, 12), [465, -260, 6], [465, -320, 4], [465, -1150, 4]],
  ],
  discharge: [
    [...drop(340, 24), [340, -245, 18], [339, -280, 9], [328, -295, 6], [285, -295, 6], [273, -307, 6], [272, -330, 8], [272, -360, 24], [272, -385, 47], [272, -401, 57], [272, -409, 59]],
    [...drop(437, 12), [437, -260, 7], [437, -300, 6], [436, -313, 6], [425, -325, 6], [330, -325, 6], [319, -337, 6], [318, -355, 9], [318, -375, 28], [318, -393, 49], [318, -402, 57], [318, -409, 59]],
  ],
  inject: [{ x: 272, r: 24.5 }, { x: 318, r: 24.5 }],
};
// кабели насосов в двух гофрах d16 из днища щита: плавно к стене и вправо по горизонтальному шву Y −200
// (верхняя к левому насосу, нижняя к правому), у насоса вверх в кабельный ввод снизу слева
const cab = (pts, xr) => ({ r: 8, pts: [...pts, [xr - 34, pts[pts.length - 1][1], 9.5], [xr - 8, pts[pts.length - 1][1] + 9, 9.5], [xr, pts[pts.length - 1][1] + 34, 9.5], [xr, -95, 9.5], [xr, -66, 16], [xr, -46, 26]] });
const GL = -35;                                  // кабельный ввод насоса: от центра влево
const cfg = {
  cam: { ...cam },
  view, k,
  box, pipe,
  exposure: 0.4,
  accent: true,              // 12 В синий, как на картинках версий на сайте
  doorScaleX: 0.96,          // белые бортики крышки по бокам дверцы, как у настоящего корпуса
  // окружение для отражений: пол, стены, подсвеченный верх стен (от-до, градусы над горизонтом), потолок
  env: { floor: 0.03, wall: 0.08, hi: 0.6, hiEl: [-5, 6], ceil: 0.7, back: 0.5, tint: [1.0, 0.96, 0.88] },
  // проходы shade: точек на трубке, половина угла конуса (рад), куда смотрят конусы, направлений купола, масштаб B
  shade: { tubeN: 48, tubeAngle: 1.25, aimX: 50, domeN: 160, kB: 50000, map: 1024 },
  // гофры ПВХ серые (RAL 7035): три вниз за магистраль (d25, d20, d20) и две d16 к насосам; клипсы серые
  gof: {
    color: 0xa2a7a7, clip: 0x8a9091, pitch: 4.6, amp: 0.55,
    tubes: [tube(box.X - 52, 12.5), tube(box.X - 16, 10), tube(box.X + 16, 10),
      cab([[-150, Ybot + 6, 52], [-150, -199, 50], [-146, -208, 48], [-132, -216, 42], [-95, -212, 26], [-40, -197, 12], [20, -191, 9.5]], P1 + GL),
      cab([[-178, Ybot + 6, 52], [-178, -199, 50], [-174, -214, 48], [-158, -232, 42], [-120, -238, 30], [-60, -224, 14], [0, -210, 9.5], [40, -209, 9.5]], P2 + GL)],
    clips: [],
  },
  pumps: {
    size: [95, 110, 85], body: 0xbcc0be, face: 0xa9aead, fit: [-14, 14], gland: GL, rot: 0.55,
    list: [{ X: P1, Y: PY }, { X: P2, Y: PY }],
    ...tubesP, cables: [],
  },
  // лампа: трубка 600 мм на стене над щитом (по кадру X −690…−5, Y ≈ 415, Z ≈ 60 мм)
  // свет нейтральный: тёплый тон кадра даёт сведение (compose.py)
  light: { n: 8, x0: -690, x1: -5, y: 415, z: 60, I: 9000, color: 0xffffff, hemi: 0.7, sky: 0xffffff, ground: 0x6a6a6a, fill: 1.5, fillColor: 0xffffff, fillDir: [-0.25, 0.4, 1], env: 0.9 },
};
// клипсы: на трёх гофрах вниз лапки только внутрь пучка; на горизонтальных d16 — к соседней гофре; на подъёмах обе
const T3 = cfg.gof.tubes;
for (const y of [-330, -640]) [[1], [-1, 1], [-1]].forEach((tabs, i) => cfg.gof.clips.push({ x: T3[i].pts[0][0], y, r: T3[i].r, tabs }));
for (const x of [80, 220]) { cfg.gof.clips.push({ x, y: -191, r: 8, h: true, tabs: [1] }); cfg.gof.clips.push({ x, y: -209.5, r: 8, h: true, tabs: [-1] }); }
for (const xr of [P1 + GL, P2 + GL]) cfg.gof.clips.push({ x: xr, y: -130, r: 8 });
const cfgPath = path.join(OUT, 'cfg.json');

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});

async function shot(b, pass) {
  const kk = pass === 'shade' ? 2 : k;           // освещение стены плавное: хватает удвоенного разрешения
  const p = await b.newPage({ viewport: { width: view[2] * kk, height: view[3] * kk }, deviceScaleFactor: 1 });
  let err = null;
  p.on('pageerror', (e) => { console.log('pageerror:', e.message); err = e; });
  p.on('console', (m) => { if ((m.type() === 'warning' || m.type() === 'error') && !/GL Driver|GPU stall/.test(m.text())) console.log('console:', m.text()); });
  await p.goto(`http://localhost:${srv.address().port}/output/korpus-3d/src/render-stalo.html?pass=${pass}&cfg=/${path.relative(ROOT, cfgPath)}`);
  let tick;
  await Promise.race([
    p.waitForFunction(() => document.title === 'ready', null, { timeout: 600000 }),
    new Promise((_, no) => { tick = setInterval(() => err && no(err), 300); }),
  ]).finally(() => clearInterval(tick));
  const png = await p.screenshot({ omitBackground: true, timeout: 900000 });
  await p.close();
  const file = path.join(OUT, `${pass}.png`);
  fs.writeFileSync(file, png);
  console.log('ok', path.relative(ROOT, file), png.readUInt32BE(16) + '×' + png.readUInt32BE(20));
}

srv.listen(0, async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 1));
  const passes = process.argv.slice(2).length ? process.argv.slice(2) : ['beauty', 'lcd', 'mask', 'shade'];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { for (const n of passes) await shot(b, n); } finally { await b.close(); srv.close(); }
});
