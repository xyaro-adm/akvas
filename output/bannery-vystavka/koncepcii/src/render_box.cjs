// Рендер 3D-бокса для ролл-апов в печатном разрешении. Модель та же, что на сайте (site/src/lab/block.html).
// node render_box.cjs [имя ...]   без имён — все. Файлы: assets/box-*.png, фон прозрачный, обрезка по альфе.
// Размер рендера: viewport × dsf. Для печати 150 dpi бокс шириной 500 мм ≈ 3000 px.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../../../../site/src');
const out = path.join(__dirname, 'assets');

const BOXES = {
  // PRO Cl с приоткрытой дверцей, ракурс как на первом экране сайта
  'pro-cl-door': { vp: [1400, 1000], dsf: 5, q: 'v=pro-cl&o=0.7&ry=-0.42&rx=0.1&d=122&cy=6.5&ly=2.5' },
  // PRO Cl почти анфас, без дверцы: для тёмного фона
  'pro-cl-front': { vp: [1000, 1100], dsf: 5, q: 'v=pro-cl&nodoor=1&ry=-0.22&rx=0.05&d=118&cy=3&ly=0.5' },
  // крупный план: верхняя часть бокса с дисплеем, кадр режется рамкой баннера
  // крупный план: тот же бокс почти анфас, очень крупно; кадр режется рамкой баннера при вёрстке
  'pro-cl-macro': { vp: [1000, 1100], dsf: 7, q: 'v=pro-cl&nodoor=1&ry=-0.16&rx=0.06&d=96&cy=4&ly=1.5&sh=0' },
  // четыре версии для ряда «Версии» (в одном масштабе, как на сайте)
  aquaservice: { vp: [1400, 900], dsf: 3, q: 'v=aquaservice&nodoor=1&ry=-0.42&d=110' },
  plus: { vp: [1400, 900], dsf: 3, q: 'v=plus&nodoor=1&ry=-0.42&d=110' },
  pro: { vp: [1400, 900], dsf: 3, q: 'v=pro&nodoor=1&ry=-0.42&d=110' },
  'pro-cl-small': { vp: [1400, 900], dsf: 3, q: 'v=pro-cl&nodoor=1&ry=-0.42&d=110' },
};

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});

srv.listen(0, async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(BOXES);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const name of names) {
      const B = BOXES[name];
      const p = await b.newPage({ viewport: { width: B.vp[0], height: B.vp[1] }, deviceScaleFactor: B.dsf });
      p.on('pageerror', (e) => console.log('pageerror:', e.message));
      await p.goto(`http://localhost:${srv.address().port}/lab/block.html?bg=none&${B.q}`);
      await p.waitForFunction(() => document.title === 'ready', null, { timeout: 180000 });
      await p.waitForTimeout(300);
      const png = await p.screenshot({ omitBackground: true });
      const file = path.join(out, `box-${name}.png`);
      fs.writeFileSync(file, png);
      console.log('ok', name);
      await p.close();
    }
  } finally { await b.close(); srv.close(); }
});
