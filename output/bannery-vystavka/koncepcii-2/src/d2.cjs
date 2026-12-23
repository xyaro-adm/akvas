// Направление D2 «Крупно». Одно огромное слово заголовка на всю ширину; в буквах фото объекта,
// либо 3D-бокс выходит из синего основания. Ролл-ап 1 стоит на синем основании с боксом,
// ролл-ап 2 — на ленте фото объектов, поэтому рядом пара читается одной полосой на одной высоте.
// 1А «САМ» · 1Б «УСТРОЙТЕ АВАРИЮ», бокс с аварией на экране · 1В «ВЕСЬ» с бассейном в буквах
// 2А «МЫ» с бассейном в буквах и отражением «бассейнщики» · 2Б «20» с муниципальным бассейном в цифрах · 2В «СТРОИМ» с плёнкой в буквах
const { P, np, PHONE, SITE, T, F, T2, F2, ARR } = require('./lib.cjs');

const head = (t) => `<img class="logo" src="${P.logoBlue}" alt=""><div class="label">${np(t.label)}</div>`;
const qr = (x, y, cap) => `<div class="qr" style="left:${x}mm;top:${y}mm"><img src="${P.qrBlue}" alt=""><p><b>Сканируйте</b>${np(cap)}</p></div>`;
const contact = (y) => `<div class="contact" style="top:${y}mm">${PHONE} · ${SITE}</div>`;
const rows = (y, items, w = 530) => `<ul class="rows" style="top:${y}mm;width:${w}mm" data-fit="rows">${items.map((s) => `<li><i></i><span>${np(s)}</span></li>`).join('')}</ul>`;
// фото в буквах: затемнение брендовым синим, чтобы светлое небо не съедало форму буквы
const fill = (f, size, pos, tint = 0.18) => `background-image:linear-gradient(rgba(16,42,131,${tint}),rgba(16,42,131,${tint})),url(${P.foto(f.f)});background-size:${size};background-position:${pos}`;
// синее основание с боксом
const base = (top, box, { bx, by, bh }, extra = '') => `<div class="base" style="top:${top}mm">${extra}</div>
  <img class="box" src="${P.a(box)}" style="left:${bx}mm;top:${by}mm;height:${bh}mm" alt="">`;
// cap: подпись внизу кадра; capTop: подпись сверху (нижний ряд уходит к кассете, низ кадра может закрыться)
const photo = (x, y, w, h, f, pos = 'center', cap = '', capTop = false) => `<figure class="ph${capTop ? ' top' : ''}" style="left:${x}mm;top:${y}mm;width:${w}mm;height:${h}mm;margin:0;background-image:url(${P.foto(f.f)});background-position:${pos}">${cap ? `<figcaption>${np(cap)}</figcaption>` : ''}</figure>`;

// ---------- 1А: «САМ» ----------
function v1a() {
  const t = T['1a'];
  return `
  ${head(t)}
  <p class="hl" style="top:196mm;font-size:114mm">Контроллер,<br>который</p>
  <p class="giant" style="top:404mm;font-size:356mm">САМ</p>
  <p class="hl" style="top:684mm;font-size:114mm">управляет<br>бассейном</p>
  <p class="sub" style="top:912mm;width:540mm">${np(t.sub)}</p>
  ${rows(1006, t.points, 560)}
  ${qr(615, 912, t.qr)}
  ${contact(1252)}
  ${base(1330, 'box-real-hero-c.png', { bx: 292, by: 1222, bh: 590 }, `<p class="cta" style="top:56mm;color:#fff;font-size:37mm">Живой<br>контроллер<br>${np('на стенде.')}<br>Попробуйте<br>сами</p><div class="site" style="top:470mm">${SITE}</div>`)}`;
}

// ---------- 1Б: «УСТРОЙТЕ АВАРИЮ» (второй круг: призыв и контакт на 1,0–1,3 м, кольца светло-синие) ----------
// высота от пола h = 2110 − top (координаты страницы, 10 мм под планкой)
function v1b() {
  const t = T['1b'];
  const cy = 1430;
  const rings = [170, 250, 330, 410, 490].map((r, i) => `<circle cx="425" cy="${cy}" r="${r}" fill="none" stroke="#A9C2E0" stroke-opacity="${0.62 - i * 0.1}" stroke-width="${6 - i * 0.8}"/>`).join('');
  return `
  ${head(t)}
  <p class="giant" style="top:300mm;font-size:160mm">УСТРОЙТЕ</p>
  <p class="giant" style="top:440mm;font-size:188mm;color:var(--signal)">АВАРИЮ</p>
  <p class="sub" style="top:628mm;width:560mm">Перед вами живой контроллер.<br>${np('Задайте условия сами')}</p>
  <ul class="rows" style="top:726mm;width:560mm" data-fit="rows">${t.events.map(([a, b]) => `<li><i class="al"></i><span><b>${a}</b>${ARR(2.8)}${b}</span></li>`).join('')}</ul>
  ${qr(615, 812, t.qr)}
  <p class="cta" style="top:975mm">${t.cta}</p>
  ${contact(1040)}
  <div class="base" style="top:1112mm"><svg class="draw" style="top:-1112mm" viewBox="0 0 850 2000">${rings}</svg>
    <div class="site" style="top:${1885 - 1112}mm;left:0;right:0;text-align:center">${SITE}</div></div>
  <img class="box" src="${P.a('box-real-alarm-c.png')}" style="left:${425 - 0.4378 * 620}mm;top:${cy - 330}mm;height:620mm" alt="">`;
}

// ---------- 1В: «ВЕСЬ» с бассейном в буквах ----------
function v1c() {
  const t = T['1c'];
  return `
  ${head(t)}
  <p class="giant photo" style="top:190mm;font-size:333mm;${fill(F.baza, '820mm auto', '0 62%')}">ВЕСЬ</p>
  <p class="hl" style="top:446mm;font-size:114mm">бассейн<br>в&nbsp;одном<br>контроллере</p>
  <p class="sub" style="top:782mm;width:540mm">${np(t.sub)}</p>
  ${rows(876, t.points, 560)}
  ${qr(615, 800, t.qr)}
  <p class="cta" style="top:1114mm;font-size:38mm">Пройдите меню<br>${np('на живом контроллере')}</p>
  ${contact(1210)}
  ${base(1330, 'box-real-front-c.png', { bx: 330, by: 1240, bh: 570 }, `<div class="readout" style="left:45mm;top:90mm;font-size:150mm"><small>в PRO</small>4&#8239;→&#8239;1</div><div class="site" style="top:470mm">${SITE}</div>`)}`;
}

// ---------- 2А: «МЫ» с бассейном в буквах ----------
function v2a() {
  const t = T['2a'];
  return `
  ${head(t)}
  <p class="giant photo" style="top:178mm;font-size:472mm;${fill(F.baza, '900mm auto', '-20mm 64%')}">МЫ</p>
  <p class="hl" style="top:548mm;font-size:128mm;left:30mm">бассейнщики</p>
  <p class="refl" style="top:647mm;font-size:128mm;left:30mm" aria-hidden="true">бассейнщики</p>
  <p class="sub" style="top:790mm;width:560mm">${np(t.sub)}</p>
  ${rows(900, t.points, 560)}
  ${qr(615, 880, t.qr)}
  <p class="cta" style="top:1160mm">${np('Свою автоматику')}<br>показываем рядом${ARR(3)}</p>
  ${contact(1262)}
  ${photo(0, 1330, 850, 380, F.sport, '50% 60%', F.sport.cap)}
  ${photo(0, 1716, 281, 284, F.plenka, '40% 50%', F.plenka.cap, true)}
  ${photo(287, 1716, 276, 284, F.filtry, '50% 40%', F.filtry.cap, true)}
  ${photo(569, 1716, 281, 284, F.shchit, '50% 30%', F.shchit.cap, true)}`;
}

// ---------- 2Б: «20» с муниципальным бассейном в цифрах ----------
function v2b() {
  const t = T['2b'];
  return `
  ${head(t)}
  <p class="giant photo" style="top:186mm;font-size:470mm;${fill(F.sport, '620mm auto', '0 55%', 0.12)}">20</p>
  <p class="hl" style="top:${186 + 470 * 0.74 - 140 * 0.92}mm;left:${30 + 470 * 1.189 + 10}mm;font-size:140mm">лет</p>
  <p class="hl" style="top:552mm;font-size:118mm">строим<br>бассейны</p>
  <p class="sub" style="top:790mm;width:560mm">${np('Самый большой наш объект —')}<br>${np('ванна 25×16 м на 650 м³')}</p>
  ${rows(900, t.points, 560)}
  ${qr(615, 880, t.qr)}
  <p class="cta" style="top:1160mm;font-size:37mm">${np('Покажем объекты и свяжем с инженером')}</p>
  ${contact(1262)}
  ${photo(0, 1330, 850, 670, F.sport2, '50% 55%')}
  <div style="position:absolute;left:0;top:1330mm;width:850mm;height:420mm;background:linear-gradient(180deg,rgba(8,26,79,.72) 0%,rgba(8,26,79,.35) 55%,rgba(8,26,79,0) 100%)"></div>
  <div class="readout" style="left:45mm;top:1385mm;font-size:150mm"><small>самый большой объект</small>650&nbsp;м³</div>
  <div class="readout" style="left:45mm;top:1600mm;font-size:72mm;font-weight:400">25×16&nbsp;м</div>
  
  <figure class="ph" style="left:0;top:1690mm;width:850mm;height:200mm;margin:0;background:none"><figcaption style="background:linear-gradient(180deg,rgba(8,26,79,0),rgba(8,26,79,.7) 60%)">${np(F.sport.cap)}</figcaption></figure>`;
}

// ---------- 2В: «СТРОИМ» с плёнкой в буквах ----------
function v2c() {
  const t = T['2c'];
  return `
  ${head(t)}
  <p class="giant photo" style="top:200mm;font-size:195mm;${fill(F.plenka, '900mm auto', '0 50%', 0.1)}">СТРОИМ</p>
  <p class="hl" style="top:372mm;font-size:100mm;left:30mm;letter-spacing:-.06em">бассейны<br>и&nbsp;присматриваем<br>за&nbsp;ними</p>
  <p class="sub" style="top:690mm;width:560mm">${np(t.sub)}</p>
  ${rows(800, t.points, 560)}
  ${qr(615, 800, t.qr)}
  <p class="cta" style="top:1110mm;font-size:38mm">${np('Тот самый контроллер стоит рядом, попробуйте')}</p>
  ${contact(1240)}
  ${photo(0, 1330, 850, 380, F.lestnica, '50% 50%', F.lestnica.cap)}
  ${photo(0, 1716, 281, 284, F.plenka, '40% 50%', F.plenka.cap, true)}
  ${photo(287, 1716, 276, 284, F.bak, '50% 50%', F.bak.cap, true)}
  ${photo(569, 1716, 281, 284, F.shchit, '50% 30%', F.shchit.cap, true)}`;
}

// ===================== второй круг: ролл-ап 2 доказывает контроллер (teksty.md, раздел 0) =====================
// Призыв, QR и контакт на 1,0–1,3 м (top 810–1110), подписи к фото не ниже 0,9 м (top ≤ 1210): фото уходят вниз, подписи наверху кадра.
const strip = (x, w, f, pos, cap, y = 1122) => photo(x, y, w, 2160 - y, f, pos, cap, true);
const rowsN = (y, items, w = 560) => rows(y, items.map((s) => s.replace(/650 м³/, '650&nbsp;м³')), w).replace('class="rows"', 'class="rows c"');
const cta2 = (y, text, size = 38) => `<p class="cta" style="top:${y}mm;font-size:${size}mm">${text}${ARR(3)}</p>`;

// 2-I: вся фраза одним кеглем, от «этим» большая стрелка к контроллеру на столе; ниже три кадра-доказательства
function v2i() {
  const t = T2['2i'];
  const fs = 104, top = 196, lh = fs * 0.92;
  // стрелка: от конца «За этим» вправо, к столу с контроллером
  const ax0 = 30 + 343.7 * fs / 100 * 0.985 + 24, ay = top + lh * 0.52;
  const arrow = `<svg class="draw" viewBox="0 0 850 2000">
    <path d="M${ax0},${ay} C${ax0 + 160},${ay - 6} ${ax0 + 290},${ay + 4} 796,${ay + 30}" fill="none" stroke="#2F64E0" stroke-width="15" stroke-linecap="round"/>
    <path d="M760,${ay - 10} L826,${ay + 33} L752,${ay + 64}" fill="none" stroke="#2F64E0" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return `
  ${head(t)}
  ${arrow}
  <p class="hl" style="top:${top}mm;font-size:${fs}mm;left:30mm;letter-spacing:-.058em">За&nbsp;этим<br>контроллером&#8239;—<br>20&nbsp;лет стройки</p>
  <p class="sub" style="top:${top + lh * 3 + 22}mm;width:760mm">${np(t.sub)}</p>
  ${rowsN(606, t.points)}
  ${qr(615, 830, t.qr)}
  ${cta2(858, `Он стоит рядом.<br>${np('Устройте ему аварию')}`)}
  ${contact(960)}
  ${strip(0, 281, F2.sport2, '47% 50%', F2.sport2.cap)}
  ${strip(285, 280, F2.plenka, '30% 50%', F2.plenka.cap)}
  ${strip(569, 281, F2.shchit, '50% 18%', F2.shchit.cap)}`;
}

// 2-II: два «наш» одним цветом; внизу пара кадров «наш щит → наш бассейн», между ними связь
function v2ii() {
  const t = T2['2ii'];
  const fs = 110, top = 200, lh = fs * 0.92;
  const link = `<svg class="draw" viewBox="0 0 850 2000">
    <circle cx="336" cy="1560" r="54" fill="#fff"/><circle cx="336" cy="1560" r="54" fill="none" stroke="#2F64E0" stroke-width="9"/>
    <path d="M312,1560 H358 M342,1542 L360,1560 L342,1578" fill="none" stroke="#2F64E0" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return `
  <img class="logo" src="${P.logoBlue}" alt=""><div class="label" style="font-size:33mm;font-weight:680">${np(t.label)}</div>
  <p class="hl" style="top:${top}mm;font-size:${fs}mm;left:32mm"><span style="color:var(--accent)">Наш</span><br>контроллер<br>управляет<br><span style="color:var(--accent)">нашими</span><br>бассейнами</p>
  <p class="sub" style="top:${top + lh * 5 + 16}mm;width:780mm;font-size:27mm">${np(t.sub)}</p>
  ${rowsN(768, t.points)}
  ${qr(615, 812, t.qr)}
  ${cta2(990, `${np('Тот же контроллер рядом,')}<br>попробуйте`, 32)}
  ${contact(1074)}
  ${strip(0, 336, F2.shchit, '50% 12%', F2.shchit.cap)}
  ${strip(342, 508, F2.sport, '62% 55%', F2.sport.cap)}
  ${link}`;
}

// 2-III: вопрос и ответ одним кеглем, вопрос светлым начертанием; внизу большой кадр стройки и узкий — щит
function v2iii() {
  const t = T2['2iii'];
  const fs = 110, top = 176, lh = fs * 0.92;
  return `
  <img class="logo" src="${P.logoBlue}" alt=""><div class="label">Аквасервис</div>
  <p class="hl" style="top:${top}mm;font-size:${fs}mm;left:32mm;font-weight:380;color:var(--accent);letter-spacing:-.035em">Кто сделал<br>этот<br>контроллер?</p>
  <p class="hl" style="top:${top + lh * 3 + 8}mm;font-size:${fs}mm;left:32mm;font-weight:800;letter-spacing:-.05em">Те, кто<br>20&nbsp;лет строит<br>бассейны</p>
  <p class="sub" style="top:${top + lh * 6 + 22}mm;width:790mm;font-size:27mm">${np(t.sub)}</p>
  ${rowsN(866, t.points)}
  ${qr(615, 858, t.qr)}
  ${cta2(1026, np('Контроллер справа, проверьте его'), 33)}
  ${contact(1074)}
  ${strip(0, 560, F2.plenka, '45% 50%', F2.plenka.cap)}
  ${strip(566, 284, F2.filtry, '55% 50%', F2.filtry.cap)}`;
}

// 2-IV: «ГОЛОВУ» крупно; внизу щит, контроллер в нём обведён — это и есть голова
function v2iv() {
  const t = T2['2iv'];
  const top = 188;
  const ring = `<svg class="draw" viewBox="0 0 850 2000">
    <ellipse cx="447" cy="1362" rx="118" ry="70" fill="none" stroke="#fff" stroke-width="8"/>
    <ellipse cx="447" cy="1362" rx="118" ry="70" fill="none" stroke="#2F64E0" stroke-width="3.5"/></svg>`;
  return `
  <img class="logo" src="${P.logoBlue}" alt=""><div class="label" style="font-size:33mm;font-weight:680">${np(t.label)}</div>
  <p class="hl" style="top:${top}mm;font-size:114mm;left:32mm">Строим<br>бассейны.</p>
  <p class="giant" style="top:${top + 114 * 0.92 * 2 + 14}mm;font-size:203mm;left:28mm">ГОЛОВУ</p>
  <p class="hl" style="top:${top + 114 * 0.92 * 2 + 14 + 203 * 0.74 + 12}mm;font-size:114mm;left:32mm">делаем сами</p>
  <p class="sub" style="top:690mm;width:560mm">${np(t.sub)}</p>
  ${rowsN(776, t.points)}
  ${qr(615, 812, t.qr)}
  ${cta2(996, `${np('Голова стоит рядом.')}<br>${np('Устройте ей аварию')}`, 34)}
  ${contact(1070)}
  ${strip(0, 292, F2.lestnica, '38% 50%', F2.lestnica.cap)}
  ${strip(298, 552, F2.shchit, '50% 4%', F2.shchit.cap)}
  ${ring}`;
}

module.exports = {
  id: 'd2', name: 'D2 «Крупно»', folder: 'd2-krupno', css: 'd2.css',
  title: 'Направление D2 «Крупно»',
  idea: 'Одно огромное слово заголовка на всю ширину: внутри букв настоящий бассейн, либо 3D-бокс выходит из синего основания. Слово читается через весь зал, остальной текст спокойный. Внизу у ролл-апа 1 синее основание с боксом, у ролл-апа 2 лента фото объектов: рядом пара держит одну линию.',
  notes: {
    '1a': '«САМ» во всю ширину, бокс выходит из синего основания',
    '1b': '«АВАРИЮ» сигнальным, на экране бокса авария',
    '1c': 'Бассейн внутри слова «ВЕСЬ», 4 → 1 в основании',
    '2a': 'Бассейн внутри «МЫ», отражение как на футболке',
    '2b': 'Бассейн 25×16 м внутри «20», 650 м³ на фото',
    '2c': 'Плёнка внутри «СТРОИМ», лента объектов',
  },
  title2: 'Направление D2 «Крупно» · второй круг: ролл-ап 2 доказывает контроллер',
  idea2: 'Ролл-ап 1 «Устройте аварию» зовёт к живому контроллеру, ролл-ап 2 объясняет, почему ему верить: его сделали те, кто 20 лет строит бассейны. У каждого варианта ролл-апа 2 свой ход заголовка, фото внизу — доказательства, подписи наверху кадров. «20 лет» нигде не крупнее остальной фразы.',
  notes2: {
    '1b': 'Призыв и контакт подняты на 1,0–1,3 м, кольца светло-синие',
    '2i': 'Вся фраза одним кеглем, стрелка от «этим» на стол',
    '2ii': 'Два «наш» одним цветом, внизу пара «щит → бассейн»',
    '2iii': 'Вопрос светлым, ответ жирным, кегль один',
    '2iv': '«ГОЛОВУ» крупно, в щите обведена голова',
  },
  variants: { '1a': v1a, '1b': v1b, '1c': v1c, '2a': v2a, '2b': v2b, '2c': v2c, '2i': v2i, '2ii': v2ii, '2iii': v2iii, '2iv': v2iv },
};
