// Обложка буклета: рендер открытого PRO Cl (щит IP40) крупным планом. Модель сайта через src/render/box-cover.html
// (копия логики стенда output/bannery-vystavka/v4/src/box.html + свет сверху справа и тень на стене; рендерер стенда не меняли).
//   NODE_PATH=/opt/node-tools/node_modules node render_cover.cjs [имя ...]   → render/box-cover-<имя>.png, -ten.png, .json (по умолчанию a)
//   NODE_PATH=/opt/node-tools/node_modules node render_cover.cjs --test "<q>" out.png [w h pr]   → проба одним кадром
// Кадр снимается тремя проходами: блок (RGBA), тень корпуса на стене, тень дверцы на стене. Тень дверцы ослаблена DOOR_SH:
// лист тонированный (плотность 0,45, как на стенде), свет проходит сквозь него, кромки и петли — непрозрачные, но узкие.
// Блок в кадре целиком, альфа не касается краёв холста (проверка в render_cover_post.py); срез делает только рез обложки.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
// OUT_DIR и PR — для проб (другая папка, меньшая плотность); печатные кадры — без них
const OUT = process.env.OUT_DIR || path.join(__dirname, 'render'), RAW = path.join(OUT, 'raw');
fs.mkdirSync(RAW, { recursive: true });

// общий свет обложки: ключ сверху справа спереди (как свечение фона в правом верхнем углу), контровой и заполняющий слабые
// и без теней, чтобы направление света читалось одно. Лист дверцы — как на левом стенде (dp, flat=1)
const LIGHT = 'kl=18,40,60,2.5&rl=30,20,-30,0.6&fl=-25,-5,40,0.35&env=0.7&ksh=6';   // первый круг (А и Б 26.12)
// второй круг А (после критика): корпус в печати был серым (лицо крышки C16 M11 Y12 K1, L* 88). Ключ остаётся сверху справа
// (чуть ниже, чтобы верхняя кромка крышки не выбивалась), заполняющий слева, окружение и экспозиция ACES подняты: лицо ≈ 235, боковина ≈ 238 в sRGB.
// Свет выше 238 сжимает render_cover_post.py (блики ≤ 245, без зон «в бумагу»)
const LIGHT_A = 'kl=22,32,60,2.6&rl=30,20,-30,0.4&fl=-25,-5,40,0.75&env=0.8&exp=1.3&ksh=6';
const DOOR = 'flat=1&dp=50,0.45,0.25,0.3';
const DOOR_SH = 0.55;   // доля тени листа дверцы от тени непрозрачного тела

// vp — окно в CSS-пикселях, pr — плотность; итог vp × pr
const SHOTS = {
  // А: щит почти целиком, вид спереди-справа (поворот 46°), дверца — узкой тонированной полосой слева; на обложке рез
  // проходит по правой боковине и по нижней крышке под нижним рядом модулей. 5 px на CSS-пиксель ≈ 18 px/мм на обложке.
  // blur — размытие тени на стене, px кадра (≈ 2 мм на обложке): свет мягкий, тень без жёсткого края
  // второй круг (после критика): камера опущена с +4 до −19 см (уровень низа щита) и смотрит ровно, без наклона вверх;
  // фокусное и расстояние прежние (fov 44,111 на кадр 1300 = 28° на 800), холст — окно 800 × 800 этого кадра (vf).
  // Зачем: при прежней камере и блоке ×0,95 бортик свободной кромки дверцы (ближайшая к камере точка) уходил на 3,4 мм
  // за нижний рез и оставлял у реза клин. С камеры на уровне низа щита нижняя кромка дверцы не «падает» в перспективе:
  // низ дверцы целиком в кадре, а ручка не уходит к сгибу (вертикали не сходятся). Щит наклонён на 0,05 (было 0,04)
  a: { vp: [800, 800], pr: 5, blur: 37, light: LIGHT_A, q: `v=pro-cl&o=0.42&ry=-0.80&rx=0.05&d=130&cx=0&cy=-19&ly=-19&fov=44.111&vf=1300,36&sh=0&${DOOR}&${LIGHT_A}&nopsu=1` },   // v4.3: nopsu — без «24V» и «12V»
  // Б: ближе и длиннофокусно (d 200, fov 18 — меньше перспективных искажений), поворот 52°, дверца уже;
  // на обложке в кадре крышка, экран и верхний ряд, рез проходит по нижнему ряду ниже ручек. 6 px на CSS-пиксель ≈ 18 px/мм
  // Б снят 26.12 (критик): дверца стоит ребром к камере и читается как пластиковая рейка. Кадр оставлен для истории, по умолчанию не рендерится
  b: { vp: [800, 800], pr: 6, blur: 36, q: `v=pro-cl&o=0.33&ry=-0.90&rx=0.04&d=200&cx=0&cy=4&ly=0&fov=18&sh=0&${DOOR}&${LIGHT}` },
};

function serve() {
  return new Promise((ok) => {
    const T = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.bin': 'application/octet-stream', '.json': 'application/json' };
    const srv = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      r.end(fs.readFileSync(f));
    });
    srv.listen(0, () => ok(srv));
  });
}

async function shot(b, port, vp, pr, q, file) {
  const p = await b.newPage({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: pr });
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  await p.goto(`http://localhost:${port}/output/buklet/src/render/box-cover.html?pr=${pr}&${q}`);
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 900000 });
  await p.waitForTimeout(300);
  fs.writeFileSync(file, await p.screenshot({ omitBackground: true }));
  const A = await p.evaluate(() => window.__A);
  await p.close();
  return A;
}

(async () => {
  const srv = await serve(), port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const argv = process.argv.slice(2);
    if (argv[0] === '--test') {
      const [, q, out, w = 700, h = 750, pr = 1] = argv;
      const A = await shot(b, port, [+w, +h], +pr, `${q}`, out);
      fs.writeFileSync(out.replace(/\.png$/, '.json'), JSON.stringify(A));
      console.log('ok', out);
      return;
    }
    const names = argv.length ? argv : ['a'];
    for (const n of names) {
      const S = { ...SHOTS[n], pr: process.env.PR ? +process.env.PR : SHOTS[n].pr };
      const t0 = Date.now();
      const A = await shot(b, port, S.vp, S.pr, S.q, path.join(RAW, `${n}-block.png`));
      await shot(b, port, S.vp, S.pr, `${S.q}&pass=wall&cast=box`, path.join(RAW, `${n}-wall-box.png`));
      await shot(b, port, S.vp, S.pr, `${S.q}&pass=wall&cast=door`, path.join(RAW, `${n}-wall-door.png`));
      fs.writeFileSync(path.join(RAW, `${n}.json`), JSON.stringify({ ...A, shot: S, light: S.light || LIGHT, doorShadow: DOOR_SH }));
      cp.execFileSync('python3', [path.join(__dirname, 'render_cover_post.py'), RAW, OUT, n, String(DOOR_SH), String(Math.round(S.blur * S.pr / SHOTS[n].pr))], { stdio: 'inherit' });
      console.log('ok', n, ((Date.now() - t0) / 1000).toFixed(0) + ' с');
    }
  } finally { await b.close(); srv.close(); }
})();
