// Картинка превью ссылки (og:image) 1200×630 из шаблона site/src/lab/og.html.
// node tools/render_og.cjs [out.jpg|out.png] [query]
// По умолчанию пишет site/src/assets/img/og.jpg (JPEG, качество 88). Контроллер рисуется из нашей 3D-модели.
// query выбирает компоновку и ракурс, например "l=b" или "l=a&ry=-0.4&d=80" (см. шапку og.html).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'site', 'src');
const out = path.resolve(process.argv[2] || path.join(root, 'assets', 'img', 'og.jpg'));
const qs = process.argv[3] || '';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});

srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    p.on('pageerror', (e) => console.log('pageerror:', e.message));
    await p.goto(`http://localhost:${srv.address().port}/lab/og.html?${qs}`);
    await p.waitForFunction(() => document.title === 'ready', null, { timeout: 300000 }); // программный WebGL с тенями рисует долго
    await p.waitForTimeout(300);
    const png = /\.png$/i.test(out);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await p.screenshot({ path: out, type: png ? 'png' : 'jpeg', ...(png ? {} : { quality: 88 }), clip: { x: 0, y: 0, width: 1200, height: 630 } });
    console.log('ok', out, Math.round(fs.statSync(out).size / 1024) + ' KB');
  } finally {
    await b.close();
    srv.close();
  }
});
