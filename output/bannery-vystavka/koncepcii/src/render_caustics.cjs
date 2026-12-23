// node render_caustics.cjs — каустика для фона ролл-апов: assets/caustics.png (2 px на мм, 850×2160 мм)
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const [w, h] = [1700, 4320];
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto('file://' + path.join(__dirname, `caustics.html?w=${w}&h=${h}&cell=1000&t=7.3`));
  await p.waitForFunction(() => document.title === 'ready');
  const url = await p.evaluate(() => document.getElementById('c').toDataURL('image/png'));
  fs.writeFileSync(path.join(__dirname, 'assets', 'caustics.png'), Buffer.from(url.split(',')[1], 'base64'));
  console.log('ok caustics', w, h);
  await b.close();
})();
