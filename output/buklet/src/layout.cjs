// Евробуклет Аквасервиса v4: полосы. make({ meta, mode }) → { panels, sideBg }.
// Полоса получает ctx { n, w, side } и отдаёт HTML в мм от левого верхнего угла полосы по резу.
//
// СЕТКА (все числа в мм):
//   поля 8 от реза и сгиба. Внутренняя сторона: верхний ряд 8…100, нижний 110…202.
//   Половина версии 92 высотой, внутри одни горизонтали (VG): тег 0, название 5,7, модули 13,4, описание 20,3,
//   плитка 0…38, подзаголовки списков 44, строка «Опции» 87,2…92.
//   Плитка 42 × 38, щит по высоте: 18 модулей 74 %, 24 модуля 82 %, низ корпуса на общей линии 3,4 от низа плитки.
//   PRO Cl на тёмно-синей карточке: от 106 мм вниз под обрез, от сгиба 4 мм вправо под обрез.
//   Пара 2 + 5 (видна при открытой обложке): фото 8…46, заголовок 52, карточка 110…148, нижний блок с 154.
const fs = require('fs'), path = require('path');
const { P, T, C, M, np, ic } = require('./lib.cjs');

const ROOT = path.resolve(__dirname, '../../..');
const at = (x, y, w, h) => `left:${+x.toFixed(3)}mm;top:${+y.toFixed(3)}mm${w != null ? `;width:${+w.toFixed(3)}mm` : ''}${h != null ? `;height:${+h.toFixed(3)}mm` : ''}`;

const G = { top: 8, low: 110, bot: 202, half: 92, tab: 105, ph: 37, head: 51.6, card: 38, low2: 154.6 };
const VG = { tag: 0, name: 5.7, pill: 13.4, who: 20.3, sub: 44.3, note: 72.9, add: 87.2 };
const TILE = { w: 42, h: 38, floor: 3.4, fill: { m18: 0.74, m24: 0.82 } };
const GAP = 4; // между плиткой и правой колонкой половины

// встроенный SVG логотипа и QR: цвет через currentColor
function inlineSvg(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8')
    .replace(/<\?xml[^>]*>/, '').replace(/<!DOCTYPE[^>]*>/, '')
    .replace(/(<svg\b[^>]*?)\s(width|height)="[^"]*"/g, '$1').replace(/(<svg\b[^>]*?)\s(width|height)="[^"]*"/g, '$1')
    .replace(/rgb\(16,42,131\)|#102A83|#000000/gi, 'currentColor');
}
const LOGO = inlineSvg(P.logo);
const QR = inlineSvg(P.qr);
const LOGO_AR = 5101 / 4801; // ширина к высоте, рамка логотипа = вся картинка

function make({ meta, mode }) {
  // картинка: в режимах красок — заранее разложенный на краски файл (prep_images.py)
  const src = (key, rel) => (mode in { c: 1, m: 1, y: 1, k: 1 } ? `/output/buklet/src/html/cache/${key}-${mode}.png` : rel);
  // pos — object-position (кадр по рамке) или { x0, x1, yc, fw, fh }: вырезка исходника по ширине x0…x1 (доли),
  // по высоте с центром yc, растянутая на рамку fw × fh мм (крупнее, чем «по рамке», чтобы убрать края кадра)
  const imgStyle = (key, pos) => {
    if (typeof pos === 'string') return `object-position:${pos}`;
    const m = meta[key], ar = m.w / m.h;
    const W = pos.fw / (pos.x1 - pos.x0), H = W / ar;
    let top = pos.fh / 2 - pos.yc * H;
    top = Math.min(0, Math.max(pos.fh - H, top));
    return `object-fit:fill;right:auto;bottom:auto;${at(-pos.x0 * W, top, W, H)}`;
  };
  const photo = (key, rel, style, pos, capText, hz) => `<figure class="ph" style="${style}"${hz ? ` data-hz="${hz}"` : ''} data-blk="фото" data-photo-name="${key}">
      <img src="${src(key, rel)}" style="${imgStyle(key, pos)}" data-dpi="${key}" data-key="${key}" alt="">
      ${capText ? `<span class="cap" data-cap="1">${np(capText)}</span>` : ''}</figure>`;

  // ---------- рендер щита: низ корпуса на линии floorY, корпус по высоте fill от высоты плитки ----------
  function shieldInTile(key, tw, th, deep) {
    const m = meta[key];
    const [fx0, fy0, fx1, fy1] = m.inkf;
    const big = m.h > m.w;                    // 24 модуля: щит выше, чем шире
    const fill = big ? TILE.fill.m24 : TILE.fill.m18;
    const inkH = th * fill, imgH = inkH / (fy1 - fy0), imgW = imgH * m.w / m.h, inkW = imgW * (fx1 - fx0);
    const floorY = th - TILE.floor;
    const imgT = floorY - fy1 * imgH, inkL = (tw - inkW) / 2, imgL = inkL - fx0 * imgW;
    // тень: эллипс под корпусом (корпус без антенны уже на ~10 %)
    const fw = inkW * 1.18, fh = 3.4;
    return `<div class="tile" style="${at(0, 0, tw, th)}" data-tile="${key}" data-hz="плитка" data-blk="плитка" data-col="л">
        <i class="floor" style="${at((tw - fw) / 2, floorY - fh / 2 - 0.3, fw, fh)}"></i>
        <img src="${src(key, P.box[key])}" style="${at(imgL, imgT, imgW, imgH)}" data-whole="щит ${key}" data-inkf="${m.inkf.join(',')}" data-fill="${fill}" data-dpi="щит ${key}" data-key="${key}" alt="">
      </div>`;
  }

  // ---------- половина версии ----------
  function half(v, x0, y0, w, deep) {
    const RC = w - TILE.w - GAP, xr = TILE.w + GAP;
    const li = (a) => a.map((s) => `<li>${np(s)}</li>`).join('');
    const does = v.does.map(([b, s]) => `<li><b>${np(b)}</b> ${np(s)}</li>`).join('');
    const listEnd = (v.note ? VG.note : VG.add) - 6 - VG.sub; // списки кончаются не ближе 6 мм к следующему блоку
    return `<div class="ver${deep ? ' deep' : ''}" style="${at(x0, y0, w, G.half)}" data-ver="${v.key}">
      ${shieldInTile(v.key, TILE.w, TILE.h, deep)}
      <span class="tag abs" style="${at(xr, VG.tag)}" data-hz="тег">${np(v.tag)}</span>
      <p class="nm" style="${at(xr, VG.name)}" data-hz="название">${v.name}</p>
      <span class="pill abs" style="${at(xr, VG.pill)}" data-hz="модули">${np(v.mods)}</span>
      <p class="who" style="${at(xr, VG.who, RC, TILE.h - VG.who)}" data-fit="${v.key}: описание" data-hz="описание" data-blk="описание" data-col="п">${np(v.who)}</p>
      <div class="col" style="${at(0, VG.sub, TILE.w, listEnd)}" data-fit="${v.key}: что делает сам" data-blk="список" data-col="л">
        <p class="sub" data-hz="подзаголовок списка" data-h="1">Что делает сам</p>
        ${v.all ? `<p class="sm tg all" data-hz="всё из">${np(v.all)}</p>` : ''}
        <ul class="list">${does}</ul>
      </div>
      <div class="col" style="${at(xr, VG.sub, RC, listEnd)}" data-fit="${v.key}: в комплекте" data-blk="список" data-col="п">
        <p class="sub" data-hz="подзаголовок списка" data-h="1">В комплекте</p>
        ${v.kitAll ? `<p class="sm tg all" data-hz="всё из">${np(v.kitAll)}</p>` : ''}
        <ul class="list">${li(v.kit)}</ul>
        ${v.own ? `<p class="sm tg" style="margin-top:1.2mm">${np(v.own)}</p>` : ''}
      </div>
      ${v.note ? `<p class="note abs" style="${at(0, VG.note, w)}" data-blk="примечание" data-col="л п" data-fit="${v.key}: примечание">${ic('info', 3.4)}<span>${np(v.note)}</span></p>` : ''}
      <div class="addrow" style="${at(0, VG.add, w)};align-items:center" data-fit="${v.key}: можно добавить" data-hz="можно добавить" data-blk="добавить" data-col="л п">
        <p class="sub" style="margin-right:1.4mm">Опции</p>${v.add.map((s) => `<span class="chip">${np(s)}</span>`).join('')}
      </div>
    </div>`;
  }

  // ---------- обложка: тёмно-синий градиент, логотип, заголовок, PRO Cl целиком ----------
  function cover(c) {
    const L = M;                                // поля логотипа: 8 мм от сгиба и от реза сверху
    const LH = 15, LW = LH * LOGO_AR;
    const m = meta.procl, [fx0, fy0, fx1, fy1] = m.inkf;
    const inkW = 80, imgW = inkW / (fx1 - fx0), imgH = imgW * m.h / m.w, inkH = imgH * (fy1 - fy0);
    const inkB = 198.5, inkL = (c.w - inkW) / 2;
    const imgL = inkL - fx0 * imgW, imgT = inkB - fy1 * imgH;
    const fw = inkW * 0.95, fh = 7;
    // синий обложки заходит на 2 мм на полосу 6 (запас на неточный сгиб), свет и тень обрезаны там же; справа и сверху-снизу — вылет
    return `<div class="cover" style="position:absolute;inset:0;clip-path:inset(-3mm -3mm -3mm -2mm)">
      <div class="navy" style="${at(-2, -2, c.w + 4, 214)}"></div>
      <i class="spot" style="${at(c.w / 2 - 55, inkB - inkH * 0.62 - 50, 110, 100)}"></i>
      <i class="floor" style="${at((c.w - fw) / 2, inkB - fh / 2 - 0.4, fw, fh)}"></i>
      <div class="logo tw" style="${at(L, L, LW, LH)}" data-safe="логотип на обложке" data-logo="обложка">${LOGO}</div>
      <h1 class="h1" style="${at(L, 34)}" data-hz="обложка: заголовок">${T.cover.head.map((s) => `<span>${s}</span>`).join('')}</h1>
      <p class="csub" style="${at(L, 54.4)}">${np(T.cover.sub)}</p>
      <p class="cproof" style="${at(L, 61.2)}">${np(T.cover.proof)}</p>
      <img class="cover-blok" src="${src('procl', P.box.procl)}" style="${at(imgL, imgT, imgW, imgH)}" data-whole="щит на обложке" data-inkf="${m.inkf.join(',')}" data-dpi="щит на обложке" data-key="procl" alt="">
    </div>`;
  }

  const panels = {
    1: cover,

    // ---------- 2. Общее: что делает сам, защиты, бассейн в телефоне ----------
    2: (c) => {
      const W = c.w - 2 * M;
      return `
      ${photo('tehpom', P.foto.tehpom, at(M, G.top, W, G.ph), { x0: 0.035, x1: 0.785, yc: 0.56, fw: W, fh: G.ph }, T.general.photo, 'фото')}
      <h2 class="h2 abs" style="${at(M, G.head)}" data-hz="заголовок" data-blk="заголовок" data-h="1">${np(T.general.head)}</h2>
      <ul class="fn" style="${at(M, G.head + 8.4, W)}" data-fit="полоса 2: функции" data-blk="функции">${T.general.items.map(([k, b, s, tag]) => `<li><i class="ico">${ic(k, 3.4)}</i><div><b>${np(b)}${tag ? `<em>${np(tag)}</em>` : ''}</b><span>${np(s)}</span></div></li>`).join('')}</ul>
      <div class="card" style="${at(M, G.low, W, G.card)}" data-hz="карточка" data-blk="карточка"></div>
      <div class="prot" style="${at(M + 4, G.low + 3.2, W - 8, G.card - 6.4)}" data-fit="полоса 2: защиты">${T.general.prot.map(([k, b, s]) => `<div><i class="ico solid">${ic(k, 3.6)}</i><div><b>${np(b)}</b><p>${np(s)}</p></div></div>`).join('')}</div>
      <div class="abs hrow" style="${at(M, G.low2, W)}" data-hz="нижний блок" data-blk="заголовок" data-h="1"><h2 class="h2">${np(T.general.phoneHead)}</h2><span class="pill">${np(T.general.phoneTag)}</span></div>
      <div class="abs" style="${at(M, G.low2 + 7.0, W)}" data-blk="телефон">
        <ul class="rows wide">${T.general.phone.map(([k, s]) => `<li><i class="ico">${ic(k, 3.4)}</i><span>${np(s)}</span></li>`).join('')}</ul>
        <div class="off wide"><i class="ico solid">${ic('phone', 3.6)}</i><p><b>${np(T.general.offline[0])}</b>${np(T.general.offline[1])}</p></div>
      </div>`;
    },

    // ---------- 3. Aquaservice и Plus ----------
    3: (c) => `${half(T.versions[0], M, G.top, c.w - 2 * M)}<i class="hr" style="${at(M, 105, c.w - 2 * M, 0)}"></i>${half(T.versions[1], M, G.low, c.w - 2 * M)}`,

    // ---------- 4. PRO и PRO Cl (клапан, 97 мм). PRO Cl на тёмно-синей карточке ----------
    4: (c) => `
      <div class="navy" style="${at(3, G.tab, c.w - 3 + 2, 210 - G.tab + 2)};border-top-left-radius:4mm" data-blk="карточка PRO Cl" data-card="PRO Cl"></div>
      ${half(T.versions[2], M, G.top, c.w - 2 * M)}${half(T.versions[3], M, G.low, c.w - 2 * M, true)}`,

    // ---------- 5. 20 лет в деле (клапан снаружи) ----------
    5: (c) => {
      const W = c.w - 2 * M;
      return `
      ${photo('plenka', P.foto.plenka, at(M, G.top, W, G.ph), '40% 55%', T.years.photo, 'фото')}
      <h2 class="h2 abs" style="${at(M, G.head)}" data-hz="заголовок" data-blk="заголовок" data-h="1">${np(T.years.head)}</h2>
      <div class="abs" style="${at(M, G.head + 8.4, W)}" data-blk="о компании">
        <p class="lead">${np(T.years.what)}</p>
        <p class="txt tg" style="margin-top:.8mm">${np(T.years.range)}</p>
        <p class="txt" style="margin-top:2.8mm">${np(T.years.story)}</p>
      </div>
      <div class="eng" style="${at(M, 94, W)}" data-blk="инженер"><i class="ico">${ic('link', 3.4)}</i><p>${np(T.years.engineer)}</p></div>
      <div class="card" style="${at(M, G.low, W, G.card)}" data-hz="карточка" data-blk="карточка"></div>
      <div class="abs" style="${at(M + 4, G.low + 4, W - 8, G.card - 8)}" data-fit="полоса 5: монтажникам">
        <h3 class="h3" data-h="1">${np(T.years.proHead)}</h3>
        <ul class="rows" style="margin-top:1.5mm">${T.years.pro.map(([k, s]) => `<li><i class="ico paper">${ic(k, 3.4)}</i><span>${np(s)}</span></li>`).join('')}</ul>
      </div>
      ${photo('sport', P.foto.sport, at(M, G.low2, W, G.bot - G.low2), '55% 60%', T.years.photo2, 'нижний блок')}`;
    },

    // ---------- 6. Задняя обложка: логотип, как заказать, доставка и гарантия, фото бассейна ----------
    6: (c) => {
      const W = c.w - M - (M + 2), LH = 15, LW = LH * LOGO_AR;   // справа 8 мм от края синего, который заходит с обложки на 2 мм
      const s = T.back.steps;
      return `
      <div class="logo tb" style="${at(M, M, LW, LH)}" data-safe="логотип сзади" data-logo="задняя">${LOGO}</div>
      <h2 class="h2 abs" style="${at(M, 31)}" data-blk="заголовок" data-h="1">${np(T.back.head)}</h2>
      <ol class="steps" style="${at(M, 39.6, W)}" data-blk="шаги">
        <i class="rail" style="top:5.6mm;bottom:5mm"></i>
        <li><span class="node">1</span><span class="n">Шаг 1</span><b class="h3">${np(s[0][0])}</b>
          <div class="contact"><div><p class="tel">${C.phone}</p><p class="web">${C.site}</p><p class="qrcap">${np(T.back.qr)}</p></div>
            <div class="qr" data-safe="QR">${QR}</div></div></li>
        <li><span class="node">2</span><span class="n">Шаг 2</span><b class="h3">${np(s[1][0])}</b><p class="txt tg">${np(s[1][1])}</p></li>
        <li><span class="node">3</span><span class="n">Шаг 3</span><b class="h3">${np(s[2][0])}</b></li>
      </ol>
      <div class="abs" style="${at(M, 129, W)}" data-blk="доставка">
        <h3 class="h3" data-h="1">${np(T.back.shipHead)}</h3>
        <ul class="rows" style="margin-top:2.4mm">${T.back.ship.map(([k, t]) => `<li><i class="ico">${ic(k, 3.4)}</i><span>${np(t)}</span></li>`).join('')}</ul>
      </div>
      ${photo('baza', P.foto.baza, at(M, 157, W, G.bot - 157), '50% 5%', T.back.photo)}`;
    },
  };
  return { panels };
}

module.exports = { make, G, VG, TILE };
