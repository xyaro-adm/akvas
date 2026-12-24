// Рендер шапок вектора C (Chromium через Playwright).
//   node render.js png <svg> <out.png> [px/мм]      файл шапки как есть (301×214 мм с вылетами)
//   node render.js wall <svg> <out.png> [px/мм]     шапка на стене: обрез 297×210, тень, люверс, пружина
//   node render.js board <out.png>                  мудборд из svg/c*-shapka.svg (порядок и названия — BOARD ниже)
//   node render.js all                              все c*-shapka.png и moodboard.png в ../
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const fs = require('fs');

const SRC = __dirname;
const OUT = path.join(SRC, '..');

// Номер, файл и название направления (2–3 слова) для мудборда
const BOARD = JSON.parse(fs.readFileSync(path.join(SRC, 'board.json'), 'utf8'));

async function page(browser, html, w, h) {
  const tmp = path.join(SRC, '.tmp_' + Math.random().toString(36).slice(2) + '.html');
  fs.writeFileSync(tmp, html);
  const p = await browser.newPage({ viewport: { width: Math.round(w), height: Math.round(h) }, deviceScaleFactor: 1 });
  await p.goto('file://' + tmp);
  await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 60000 });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  return { p, tmp };
}

async function shot(browser, html, w, h, out) {
  const { p, tmp } = await page(browser, html, w, h);
  await p.screenshot({ path: out, clip: { x: 0, y: 0, width: Math.round(w), height: Math.round(h) } });
  await p.close();
  fs.unlinkSync(tmp);
  console.log(path.relative(process.cwd(), out), Math.round(w) + '×' + Math.round(h));
}

const FONT_CSS = `
@font-face { font-family: 'IT'; src: url('fonts/inter-tight-latin.woff2') format('woff2'); font-weight: 100 900; }
@font-face { font-family: 'IT'; src: url('fonts/inter-tight-cyrillic.woff2') format('woff2'); font-weight: 100 900; unicode-range: U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116; }
body { margin: 0; }`;

// Пружина wire-o вдоль низа шапки (из ../../src/lib.js, упрощено: только верхний ряд витков и полоска следующего листа)
function springSvg(k) {
  const pitch = 8.467, x0 = 10, x1 = 287;
  const n = Math.floor((x1 - x0) / pitch) + 1, start = (297 - (n - 1) * pitch) / 2;
  const hu = 8 - 4.6, hl = 8 + 2.5 + 4.6; // отверстия: в шапке и в подложке
  let holes = '', wires = '', shadows = '';
  for (let i = 0; i < n; i++) {
    const cx = start + i * pitch;
    holes += `<rect x="${cx - 1.9}" y="${hu - 1.05}" width="3.8" height="2.1" rx=".7" fill="#3b3d42" opacity=".78"/>`;
    holes += `<rect x="${cx - 1.9}" y="${hl - 1.05}" width="3.8" height="2.1" rx=".7" fill="#3b3d42" opacity=".78"/>`;
    for (const d of [-0.75, 0.75]) {
      const x = cx + d;
      shadows += `<line x1="${x + .5}" y1="${hu + .2}" x2="${x + .5}" y2="${hl + .9}" stroke="rgba(0,0,0,.28)" stroke-width="1" stroke-linecap="round"/>`;
      wires += `<line x1="${x}" y1="${hu - .2}" x2="${x}" y2="${hl + .2}" stroke="#9DA3AD" stroke-width=".95" stroke-linecap="round"/>`;
      wires += `<line x1="${x}" y1="${hu - .2}" x2="${x}" y2="${hl + .2}" stroke="#F7F8FA" stroke-width=".62" stroke-linecap="round"/>`;
      wires += `<line x1="${x - .12}" y1="${hu + .4}" x2="${x - .12}" y2="${hl - .4}" stroke="#FFFFFF" stroke-width=".18" stroke-linecap="round" opacity=".9"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;left:0;top:${(210 - 8) * k}px;width:${297 * k}px;height:${18.5 * k}px;overflow:visible" viewBox="0 0 297 18.5">
    <defs><filter id="bl" x="-5%" y="-50%" width="110%" height="200%"><feGaussianBlur stdDeviation=".35"/></filter></defs>
    ${holes}<g filter="url(#bl)">${shadows}</g>${wires}</svg>`;
}

function eyeletSvg(k) {
  return `<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;left:${(148.5 - 7) * k}px;top:${(10 - 7) * k}px;width:${14 * k}px;height:${14 * k}px" viewBox="-7 -7 14 14">
    <defs>
      <radialGradient id="rim" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#D5D8DE"/><stop offset="1" stop-color="#8E949E"/></radialGradient>
      <radialGradient id="nail" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#E9EBEE"/><stop offset=".5" stop-color="#9AA0A8"/><stop offset="1" stop-color="#555A62"/></radialGradient>
      <filter id="sh" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".45"/></filter>
    </defs>
    <circle cx=".35" cy=".55" r="4.6" fill="rgba(0,0,0,.3)" filter="url(#sh)"/>
    <circle r="4.5" fill="url(#rim)"/>
    <circle r="3" fill="#D9D6D0"/>
    <circle r="3" fill="none" stroke="rgba(0,0,0,.35)" stroke-width=".6"/>
    <circle cx=".25" cy="-1.0" r="1.75" fill="rgba(0,0,0,.35)" filter="url(#sh)"/>
    <circle cx="0" cy="-1.25" r="1.6" fill="url(#nail)"/>
  </svg>`;
}

// Шапка на стене: обрез 297×210 (вылеты срезаны), под ней 14 мм подложки с пружиной
function wallPiece(svgRel, k) {
  const W = 297 * k, H = 210 * k;
  return `<div style="position:relative;width:${W}px;height:${H + 16 * k}px">
    <div style="position:absolute;left:0;top:${H + 2.5 * k}px;width:${W}px;height:${13.5 * k}px;background:linear-gradient(#fdfdfd,#f1f1ef);box-shadow:0 ${1.2 * k}px ${3 * k}px rgba(30,30,40,.18)"></div>
    <div style="position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;box-shadow:0 ${1.6 * k}px ${5 * k}px rgba(30,30,40,.22), 0 ${0.3 * k}px ${0.8 * k}px rgba(30,30,40,.18)">
      <img src="${svgRel}" style="position:absolute;left:${-2 * k}px;top:${-2 * k}px;width:${301 * k}px;height:${214 * k}px">
    </div>
    ${eyeletSvg(k)}${springSvg(k)}
  </div>`;
}

const WALL_BG = 'background:#E7E4DE;background-image:radial-gradient(ellipse at 50% 35%, rgba(255,255,255,.55), rgba(255,255,255,0) 70%);';

async function wall(browser, svg, out, k = 6) {
  const m = 14 * k; // поля стены
  const html = `<html><head><style>${FONT_CSS}</style></head><body style="${WALL_BG}width:${297 * k + 2 * m}px;height:${226 * k + 2 * m}px">
    <div style="position:absolute;left:${m}px;top:${m}px">${wallPiece(path.relative(SRC, path.resolve(svg)), k)}</div></body></html>`;
  await shot(browser, html, 297 * k + 2 * m, 226 * k + 2 * m, out);
}

async function png(browser, svg, out, k = 4) {
  const html = `<html><body style="margin:0"><img src="${path.relative(SRC, path.resolve(svg))}" style="display:block;width:${301 * k}px;height:${214 * k}px"></body></html>`;
  await shot(browser, html, 301 * k, 214 * k, out);
}

async function board(browser, out) {
  const k = 3.2, cols = 2, gx = 26 * k, gy = 30 * k, m = 24 * k, capH = 16 * k;
  const items = BOARD.items;
  const rows = Math.ceil(items.length / cols);
  const cw = 297 * k, ch = 226 * k;
  const W = m * 2 + cols * cw + (cols - 1) * gx;
  const top = 34 * k;
  const H = top + m + rows * (ch + capH) + (rows - 1) * gy;
  let cells = '';
  items.forEach((it, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const x = m + c * (cw + gx), y = top + r * (ch + capH + gy);
    cells += `<div style="position:absolute;left:${x}px;top:${y}px">${wallPiece('svg/' + it.file, k)}
      <div style="position:absolute;left:0;top:${ch + 5 * k}px;font:600 ${7.2 * k}px/1 IT;color:#1d1f24;letter-spacing:-.01em;display:flex;align-items:baseline;gap:${3.2 * k}px">
        <span style="font-weight:500;color:#8b8780;font-variant-numeric:tabular-nums">${String(it.n).padStart(2, '0')}</span><span>${it.name}</span></div></div>`;
  });
  const html = `<html><head><style>${FONT_CSS}</style></head><body style="${WALL_BG}width:${W}px;height:${H}px;position:relative">
    <div style="position:absolute;left:${m}px;top:${m * .9}px;font:600 ${9 * k}px/1 IT;color:#1d1f24;letter-spacing:-.015em">Аквасервис 2027 · шапка календаря</div>
    <div style="position:absolute;left:${m}px;top:${m * .9 + 12 * k}px;font:500 ${5.4 * k}px/1 IT;color:#8b8780">Направления, круг 3</div>
    ${cells}</body></html>`;
  await shot(browser, html, W, H, out);
}

(async () => {
  const [mode, a1, a2, a3] = process.argv.slice(2);
  const browser = await chromium.launch();
  if (mode === 'png') await png(browser, a1, a2, +a3 || 4);
  else if (mode === 'wall') await wall(browser, a1, a2, +a3 || 6);
  else if (mode === 'board') await board(browser, a1 || path.join(OUT, 'moodboard.png'));
  else if (mode === 'all') {
    for (const it of BOARD.items) await wall(browser, path.join(SRC, 'svg', it.file), path.join(OUT, `c${it.n}-shapka.png`), 7);
    await board(browser, path.join(OUT, 'moodboard.png'));
  }
  await browser.close();
})();
