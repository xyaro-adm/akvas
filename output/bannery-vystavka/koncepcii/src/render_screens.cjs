// Экраны приложения с сайта (нарисованы в стиле сайта, с плашкой «Пример экрана» на баннере):
// assets/scr-pool.png — текущие данные, assets/scr-list.png — объекты списком. Источник: site/dist (главная, блок «Приложение»).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../../../../site/dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
srv.listen(0, async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 7 });
  // скрипты сайта не грузим: без них счётчики стоят на итоговых значениях, а 3D не нагружает рендер
  await p.route('**/*.js*', (r) => r.abort());
  await p.route('**/*.mp4', (r) => r.abort());
  await p.goto(`http://localhost:${srv.address().port}/`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.addStyleTag({ content: '.rv,.rv-ph{opacity:1!important;transform:none!important;filter:none!important} .phone{box-shadow:none!important} .gauge-m{transform:none!important}' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  const figs = p.locator('#prilozhenie .phones figure .phone');
  console.log('phones', await figs.count());
  for (const [i, name] of [[0, 'list'], [1, 'pool']]) {
    const el = figs.nth(i);
    await el.scrollIntoViewIfNeeded();
    await el.screenshot({ path: path.join(__dirname, 'assets', `scr-${name}.png`), omitBackground: true });
    console.log('ok', name);
  }
  await b.close(); srv.close();
});
