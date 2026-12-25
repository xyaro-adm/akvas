// v4: пара ролл-апов на стенде (как на выставке): слева «Контроллер», между ними стойка с живым блоком, справа «Строительство».
// NODE_PATH=/opt/node-tools/node_modules node stend.cjs [d2|k2 ...] → ../para-<тема>.png
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { serve } = require('./lib.cjs');
const OUT = path.resolve(__dirname, '..');
(async () => {
  const srv = await serve();
  const port = srv.address().port;
  const want = process.argv.slice(2).length ? process.argv.slice(2) : ['d2', 'k2'];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const th of want) {
      const rel = (n) => `/output/bannery-vystavka/v4/${th}-${n}.png?${Date.now()}`;
      const p = await b.newPage({ viewport: { width: 2400, height: 1350 } });
      p.on('pageerror', (e) => console.log('  err', e.message));
      await p.goto(`http://localhost:${port}/output/bannery-vystavka/v4/src/stend.html?l=${encodeURIComponent(rel('kontroller'))}&r=${encodeURIComponent(rel('stroitelstvo'))}&cam=a&lay=mid&o=1&pr=1.25`);
      await p.waitForFunction('window.__done === true', null, { timeout: 600000 });
      const file = path.join(OUT, `para-${th}.png`);
      await p.screenshot({ path: file });
      await p.close();
      console.log('ok', path.relative(OUT, file));
    }
  } finally { await b.close(); srv.close(); }
})();
