// Контуры надписи из файла шрифта (OTF/TTF/WOFF) → JSON: SVG-путь и полигоны для shapely.
//   node glyphs.js <шрифт> <текст> <высота цифр, мм> [трекинг, доля кегля] > out.json
// Координаты в мм, начало — левый край первой цифры на базовой линии (y вниз, как в SVG).
const opentype = require('./opentype.js');
const [fontPath, text, capMm, track = '0'] = process.argv.slice(2);
const buf = require('fs').readFileSync(fontPath);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

// кегль подбираем так, чтобы высота цифры «0» была ровно capMm
const probe = font.getPath('0', 0, 0, 1000).getBoundingBox();
const size = (+capMm) * 1000 / (probe.y2 - probe.y1);

const paths = [];
let x = 0;
const glyphs = font.stringToGlyphs(text);
glyphs.forEach((g, i) => {
  const p = g.getPath(x, 0, size);
  paths.push(p);
  let adv = g.advanceWidth * size / font.unitsPerEm;
  if (i < glyphs.length - 1) adv += font.getKerningValue(g, glyphs[i + 1]) * size / font.unitsPerEm;
  x += adv + (+track) * size;
});

// сплющиваем кривые в ломаные
function flatten(cmds, step = 0.25) {
  const rings = []; let cur = null, px = 0, py = 0, sx = 0, sy = 0;
  const seg = (fn, n) => { for (let i = 1; i <= n; i++) cur.push(fn(i / n)); };
  for (const c of cmds) {
    if (c.type === 'M') { if (cur && cur.length > 2) rings.push(cur); cur = [[c.x, c.y]]; px = sx = c.x; py = sy = c.y; }
    else if (c.type === 'L') { cur.push([c.x, c.y]); px = c.x; py = c.y; }
    else if (c.type === 'Q') {
      const n = Math.max(4, Math.ceil(Math.hypot(c.x - px, c.y - py) / step));
      const [x0, y0] = [px, py];
      seg((t) => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * c.x1 + t * t * c.x, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * c.y1 + t * t * c.y], n);
      px = c.x; py = c.y;
    } else if (c.type === 'C') {
      const n = Math.max(6, Math.ceil(Math.hypot(c.x - px, c.y - py) / step));
      const [x0, y0] = [px, py];
      seg((t) => {
        const u = 1 - t;
        return [u ** 3 * x0 + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x, u ** 3 * y0 + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y];
      }, n);
      px = c.x; py = c.y;
    } else if (c.type === 'Z') { if (cur && cur.length > 2) rings.push(cur); cur = null; px = sx; py = sy; }
  }
  if (cur && cur.length > 2) rings.push(cur);
  return rings;
}

const out = {
  size, width: x,
  glyphs: paths.map((p) => ({ d: p.toPathData(3), rings: flatten(p.commands), bbox: p.getBoundingBox() })),
};
process.stdout.write(JSON.stringify(out));
