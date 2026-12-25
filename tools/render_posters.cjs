// Постеры 3D-модели для сайта: картинки, которые стоят на месте живой сцены, пока она грузится,
// и рендеры версий на /bloki. Рисуются из той же модели (site/src/lab/block.html), фон прозрачный.
// node tools/render_posters.cjs [имя ...]   без имён — все; имена: hero, inside, aquaservice, plus, pro, pro-cl
// Кадр: модель обрезается по непрозрачным пикселям и вписывается в размер файла с полями, как у прежних постеров.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'site', 'src');
const img = path.join(root, 'assets', 'img');

// q — параметры lab/block.html, size — размер файла, pad — поля [верх, право, низ, лево].
// Щиты IP40: Aquaservice и Plus на 18 модулей в один ряд, PRO и PRO Cl на 24 модуля (две рейки по 12).
// Рендеры версий в одном масштабе: ширина файла пропорциональна ширине щита (на сайте --w = ширина / 835),
// поэтому однорядный щит 835×473, двухрядный, он уже и выше, 619×644.
// «Что внутри»: без дверцы и с еле видной крышкой, иначе светлый контроллер за двумя слоями пластика блёкнет.
const POSTERS = {
  // hero: обрезка закреплена (crop, в пикселях рендера 2800×2000), чтобы кадр не зависел от покачивания модели;
  // живая сцена на главной ставит камеру по тому же кадру (HERO_FRAME в scene.js). При смене q или crop
  // перенесите туда строку frame из вывода, а дверцу и камеру — в HERO_DOOR и hero().
  hero: { file: 'hero-poster.webp', size: [992, 717], pad: [0, 30, 0, 30], crop: [290, 300, 1950, 1500], q: 'v=pro-cl&o=0.7&ry=-0.42&rx=0.1&d=135&cy=6.5&ly=2.5' },
  inside: { file: 'inside-poster.webp', size: [960, 669], pad: [14, 14, 14, 14], q: 'v=pro-cl&e=1&nodoor=1&gh=0.14&ry=-0.7&rx=0.14&d=112&cy=6&ly=2' },
  aquaservice: { file: 'blok-aquaservice.webp', size: [835, 473], pad: [11, 29, 7, 29], q: 'v=aquaservice&nodoor=1&acc=1&ry=-0.42&d=110' },
  plus: { file: 'blok-plus.webp', size: [835, 473], pad: [11, 29, 7, 29], q: 'v=plus&nodoor=1&acc=1&ry=-0.42&d=110' },
  pro: { file: 'blok-pro.webp', size: [619, 644], pad: [11, 29, 7, 29], q: 'v=pro&nodoor=1&acc=1&ry=-0.42&d=110' },
  'pro-cl': { file: 'blok-pro-cl.webp', size: [619, 644], pad: [11, 29, 7, 29], q: 'v=pro-cl&nodoor=1&acc=1&ry=-0.42&d=110' },
};

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});

// обрезка по альфе и вписывание в кадр делаются в браузере: canvas умеет WebP с прозрачностью.
// crop — готовый прямоугольник обрезки [x, y, ш, в] в пикселях рендера; без него — по альфе.
// Возвращает и кадр камеры в пикселях постера (frame): по нему живая сцена встаёт точно на постер.
async function fit(page, png, [w, h], [pt, pr, pb, pl], crop) {
  return page.evaluate(async ({ src, w, h, pt, pr, pb, pl, crop }) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const alpha = [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
    if (crop) { x0 = crop[0]; y0 = crop[1]; x1 = x0 + crop[2] - 1; y1 = y0 + crop[3] - 1; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const k = Math.min((w - pl - pr) / bw, (h - pt - pb) / bh);
    const o = document.createElement('canvas');
    o.width = w; o.height = h;
    const og = o.getContext('2d');
    og.imageSmoothingQuality = 'high';
    const dw = bw * k, dh = bh * k;
    const ox = pl + (w - pl - pr - dw) / 2, oy = pt + (h - pt - pb - dh) / 2;
    og.drawImage(c, x0, y0, bw, bh, ox, oy, dw, dh);
    const r = (v) => Math.round(v * 100) / 100;
    const frame = [r(ox - x0 * k), r(oy - y0 * k), r(c.width * k), r(c.height * k)];
    return { url: o.toDataURL('image/webp', 0.86), alpha, frame };
  }, { src: 'data:image/png;base64,' + png.toString('base64'), w, h, pt, pr, pb, pl, crop });
}

srv.listen(0, async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(POSTERS);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const name of names) {
      const P = POSTERS[name];
      if (!P) { console.log('нет такого постера:', name); continue; }
      // рисуем вдвое крупнее итогового размера: после уменьшения края чище
      const p = await b.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2 });
      p.on('pageerror', (e) => console.log('pageerror:', e.message));
      await p.goto(`http://localhost:${srv.address().port}/lab/block.html?bg=none&${P.q}`);
      await p.waitForFunction(() => document.title === 'ready', null, { timeout: 300000 }); // программный WebGL с тенями рисует долго
      await p.waitForTimeout(200);
      const png = await p.screenshot({ omitBackground: true });
      const { url, alpha, frame } = await fit(p, png, P.size, P.pad, P.crop);
      const out = path.join(img, P.file);
      fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
      console.log('ok', path.relative(process.cwd(), out), P.size.join('×'), Math.round(fs.statSync(out).size / 1024) + ' KB', 'alpha', alpha.join(','), 'frame', frame.join(','));
      await p.close();
    }
  } finally {
    await b.close();
    srv.close();
  }
});
