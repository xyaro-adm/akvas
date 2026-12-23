// Рендер стенда: пара ролл-апов (ролл-ап 2 слева, ролл-ап 1 справа) и стол с живым контроллером.
// node render_stend.cjs [k1 k2 k3]  → ../<папка направления>/<k>-stend-<пара>.png
// второй круг K2: PAIRS=1b+2i LAYOUT=mid node render_stend.cjs k2 (стол с контроллером между ролл-апами)
// третий круг: FILES=k2-v3-kontroller.png+k2-v3-stroitelstvo.png OUT=k2-stend-v3.png LAYOUT=mid node render_stend.cjs k2
//   (FILES — точные имена: ролл-ап справа + ролл-ап слева; OUT — имя файла стенда)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../../../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const DIRS = { k1: 'k1-vitrina', k2: 'k2-glubina', k3: 'k3-vaterliniya' };
const PAIRS = process.env.FILES ? [process.env.FILES.split('+')] : (process.env.PAIRS ? process.env.PAIRS.split(',').map((s) => s.split('+')) : [['1a', '2a'], ['1b', '2a'], ['1v', '2b']]);
srv.listen(0, async () => {
  const which = process.argv.slice(2).filter((a) => DIRS[a]);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const base = `http://localhost:${srv.address().port}`;
  for (const k of which.length ? which : Object.keys(DIRS)) {
    for (const [r1, r2] of PAIRS) {
      const rel = `/output/bannery-vystavka/koncepcii/${DIRS[k]}/`;
      const f1 = process.env.FILES ? r1 : fs.readdirSync(path.join(root, rel)).find((n) => n.startsWith(`${k}-${r1}-`));
      const f2 = process.env.FILES ? r2 : fs.readdirSync(path.join(root, rel)).find((n) => n.startsWith(`${k}-${r2}-`));
      const p = await b.newPage({ viewport: { width: 2400, height: 1600 } });
      p.on('console', (m) => { if (m.type() === 'error') console.log('  console:', m.text()); });
      p.on('pageerror', (e) => console.log('  error:', e.message));
      await p.goto(`${base}/output/bannery-vystavka/koncepcii/src/stend.html?r1=${rel + f1}&r2=${rel + f2}${process.env.LAYOUT ? '&layout=' + process.env.LAYOUT : ''}`);
      await p.waitForFunction(() => document.title === 'ready', null, { timeout: 280000 });
      const out = path.join(root, rel, process.env.OUT || `${k}-stend-${r2}-${r1}.png`);
      await p.screenshot({ path: out });
      await p.close();
      console.log('ok', path.relative(root, out));
    }
  }
  await b.close(); srv.close();
});
