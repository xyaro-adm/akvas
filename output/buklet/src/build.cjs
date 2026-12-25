// Евробуклет Аквасервиса: сборка макетов, мокапов и печатных растров из HTML (Chromium через Playwright).
//
//   node build.cjs                 → обе концепции: развороты с отметками, чистые стороны, мокапы, общий лист
//   node build.cjs a | b           → только концепция A «Крупно» или B «Глубина»
//   node build.cjs print [a|b]     → печатные растры 301 × 214 мм, 350 dpi, и линии сгиба SVG в ../print/
//                                    (RGB; с ICC=/путь/ISOcoated_v2_300_eci.icc ещё PDF в CMYK без профиля внутри)
//
// Сборка поднимает локальный сервер на корне репозитория, поэтому все пути в вёрстке от корня (/output/..., /site/...).
// Проверки при каждой сборке: текст и логотипы внутри безопасной зоны (3 мм от реза, 4 мм от сгиба),
// переполнение блоков, минимальный кегль, реальное разрешение фото и рендера блока.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { SIDES, FOLDS, BLEED, TRIM, SAFE_TRIM, SAFE_FOLD, P } = require('./lib.cjs');

const ROOT = path.resolve(__dirname, '../../..');
const SRC = __dirname, OUT = path.resolve(__dirname, '..');
const CONCEPTS = { a: require('./a.cjs'), b: require('./b.cjs') };
const MM = 96 / 25.4; // CSS px в мм

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});
const url = (f) => `http://localhost:${srv.address().port}/${path.relative(ROOT, f).split(path.sep).join('/')}`;

// ---------- лист одной стороны ----------
function sheet(K, side, guides) {
  const S = SIDES[side];
  const last = S.panels.length - 1;
  const panels = S.panels.map((p, i) => {
    const ctx = { n: p.n, w: p.w, edgeL: i === 0, edgeR: i === last, guides, side };
    // фон полосы: на сторонах с резом уходит в вылет, у сгиба обрезается ровно по сгибу
    ctx.bgStyle = `left:${ctx.edgeL ? -BLEED : 0}mm;right:${ctx.edgeR ? -BLEED : 0}mm;top:${-BLEED}mm;bottom:${-BLEED}mm`;
    return `<section class="pn p${p.n}" data-p="${p.n}" data-l="${ctx.edgeL ? 1 : 0}" data-r="${ctx.edgeR ? 1 : 0}" style="left:${BLEED + p.x}mm;width:${p.w}mm">${K.panels[p.n](ctx)}</section>`;
  }).join('');
  return `<div class="sheet ${K.id} ${side}">${K.sideBg ? K.sideBg(side) : ''}${panels}${guides ? guideSvg(side) : ''}</div>`;
}

// служебный слой: вылет, рез, сгибы, безопасные зоны
function guideSvg(side) {
  const W = TRIM.w + 2 * BLEED, H = TRIM.h + 2 * BLEED, b = BLEED;
  const S = SIDES[side], last = S.panels.length - 1;
  const safe = S.panels.map((p, i) => {
    const l = b + p.x + (i === 0 ? SAFE_TRIM : SAFE_FOLD), r = b + p.x + p.w - (i === last ? SAFE_TRIM : SAFE_FOLD);
    return `<rect x="${l}" y="${b + SAFE_TRIM}" width="${r - l}" height="${TRIM.h - 2 * SAFE_TRIM}" fill="none" stroke="#12A150" stroke-width=".22" stroke-dasharray="1.2 .8"/>`;
  }).join('');
  const folds = FOLDS[side].map((x) => `<line x1="${b + x}" y1="0" x2="${b + x}" y2="${H}" stroke="#E0218A" stroke-width=".3" stroke-dasharray="2.4 1 .5 1"/>`).join('');
  return `<svg class="guide" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm">
    <path d="M0 0H${W}V${H}H0Z M${b} ${b}V${H - b}H${W - b}V${b}Z" fill="rgba(228,40,40,.16)" fill-rule="evenodd"/>
    <rect x="${b}" y="${b}" width="${TRIM.w}" height="${TRIM.h}" fill="none" stroke="#111" stroke-width=".2"/>
    ${safe}${folds}</svg>`;
}

const head = (K, title) => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="/output/buklet/src/common.css"><link rel="stylesheet" href="/output/buklet/src/${K.css}">`;

// печатная страница: ровно 301 × 214 мм
function printPage(K, side, guides = false) {
  return `${head(K, `${K.name} · ${SIDES[side].name}`)}
<style>html,body{width:301mm;height:214mm;overflow:hidden}</style></head><body>${sheet(K, side, guides)}</body></html>`;
}

// макет для просмотра: сторона с отметками, номера и размеры полос, сгибы за обрезом, легенда
function maketPage(K, side) {
  const S = SIDES[side];
  const L = 16, Tp = 40, W = 301 + 2 * L, H = 214 + Tp + 40, b = BLEED;
  const labels = S.panels.map((p) => `<div class="lab" style="left:${L + b + p.x}mm;width:${p.w}mm"><b>${p.n}</b><span>${p.title}${p.note ? `<i>${p.note}</i>` : ''}</span></div>`).join('');
  const widths = S.panels.map((p) => `<div class="wid" style="left:${L + b + p.x}mm;width:${p.w}mm"><s></s><span>${p.w} мм</span><s></s></div>`).join('');
  const ticks = FOLDS[side].map((x) => `<div class="tick" style="left:${L + b + x}mm;top:${Tp - 9}mm"></div><div class="tick" style="left:${L + b + x}mm;top:${Tp + 214 + 1}mm"></div><div class="tickl" style="left:${L + b + x}mm;top:${Tp - 13.2}mm">сгиб</div>`).join('');
  const order = side === 'outer'
    ? 'Сложенный буклет: спереди полоса 1, сзади полоса 6. Полоса 5 видна вместе с полосой 2, когда открыли обложку.'
    : 'Полоса 4 (97 мм) заворачивается внутрь первой, поверх неё закрывается полоса 2 с обложкой. Раскрытый буклет: 2, 3, 4.';
  return `${head(K, `${K.name} · ${S.name} · макет`)}
<style>
  html,body{width:${W}mm;height:${H}mm;overflow:hidden;background:#E9ECF2}
  .frame{position:absolute;left:${L}mm;top:${Tp}mm;box-shadow:0 .4mm 1mm rgba(12,20,36,.18),0 6mm 12mm -6mm rgba(12,20,36,.3)}
  .ttl{position:absolute;left:${L}mm;top:7mm;font-size:15pt;font-weight:700;letter-spacing:-.02em;color:#0C1424}
  .ttl small{display:block;margin-top:1mm;font-size:8.5pt;font-weight:500;letter-spacing:0;color:#4F5A68}
  .lab{position:absolute;top:${Tp - 9}mm;display:flex;align-items:flex-start;gap:2mm;padding:0 3mm;height:8mm}
  .lab b{flex:none;width:6.2mm;height:6.2mm;border-radius:50%;background:#102A83;color:#fff;display:grid;place-items:center;font-size:9pt;font-weight:700}
  .lab span{font-size:8.5pt;line-height:1.15;font-weight:650;color:#0C1424}
  .lab i{display:block;font-style:normal;font-weight:500;font-size:7pt;color:#4F5A68}
  .tick{position:absolute;width:0;height:8mm;border-left:.35mm solid #E0218A}
  .tickl{position:absolute;transform:translateX(-50%);font-size:6.5pt;font-weight:650;color:#E0218A;letter-spacing:.06em;text-transform:uppercase}
  .wid{position:absolute;top:${Tp + 214 + 3}mm;display:flex;align-items:center;gap:2mm;padding:0 .8mm;font-size:7.5pt;font-weight:650;color:#4F5A68}
  .wid s{flex:1;height:0;border-top:.25mm solid #9AA4B4}
  .leg{position:absolute;left:${L}mm;top:${Tp + 214 + 12}mm;width:301mm;display:flex;flex-wrap:wrap;gap:2.2mm 7mm;font-size:7.5pt;color:#0C1424;font-weight:500}
  .leg span{display:inline-flex;align-items:center;gap:1.6mm}
  .leg i{display:inline-block;width:8mm;height:0}
  .ord{position:absolute;left:${L}mm;top:${Tp + 214 + 20}mm;width:301mm;font-size:7.5pt;line-height:1.35;color:#4F5A68}
</style></head><body>
<div class="ttl">${K.name} · ${S.name}<small>Евробуклет A4, рез 297 × 210 мм, файл с вылетами 301 × 214 мм. Картинка 8 px на мм (около 200 dpi). Служебные линии и жёлтые пометки в печать не идут.</small></div>
${labels}${ticks}
<div class="frame">${sheet(K, side, true)}</div>
${widths}
<div class="leg"><span><i style="border-top:.3mm solid #111"></i>линия реза</span><span><i style="height:3mm;background:rgba(228,40,40,.16)"></i>вылет 2 мм</span><span><i style="border-top:.3mm dashed #12A150"></i>безопасная зона: 3 мм от реза, 4 мм от сгиба</span><span><i style="border-top:.35mm dashed #E0218A"></i>линия сгиба</span><span><i style="height:3mm;background:#FFE14D"></i>пометка для нас, в печать не идёт</span></div>
<div class="ord">${order}</div>
</body></html>`;
}

// ---------- съёмка ----------
async function shoot(b, file, html, wmm, hmm, pxmm, out, clip) {
  fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: Math.ceil(wmm * MM), height: Math.ceil(hmm * MM) }, deviceScaleFactor: pxmm / MM });
  p.on('pageerror', (e) => console.log('  pageerror:', e.message));
  p.on('requestfailed', (r) => console.log('  нет файла:', r.url()));
  p.on('response', (r) => { if (r.status() >= 400) console.log('  404:', r.url()); });
  await p.goto(url(file), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(120);
  const rep = await p.evaluate(check);
  if (out) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await p.screenshot({ path: out, clip: clip ? { x: clip[0] * MM, y: clip[1] * MM, width: clip[2] * MM, height: clip[3] * MM } : { x: 0, y: 0, width: wmm * MM, height: hmm * MM } });
  }
  await p.close();
  return rep;
}

// выполняется в странице: безопасные зоны, переполнение, кегль, dpi
function check() {
  const mm = 96 / 25.4, bad = [], fit = [], dpi = [];
  let minPt = 99, minTxt = '';
  document.querySelectorAll('.sheet').forEach((sh) => {
    sh.querySelectorAll('.pn').forEach((pn) => {
      const r = pn.getBoundingClientRect();
      const l = r.left + (pn.dataset.l === '1' ? 3 : 4) * mm, rt = r.right - (pn.dataset.r === '1' ? 3 : 4) * mm;
      const t = r.top + 3 * mm, bt = r.bottom - 3 * mm;
      const out = (q) => q.width > 0 && (q.left < l - 0.5 || q.right > rt + 0.5 || q.top < t - 0.5 || q.bottom > bt + 0.5);
      const w = document.createTreeWalker(pn, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) {
        if (!n.textContent.trim() || n.parentElement.closest('.guide,.tag-todo')) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        if ([...rg.getClientRects()].some(out)) bad.push(`полоса ${pn.dataset.p}: «${n.textContent.trim().slice(0, 40)}»`);
        const fs = parseFloat(getComputedStyle(n.parentElement).fontSize) * 72 / 96;
        if (fs < minPt) { minPt = fs; minTxt = n.textContent.trim().slice(0, 30); }
      }
      pn.querySelectorAll('[data-safe]').forEach((e) => { if (out(e.getBoundingClientRect())) bad.push(`полоса ${pn.dataset.p}: ${e.dataset.safe}`); });
      pn.querySelectorAll('[data-fit]').forEach((e) => { if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) fit.push(`полоса ${pn.dataset.p}: ${e.dataset.fit}`); });
      pn.querySelectorAll('img[data-dpi]').forEach((i) => {
        const q = i.getBoundingClientRect(), wm = q.width / mm, hm = q.height / mm;
        const cover = getComputedStyle(i).objectFit === 'cover';
        const k = cover ? Math.max(wm / i.naturalWidth, hm / i.naturalHeight) : Math.min(wm / i.naturalWidth, hm / i.naturalHeight);
        dpi.push(`${i.dataset.dpi} ${Math.round(wm)}×${Math.round(hm)} мм ${Math.round(25.4 / k)} dpi`);
      });
    });
  });
  return { bad, fit, dpi, minPt: Math.round(minPt * 10) / 10, minTxt };
}

function report(tag, r) {
  console.log(`  ${tag}: мин. кегль ${r.minPt} pt («${r.minTxt}»)${r.bad.length ? '' : ', безопасная зона ок'}${r.fit.length ? '' : ', переполнений нет'}`);
  r.bad.forEach((x) => console.log('    ! за безопасной зоной:', x));
  r.fit.forEach((x) => console.log('    ! переполнение:', x));
  r.dpi.forEach((x) => console.log('    ·', x));
}

// ---------- мокапы ----------
// чистые стороны (без служебного слоя) по резу, 10 px/мм → полосы на гранях
function mockupPage(K, kind) {
  const dir = `/output/buklet/src/html/${K.id}-`;
  const face = (side, x, w) => `<div class="face" style="width:${w}mm;background-image:url(${dir}${side}-clean.png);background-size:${TRIM.w}mm ${TRIM.h}mm;background-position:${-x}mm 0"></div>`;
  const bgc = K.mockBg || 'radial-gradient(120% 90% at 50% 30%, #F4F6FA 0%, #DDE2EA 100%)';
  let scene = '';
  if (kind === 'folded') {
    // два сложенных буклета: обложка (1) и задняя сторона (6); под каждым край стопки листов
    const bk = (x, rot, l, t) => `<div class="bk" style="left:${l}mm;top:${t}mm;transform:rotate(${rot}deg)">
      <div class="edge" style="left:1mm;top:.7mm"></div><div class="edge" style="left:.5mm;top:.35mm"></div>${face('outer', x, 100)}<div class="gloss"></div></div>`;
    scene = `${bk(97, -6, 58, 26)}${bk(197, 4, 192, 22)}`;
  } else {
    // раскрытый внутренний разворот 2 | 3 | 4: крайние полосы чуть загнуты к зрителю
    const pp = (x, w, l, org, rot, sh) => `<div class="pp" style="left:${l}mm;width:${w}mm;transform-origin:${org};transform:rotateY(${rot}deg)">${face('inner', x, w)}<div class="sh" style="background:${sh}"></div></div>`;
    scene = `<div class="floor"></div><div class="open">
      ${pp(0, 100, 0, '100mm 50%', 14, 'linear-gradient(90deg,rgba(0,0,0,.02),rgba(0,0,0,.10))')}
      ${pp(100, 100, 100, '50% 50%', 0, 'linear-gradient(90deg,rgba(255,255,255,.05),rgba(255,255,255,0) 40%,rgba(0,0,0,.04))')}
      ${pp(200, 97, 200, '0 50%', -14, 'linear-gradient(90deg,rgba(0,0,0,.09),rgba(0,0,0,.01))')}
    </div>`;
  }
  const H = kind === 'folded' ? 270 : 250;
  return `${head(K, `${K.name} · мокап`)}
<style>
  html,body{width:360mm;height:${H}mm;overflow:hidden}
  body{background:${bgc}}
  .face{position:absolute;left:0;top:0;height:${TRIM.h}mm;background-repeat:no-repeat}
  .bk{position:absolute;width:100mm;height:${TRIM.h}mm;transform-origin:50% 50%;
    filter:drop-shadow(0 .8mm 1mm rgba(12,20,36,.22)) drop-shadow(0 9mm 12mm rgba(12,20,36,.26))}
  .bk .edge{position:absolute;width:100mm;height:${TRIM.h}mm;background:#F3F4F6;box-shadow:inset 0 0 0 .15mm #D5DAE2}
  .bk .gloss{position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,.16) 0%,rgba(255,255,255,0) 38%,rgba(255,255,255,0) 72%,rgba(255,255,255,.07) 100%)}
  .open{position:absolute;left:31.5mm;top:22mm;width:297mm;height:${TRIM.h}mm;perspective:1600mm;perspective-origin:50% 40%}
  .pp{position:absolute;top:0;height:${TRIM.h}mm;box-shadow:0 .6mm 1.2mm rgba(12,20,36,.18)}
  .pp .sh{position:absolute;inset:0}
  .floor{position:absolute;left:40mm;top:${22 + TRIM.h - 6}mm;width:280mm;height:14mm;border-radius:50%;background:radial-gradient(closest-side,rgba(12,20,36,.32),rgba(12,20,36,0));filter:blur(2mm)}
</style></head><body>${scene}</body></html>`;
}

// ---------- общий лист: обе концепции ----------
function overviewPage(list) {
  const rows = list.map((K) => `<section><h2>${K.name}</h2><p>${K.idea}</p>
    <div class="row"><figure><img src="/output/buklet/${K.folder}/naruzhnaya.png"><figcaption>Наружная сторона: 5 · 6 · 1</figcaption></figure>
    <figure><img src="/output/buklet/${K.folder}/vnutrennyaya.png"><figcaption>Внутренняя сторона: 2 · 3 · 4</figcaption></figure></div>
    <div class="row m"><figure><img src="/output/buklet/${K.folder}/mokap-slozhen.png"></figure><figure><img src="/output/buklet/${K.folder}/mokap-raskryt.png"></figure></div></section>`).join('');
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><link rel="stylesheet" href="/output/buklet/src/common.css">
<style>body{width:2600px;background:#E9ECF2;padding:60px 70px;font-family:'Inter Tight'}
h1{font-size:52px;letter-spacing:-.03em;margin:0 0 8px;color:#0C1424}
.l{font-size:22px;color:#4F5A68;margin:0 0 40px;max-width:2200px;line-height:1.35}
section{margin-bottom:56px}h2{font-size:34px;letter-spacing:-.02em;color:#102A83;margin:0 0 6px}
section>p{font-size:20px;color:#4F5A68;margin:0 0 18px;max-width:2300px;line-height:1.35}
.row{display:flex;gap:30px}.row figure{flex:1;margin:0}.row img{width:100%;display:block}
.row.m{margin-top:24px}figcaption{font-size:18px;color:#4F5A68;margin-top:8px}</style></head><body>
<h1>Евробуклет A4 · две концепции</h1><p class="l">Тексты одни, в output/buklet/teksty.md. Рендер блока стоит на месте временно: корпус меняется на утверждённый, файл блока один (src/assets/blok.png), после 3D заменим его и пересоберём.</p>
${rows}</body></html>`;
}

// ---------- печать ----------
async function printOut(b, K) {
  const dir = path.join(OUT, 'print');
  fs.mkdirSync(dir, { recursive: true });
  const DPI = 350, pxmm = DPI / 25.4;
  for (const [side, nm] of [['outer', '1-naruzhnaya'], ['inner', '2-vnutrennyaya']]) {
    const f = path.join(SRC, 'html', `${K.id}-${side}-print.html`);
    const png = path.join(dir, `buklet-${K.id}-${nm}.png`);
    const r = await shoot(b, f, printPage(K, side), 301, 214, pxmm, png);
    report(`${K.id} печать ${side}`, r);
    // линии сгиба отдельным векторным файлом (так просит fastprint), тот же формат 301 × 214
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="301mm" height="214mm" viewBox="0 0 301 214"><title>Линии сгиба: ${SIDES[side].name}</title>${FOLDS[side].map((x) => `<line x1="${BLEED + x}" y1="0" x2="${BLEED + x}" y2="214" stroke="#000" stroke-width=".25"/>`).join('')}</svg>`;
    fs.writeFileSync(path.join(dir, `buklet-${K.id}-${nm}-falc.svg`), svg);
  }
  if (process.env.ICC) {
    const py = path.join(SRC, 'to_cmyk.py');
    const { execFileSync } = require('child_process');
    execFileSync('python3', [py, process.env.ICC, path.join(dir, `buklet-${K.id}.pdf`), '--size', '301x214', path.join(dir, `buklet-${K.id}-1-naruzhnaya.png`), path.join(dir, `buklet-${K.id}-2-vnutrennyaya.png`)], { stdio: 'inherit' });
  }
}

srv.listen(0, async () => {
  const args = process.argv.slice(2);
  const b = await chromium.launch();
  try {
    const ids = args.filter((a) => CONCEPTS[a]);
    const list = (ids.length ? ids : Object.keys(CONCEPTS)).map((k) => CONCEPTS[k]);
    if (args[0] === 'print') { for (const K of list) await printOut(b, K); return; }
    for (const K of list) {
      const out = path.join(OUT, K.folder);
      fs.mkdirSync(out, { recursive: true });
      console.log(K.name);
      for (const [side, nm] of [['outer', 'naruzhnaya'], ['inner', 'vnutrennyaya']]) {
        const r = await shoot(b, path.join(SRC, 'html', `${K.id}-${side}.html`), maketPage(K, side), 333, 294, 8, path.join(out, `${nm}.png`));
        report(side, r);
        // чистая сторона по резу для мокапов
        await shoot(b, path.join(SRC, 'html', `${K.id}-${side}-clean.html`), printPage(K, side), 301, 214, 10, path.join(SRC, 'html', `${K.id}-${side}-clean.png`), [BLEED, BLEED, TRIM.w, TRIM.h]);
      }
      await shoot(b, path.join(SRC, 'html', `${K.id}-mock-folded.html`), mockupPage(K, 'folded'), 360, 270, 7, path.join(out, 'mokap-slozhen.png'));
      await shoot(b, path.join(SRC, 'html', `${K.id}-mock-open.html`), mockupPage(K, 'open'), 360, 250, 7, path.join(out, 'mokap-raskryt.png'));
      console.log('  ok', path.relative(ROOT, out));
    }
    if (!ids.length) {
      const f = path.join(SRC, 'html', 'overview.html');
      fs.writeFileSync(f, overviewPage(list));
      const p = await b.newPage({ viewport: { width: 2600, height: 800 }, deviceScaleFactor: 1 });
      await p.goto(url(f), { waitUntil: 'networkidle' });
      await p.screenshot({ path: path.join(OUT, 'list-koncepcii.png'), fullPage: true });
      await p.close();
      console.log('ok list-koncepcii.png');
    }
  } finally { await b.close(); srv.close(); }
});

module.exports = { sheet };
