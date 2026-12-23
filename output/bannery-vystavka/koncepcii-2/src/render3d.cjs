// 3D-бокс для ролл-апов «концепции-2»: обычные рендеры и контурные «чертёжные» (из заливки деталей и нормалей).
// node render3d.cjs [имя ...]   без имён — все. Файлы: assets/box-*.png (прозрачный фон), assets/line-*.png (контур).
// Модель сайта, страница box.html. Плотность: viewport × pr, для печати бокс шириной 400–500 мм ≈ 3000–4000 px.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../..');
const OUT = path.join(__dirname, 'assets');

const SHOTS = {
  // реальные рендеры
  'real-front': { vp: [1100, 1250], pr: 4, q: 'v=pro-cl&nodoor=1&ry=-0.28&rx=0.06&d=112&cy=3&ly=1.5' },
  'real-alarm': { vp: [1100, 1250], pr: 4, q: 'v=pro-cl&nodoor=1&ry=0.3&rx=0.06&d=112&cy=3&ly=1.5&l1=%D0%9D%D0%B0%D1%81%D0%BE%D1%81-1-%D0%90%D0%B2%D0%B0%D1%80%D0%B8%D1%8F&l2=%D0%A1%D1%83%D1%85%D0%BE%D0%B9%20%D1%85%D0%BE%D0%B4' },
  'real-door': { vp: [1400, 1150], pr: 4, q: 'v=pro-cl&o=0.75&ry=-0.5&rx=0.12&d=128&cy=6&ly=2' },
  'real-hero': { vp: [1100, 1250], pr: 4, q: 'v=pro-cl&nodoor=1&ry=-0.55&rx=0.16&d=110&cy=6&ly=1.5' },
  // контурные: разнесённый вид и вид спереди
  'line-explode': { vp: [1500, 1300], pr: 3, line: true, q: 'v=pro-cl&e=1&nodoor=1&ry=0.62&rx=0.22&d=150&cy=8&ly=0&cx=6' },
  'line-explode-b': { vp: [1500, 1300], pr: 3, line: true, q: 'v=pro-cl&e=1&ez=2.6&nodoor=1&ry=0.95&rx=0.2&d=175&cy=8&ly=0&cx=0' },
  'line-front': { vp: [1100, 1250], pr: 3, line: true, q: 'v=pro-cl&nodoor=1&ry=0&rx=0&d=262&cy=0&ly=0&fov=12' },
  'line-iso': { vp: [1100, 1250], pr: 3, line: true, q: 'v=pro-cl&nodoor=1&ry=-0.5&rx=0.22&d=118&cy=5&ly=0' },
};

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});

async function shot(b, S, mode) {
  const p = await b.newPage({ viewport: { width: S.vp[0], height: S.vp[1] }, deviceScaleFactor: S.pr });
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  const url = `http://localhost:${srv.address().port}/output/bannery-vystavka/koncepcii-2/src/box.html?pr=${S.pr}&mode=${mode}&${S.q}`;
  await p.goto(url);
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 300000 });
  await p.waitForTimeout(300);
  const png = await p.screenshot({ omitBackground: true });
  const A = await p.evaluate(() => window.__A);
  await p.close();
  if (mode !== 'normal') fs.writeFileSync(path.join(OUT, `_anchors-${mode}-${S.name}.json`), JSON.stringify(A));
  return png;
}

srv.listen(0, async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const name of names) {
      const S = { ...SHOTS[name], name };
      if (!S.line) {
        fs.writeFileSync(path.join(OUT, `box-${name}.png`), await shot(b, S, 'real'));
      } else {
        fs.writeFileSync(path.join(OUT, `_id-${name}.png`), await shot(b, S, 'id'));
        fs.writeFileSync(path.join(OUT, `_nrm-${name}.png`), await shot(b, S, 'normal'));
      }
      console.log('ok', name);
    }
  } finally { await b.close(); srv.close(); }
});
