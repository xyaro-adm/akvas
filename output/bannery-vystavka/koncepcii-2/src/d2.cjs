// Направление D2 «Крупно». Одно огромное слово заголовка на всю ширину; в буквах фото объекта,
// либо 3D-бокс выходит из синего основания. Ролл-ап 1 стоит на синем основании с боксом,
// ролл-ап 2 — на ленте фото объектов, поэтому рядом пара читается одной полосой на одной высоте.
// 1А «САМ» · 1Б «УСТРОЙТЕ АВАРИЮ», бокс с аварией на экране · 1В «ВЕСЬ» с бассейном в буквах
// 2А «МЫ» с бассейном в буквах и отражением «бассейнщики» · 2Б «20» с муниципальным бассейном в цифрах · 2В «СТРОИМ» с плёнкой в буквах
const { P, np, PHONE, SITE, T, F, ARR } = require('./lib.cjs');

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

// ---------- 1Б: «УСТРОЙТЕ АВАРИЮ» ----------
function v1b() {
  const t = T['1b'];
  const rings = [150, 230, 310, 390].map((r, i) => `<circle cx="425" cy="1560" r="${r}" fill="none" stroke="#FF5A1F" stroke-opacity="${0.55 - i * 0.12}" stroke-width="${7 - i}"/>`).join('');
  return `
  ${head(t)}
  <p class="giant" style="top:330mm;font-size:160mm">УСТРОЙТЕ</p>
  <p class="giant" style="top:470mm;font-size:188mm;color:var(--signal)">АВАРИЮ</p>
  <p class="sub" style="top:668mm;width:560mm">Перед вами живой контроллер.<br>${np('Задайте условия сами')}</p>
  <ul class="rows" style="top:790mm;width:560mm" data-fit="rows">${t.events.map(([a, b]) => `<li><i class="al"></i><span><b>${a}</b>${ARR(2.8)}${b}</span></li>`).join('')}</ul>
  ${qr(615, 790, t.qr)}
  <p class="cta" style="top:1095mm">${t.cta}</p>
  ${contact(1152)}
  <div class="base" style="top:1250mm"><svg class="draw" style="top:-1250mm" viewBox="0 0 850 2000">${rings}</svg>
    <div class="site" style="top:540mm;left:0;right:0;text-align:center">${SITE}</div></div>
  <img class="box" src="${P.a('box-real-alarm-c.png')}" style="left:${425 - 0.4378 * 560}mm;top:1222mm;height:560mm" alt="">`;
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
  variants: { '1a': v1a, '1b': v1b, '1c': v1c, '2a': v2a, '2b': v2b, '2c': v2c },
};
