// Один кадр техсхемы: node shot.cjs "<параметры render.html>" <файл.png>
// NODE_PATH=/opt/node-tools/node_modules node output/tehshema/src/shot.cjs "w=1600&h=900&ao=0" /tmp/x.png
// Используется и как модуль из render.cjs (функции serve, launch, shot).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream', '.json': 'application/json' };

function serve() {
  return new Promise((ok) => {
    const srv = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      r.end(fs.readFileSync(f));
    });
    srv.listen(0, () => ok(srv));
  });
}
const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=8192'] });

// снимает холст целиком (в полном разрешении w·pr × h·pr), возвращает { png, anchors, ms }
async function shot(browser, port, query) {
  const qs = new URLSearchParams(query);
  const w = +(qs.get('w') || 1600), h = +(qs.get('h') || 900);
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  p.on('console', (m) => { if ((m.type() === 'warning' || m.type() === 'error') && !/GL Driver|GPU stall|swiftshader|WebGL/i.test(m.text())) console.log('console:', m.text()); });
  await p.goto(`http://localhost:${port}/output/tehshema/src/render.html?${query}`);
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 1800000, polling: 1000 });
  const res = await p.evaluate(async () => {
    const c = document.getElementById('c');
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { b64: btoa(s), anchors: window.ANCHORS, ms: window.RENDER_MS };
  });
  await p.close();
  return { png: Buffer.from(res.b64, 'base64'), anchors: res.anchors, ms: res.ms };
}

module.exports = { serve, launch, shot, ROOT };

if (require.main === module) {
  (async () => {
    const [query = 'w=1600&h=900&ao=0', out = path.join(ROOT, 'output/tehshema/src/test.png')] = process.argv.slice(2);
    const srv = await serve();
    const b = await launch();
    try {
      const t = Date.now();
      const r = await shot(b, srv.address().port, query);
      fs.writeFileSync(out, r.png);
      fs.writeFileSync(out.replace(/\.png$/, '.anchors.json'), JSON.stringify(r.anchors, null, 1));
      console.log('ok', out, Math.round(r.png.length / 1024) + ' KB', 'render', Math.round(r.ms) + ' ms', 'total', Date.now() - t + ' ms');
    } finally {
      await b.close();
      srv.close();
    }
  })();
}
