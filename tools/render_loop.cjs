// Зацикленный ролик контроллера из нашей 3D-модели (без генерации).
// node tools/render_loop.cjs <outdir> [lab-query] [frames]
// 1) снимает фон сцены с собранной страницы /bloki (site/dist, сначала `node build.mjs` в site/);
// 2) снимает кадры site/src/lab/loop.html с прозрачным фоном. Склейка и кодирование: tools/render_loop.py.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const site = path.join(__dirname, '..', 'site');
const out = path.resolve(process.argv[2] || 'loop');
const qs = process.argv[3] || 'v=pro-cl';
const N = +(process.argv[4] || 240);
const SEL = process.env.SEL || '#pro-cl .tier-scene';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  const base = u.startsWith('/lab/') ? path.join(site, 'src') : path.join(site, 'dist');
  let f = path.join(base, u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(site) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
}).listen(4181);

(async () => {
  fs.mkdirSync(path.join(out, 'frames'), { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  // фон: та же сцена на странице, без картинки
  const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await pg.goto('http://localhost:4181/bloki/');
  const el = pg.locator(SEL);
  await el.scrollIntoViewIfNeeded();
  await pg.waitForTimeout(1500);
  await pg.evaluate((s) => { const e = document.querySelector(s); e.classList.add('in'); e.querySelectorAll('img,video').forEach((m) => { m.style.transition = 'none'; m.style.transform = 'none'; }); }, SEL);
  await pg.waitForTimeout(300);
  await el.screenshot({ path: path.join(out, 'ref.png') });
  // прячем картинку или ролик; класс ролика снимаем, чтобы вернулась CSS-тень под контроллером
  await pg.evaluate((s) => { const e = document.querySelector(s); e.classList.remove('tier-scene--video'); e.querySelectorAll('img,video').forEach((m) => (m.style.visibility = 'hidden')); }, SEL);
  await el.screenshot({ path: path.join(out, 'bg.png') });
  const box = await el.boundingBox();
  fs.writeFileSync(path.join(out, 'box.json'), JSON.stringify(box));
  await pg.close();
  // кадры
  const png = fs.readFileSync(path.join(out, 'bg.png')); // кадр того же размера, что фон
  const p = await b.newPage({ viewport: { width: png.readUInt32BE(16) / 2, height: png.readUInt32BE(20) / 2 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  await p.goto(`http://localhost:4181/lab/loop.html?${qs}`);
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
  const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
  for (let i = 0; i < N; i++) {
    if (only && !only.includes(i)) continue;
    await p.evaluate(([i, n]) => window.frame(i, n), [i, N]);
    await p.screenshot({ path: path.join(out, 'frames', `f${String(i).padStart(4, '0')}.png`), omitBackground: true });
  }
  await b.close(); srv.close();
  console.log('ok', box);
})();
