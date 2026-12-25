// Евробуклет Аквасервиса v4.1: сборка макетов, мокапов, печатных файлов и самопроверки (Chromium через Playwright).
//
//   node build.cjs          → макеты с разметкой, чистые стороны, мокапы, общий лист, замеры в консоль и proverka/zamery.json
//   node build.cjs print    → печать: RGB 350 dpi и пять проходов на сторону (C, M, Y, K, маска фото);
//                             с ICC=/путь/ISOcoated_v2_300_eci.icc ещё print/buklet.pdf в CMYK, линии сгиба PDF и цветопроба
//
// CMYK задаётся явно. Каждый цвет вёрстки — запись палитры с краской (lib.cjs). В печатной сборке лист снимается
// четыре раза, каждый раз все цвета заменены одной краской оттенком серого, фото и рендеры заменены их же краской
// (prep_images.py). Прозрачность и градиенты браузер смешивает линейно, поэтому получается то же, что дал бы CMYK-файл
// из вёрстки: синий C100 M90 Y0 K10 без хвостов, плитки ровно своими красками. Мелкий тёмный текст в проходах C, M, Y
// прозрачный, в K — K100 (серый K72): он печатается только чёрной краской поверх фона.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const { SIDES, FOLDS, BLEED, TRIM, M, P, paletteCss } = require('./lib.cjs');
const L = require('./layout.cjs');

const ROOT = path.resolve(__dirname, '../../..');
const SRC = __dirname, OUT = path.resolve(__dirname, '..');
const HTML = path.join(SRC, 'html'), CACHE = path.join(HTML, 'cache'); // кэш красок в html/: в git не идёт
const MM = 96 / 25.4;
const MIN_PT = 8;
const ICC = process.env.ICC || '/tmp/claude-0/s/979590799962/scratchpad/icc/ISOcoated_v2_300_eci.icc';

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});
const url = (f) => `http://localhost:${srv.address().port}/${path.relative(ROOT, f).split(path.sep).join('/')}`;

// ---------- картинки: краски и замер рендеров ----------
function prepImages() {
  const items = [...Object.entries(P.box), ...Object.entries(P.foto)].map(([k, v]) => `${k}=${v}`);
  cp.execFileSync('python3', [path.join(SRC, 'prep_images.py'), ICC, ROOT, CACHE, ...items], { stdio: 'inherit' });
  return JSON.parse(fs.readFileSync(path.join(CACHE, 'meta.json'), 'utf8'));
}
let META;

// ---------- лист ----------
function sheet(side, guides, mode = 'rgb') {
  const K = L.make({ meta: META, mode });
  const S = SIDES[side], last = S.panels.length - 1;
  const panels = S.panels.map((p, i) => {
    const ctx = { n: p.n, w: p.w, side };
    return `<section class="pn p${p.n}" data-p="${p.n}" data-l="${i === 0 ? 1 : 0}" data-r="${i === last ? 1 : 0}" style="left:${BLEED + p.x}mm;width:${p.w}mm">${K.panels[p.n](ctx)}</section>`;
  }).join('');
  return `<div class="sheet ${side}">${panels}${guides ? guideSvg(side) : ''}</div>`;
}

function guideSvg(side) {
  const W = TRIM.w + 2 * BLEED, H = TRIM.h + 2 * BLEED, b = BLEED;
  const S = SIDES[side];
  const safe = S.panels.map((p) => `<rect x="${b + p.x + M}" y="${b + M}" width="${p.w - 2 * M}" height="${TRIM.h - 2 * M}" fill="none" stroke="#12A150" stroke-width=".22" stroke-dasharray="1.2 .8"/>`).join('');
  const folds = FOLDS[side].map((x) => `<line x1="${b + x}" y1="0" x2="${b + x}" y2="${H}" stroke="#E0218A" stroke-width=".3" stroke-dasharray="2.4 1 .5 1"/>`).join('');
  return `<svg class="guide" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm" style="position:absolute;left:0;top:0;z-index:50;pointer-events:none">
    <path d="M0 0H${W}V${H}H0Z M${b} ${b}V${H - b}H${W - b}V${b}Z" fill="rgba(228,40,40,.16)" fill-rule="evenodd"/>
    <rect x="${b}" y="${b}" width="${TRIM.w}" height="${TRIM.h}" fill="none" stroke="#111" stroke-width=".2"/>
    ${safe}${folds}</svg>`;
}

const MASK_CSS = `.sheet,.sheet *{background:transparent!important;box-shadow:none!important}.sheet{background:#fff!important}
.sheet *{visibility:hidden!important}.sheet img{visibility:visible!important;filter:brightness(0)!important;opacity:1!important}`;
const head = (title, mode = 'rgb') => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="/output/buklet/src/buklet.css"><style>${paletteCss(mode === 'mask' ? 'rgb' : mode)}${mode === 'mask' ? MASK_CSS : ''}</style>`;

function printPage(side, mode = 'rgb', guides = false) {
  return `${head(`Буклет · ${SIDES[side].name}`, mode)}<style>html,body{width:301mm;height:214mm;overflow:hidden}</style></head><body>${sheet(side, guides, mode)}</body></html>`;
}

// схема рулонного сложения, вид сбоку
function foldSchema(w = 70) {
  return `<svg viewBox="0 0 200 62" width="${w}mm" height="${w * 62 / 200}mm" font-family="Inter Tight">
    <text x="4" y="8" font-size="7" font-weight="700" fill="#0C1424">Рулонное сложение, вид сбоку</text>
    <g fill="none" stroke-linecap="round" stroke-width="2.2">
      <path d="M20 52 H120" stroke="#9AA4B4"/><path d="M120 52 C128 52 128 42 120 42 H23" stroke="#2F64E0"/><path d="M20 52 C8 52 8 32 20 32 H120" stroke="#102A83"/>
    </g>
    <g font-size="6" font-weight="650">
      <text x="134" y="34.2" fill="#102A83">2 — сверху, снаружи обложка 1</text>
      <text x="134" y="44.2" fill="#2F64E0">4 — клапан, внутрь первым</text>
      <text x="134" y="54.2" fill="#4F5A68">3 — низ, снаружи полоса 6</text>
    </g></svg>`;
}

// макет: сторона с разметкой (рез, вылет, поля 8 мм, сгибы), номера и ширины полос, легенда, схема сложения
function maketPage(side) {
  const S = SIDES[side];
  const Lm = 16, Tp = 40, W = 301 + 2 * Lm, H = 214 + Tp + 46, b = BLEED;
  const labels = S.panels.map((p) => `<div class="lab" style="left:${Lm + b + p.x}mm;width:${p.w}mm"><b>${p.n}</b><span>${p.title}${p.note ? `<i>${p.note}</i>` : ''}</span></div>`).join('');
  const widths = S.panels.map((p) => `<div class="wid" style="left:${Lm + b + p.x}mm;width:${p.w}mm"><s></s><span>${p.w} мм</span><s></s></div>`).join('');
  const ticks = FOLDS[side].map((x) => `<div class="tick" style="left:${Lm + b + x}mm;top:${Tp - 9}mm"></div><div class="tick" style="left:${Lm + b + x}mm;top:${Tp + 214 + 1}mm"></div><div class="tickl" style="left:${Lm + b + x}mm;top:${Tp - 13.2}mm">сгиб</div>`).join('');
  const order = side === 'outer'
    ? 'Сложенный буклет: спереди обложка 1, сзади полоса 6. Открыли обложку: слева полоса 2, справа клапан 5 (он лежит поверх полосы 3).'
    : 'Сложение внутрь: клапан 4 (97 мм) заворачивается внутрь первым, сверху его закрывает полоса 2 с обложкой. Раскрыли клапан: весь разворот 2 · 3 · 4.';
  return `${head(`Буклет · ${S.name} · макет`)}
<style>
  html,body{width:${W}mm;height:${H}mm;overflow:hidden;background:#E9ECF2;font-family:'Inter Tight'}
  .frame{position:absolute;left:${Lm}mm;top:${Tp}mm;box-shadow:0 .4mm 1mm rgba(12,20,36,.18),0 6mm 12mm -6mm rgba(12,20,36,.3)}
  .ttl{position:absolute;left:${Lm}mm;top:7mm;font-size:15pt;font-weight:700;letter-spacing:-.02em;color:#0C1424}
  .ttl small{display:block;margin-top:1mm;font-size:8.5pt;font-weight:500;letter-spacing:0;color:#4F5A68}
  .lab{position:absolute;top:${Tp - 9}mm;display:flex;align-items:flex-start;gap:2mm;padding:0 3mm;height:8mm}
  .lab b{flex:none;width:6.2mm;height:6.2mm;border-radius:50%;background:#102A83;color:#fff;display:grid;place-items:center;font-size:9pt;font-weight:700}
  .lab span{font-size:8.5pt;line-height:1.15;font-weight:650;color:#0C1424}
  .lab i{display:block;font-style:normal;font-weight:500;font-size:7pt;color:#4F5A68}
  .tick{position:absolute;width:0;height:8mm;border-left:.35mm solid #E0218A}
  .tickl{position:absolute;transform:translateX(-50%);font-size:6.5pt;font-weight:650;color:#E0218A;letter-spacing:.06em;text-transform:uppercase}
  .wid{position:absolute;top:${Tp + 214 + 3}mm;display:flex;align-items:center;gap:2mm;padding:0 .8mm;font-size:7.5pt;font-weight:650;color:#4F5A68}
  .wid s{flex:1;height:0;border-top:.25mm solid #9AA4B4}
  .leg{position:absolute;left:${Lm}mm;top:${Tp + 214 + 12}mm;width:210mm;display:flex;flex-wrap:wrap;gap:2.2mm 7mm;font-size:7.5pt;color:#0C1424;font-weight:500}
  .leg span{display:inline-flex;align-items:center;gap:1.6mm}
  .leg i{display:inline-block;width:8mm;height:0}
  .ord{position:absolute;left:${Lm}mm;top:${Tp + 214 + 24}mm;width:190mm;font-size:7.5pt;line-height:1.35;color:#4F5A68}
  .sch{position:absolute;left:${Lm + 301 - 90}mm;top:${Tp + 214 + 10}mm}
</style></head><body>
<div class="ttl">Буклет v4.1 · ${S.name}<small>Евробуклет A4, рез 297 × 210 мм, файл с вылетами 301 × 214 мм, 8 px на мм. Служебные линии в печать не идут.</small></div>
${labels}${ticks}
<div class="frame">${sheet(side, true)}</div>
${widths}
<div class="leg"><span><i style="border-top:.3mm solid #111"></i>линия реза</span><span><i style="height:3mm;background:rgba(228,40,40,.16)"></i>вылет 2 мм</span><span><i style="border-top:.3mm dashed #12A150"></i>поля 8 мм от реза и сгиба</span><span><i style="border-top:.35mm dashed #E0218A"></i>линия сгиба</span></div>
<div class="ord">${order}</div>
<div class="sch">${foldSchema(90)}</div>
</body></html>`;
}

// ---------- съёмка ----------
async function shoot(b, file, html, wmm, hmm, pxmm, out, clip, hook) {
  fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: Math.ceil(wmm * MM), height: Math.ceil(hmm * MM) }, deviceScaleFactor: pxmm / MM });
  p.on('pageerror', (e) => console.log('  pageerror:', e.message));
  p.on('response', (r) => { if (r.status() >= 400) console.log('  404:', r.url()); });
  await p.goto(url(file), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
  await p.waitForTimeout(120);
  const rep = await p.evaluate(check, { minPt: MIN_PT, margin: M });
  if (hook) rep.hook = await hook(p);
  if (out) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await p.screenshot({ path: out, clip: clip ? { x: clip[0] * MM, y: clip[1] * MM, width: clip[2] * MM, height: clip[3] * MM } : { x: 0, y: 0, width: wmm * MM, height: hmm * MM } });
  }
  await p.close();
  return rep;
}

// ---------- проверки в странице ----------
function check({ minPt, margin }) {
  const mm = 96 / 25.4, r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  const R = { bad: [], small: [], fit: [], fields: [], dpi: [], whole: [], hz: [], blocks: [], heads: [], items: [], holes: [], logos: [], probes: [], minPt: 99, minTxt: '' };
  const textRects = (el) => {
    const out = [];
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      if (!n.textContent.trim()) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      out.push(...[...rg.getClientRects()].filter((q) => q.width > 0));
    }
    return out;
  };
  const union = (rs) => rs.reduce((a, q) => a ? { left: Math.min(a.left, q.left), top: Math.min(a.top, q.top), right: Math.max(a.right, q.right), bottom: Math.max(a.bottom, q.bottom) } : { left: q.left, top: q.top, right: q.right, bottom: q.bottom }, null);
  // «содержимое» блока: у картинок, плиток, карточек — сам блок; у текстовых — объединение детей (у колонок своя высота)
  const content = (e) => {
    if (e.matches('img,figure,.tile,.card,.navy')) return e.getBoundingClientRect();
    const kids = [...e.children].map((k) => k.getBoundingClientRect()).filter((q) => q.height > 0);
    const t = textRects(e);
    return union(kids.length ? kids.concat(t) : (t.length ? t : [e.getBoundingClientRect()]));
  };
  const sheet = document.querySelector('.sheet');
  if (!sheet) return R;                     // мокапы и общий лист: проверять нечего
  const sr = sheet.getBoundingClientRect();
  sheet.querySelectorAll('.pn').forEach((pn) => {
    const P = pn.dataset.p, r0 = pn.getBoundingClientRect();
    const edgeName = { l: pn.dataset.l === '1' ? 'рез' : 'сгиб', r: pn.dataset.r === '1' ? 'рез' : 'сгиб', t: 'рез', b: 'рез' };
    // синий соседней полосы, заходящий на эту (обложка на 2 мм на полосу 6): его край считается краем полосы
    const r = { left: r0.left, right: r0.right, top: r0.top, bottom: r0.bottom };
    sheet.querySelectorAll('.navy').forEach((nv) => {
      if (pn.contains(nv)) return;
      const q = nv.getBoundingClientRect();
      if (q.right > r.left + 0.5 && q.left < r.left + 0.5 && q.right < r.right) { r.left = Math.max(r.left, q.right); edgeName.l = 'край синего'; }
      if (q.left < r.right - 0.5 && q.right > r.right - 0.5 && q.left > r0.left) { r.right = Math.min(r.right, q.left); edgeName.r = 'край синего'; }
    });
    const rel = (q) => ({ l: (q.left - r.left) / mm, r: (r.right - q.right) / mm, t: (q.top - r.top) / mm, b: (r.bottom - q.bottom) / mm });
    // выворотка на тёмно-синей карточке: не мельче 9 pt, не тоньше 560
    pn.querySelectorAll('.deep *').forEach((e) => {
      if (e.closest('svg') || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
      const cs = getComputedStyle(e), f = parseFloat(cs.fontSize) * 72 / 96, wt = parseInt(cs.fontWeight, 10);
      const onWhite = e.closest('.tag');                 // тег на белой плашке: синий по бумаге, не выворотка
      if (!onWhite && (f < 8.95 || wt < 560)) R.small.push(`полоса ${P}: выворотка ${f.toFixed(1)} pt / ${wt} «${e.textContent.trim().slice(0, 30)}»`);
    });
    const outside = (q) => { const d = rel(q); return Math.min(d.l, d.r, d.t, d.b) < margin - 0.15; };
    let fl = 1e9, fr = 1e9, ft = 1e9, fb = 1e9;
    const w = document.createTreeWalker(pn, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      if (!n.textContent.trim() || n.parentElement.closest('svg')) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      const rects = [...rg.getClientRects()].filter((q) => q.width > 0);
      if (rects.some(outside)) R.bad.push(`полоса ${P}: «${n.textContent.trim().slice(0, 40)}»`);
      const fs = parseFloat(getComputedStyle(n.parentElement).fontSize) * 72 / 96;
      if (fs < R.minPt) { R.minPt = fs; R.minTxt = n.textContent.trim().slice(0, 30); }
      if (fs < minPt - 0.05) R.small.push(`полоса ${P}: ${fs.toFixed(1)} pt «${n.textContent.trim().slice(0, 30)}»`);
      rects.forEach((q) => { const d = rel(q); fl = Math.min(fl, d.l); fr = Math.min(fr, d.r); ft = Math.min(ft, d.t); fb = Math.min(fb, d.b); });
    }
    pn.querySelectorAll('[data-safe],figure,.card,.tile,.contact').forEach((e) => { if (outside(e.getBoundingClientRect())) R.bad.push(`полоса ${P}: ${e.dataset.safe || e.className} ближе ${margin} мм к краю`); });
    R.fields.push(`полоса ${P}: текст от края полосы: слева ${r1(fl)} (${edgeName.l}), справа ${r1(fr)} (${edgeName.r}), сверху ${r1(ft)}, снизу ${r1(fb)} мм`);
    // переполнение блоков с заданным размером
    pn.querySelectorAll('[data-fit]').forEach((e) => {
      const q = e.getBoundingClientRect();
      let bot = 0, rt = 0;
      e.querySelectorAll('*').forEach((k) => { const z = k.getBoundingClientRect(); if (z.height) { bot = Math.max(bot, z.bottom); rt = Math.max(rt, z.right); } });
      textRects(e).forEach((z) => { bot = Math.max(bot, z.bottom); rt = Math.max(rt, z.right); });
      const over = (bot - q.bottom) / mm, overW = (rt - q.right) / mm;
      if (over > 0.15 || overW > 0.15) R.fit.push(`полоса ${P}: ${e.dataset.fit} (${over > 0.15 ? 'ниже на ' + r1(over) + ' мм' : ''}${overW > 0.15 ? ' шире на ' + r1(overW) + ' мм' : ''})`);
      else R.fields.push(`полоса ${P}: запас «${e.dataset.fit}» ${r1(-over)} мм`);
    });
    // разрешение картинок
    pn.querySelectorAll('img[data-dpi]').forEach((i) => {
      const q = i.getBoundingClientRect(), wm = q.width / mm, hm = q.height / mm;
      const cover = getComputedStyle(i).objectFit === 'cover';
      const k = cover ? Math.max(wm / i.naturalWidth, hm / i.naturalHeight) : Math.min(wm / i.naturalWidth, hm / i.naturalHeight);
      R.dpi.push({ p: P, name: i.dataset.dpi, w: r1(wm), h: r1(hm), dpi: Math.round(25.4 / k) });
    });
    // рендеры щита: корпус целиком, ≥3 мм до края плитки, ≥8 мм до реза и сгиба, заполнение плитки по высоте
    pn.querySelectorAll('img[data-whole]').forEach((i) => {
      const q = i.getBoundingClientRect(), [fx0, fy0, fx1, fy1] = i.dataset.inkf.split(',').map(Number);
      const ink = { left: q.left + fx0 * q.width, top: q.top + fy0 * q.height, right: q.left + fx1 * q.width, bottom: q.top + fy1 * q.height };
      const d = rel(ink), minP = Math.min(d.l, d.r, d.t, d.b);
      const rec = { p: P, name: i.dataset.whole, w: r1((ink.right - ink.left) / mm), h: r1((ink.bottom - ink.top) / mm), panel: { l: r1(d.l), r: r1(d.r), t: r1(d.t), b: r1(d.b) }, ok: true, err: [] };
      if (minP < 8) { rec.ok = false; rec.err.push(`до реза или сгиба ${r1(minP)} мм (нужно ≥ 8)`); }
      const tile = i.closest('.tile');
      if (tile) {
        const t = tile.getBoundingClientRect();
        const dt = { l: (ink.left - t.left) / mm, r: (t.right - ink.right) / mm, t: (ink.top - t.top) / mm, b: (t.bottom - ink.bottom) / mm };
        rec.tile = { l: r1(dt.l), r: r1(dt.r), t: r1(dt.t), b: r1(dt.b), w: r1(t.width / mm), h: r1(t.height / mm), top: r2((t.top - r.top) / mm), left: r2((t.left - r.left) / mm) };
        rec.fill = Math.round((ink.bottom - ink.top) / t.height * 1000) / 10;
        rec.floor = r2((ink.bottom - r.top) / mm);
        if (Math.min(dt.l, dt.r, dt.t, dt.b) < 3) { rec.ok = false; rec.err.push(`до края плитки ${r1(Math.min(dt.l, dt.r, dt.t, dt.b))} мм (нужно ≥ 3)`); }
        if (rec.fill < 70 || rec.fill > 85) { rec.ok = false; rec.err.push(`щит ${rec.fill} % высоты плитки (нужно 70–85)`); }
      }
      R.whole.push(rec);
    });
    // общие горизонтали
    pn.querySelectorAll('[data-hz]').forEach((e) => {
      const q = e.getBoundingClientRect();
      const ver = e.closest('[data-ver]');
      R.hz.push({ name: e.dataset.hz, p: P, ver: ver ? ver.dataset.ver : '', top: r2((q.top - r.top) / mm), bottom: r2((q.bottom - r.top) / mm), left: r2((q.left - r.left) / mm) });
    });
    // низ содержимого полосы (фото, карточки, плашки, строки текста; без фона карточки PRO Cl)
    let low = 0;
    pn.querySelectorAll('figure,.card,.chip,.pill,.contact').forEach((e) => { low = Math.max(low, (e.getBoundingClientRect().bottom - r0.top) / mm); });
    { const tw = document.createTreeWalker(pn, NodeFilter.SHOW_TEXT);
      for (let n; (n = tw.nextNode());) { if (!n.textContent.trim() || n.parentElement.closest('svg')) continue;
        const rg = document.createRange(); rg.selectNodeContents(n); [...rg.getClientRects()].forEach((q) => { if (q.width > 0) low = Math.max(low, (q.bottom - r0.top) / mm); }); } }
    R.lows = R.lows || []; R.lows.push({ p: P, low: r2(low) });
    // логотип: поля сверху и сбоку
    pn.querySelectorAll('[data-logo]').forEach((e) => {
      const d = rel(e.getBoundingClientRect());
      R.logos.push({ p: P, name: e.dataset.logo, top: r2(d.t), left: r2(d.l), right: r2(d.r), w: r2(e.getBoundingClientRect().width / mm), h: r2(e.getBoundingClientRect().height / mm), diff: r2(Math.abs(d.t - d.l)) });
    });
    // интервалы между крупными блоками по колонкам, дыры
    const groups = {};
    pn.querySelectorAll('[data-blk]').forEach((e) => {
      const ver = e.closest('[data-ver]');
      (e.dataset.col || 'main').split(' ').forEach((col) => {
        const key = (ver ? ver.dataset.ver : 'полоса ' + P) + (col === 'main' ? '' : ' · ' + (col === 'л' ? 'левая' : 'правая'));
        (groups[key] = groups[key] || []).push({ e, name: e.dataset.blk, q: content(e) });
      });
    });
    Object.entries(groups).forEach(([key, arr]) => {
      arr.sort((a, b) => a.q.top - b.q.top);
      for (let i = 1; i < arr.length; i++) {
        const g = (arr[i].q.top - arr[i - 1].q.bottom) / mm;
        if (arr[i].name === 'карточка PRO Cl' || arr[i - 1].name === 'карточка PRO Cl') continue;
        if (arr[i - 1].e.hasAttribute('data-h')) continue; // заголовок → текст меряется отдельно (2–3 мм)
        R.blocks.push({ p: P, key, a: arr[i - 1].name, b: arr[i].name, gap: r2(g) });
        if (g > 15) R.holes.push(`${key}: ${arr[i - 1].name} → ${arr[i].name} ${r1(g)} мм`);
      }
      const last = arr[arr.length - 1], ver = last.e.closest('[data-ver]');
      const bottomLimit = ver ? ver.getBoundingClientRect().bottom : r.bottom - margin * mm;
      const tail = (bottomLimit - last.q.bottom) / mm;
      if (tail > 15) R.holes.push(`${key}: от «${last.name}» до низа ${r1(tail)} мм`);
    });
    // заголовок → текст
    pn.querySelectorAll('[data-h]').forEach((h) => {
      const hr = textRects(h); if (!hr.length) return;
      const hb = Math.max(...hr.map((q) => q.bottom));
      let next = h.nextElementSibling;
      while (next && !textRects(next).length && !next.matches('img,figure,ul')) next = next.nextElementSibling;
      if (!next) return;
      const nr = textRects(next); const nt = nr.length ? Math.min(...nr.map((q) => q.top)) : next.getBoundingClientRect().top;
      const ver = h.closest('[data-ver]');
      R.heads.push({ p: P, ver: ver ? ver.dataset.ver : '', h: h.textContent.trim().slice(0, 30), gap: r2((nt - hb) / mm) });
    });
    // пункты списков
    pn.querySelectorAll('ul.list, ul.rows, ul.fn, ol.steps').forEach((ul) => {
      const lis = [...ul.children].filter((x) => x.tagName === 'LI');
      for (let i = 1; i < lis.length; i++) {
        const a = textRects(lis[i - 1]), bq = textRects(lis[i]);
        const ab = lis[i - 1].getBoundingClientRect(), bb = lis[i].getBoundingClientRect();
        const ver = ul.closest('[data-ver]');
        const sameRow = Math.abs(ab.top - bb.top) < 1;
        if (sameRow) continue;
        R.items.push({ p: P, ver: ver ? ver.dataset.ver : '', list: ul.className, gap: r2((Math.min(...bq.map((q) => q.top)) - Math.max(...a.filter((q) => q.bottom <= bb.top + 2).map((q) => q.bottom))) / mm) });
      }
    });
  });
  // видимые части картинок, мм от угла файла (для вырезок 100 % в самопроверке)
  R.imgs = [...document.querySelectorAll('.sheet img[data-key]')].map((i) => {
    let q = i.getBoundingClientRect();
    const clip = i.closest('figure, .tile');
    let l = q.left, t = q.top, rr = q.right, bb = q.bottom;
    if (clip) { const c = clip.getBoundingClientRect(); l = Math.max(l, c.left); t = Math.max(t, c.top); rr = Math.min(rr, c.right); bb = Math.min(bb, c.bottom); }
    l = Math.max(l, sr.left); t = Math.max(t, sr.top); rr = Math.min(rr, sr.right); bb = Math.min(bb, sr.bottom);
    const inkf = i.dataset.inkf ? i.dataset.inkf.split(',').map(Number) : null;
    const ink = inkf ? { x: r2((q.left + inkf[0] * q.width - sr.left) / mm), y: r2((q.top + inkf[1] * q.height - sr.top) / mm), w: r2((inkf[2] - inkf[0]) * q.width / mm), h: r2((inkf[3] - inkf[1]) * q.height / mm) } : null;
    return { key: i.dataset.key, name: i.dataset.whole || i.dataset.dpi, x: r2((l - sr.left) / mm), y: r2((t - sr.top) / mm), w: r2((rr - l) / mm), h: r2((bb - t) / mm), ink };
  });
  R.logoBoxes = [...document.querySelectorAll('.sheet [data-logo]')].map((e) => { const q = e.getBoundingClientRect(); return { name: e.dataset.logo, x: r2((q.left - sr.left) / mm), y: r2((q.top - sr.top) / mm), w: r2(q.width / mm), h: r2(q.height / mm) }; });
  // точки замера цвета (для проверки CMYK в PDF), мм от угла файла
  document.querySelectorAll('[data-probe]').forEach((e) => {
    const q = e.getBoundingClientRect();
    R.probes.push({ name: e.dataset.probe, x: r2((q.left - sr.left) / mm), y: r2((q.top - sr.top) / mm), w: r2(q.width / mm), h: r2(q.height / mm) });
  });
  return R;
}

function report(tag, r, full = true) {
  console.log(`  ${tag}: мин. кегль ${Math.round(r.minPt * 10) / 10} pt («${r.minTxt}»)${r.bad.length ? '' : ', поля 8 мм соблюдены'}${r.fit.length ? '' : ', переполнений нет'}${r.small.length ? '' : `, мельче ${MIN_PT} pt нет`}`);
  r.bad.forEach((x) => console.log('    ! ближе 8 мм:', x));
  r.small.forEach((x) => console.log('    ! мелко:', x));
  r.fit.forEach((x) => console.log('    ! переполнение:', x));
  r.whole.filter((w) => !w.ok).forEach((w) => console.log(`    ! ${w.name}: ${w.err.join('; ')}`));
  r.holes.forEach((x) => console.log('    ! дыра:', x));
  const bmin = r.blocks.length ? Math.min(...r.blocks.map((b) => b.gap)) : 0;
  const imin = r.items.length ? Math.min(...r.items.map((b) => b.gap)) : 0;
  const hs = r.heads.map((h) => h.gap);
  console.log(`    · интервалы: блоки ≥ ${bmin.toFixed(1)} мм, заголовок→текст ${Math.min(...hs).toFixed(1)}…${Math.max(...hs).toFixed(1)} мм, пункты ≥ ${imin.toFixed(1)} мм`);
  r.blocks.filter((b) => b.gap < 6).forEach((b) => console.log(`    ! мало воздуха: ${b.key}: ${b.a} → ${b.b} ${b.gap} мм`));
  r.heads.filter((h) => h.gap < 1.95 || h.gap > 3.05).forEach((h) => console.log(`    ! заголовок→текст: полоса ${h.p} ${h.ver} «${h.h}» ${h.gap} мм`));
  r.items.filter((h) => h.gap < 1.5).forEach((h) => console.log(`    ! пункты: полоса ${h.p} ${h.ver} ${h.list} ${h.gap} мм`));
  if (r.lows) console.log(`    · низ полос: ${r.lows.map((l) => `${l.p}: ${l.low.toFixed(2)}`).join(', ')} мм от верха обреза`);
  r.logos.forEach((l) => console.log(`    · логотип ${l.name}: сверху ${l.top}, сбоку ${l.left} мм, разница ${l.diff} мм${l.diff > 0.3 ? ' !' : ''}`));
  if (full) {
    r.fields.forEach((x) => console.log('    ·', x));
    r.whole.forEach((w) => console.log(`    · ${w.name}: корпус ${w.w}×${w.h} мм, до краёв полосы ${w.panel.l}/${w.panel.r}/${w.panel.t}/${w.panel.b}${w.tile ? `, плитка ${w.tile.w}×${w.tile.h} на ${w.tile.left}/${w.tile.top}, до её краёв ${w.tile.l}/${w.tile.r}/${w.tile.t}/${w.tile.b}, заполнение ${w.fill} %, низ корпуса ${w.floor}` : ''}`));
    r.dpi.forEach((d) => console.log(`    · ${d.name} ${d.w}×${d.h} мм ${d.dpi} dpi`));
  }
}

// ---------- мокапы: три состояния рулонного сложения (из чистых сторон 10 px/мм) ----------
const dir = '/output/buklet/src/html/';
const face = (side, x, w) => `<div class="face" style="width:${w}mm;background-image:url(${dir}${side}-clean.png);background-size:${TRIM.w}mm ${TRIM.h}mm;background-position:${-x}mm 0"></div>`;
const MOCK_CSS = `
  body{background:radial-gradient(120% 100% at 45% 25%, #F6F8FB 0%, #DCE1E9 100%);font-family:'Inter Tight'}
  .face{position:absolute;left:0;top:0;height:${TRIM.h}mm;background-repeat:no-repeat}
  .obj{position:absolute;filter:drop-shadow(0 .6mm .8mm rgba(12,20,36,.22)) drop-shadow(0 8mm 12mm rgba(12,20,36,.22))}
  .pg{position:absolute;top:0;height:${TRIM.h}mm;overflow:hidden}
  .edge{position:absolute;height:${TRIM.h}mm;background:#F3F4F6;box-shadow:inset 0 0 0 .15mm #D3D8E0}
  .gl{position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,.12) 0%,rgba(255,255,255,0) 40%,rgba(255,255,255,0) 75%,rgba(255,255,255,.05) 100%)}
  .mcap{position:absolute;font-size:10pt;font-weight:650;color:#0C1424;letter-spacing:-.01em}
  .mcap small{display:block;margin-top:1mm;font-size:8pt;font-weight:500;color:#4F5A68;letter-spacing:0}
  .num{display:inline-grid;place-items:center;width:6.4mm;height:6.4mm;border-radius:50%;background:#102A83;color:#fff;font-size:8.5pt;font-weight:700;margin-right:2mm;vertical-align:-1.4mm}`;
function sceneClosed(x0, y0) {
  const one = (x, rot, fx, openRight) => {
    const d = openRight ? 1 : -1;
    return `<div class="obj" style="left:${x}mm;top:${y0}mm;width:101mm;height:${TRIM.h}mm;transform:rotate(${rot}deg)">
      <div class="edge" style="left:${0.9 * d}mm;top:.5mm;width:100mm"></div><div class="edge" style="left:${0.45 * d}mm;top:.25mm;width:100mm"></div>
      <div class="pg" style="left:0;width:100mm">${face('outer', fx, 100)}<div class="gl"></div></div></div>`;
  };
  return `${one(x0, -3, 197, true)}${one(x0 + 118, 2.5, 97, false)}`;
}
function sceneCover(x0, y0) {
  return `<div class="obj" style="left:${x0}mm;top:${y0}mm;width:201mm;height:${TRIM.h}mm">
    <div class="pg" style="left:0;width:100mm">${face('inner', 0, 100)}<div class="gl"></div>
      <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,0) 85%,rgba(12,20,36,.08) 100%)"></div></div>
    <div class="pg" style="left:100mm;width:100mm">${face('inner', 100, 100)}</div>
    <div class="edge" style="left:103.6mm;top:.3mm;width:97mm;box-shadow:-.5mm 0 1mm rgba(12,20,36,.18)"></div>
    <div class="pg" style="left:103mm;width:97mm;box-shadow:-.4mm 0 .9mm rgba(12,20,36,.22)">${face('outer', 0, 97)}<div class="gl"></div></div>
    <div style="position:absolute;left:100mm;top:0;width:3mm;height:${TRIM.h}mm;background:linear-gradient(90deg,rgba(12,20,36,.08),rgba(12,20,36,.03))"></div>
  </div>`;
}
function sceneOpen(x0, y0) {
  const valley = (x) => `<div style="position:absolute;left:${x - 5}mm;top:0;width:10mm;height:${TRIM.h}mm;background:linear-gradient(90deg,rgba(12,20,36,0) 0%,rgba(12,20,36,.08) 48%,rgba(12,20,36,.13) 50%,rgba(12,20,36,.08) 52%,rgba(12,20,36,0) 100%)"></div>`;
  return `<div class="obj" style="left:${x0}mm;top:${y0}mm;width:297mm;height:${TRIM.h}mm">
    <div class="pg" style="left:0;width:297mm">${face('inner', 0, 297)}<div class="gl"></div></div>${valley(100)}${valley(200)}</div>`;
}
function mockPage(kind) {
  let body = '', W = 360, H = 262;
  if (kind === 'closed') body = `${sceneClosed(55, 22)}<p class="mcap" style="left:55mm;top:240mm"><span class="num">1</span>Закрыт<small>Спереди обложка, сзади полоса 6. Сложение внутрь: клапан спрятан под обложкой.</small></p>`;
  if (kind === 'cover') body = `${sceneCover(79.5, 22)}<p class="mcap" style="left:79.5mm;top:240mm"><span class="num">2</span>Открыли обложку<small>Слева полоса 2, справа клапан 5. Он лежит поверх полосы 3, у сгиба видна её полоска.</small></p>`;
  if (kind === 'open') body = `${sceneOpen(31.5, 22)}<p class="mcap" style="left:31.5mm;top:240mm"><span class="num">3</span>Раскрыли клапан<small>Весь разворот 2 · 3 · 4. Оба сгиба вогнутые: буклет складывается внутрь.</small></p>`;
  if (kind === 'all') {
    W = 520; H = 200;
    body = `<div style="position:absolute;left:0;top:0;transform:scale(.6);transform-origin:0 0">${sceneClosed(18, 18)}</div>
      <div style="position:absolute;left:158mm;top:0;transform:scale(.6);transform-origin:0 0">${sceneCover(18, 18)}</div>
      <div style="position:absolute;left:300mm;top:0;transform:scale(.6);transform-origin:0 0">${sceneOpen(18, 18)}</div>
      <p class="mcap" style="left:10.8mm;top:152mm"><span class="num">1</span>Закрыт</p>
      <p class="mcap" style="left:168.8mm;top:152mm"><span class="num">2</span>Открыли обложку: полоса 2 и клапан 5</p>
      <p class="mcap" style="left:310.8mm;top:152mm"><span class="num">3</span>Раскрыли клапан: разворот 2 · 3 · 4</p>
      <div style="position:absolute;left:10.8mm;top:164mm">${foldSchema(100)}</div>`;
  }
  return `${head('Буклет · мокап')}<style>html,body{width:${W}mm;height:${H}mm;overflow:hidden}${MOCK_CSS}</style></head><body>${body}</body></html>`;
}

function overviewPage() {
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><link rel="stylesheet" href="/output/buklet/src/buklet.css">
<style>body{width:2600px;background:#E9ECF2;padding:60px 70px;font-family:'Inter Tight'}
h1{font-size:52px;letter-spacing:-.03em;margin:0 0 8px;color:#0C1424}
.l{font-size:22px;color:#4F5A68;margin:0 0 36px;max-width:2300px;line-height:1.35}
.row{display:flex;gap:30px;margin-bottom:30px}.row figure{flex:1;margin:0}.row img{width:100%;display:block}
figcaption{font-size:18px;color:#4F5A68;margin-top:8px}</style></head><body>
<h1>Евробуклет A4 · v4.1, язык сайта</h1><p class="l">Светлый чистый фон, рендеры щитов на светло-голубых плитках, теги, крупные названия, списки с тонкими разделителями, PRO Cl на тёмно-синей карточке, обложка тёмно-синим градиентом сайта. Сложение внутрь.</p>
<div class="row"><figure><img src="/output/buklet/a-krupno/naruzhnaya.png"><figcaption>Наружная сторона: 5 · 6 · 1</figcaption></figure>
<figure><img src="/output/buklet/a-krupno/vnutrennyaya.png"><figcaption>Внутренняя сторона: 2 · 3 · 4</figcaption></figure></div>
<div class="row"><figure><img src="/output/buklet/a-krupno/mokap-1-zakryt.png"></figure><figure><img src="/output/buklet/a-krupno/mokap-2-oblozhka.png"></figure><figure><img src="/output/buklet/a-krupno/mokap-3-raskryt.png"></figure></div>
</body></html>`;
}

// ---------- печать: RGB + C, M, Y, K, маска фото; PDF в CMYK ----------
async function printOut(b) {
  const pdir = path.join(OUT, 'print'), ldir = path.join(HTML, 'layers'), prdir = path.join(OUT, 'proverka');
  [pdir, ldir, prdir].forEach((d) => fs.mkdirSync(d, { recursive: true }));
  const pxmm = 350 / 25.4;
  const pages = [], reps = {};
  for (const [side, nm] of [['outer', '1-naruzhnaya'], ['inner', '2-vnutrennyaya']]) {
    const html = path.join(HTML, `${side}-print.html`);
    const rgb = path.join(ldir, `${nm}-rgb.png`);
    reps[side] = await shoot(b, html, printPage(side, 'rgb'), 301, 214, pxmm, rgb);
    report(`печать ${side}`, reps[side], false);
    const lay = {};
    for (const mode of ['c', 'm', 'y', 'k', 'mask']) {
      lay[mode] = path.join(ldir, `${nm}-${mode}.png`);
      await shoot(b, html, printPage(side, mode), 301, 214, pxmm, lay[mode]);
    }
    pages.push([lay.c, lay.m, lay.y, lay.k, lay.mask, rgb].join(':'));
  }
  fs.writeFileSync(path.join(HTML, 'print-zamery.json'), JSON.stringify(reps, null, 1));
  const folds = `outer=${FOLDS.outer.join(',')};inner=${FOLDS.inner.join(',')}`;
  cp.execFileSync('python3', [path.join(SRC, 'to_cmyk.py'), ICC, path.join(pdir, 'buklet.pdf'),
    '--size', '301x214', '--bleed', String(BLEED), '--folds', folds, '--proof', prdir, ...pages], { stdio: 'inherit' });
}

srv.listen(0, async () => {
  META = prepImages();
  const b = await chromium.launch({ args: ['--force-color-profile=srgb', '--disable-lcd-text'] });
  fs.mkdirSync(HTML, { recursive: true });
  try {
    if (process.argv[2] === 'print') { await printOut(b); return; }
    const out = path.join(OUT, 'a-krupno');
    fs.mkdirSync(out, { recursive: true });
    const reps = {};
    for (const [side, nm] of [['outer', 'naruzhnaya'], ['inner', 'vnutrennyaya']]) {
      reps[side] = await shoot(b, path.join(HTML, `${side}-clean.html`), printPage(side), 301, 214, 10, path.join(HTML, `${side}-clean.png`), [BLEED, BLEED, TRIM.w, TRIM.h]);
      report(side, reps[side]);
      await shoot(b, path.join(HTML, `${side}.html`), maketPage(side), 333, 300, 8, path.join(out, `${nm}.png`));
    }
    fs.mkdirSync(path.join(OUT, 'proverka'), { recursive: true });
    fs.writeFileSync(path.join(HTML, 'zamery.json'), JSON.stringify(reps, null, 1));
    if (process.argv[2] !== 'fast') {
      for (const [kind, nm, w, h] of [['closed', 'mokap-1-zakryt', 360, 262], ['cover', 'mokap-2-oblozhka', 360, 262], ['open', 'mokap-3-raskryt', 360, 262], ['all', 'mokap-slozhenie', 520, 200]]) {
        await shoot(b, path.join(HTML, `mock-${kind}.html`), mockPage(kind), w, h, kind === 'all' ? 5 : 7, path.join(out, `${nm}.png`));
      }
      const f = path.join(HTML, 'overview.html');
      fs.writeFileSync(f, overviewPage());
      const p = await b.newPage({ viewport: { width: 2600, height: 800 }, deviceScaleFactor: 1 });
      await p.goto(url(f), { waitUntil: 'networkidle' });
      await p.screenshot({ path: path.join(OUT, 'list-koncepcii.png'), fullPage: true });
      await p.close();
    }
    console.log('ok', path.relative(ROOT, out));
  } finally { await b.close(); srv.close(); }
});
