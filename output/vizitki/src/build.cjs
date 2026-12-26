// Визитка Аквасервиса, версия 4.1: печатное продолжение сайта aquaservice.pro. Один вариант (A «Первый экран»):
// тёмно-синяя сторона (стр. 1) и светлая (стр. 2).
//
//   NODE_PATH=/opt/node-tools/node_modules node output/vizitki/src/build.cjs [preview]
//
// Как собирается печатный файл:
//  1. bg.py рисует растр каждой стороны прямо в CMYK, 13 px/мм (330,2 dpi): тёмно-синий фон со свечением,
//     рендер щита IP40 через профиль ISO Coated v2 300 %, тени. Светлая сторона — чистая бумага 0/0/0/0.
//  2. Векторный слой (текст, знак, линии, QR, точка) вёрстается в HTML, Chromium печатает PDF. Цвета в HTML —
//     условные коды; pdf.py меняет их на точные CMYK-плашки из палитры, а картинку-заглушку — на CMYK-растр.
//     Шрифт Inter Tight Chromium встраивает контурами глифов (Type3), потом pdf.py переводит весь текст в кривые.
//  3. Каждый текстовый блок сборка меряет по краске в том же PDF, что идёт в печать: блок на отдельной странице,
//     рамка краски — Ghostscript bbox; базовая линия — по низу пробной «H» на нужной строке. Потом двигает блок
//     (transform, точность до тысячных мм), чтобы краска встала на линию поля или на заданный просвет. 4 прохода.
//  4. check.py растрирует готовый PDF через Ghostscript и проверяет поля, суммы красок, QR, полосы.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const Lx = require('./layout.cjs');
const { W, H, B, PAL } = Lx;

const SRC = __dirname, OUT = path.resolve(SRC, '..'), GEN = path.join(SRC, 'gen');
const PY = 'python3';
fs.mkdirSync(GEN, { recursive: true });
const K = 25.4 / 72;                                  // pt → мм
const CAP = 1490 / 2048, XH = 1118 / 2048;            // метрики Inter Tight
const f3 = (v) => (+v).toFixed(3);
const SIDES = ['dark', 'light'];
const KIND = { dark: 'dark', light: 'light' };

// ---------- цвета ----------
// pdf: условные RGB-коды, их pdf.py заменит на CMYK. rgb: цветопроба палитры через профиль (для предпросмотра).
const NAMES = Object.keys(PAL);
const CODE = Object.fromEntries(NAMES.map((n, i) => [n, [3 + i * 7, 11 + i * 5, 29 + i * 3]]));
let PROOF = null;
function proofColors() {
  if (PROOF) return PROOF;
  const out = cp.execFileSync(PY, [path.join(SRC, 'pdf.py'), 'proof', ...NAMES.map((n) => PAL[n].join(','))]).toString();
  const arr = JSON.parse(out);
  PROOF = Object.fromEntries(NAMES.map((n, i) => [n, arr[i]]));
  return PROOF;
}
const colorCSS = (mode) => `:root{${NAMES.map((n) => `--${n}:${mode === 'pdf' ? `rgb(${CODE[n].join(',')})` : proofColors()[n]}`).join(';')}}`;

// ---------- логотип: пути из SVG сайта, цвет подставляется ----------
function logoPaths() {
  const s = fs.readFileSync(path.join(SRC, 'assets', 'logo-white.svg'), 'utf8');
  const out = [];
  for (const m of s.matchAll(/<path ([^>]*?)\/>/g)) {
    const a = m[1];
    const d = (a.match(/ d="([^"]+)"/) || [])[1];
    if (!d) continue;
    const fill = (a.match(/fill="([^"]+)"/) || [])[1], stroke = (a.match(/stroke="([^"]+)"/) || [])[1];
    const sw = (a.match(/stroke-width="([^"]+)"/) || [])[1];
    const lj = (a.match(/stroke-linejoin="([^"]+)"/) || [])[1], lc = (a.match(/stroke-linecap="([^"]+)"/) || [])[1];
    if ((!fill || fill === 'none') && (!stroke || stroke === 'none')) continue;
    // часть знака: рамка (штрих 200), волны (штрих 71), буквы AQUA (заливка выше y 3000), SERVICE (ниже)
    const ys = [...d.matchAll(/-?[\d.]+,(-?[\d.]+)/g)].map((q) => +q[1]);
    const part = sw === '200' ? 'frame' : sw === '71' ? 'wave' : Math.min(...ys) < 3000 ? 'aqua' : 'service';
    out.push({ d, fill: fill && fill !== 'none', stroke: stroke && stroke !== 'none', sw, lj, lc, part });
  }
  const cnt = (p) => out.filter((q) => q.part === p).length;
  if (cnt('frame') !== 1 || cnt('wave') !== 3 || cnt('aqua') !== 1 || cnt('service') !== 2) throw new Error('логотип: неожиданный состав путей');
  return out;
}
const LOGO = logoPaths();

// ---------- QR ----------
const QRM = JSON.parse(cp.execFileSync(PY, ['-c', `import segno,json;q=segno.make(${JSON.stringify(Lx.TX.qr)},error='m',micro=False,boost_error=False);print(json.dumps({'v':q.version,'e':q.error,'m':[''.join('1' if c else '0' for c in r) for r in q.matrix]}))`]).toString());

// ---------- вектор ----------
function svgEl(e) {
  const col = `var(--${e.col})`;
  if (e.kind === 'logo') {
    const k = e.h / 4801;
    const p = LOGO.filter((q) => !e.parts || e.parts.includes(q.part)).map((q) => `<path d="${q.d}" style="fill:${q.fill ? col : 'none'};stroke:${q.stroke ? col : 'none'};stroke-width:${q.sw || 0};stroke-linejoin:${q.lj || 'miter'};stroke-linecap:${q.lc || 'butt'}"/>`).join('');
    return `<g data-m="${e.id}" transform="translate(${f3(e.x)} ${f3(e.y)}) scale(${k.toFixed(8)}) translate(-200 -250)">${p}</g>`;
  }
  if (e.kind === 'qr') {
    const n = QRM.m.length, u = e.s / n;
    let d = '';
    QRM.m.forEach((row, y) => {
      let x = 0;
      while (x < n) {
        if (row[x] === '1') { let x1 = x; while (x1 < n && row[x1] === '1') x1++; d += `M${f3(e.x + x * u)} ${f3(e.y + y * u)}h${f3((x1 - x) * u)}v${f3(u)}h${f3(-(x1 - x) * u)}z`; x = x1; } else x++;
      }
    });
    return `<path data-m="${e.id}" d="${d}" style="fill:${col}"/>`;
  }
  if (e.kind === 'wave') {
    // значок волны из надзаголовка сайта (viewBox 22 × 8): ширина e.w по краске, штрих e.sw
    const k = (e.w - e.sw) / 20;                                  // путь от x=1 до x=21
    const x0 = e.x + e.sw / 2 - 1 * k, y0 = e.cy - 2.5 * k;       // середина размаха (y 1…4) на e.cy
    return `<path data-m="${e.id}" d="M1 4c2.5 0 2.5-3 5-3s2.5 3 5 3 2.5-3 5-3 2.5 3 5 3" transform="translate(${f3(x0)} ${f3(y0)}) scale(${k.toFixed(6)})" style="fill:none;stroke:${col};stroke-width:${(e.sw / k).toFixed(4)};stroke-linecap:round;stroke-linejoin:round"/>`;
  }
  if (e.kind === 'dot') return `<circle data-m="${e.id}" cx="${f3(e.cx)}" cy="${f3(e.cy)}" r="${f3(e.r)}" style="fill:${col}"/>`;
  if (e.kind === 'rect') return `<rect data-m="${e.id}" x="${f3(e.x0)}" y="${f3(e.y0)}" width="${f3(e.x1 - e.x0)}" height="${f3(e.y1 - e.y0)}" style="fill:${col}"/>`;
  throw new Error('svg kind ' + e.kind);
}
function svgInk(e) {
  if (e.kind === 'logo') return [e.x, e.y, e.x + e.h * Lx.LOGO_K, e.y + e.h];
  if (e.kind === 'qr') return [e.x, e.y, e.x + e.s, e.y + e.s];
  if (e.kind === 'dot') return [e.cx - e.r, e.cy - e.r, e.cx + e.r, e.cy + e.r];
  if (e.kind === 'rect') return [e.x0, e.y0, e.x1, e.y1];
  return null;   // волну меряем снимком
}

// ---------- текст ----------
// POS[side:id] = { left, top } в мм от реза; OFF = смещения краски и базовых линий от угла блока (из прошлого замера)
const POS = {}, OFF = {};
let FROZEN = false;          // после последнего замера положения не пересчитываем: PDF = то, что измерено
function textHTML(side, e, opts) {
  const key = `${side}:${e.id}`;
  const o = OFF[key] || { ink: null, base: null };
  const ptmm = e.pt * K;
  const lhmm = e.lhmm || (e.lh || 1.2) * ptmm;
  const n = e.lines.length;
  // первая оценка смещений по метрикам (до замера)
  const asc = 1984 / 2048, desc = 494 / 2048;
  const b0 = (lhmm - (asc + desc) * ptmm) / 2 + asc * ptmm;
  const base = o.base || e.lines.map((_, i) => b0 + i * lhmm);
  const cap = o.cap || base.map((v) => v - CAP * ptmm);
  const ink = o.ink || [0, b0 - CAP * ptmm, 30, base[n - 1] + 0.2 * ptmm];
  let left, top;
  const x = e.x, y = e.y;
  if (FROZEN) ({ left, top } = POS[key]);
  else if (x.l != null) left = x.l - ink[0];
  else if (x.r != null) left = x.r - ink[2];
  if (FROZEN) { /* как измерено */ } else if (y.t != null) top = y.t - ink[1];
  else if (y.b != null) top = y.b - ink[3];
  else if (y.base != null) top = y.base - base[n - 1];
  else if (y.baseAt != null) top = y.baseAt[1] - base[y.baseAt[0]];
  else if (y.cap != null) top = y.cap - cap[0];
  else if (y.mid != null) top = y.mid + CAP * ptmm / 2 - base[0];
  else if (y.midx != null) top = y.midx + XH * ptmm / 2 - base[0];
  POS[key] = { left, top };
  const unit = e.unit ? `<span class="u" style="font-size:${e.unit.pt}pt;font-weight:${e.unit.wt};letter-spacing:0;margin-left:${e.unit.gap}mm">${e.unit.txt}</span>` : '';
  const probe = opts && opts.probe != null;
  const hid = (t) => `<span style="visibility:hidden">${t}</span>`;
  const body = e.lines.map((l, i) => {
    if (!probe) return `${Lx.nb(l)}${i === n - 1 ? unit : ''}`;
    const ch = opts.ch || 'H';                 // «H»: верх прописных и базовая; «н»: верх строчных (плоский)
    return `${i === opts.probe ? ch : hid(ch)}${i === n - 1 && unit ? hid(unit) : ''}`;
  }).join('<br>');
  // позиция переносом слоя (transform): Chromium в PDF привязывает базовые линии к целому пикселю внутри слоя,
  // а сдвиг слоя пишет дробным. Так блок двигается с точностью до тысячных мм, а не шагом 0,26 мм.
  const st = [`left:0`, `top:0`, `transform:translate(${f3(left + B)}mm,${f3(top + B)}mm)`, `font-size:${e.pt}pt`, `line-height:${f3(lhmm)}mm`,
    `font-weight:${e.wt}`, `letter-spacing:${e.ls || 0}em`, `color:var(--${e.col})`,
    e.tab ? 'font-variant-numeric:tabular-nums' : ''].filter(Boolean).join(';');
  return `<p class="t" data-m="${e.id}" style="${st}">${body}</p>`;
}

function fontCSS() {
  const f = (n) => 'file://' + path.join(SRC, 'assets', 'fonts', n);
  return `@font-face{font-family:IT;font-weight:100 900;src:url(${f('inter-tight-cyrillic-wght-normal.woff2')}) format('woff2');unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
@font-face{font-family:IT;font-weight:100 900;src:url(${f('inter-tight-latin-wght-normal.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:IT;font-weight:100 900;src:url(${f('inter-tight-latin-ext-wght-normal.woff2')}) format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:IT;font-weight:100 900;src:url(${f('inter-tight-l-wght-normal.woff2')}) format('woff2');unicode-range:U+006C}`;
}

// SVG на всю страницу: 363 × 212 css px (целые, без привязки к пикселю), 1 единица = 1 мм, начало — угол реза
const SVGW = 363, SVGH = 212, VBW = SVGW * 25.4 / 96, VBH = SVGH * 25.4 / 96;
const svgPage = (inner) => `<svg class="g" xmlns="http://www.w3.org/2000/svg" viewBox="${-B} ${-B} ${f3(VBW)} ${f3(VBH)}" preserveAspectRatio="xMinYMin meet">${inner}</svg>`;
function pageShell(body, mode, extraCSS = '') {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fontCSS()}
${colorCSS(mode === 'pdf' ? 'pdf' : 'rgb')}
@page{size:${W + 2 * B}mm ${H + 2 * B}mm;margin:0}
html,body{margin:0;padding:0;width:${W + 2 * B}mm;background:transparent}
body{position:relative;font-family:IT;-webkit-font-smoothing:antialiased;font-kerning:normal;text-rendering:geometricPrecision}
svg.g{position:absolute;left:0;top:0;width:${SVGW}px;height:${SVGH}px}
.t{position:absolute;margin:0;white-space:nowrap;transform-origin:0 0}
.t .u{font-variant-numeric:normal}
${extraCSS}
</style></head><body>
${body}
</body></html>`;
}
function pageHTML(side, els, mode) {
  const svgs = els.filter((e) => e.kind).map(svgEl).join('\n');
  const texts = els.filter((e) => !e.kind).map((e) => textHTML(side, e)).join('\n');
  // светлая сторона — бумага 0/0/0/0: подложку в PDF не кладём вовсе
  const bg = KIND[side] === 'light' ? '' : `<image data-bg="1" href="file://${path.join(GEN, side + '-rgb.png')}" x="${-B}" y="${-B}" width="${W + 2 * B}" height="${H + 2 * B}" preserveAspectRatio="none"/>`;
  return pageShell(`<div style="position:relative;width:${W + 2 * B}mm;height:${H + 2 * B}mm;overflow:hidden">${svgPage(bg + svgs)}${texts}</div>`, mode);
}

// ---------- раскладка ----------
function sideLayout(side, M) {
  return side === 'dark' ? Lx.sideDark(M) : Lx.sideLight(M);
}

function bgSpec(lays) {
  const ctrl = { right: Lx.CTRL.right, y: Lx.CTRL.y, h: Lx.CTRL.h, shadows: Lx.CTRL_SHADOWS };
  return {
    sides: SIDES.map((s) => (KIND[s] === 'light' ? { name: s, kind: 'light' } : { name: s, kind: 'dark', glow: Lx.GLOW_DARK, controller: ctrl })),
  };
}

// ---------- замеры ----------
// Меряем в том же PDF, что идёт в печать: на каждой странице один блок (или проба базовой линии: «H» на нужной
// строке, низ «H» = базовая линия). Рамки краски — Ghostscript bbox (≈0,006 мм), белый текст тоже считается.
const PT = 72 / 25.4;
function gsBBoxes(pdf) {
  const r = cp.spawnSync('gs', ['-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=bbox', pdf], { encoding: 'utf8' });
  return [...r.stderr.matchAll(/%%HiResBoundingBox: ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)/g)].map((m) => m.slice(1).map(Number));
}
function mediaBoxes(pdf) {
  const out = cp.execFileSync(PY, ['-c', `import pikepdf,json,sys;p=pikepdf.open(sys.argv[1]);print(json.dumps([[float(v) for v in pg.MediaBox] for pg in p.pages]))`, pdf]).toString();
  return JSON.parse(out);
}
function measureHTML(side, els) {
  const pages = [], idx = [];
  for (const e of els) {
    if (e.kind === 'logo') {
      for (const part of ['aqua', 'service', 'wave']) { pages.push(svgPage(svgEl({ ...e, parts: [part] }))); idx.push([`${e.id}_${part}`, 'ink']); }
      continue;
    }
    if (e.kind && svgInk(e)) continue;
    if (e.kind) { pages.push(svgPage(svgEl(e))); idx.push([e.id, 'ink']); continue; }
    pages.push(svgPage('') + textHTML(side, e)); idx.push([e.id, 'ink']);
    e.lines.forEach((_, i) => { pages.push(svgPage('') + textHTML(side, e, { probe: i })); idx.push([e.id, 'base', i]); });
    e.lines.forEach((_, i) => { pages.push(svgPage('') + textHTML(side, e, { probe: i, ch: 'н' })); idx.push([e.id, 'xh', i]); });
  }
  const body = pages.map((p) => `<div class="pg">${p}</div>`).join('\n');
  return { html: pageShell(body, 'pdf', '.pg{position:relative;width:' + (W + 2 * B) + 'mm;height:' + (H + 2 * B) + 'mm;overflow:hidden;break-after:page}'), idx };
}
async function measureSide(page, side, els) {
  const { html, idx } = measureHTML(side, els);
  const file = path.join(GEN, `${side}-measure.html`), pdf = path.join(GEN, `${side}-measure.pdf`);
  fs.writeFileSync(file, html);
  await page.goto('file://' + file);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: pdf, width: `${W + 2 * B}mm`, height: `${H + 2 * B}mm`, printBackground: true, preferCSSPageSize: true });
  // буквы в кривые той же командой, что и печатный файл (pdf.py outline): меряем ровно ту геометрию, что уйдёт в печать
  const opdf = pdf.replace(/\.pdf$/, '-o.pdf');
  cp.execFileSync('gs', ['-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite', '-dNoOutputFonts', '-r9600', '-dCompatibilityLevel=1.6',
    '-dPDFSETTINGS=/prepress', '-dAutoRotatePages=/None', `-sOutputFile=${opdf}`, pdf]);
  const bbs = gsBBoxes(opdf), mbs = mediaBoxes(opdf);
  if (bbs.length !== idx.length) throw new Error(`${side}: страниц ${bbs.length}, ждали ${idx.length}`);
  const M = {}, base = {}, capt = {}, xht = {};
  for (const e of els) if (e.kind && svgInk(e)) M[e.id] = svgInk(e);
  idx.forEach(([id, what, i], k) => {
    const [x0, y0, x1, y1] = bbs[k], hpt = mbs[k][3];
    if (x1 <= x0) throw new Error(`${side}:${id} пустая страница`);
    const bb = [x0 / PT - B, (hpt - y1) / PT - B, x1 / PT - B, (hpt - y0) / PT - B];
    if (what === 'ink') M[id] = bb;
    else if (what === 'xh') (xht[id] = xht[id] || [])[i] = bb[1];
    else { (base[id] = base[id] || [])[i] = bb[3]; (capt[id] = capt[id] || [])[i] = bb[1]; }
  });
  for (const e of els) {
    if (e.kind) continue;
    const key = `${side}:${e.id}`, p = POS[key], m = M[e.id];
    OFF[key] = { ink: [m[0] - p.left, m[1] - p.top, m[2] - p.left, m[3] - p.top], base: base[e.id].map((v) => v - p.top), cap: capt[e.id].map((v) => v - p.top) };
    const nl = base[e.id].length;
    M[e.id + '_base'] = base[e.id][nl - 1];
    M[e.id + '_base0'] = base[e.id][0];
    M[e.id + '_cap0'] = capt[e.id][0];
    M[e.id + '_capN'] = capt[e.id][nl - 1];
    base[e.id].forEach((v, i) => { M[`${e.id}_base${i}`] = v; M[`${e.id}_cap${i}`] = capt[e.id][i]; M[`${e.id}_xh${i}`] = xht[e.id][i]; });
  }
  return M;
}

async function layoutAll(browser) {
  const page = await browser.newPage();
  const res = {};
  for (const side of SIDES) {
    let M = {}, lay;
    for (let it = 0; it < 4; it++) {
      lay = sideLayout(side, M);
      lay.els.forEach((e) => { if (!e.kind) textHTML(side, e); });   // POS по текущим смещениям
      M = await measureSide(page, side, lay.els);
    }
    // последний проход: раскладка по последнему замеру и её собственный замер — эти положения и идут в PDF,
    // поэтому линии (верх прописных, базовые) в layout.json точно те, что в печатном файле
    lay = sideLayout(side, M);
    M = await measureSide(page, side, lay.els);
    res[side] = { ...lay, M };
  }
  FROZEN = true;
  await page.close();
  return res;
}

// ---------- сборка ----------
async function main() {
  const mode = process.argv[2] || 'all';
  const browser = await chromium.launch();
  const lays = await layoutAll(browser);
  // фон пересчитывается, только если изменилось его описание (положение карточки, свечение, тени, рендер)
  // в описание входит и хеш самого bg.py: правка сетки или цветов в нём тоже пересчитывает фон
  const bgHash = require('crypto').createHash('sha1').update(fs.readFileSync(path.join(SRC, 'bg.py'))).digest('hex');
  const specTxt = JSON.stringify({ ...bgSpec(lays), bg_py_sha1: bgHash }, null, 1), specFile = path.join(GEN, 'spec.json'), doneFile = path.join(GEN, 'spec.done.json');
  fs.writeFileSync(specFile, specTxt);
  const fresh = fs.existsSync(doneFile) && fs.readFileSync(doneFile, 'utf8') === specTxt && SIDES.every((s) => fs.existsSync(path.join(GEN, `${s}-cmyk.tif`)));
  if (!fresh) {
    cp.execFileSync(PY, [path.join(SRC, 'bg.py'), specFile, GEN], { stdio: 'inherit' });
    fs.writeFileSync(doneFile, specTxt);
  } else console.log('фон не менялся, bg.py пропущен');
  const page = await browser.newPage({ viewport: { width: 364, height: 213 }, deviceScaleFactor: 600 / 96 });
  for (const side of SIDES) {
    const { els } = lays[side];
    els.forEach((e) => { if (!e.kind) textHTML(side, e); });
    if (mode === 'preview') {
      const fp = path.join(GEN, `${side}-preview.html`);
      fs.writeFileSync(fp, pageHTML(side, els, 'rgb'));
      await page.goto('file://' + fp);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(GEN, `${side}-preview.png`), clip: { x: 0, y: 0, width: (W + 2 * B) * 96 / 25.4, height: (H + 2 * B) * 96 / 25.4 } });
    } else {
      const fpdf = path.join(GEN, `${side}-pdf.html`);
      fs.writeFileSync(fpdf, pageHTML(side, els, 'pdf'));
      await page.goto('file://' + fpdf);
      await page.evaluate(() => document.fonts.ready);
      await page.pdf({ path: path.join(GEN, `${side}-raw.pdf`), width: `${W + 2 * B}mm`, height: `${H + 2 * B}mm`, printBackground: true, preferCSSPageSize: true });
    }
  }
  fs.writeFileSync(path.join(GEN, 'layout.json'), JSON.stringify(Object.fromEntries(SIDES.map((s) => [s, {
    M: lays[s].M, rhythm: lays[s].rhythm || null,
    els: lays[s].els.map((e) => ({ id: e.id, nm: e.nm, kind: e.kind || 'text', pt: e.pt, wt: e.wt, col: e.col, lines: e.lines, unit: e.unit || null })),
  }])), null, 1));
  await browser.close();
  if (mode === 'preview') return;
  const codes = Object.fromEntries(NAMES.map((n) => [CODE[n].join(','), PAL[n]]));
  fs.writeFileSync(path.join(GEN, 'codes.json'), JSON.stringify(codes));
  cp.execFileSync(PY, [path.join(SRC, 'pdf.py'), 'make', GEN, path.join(OUT, 'print')], { stdio: 'inherit' });
  cp.execFileSync(PY, [path.join(SRC, 'check.py'), GEN, path.join(OUT, 'print')], { stdio: 'inherit' });
}

main().catch((e) => { console.error(e); process.exit(1); });
