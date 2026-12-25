// Концепция B «Глубина»: тёмный буклет в системе ролл-апа K2.
// Фон общий на всю сторону (sideBg): градиент глубины и блики воды идут через сгибы.
const { P, T, C, np, ic } = require('./lib.cjs');

const at = (x, y, w, h) => `left:${x}mm;top:${y}mm${w != null ? `;width:${w}mm` : ''}${h != null ? `;height:${h}mm` : ''}`;
const photo = (src, key, x, y, w, h, pos, cap) => `<figure class="ph" style="${at(x, y, w, h)}"><img src="${src}" style="object-position:${pos}" data-dpi="${key}" alt="">${cap ? `<figcaption>${np(cap)}</figcaption>` : ''}</figure>`;
const todo = (c, x, y, s) => (c.guides ? `<div class="tag-todo" style="${at(x, y)}">${s}</div>` : '');
// центрированный блок по ширине полосы с полями m
const mid = (c, y, m = 8) => at(m, y, c.w - 2 * m);

const panels = {
  // ---------- 1. Обложка ----------
  1: (c) => `
    <img class="logo" src="${P.logoWhite}" style="left:50%;top:10mm;height:25mm;transform:translateX(-50%)" data-safe="логотип" alt="AQUA SERVICE">
    <h1 class="h1" style="${mid(c, 45, 5)}">${T.cover.head.map((s) => `<span>${s}</span>`).join('')}</h1>
    <p class="cov-sub" style="${mid(c, 75.5)}">${np(T.cover.sub)}</p>
    <div class="glow" style="${at(-15, 80, 130, 125)}"></div>
    <img class="blok" src="${P.blok}" style="${at(12, 84, 76, 100)}" data-dpi="рендер блока" alt="">
    <p class="cov-proof" style="${mid(c, 189, 10)}">${np(T.cover.proof)}</p>
    ${todo(c, 62, 88, 'рендер блока заменим')}`,

  // ---------- 2. Что контроллер делает сам ----------
  2: (c) => `
    <p class="lbl" style="${mid(c, 9.5)}">${T.does.label}</p>
    <h2 class="h2" style="${mid(c, 14.5, 7)}">${np(T.does.head).replace('контроллер ', 'контроллер<br>')}</h2>
    <p class="lead" style="${mid(c, 34, 10)}">${np(T.does.lead)}</p>
    <ul class="does" style="${at(8, 47, 84, 155)}" data-fit="список «делает сам»">${T.does.items.map(([k, b, s, al]) => `<li${al ? ' class="al"' : ''}><i class="ic">${ic(k)}</i><div><b>${np(b)}</b><span>${np(s)}</span></div></li>`).join('')}</ul>`,

  // ---------- 3. Четыре версии ----------
  3: (c) => `
    <p class="lbl" style="${mid(c, 9.5)}">${T.tiers.label}</p>
    <h2 class="h2" style="${mid(c, 14.5)}">${np(T.tiers.head)}</h2>
    <p class="lead" style="${mid(c, 24.5, 9)}">${np(T.tiers.lead)}</p>
    <div class="tiers" style="${at(8, 38, 84, 110)}" data-fit="карточки версий">${T.tiers.list.map(([n, s, m], i) => `<div class="tier"><span class="st">${[0, 1, 2, 3].map((k) => `<i${k <= i ? ' class="on"' : ''}></i>`).join('')}</span><div class="hd"><b>${n}</b><em>${np(m)}</em></div><span>${np(s)}</span></div>`).join('')}</div>
    <div class="opt" style="${at(8, 152, 84)}"><i class="ic">${ic('wrench')}</i><div><b>${np(T.tiers.optHead)}</b><span>${np(T.tiers.opt)}</span></div></div>
    <div class="four" style="${at(6, 177, 88)}"><b>${np(T.tiers.fourHead)}</b><ul>${T.tiers.four.map((s) => `<li>${np(s)}</li>`).join('')}</ul></div>`,

  // ---------- 4. Бассейн в телефоне ----------
  4: (c) => `
    <p class="lbl" style="${mid(c, 9.5, 7)}">${T.phone.label}</p>
    <h2 class="h2" style="${mid(c, 14.5, 6)}">${np(T.phone.head)}</h2>
    <p class="lead" style="${mid(c, 24.5, 8)}">${np(T.phone.lead)}</p>
    <ul class="rows" style="${at(8, 46, 81)}">${T.phone.items.map(([k, s]) => `<li><i class="ic">${ic(k)}</i><span>${np(s)}</span></li>`).join('')}</ul>
    <h3 class="h3" style="${mid(c, 76, 7)}">${np(T.phone.alarmHead)}</h3>
    <p class="lead" style="${mid(c, 82, 9)};font-size:7.9pt">${np(T.phone.alarmLead)}</p>
    <div class="phone" style="${at(19.5, 92, 58, 80)}"><div class="scr"><i class="notch"></i><p class="sh">Аварии</p>${T.phone.alarms.map((s) => `<div class="nt"><i>${ic('alert', 3.6)}</i><div><small>Авария</small><span>${np(s)}</span></div></div>`).join('')}</div></div>
    <p class="note" style="${at(8, 179, 81)}"><i class="ic">${ic('phone')}</i><span>${np(T.phone.offline)}</span></p>`,

  // ---------- 5. 20 лет в деле ----------
  5: (c) => `
    <p class="big20" style="${mid(c, 10, 4)}">${T.years.big}</p>
    <p class="indelo" style="${mid(c, 28.5, 4)}">${T.years.small}</p>
    <p class="what" style="${mid(c, 40, 8)}">${np(T.years.what)}</p>
    <p class="range" style="${mid(c, 52.5, 8)}">${np(T.years.range)}</p>
    <p class="story" style="${mid(c, 59.5, 8)}">${np(T.years.story)}</p>
    ${photo(P.foto.sport, 'бассейн 25 м', 8.5, 81, 80, 57, '50% 55%', T.years.photos.sport)}
    ${photo(P.foto.baza, 'база отдыха', 8.5, 141.5, 38.8, 37, '42% 50%', T.years.photos.baza)}
    ${photo(P.foto.plenka, 'монтаж плёнки (оригинал)', 49.7, 141.5, 38.8, 37, '38% 50%', T.years.photos.plenka)}
    <p class="eng" style="${mid(c, 185, 7)}">${np(T.years.engineer)}</p>
    ${todo(c, 51, 143, 'фото без восстановления')}`,

  // ---------- 6. Задняя обложка ----------
  6: (c) => `
    ${photo(P.foto.shchit, 'щит', 8, 8, 84, 52, '50% 20%', T.back.shchit)}
    <h2 class="h2" style="${mid(c, 67)};font-size:16pt">${np(T.back.head)}</h2>
    <ol class="ways" style="${at(9, 77.5, 82)}">${T.back.ways.map(([b, s], i) => `<li><span class="num">${i + 1}</span><div><b>${np(b)}</b><span>${np(s)}</span></div></li>`).join('')}</ol>
    <p class="pro" style="${at(8, 117, 84)}">${np(T.back.pro)}</p>
    <p class="ship" style="${mid(c, 136.5, 8)}">${np(T.back.ship)}</p>
    <div class="qrp" style="${at(9, 148.5, 30, 30)}"><img src="${P.qrBlue}" data-safe="QR" alt="QR aquaservice.pro"></div>
    <p class="qrcap" style="${at(8, 180.5, 32)}">${np(T.back.qr)}</p>
    <p class="tel tnum" style="${at(44, 152)}">${C.phone}</p>
    <p class="web" style="${at(44, 160.5)}">${C.site}</p>
    <p class="mail" style="${at(44, 166.5)}">${C.mail}</p>
    <img class="logo" src="${P.logoWhite}" style="${at(75, 183)};height:17mm" data-safe="логотип" alt="">
    ${todo(c, 65, 171, 'почту подтвердить')}`,
};

module.exports = {
  id: 'b', name: 'B «Глубина»', folder: 'b-glubina', css: 'b.css',
  idea: 'Тёмный, в системе ролл-апа K2: глубокий синий с бликами воды на всю сторону, белые заголовки по центру, иконки в синих кругах, фото в белой рамке. Обложка: белый логотип, заголовок и блок в свечении. Печатать на 130 г/м², чтобы синий не трескался на сгибах.',
  sideBg: (side) => `<div class="sbg ${side}"><i class="caus"></i></div>`,
  mockBg: 'radial-gradient(120% 90% at 50% 30%, #F4F6FA 0%, #D9DEE7 100%)',
  panels,
};
