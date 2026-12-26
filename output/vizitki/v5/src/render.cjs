// v5 визитки: кадры блока PRO Cl в щите IP40 под композицию визитки. Модель сайта (block3d.js) через box.html.
//   NODE_PATH=/opt/node-tools/node_modules node render.cjs shots.json [имя ...]   → r/<имя>.png + r/<имя>.json
// В отличие от рендерера стендов кадр НЕ обрезается по альфе: окно = кадр визитки с вылетами (96 × 56 мм),
// блок уходит за край кадра так, как задано камерой. Фон прозрачный, синий фон и тени кладёт bg.py.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '../../../..');
const OUT = path.join(__dirname, 'r');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream', '.json': 'application/json', '.glb': 'model/gltf-binary' };
function serve() {
  return new Promise((ok) => {
    const srv = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      r.end(fs.readFileSync(f));
    });
    srv.listen(0, () => ok(srv));
  });
}

(async () => {
  const SHOTS = JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8'));
  const names = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(SHOTS);
  const srv = await serve();
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const n of names) {
      const S = SHOTS[n];
      if (!S) throw new Error('нет кадра ' + n);
      const p = await b.newPage({ viewport: { width: S.vp[0], height: S.vp[1] }, deviceScaleFactor: S.pr });
      p.on('pageerror', (e) => console.log('pageerror:', e.message));
      p.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') console.log('console:', m.text()); });
      const q = Object.entries(S.q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
      await p.goto(`http://localhost:${srv.address().port}/output/vizitki/v5/src/box.html?pr=${S.pr}&${q}`);
      await p.waitForFunction(() => document.title === 'ready', null, { timeout: 900000 });
      await p.waitForTimeout(300);
      const raw = await p.screenshot({ omitBackground: true });
      const A = await p.evaluate(() => window.__A);
      await p.close();
      A.size = [S.vp[0] * S.pr, S.vp[1] * S.pr];
      fs.writeFileSync(path.join(OUT, `${n}.png`), raw);
      fs.writeFileSync(path.join(OUT, `${n}.json`), JSON.stringify(A));
      console.log('ok', n, A.size.join('×'));
    }
  } finally { await b.close(); srv.close(); }
})();
