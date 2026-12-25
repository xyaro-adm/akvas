// Концепция A «Крупно»: светлый буклет в системе ролл-апа D2.
// Каждая функция полосы получает ctx { n, w, edgeL, edgeR, guides, bgStyle } и отдаёт HTML в мм от угла полосы по резу.
const { P, T, C, np, ic } = require('./lib.cjs');

const at = (x, y, w, h) => `left:${x}mm;top:${y}mm${w != null ? `;width:${w}mm` : ''}${h != null ? `;height:${h}mm` : ''}`;
const bg = (c) => `<div class="bg" style="${c.bgStyle}"></div>`;
const photo = (src, key, x, y, w, h, pos, cap) => `<figure class="ph" style="${at(x, y, w, h)}"><img src="${src}" style="object-position:${pos}" data-dpi="${key}" alt="">${cap ? `<figcaption>${np(cap)}</figcaption>` : ''}</figure>`;
// пометка для нас (только в макете)
const todo = (c, x, y, s) => (c.guides ? `<div class="tag-todo" style="${at(x, y)}">${s}</div>` : '');

const panels = {
  // ---------- 1. Обложка ----------
  1: (c) => `${bg(c)}
    <img class="logo" src="${P.logoBlue}" style="${at(8, 9)};height:24mm" data-safe="логотип" alt="AQUA SERVICE">
    <h1 class="h1" style="${at(7.4, 41)}">${T.cover.head.map((s) => `<span>${s}</span>`).join('')}</h1>
    <p class="cov-sub" style="${at(8, 71.5)}">${np(T.cover.sub)}</p>
    <div class="card" style="${at(6, 118, 88, 86)}"></div>
    <img class="blok" src="${P.blok}" style="${at(12, 88, 76, 96)}" data-dpi="рендер блока" alt="">
    <p class="cov-proof" style="${at(10, 189, 80)}">${np(T.cover.proof)}</p>
    ${todo(c, 60, 92, 'рендер блока заменим')}`,

  // ---------- 2. Что контроллер делает сам ----------
  2: (c) => `${bg(c)}
    <p class="lbl" style="${at(8, 9.5)}">${T.does.label}</p>
    <h2 class="h2" style="${at(7.6, 14.5, 84)}">${np(T.does.head).replace('контроллер ', 'контроллер<br>')}</h2>
    <p class="lead" style="${at(8, 34, 82)}">${np(T.does.lead)}</p>
    <ul class="does" style="${at(8, 45.5, 84, 156)}" data-fit="список «делает сам»">${T.does.items.map(([k, b, s, al]) => `<li${al ? ' class="al"' : ''}><i class="tl">${ic(k)}</i><div><b>${np(b)}</b><span>${np(s)}</span></div></li>`).join('')}</ul>`,

  // ---------- 3. Четыре версии ----------
  3: (c) => `${bg(c)}
    <p class="lbl" style="${at(8, 9.5)}">${T.tiers.label}</p>
    <h2 class="h2" style="${at(7.6, 14.5, 84)}">${np(T.tiers.head)}</h2>
    <p class="lead" style="${at(8, 24.5, 84)}">${np(T.tiers.lead)}</p>
    <div class="tiers" style="${at(8, 38, 84, 110)}" data-fit="карточки версий">${T.tiers.list.map(([n, s, m], i) => `<div class="tier"><span class="st">${[0, 1, 2, 3].map((k) => `<i${k <= i ? ' class="on"' : ''}></i>`).join('')}</span><div class="hd"><b>${n}</b><em>${np(m)}</em></div><span>${np(s)}</span></div>`).join('')}</div>
    <div class="opt" style="${at(8, 152, 84)}"><i class="tl">${ic('wrench')}</i><div><b>${np(T.tiers.optHead)}</b><span>${np(T.tiers.opt)}</span></div></div>
    <div class="four" style="${at(6, 177, 88)}"><b>${np(T.tiers.fourHead)}</b><ul>${T.tiers.four.map((s) => `<li>${np(s)}</li>`).join('')}</ul></div>`,

  // ---------- 4. Бассейн в телефоне ----------
  4: (c) => `${bg(c)}
    <p class="lbl" style="${at(7, 9.5)}">${T.phone.label}</p>
    <h2 class="h2" style="${at(6.6, 14.5, 84)}">${np(T.phone.head)}</h2>
    <p class="lead" style="${at(7, 24.5, 82)}">${np(T.phone.lead)}</p>
    <ul class="rows" style="${at(7, 46, 82)}">${T.phone.items.map(([k, s]) => `<li><i class="tl">${ic(k)}</i><span>${np(s)}</span></li>`).join('')}</ul>
    <h3 class="h3" style="${at(7, 76, 82)}">${np(T.phone.alarmHead)}</h3>
    <p class="lead" style="${at(7, 82, 82)};font-size:7.9pt">${np(T.phone.alarmLead)}</p>
    <div class="phone" style="${at(19.5, 92, 58, 80)}"><div class="scr"><i class="notch"></i><p class="sh">Аварии</p>${T.phone.alarms.map((s) => `<div class="nt"><i>${ic('alert', 3.6)}</i><div><small>Авария</small><span>${np(s)}</span></div></div>`).join('')}</div></div>
    <p class="note" style="${at(7, 179, 82)}"><i class="tl">${ic('phone')}</i><span>${np(T.phone.offline)}</span></p>`,

  // ---------- 5. 20 лет в деле ----------
  5: (c) => `${bg(c)}
    <p class="big20" style="${at(6.6, 9.5)}">${T.years.big}</p>
    <p class="indelo" style="${at(8, 27.5)}">${T.years.small}</p>
    <p class="what" style="${at(8, 39.5, 81)}">${np(T.years.what)}</p>
    <p class="range" style="${at(8, 52.5, 81)}">${np(T.years.range)}</p>
    <p class="story" style="${at(8, 60, 81)}">${np(T.years.story)}</p>
    ${photo(P.foto.sport, 'бассейн 25 м', 8, 80, 82, 58, '50% 55%', T.years.photos.sport)}
    ${photo(P.foto.baza, 'база отдыха', 8, 141, 40.5, 38, '42% 50%', T.years.photos.baza)}
    ${photo(P.foto.plenka, 'монтаж плёнки (оригинал)', 49.5, 141, 40.5, 38, '38% 50%', T.years.photos.plenka)}
    <p class="eng" style="${at(8, 186, 81)}">${np(T.years.engineer)}</p>
    ${todo(c, 51, 142.5, 'фото без восстановления')}`,

  // ---------- 6. Задняя обложка: как заказать и контакты ----------
  6: (c) => `${bg(c)}
    ${photo(P.foto.shchit, 'щит', 6, 6, 88, 54, '50% 20%', T.back.shchit)}
    <h2 class="h2" style="${at(7.6, 66.5, 84)};font-size:16pt">${np(T.back.head)}</h2>
    <ol class="ways" style="${at(8, 76.5, 84)}">${T.back.ways.map(([b, s], i) => `<li><span class="num">${i + 1}</span><div><b>${np(b)}</b><span>${np(s)}</span></div></li>`).join('')}</ol>
    <p class="pro" style="${at(6, 117, 88)}">${np(T.back.pro)}</p>
    <p class="ship" style="${at(8, 136, 84)}">${np(T.back.ship)}</p>
    <div class="rule" style="${at(8, 146.5, 84)}"></div>
    <img class="qr" src="${P.qrBlue}" style="${at(6.4, 150.5, 29, 29)}" data-safe="QR" alt="QR aquaservice.pro">
    <p class="qrcap" style="${at(9.2, 179.5, 26)}">${np(T.back.qr)}</p>
    <p class="tel tnum" style="${at(38, 156)};font-size:14pt">${C.phone}</p>
    <p class="web" style="${at(38, 164.5)}">${C.site}</p>
    <p class="mail" style="${at(38, 170.5)}">${C.mail}</p>
    <img class="logo" src="${P.logoBlue}" style="${at(74.5, 184.5)};height:16.5mm" data-safe="логотип" alt="">
    ${todo(c, 62, 169.5, 'почту подтвердить')}`,
};

module.exports = {
  id: 'a', name: 'A «Крупно»', folder: 'a-krupno', css: 'a.css',
  idea: 'Светлый, в системе ролл-апа D2: белое поле, крупный синий заголовок, иконки в светлых плитках, оранжевым только аварии. Обложка повторяет ролл-ап: заголовок сверху, блок выходит из синей плашки. Синие плашки стоят с полями и не заходят на сгибы.',
  panels,
};
