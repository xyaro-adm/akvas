// Рендер стенда: пары ролл-апов рядом со стойкой с живым контроллером.
// node stend.cjs [d1|d2] → ../stend/<dir>-<пара>.png. Слева ролл-ап 2 (стройка), справа ролл-ап 1 (контроллер), дальше стойка.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../../../..');
const OUT = path.resolve(__dirname, '../stend');
const DIRS = { d1: 'd1-chertezh', d2: 'd2-krupno' };
// третий круг: L=v3-kontroller R=v3-stroitelstvo NAME=d2-v3 LAY=mid node stend.cjs d2 → ../stend/d2-v3.png (ролл-ап слева, справа, стойка между)
const PAIRS = process.env.L ? [[process.env.R, process.env.L]] : (process.env.PAIRS || '1a-2a,1b-2a,1c-2b').split(',').map((s) => s.split('-'));
// второй круг: PAIRS=1b-2i LAY=mid — стойка с контроллером между ролл-апами, стрелка 2-I смотрит на неё
const LAY = process.env.LAY || 'side';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
srv.listen(0, async () => {
  const port = srv.address().port;
  fs.mkdirSync(OUT, { recursive: true });
  const want = process.argv.slice(2).filter((a) => DIRS[a]);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const d of want.length ? want : Object.keys(DIRS)) {
    for (const [r1, r2] of PAIRS) {
      const rel = (v) => `/output/bannery-vystavka/koncepcii-2/${DIRS[d]}/${d}-${v}.png`;
      const p = await b.newPage({ viewport: { width: 2400, height: 1350 } });
      p.on('pageerror', (e) => console.log('  err', e.message));
      await p.goto(`http://localhost:${port}/output/bannery-vystavka/koncepcii-2/src/stend.html?l=${rel(r2)}&r=${rel(r1)}&cam=a&lay=${LAY}`);
      await p.waitForFunction('window.__done === true', null, { timeout: 240000 });
      const file = path.join(OUT, process.env.NAME ? `${process.env.NAME}.png` : `${d}-${r1}-${r2}.png`);
      await p.screenshot({ path: file });
      await p.close();
      console.log('ok', path.relative(ROOT, file));
    }
  }
  await b.close(); srv.close();
});
