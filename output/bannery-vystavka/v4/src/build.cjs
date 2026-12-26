// v4.7: замечания критика и пропущенные правки отца (README «Что изменилось в v4.7»). v4.6 — в ../_old/v4.6/.
// v4.6: правки отца 26.12, вечер (тексты стенда 1, «20 лет», «Поможем…», второй телефон), см. README «Что изменилось в v4.6». v4.5 — в ../_old/v4.5/.
// Ролл-апы PoolM 2027, v4.2: правки критика к v4.1 (блок поднят, сетка фото 3 × 2, ретушь техпомещения, дверца, лупа, фон).
// v4.1: правки отца 25.12, разбор Миши («липнут», лого и «20 лет» не того размера) и замечания критика.
// Две темы: d2 (светлая) и k2 (тёмная); два ролл-апа: kontroller, stroitelstvo. Прошлый круг v4 лежит в ../_old/.
//   NODE_PATH=/opt/node-tools/node_modules node build.cjs          → html/*.html и ../<тема>-<ролл-ап>.png (холст 850 × 2160 целиком, 3 px/мм)
//   … build.cjs full kontroller | d2                               → часть
//   … build.cjs kuski                                              → ../kuski/*.png: куски в 100 % (6 px/мм ≈ 152 dpi)
//   PROBA=b … build.cjs full kontroller                            → проба раскладки «Контроллера» (по умолчанию b; PROBA=a — вода под блоком)
//   … build.cjs pdf                                                → ../pdf/<тема>-<ролл-ап>.pdf: печатный файл 1:1 (850 × 2160 мм), текст и QR
//                                                                    векторные, фото и рендер — исходные файлы без пересжатия. Делать после
//                                                                    утверждения макета Мишей.
//   python3 zamery.py                                              → ../zamery/: интервалы между блоками по видимым краям, таблица в zamery.json
// Безопасные зоны (одинаково в v4.css и README): видимое поле 0–2000 мм от верха полотна, кассета 2000–2160;
// ничего важного ниже 1950. Верхние 60 мм — без текста (планка и её тень).
// Техсхема: output/tehshema/shema-print.png встаёт сам при сборке (по ссылке; прозрачные поля срезаются по альфе).
// Лупа на щит: появится сама, когда рядом со схемой ляжет output/tehshema/shchit-bbox.json (рамка щита на shema-print.png).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { serve, ROOT } = require('./lib.cjs');
const { wave } = require('../../koncepcii-2/src/lib.cjs'); // волна из логотипа

const OUT = path.resolve(__dirname, '..');
const HTML = path.join(__dirname, 'html');
fs.mkdirSync(HTML, { recursive: true });

// ---------- сетка (мм от верха холста 850 × 2160), одна на оба ролл-апа ----------
const W = 850, H = 2160, M = 70, CW = W - 2 * M; // поля по 70 мм, колонка 710
const TOP = 60;                                   // верх логотипа на обоих ролл-апах
const LOGO_AR = 5101 / 4801;                      // пропорция логотипа (viewBox svg)
const LOGO_W = 220, LOGO_H = LOGO_W / LOGO_AR;    // логотип 220 мм в ширину на обоих
const WAVE2 = +(process.env.WAVE || 1600);        // средняя линия волны «Строительства» (высоты стенда 2 не трогаем)
// «Контроллер», v4.2 (критик, В1): блок поднят в зону ≈ 950–1460 мм, комплектации и призыв — в воде под ним.
// Две пробы раскладки: PROBA=a — вода начинается под блоком (блок на фоне полотна); PROBA=b — вода сразу под пунктами, блок стоит в воде
const PROBA = process.env.PROBA || 'b';   // основная — b (выбор и причины в README); проба a: PROBA=a
// v4.4: волна целиком над блоком. Кромка волны — линия 2,2 мм: её верх (гребень −15,6 от средней линии, −1,1 линия) ≥ 45 мм
// ниже пунктов (926,6), её низ (впадина +19,05, +1,1 линия) ≥ 40 мм выше антенны (1050,5): средняя линия 988,3…990,35 — берём 989,3
// v4.6: пункты стали на две строки пояснений выше, подстрока ниже на 8 мм (низ пунктов 987,0): средняя 987,0 + 46 + 16,7 = 1049,7;
// низ кромки над блоком 1049,7 + 19,9 = 1069,6, антенна 1110,8 (41,2)
const WAVE1 = +(process.env.WAVE1 || (PROBA === 'b' ? 1040.7 : 1488));   // v4.7: пункты ниже на 9,6 мм короче — волна выше
const SAFE = 1950;                                // ниже — ничего важного: низ блока и схемы
// отступы потока, мм (по рамкам строк). Подобраны так, чтобы по видимым краям вышло: между блоками ≥ 80, заголовок → подстрока 15–20,
// между пунктами ≥ 40, текст → QR ≥ 30 (проверяет zamery.py)
// v4.4 (заказчик выбрал D2): подстрока дальше от заголовка (28 по чернилам), волна целиком над блоком (≥ 45 от пунктов до гребня,
// ≥ 40 от впадины до антенны), подписи у плашек 16 и 24. Место взято из больших интервалов: над волной 80 → 60, в воде 80 → ≈ 65
// v4.6: подстрока ниже на 8 мм («б» в «больших» выше строчных: по краске 28), блок 366 (см. README), опции одной строкой
const G1 = { h1: 48.7, sub: +(process.env.GSUB || 9.3), feat: 57.0, hero: +(process.env.GHERO || 114.8), kits: +(process.env.GKITS || 49.0), kitT: +(process.env.GKITT || 17.7), kitF: +(process.env.GKITF || 11.55), cta: +(process.env.GCTA || 55.7) };
const QR1 = 110, LAB = 30;                        // QR «Контроллера», мм (без подписи, верх по верху прописных призыва); подписи к модулям 30 мм
// v4.6: «20» меньше, добавлено «Поможем…» (подстрока → «Поможем…» ≈ 23); три интервала ниже снова поровну (≈ 87,8)
const G2 = { y20: +(process.env.Y20 || 61.52), vdele: 14, what: +(process.env.WHATG || 67.3), sub: +(process.env.SUB2 || 20.5), help: +(process.env.HELP2 || 23.8), photos: +(process.env.PH2 || 106.2), cta: +(process.env.CTA2 || 101.8) };   // v4.5: логотип → «20 лет» как на «Контроллере» (60), освободившиеся 20,4 мм — поровну в три интервала ниже (≈ 96)
//   // v4.4: cta 77 → 89,2 — без подписи под QR строка стала на 24 мм короче; интервалы фото → строка и строка → вода снова почти равны (93,7 / 93,5)
const FEAT_ROW = +(process.env.FROW || 36), FEAT_COL = 40;               // зазоры сетки пунктов
const PH_W = (CW - 2 * 12) / 3, PH_H = 146;        // фото 3 × 2, интервал 12: 228,7 × 146 (v4.2, критик Б2; было 4 × 2 по 168,5)

// гребень и впадина волны: верх и низ кривой wave() (кубические Безье), в мм от верха холста при средней линии w
const WV = wave(-10, 860, 30, { amp: 1 });
const WAVE_EXT = (() => {
  const n = [...WV.matchAll(/-?[\d.]+/g)].map(Number);
  let y = n[1], min = y, max = y;
  for (let i = 2; i + 5 < n.length; i += 6) {
    const [, y1, , y2, , y3] = n.slice(i, i + 6);
    for (let t = 0; t <= 1; t += 0.01) { const u = 1 - t, v = u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3; min = Math.min(min, v); max = Math.max(max, v); }
    y = y3;
  }
  return [min - 30, max - 30];
})();
const crestOf = (w) => w + WAVE_EXT[0], troughOf = (w) => w + WAVE_EXT[1];

// ---------- тексты (дословно по расшифровке inbox/2026-12-25/rasshifrovka.md, остальное — с сайта site/src/data.mjs) ----------
const PHONE = '+7&nbsp;905&nbsp;017&#8209;00&#8209;01';  // телефон для стенда (Миша, 23.12)
const PHONE2 = '+7&nbsp;910&nbsp;739&#8209;18&#8209;41'; // v4.6: второй телефон (отец 26.12, context/company.md)
// v4.6: контакты — два телефона, под ними с чуть большим отступом сайт. CONTACTS=a — каждый телефон своей строкой,
// CONTACTS=b (по умолчанию) — оба телефона в одной строке через « · », сайт ниже (почему b — README, «Что изменилось в v4.6»)
const CONTACTS = process.env.CONTACTS || 'b';
const contacts = (dm) => `<p class="contact"${dm ? ` data-m="${dm}"` : ''}>${CONTACTS === 'a' ? `${PHONE}<br>${PHONE2}` : `${PHONE}&nbsp;· ${PHONE2}`}</p><p class="contact site">${SITE}</p>`;
const SITE = 'aquaservice.pro';
const SCHEMA = '/output/tehshema/shema-print.png';
const BBOX = path.join(ROOT, 'output/tehshema/shchit-bbox.json');
const T1 = {
  head: 'Система управления<br>бассейнами',                              // отец 00:13
  sub: 'от&nbsp;частных до&nbsp;больших коммерческих',                     // v4.6: отец 26.12 «от частных до больших коммерческих»; кегль прежний
  feat: [                                                                 // [иконка, заголовок, пояснение, оранжевая]; переносы заданы вручную
    // колонки по столбцам (grid-auto-flow: column): слева функции, справа защиты и аварии. v4.2: «Аварии» поднялись в первый ряд —
    // в одном ряду оба двухстрочных заголовка, ряды ниже на 6 мм (нужно под блок в зоне 950–1460)
    ['filter', 'Фильтрация<br>и&nbsp;нагрев', 'постоянно<br>или по&nbsp;расписанию'],                       // v4.6: отец 26.12; v4.7: «или» на вторую строку
    ['drop', 'Долив воды', 'интеллектуальный<br>контроль уровня<br>или по&nbsp;датчику'],                // v4.6: отец 26.12
    ['flask', 'Химия', 'pH, Redox&nbsp;+&nbsp;Cl'],                                                        // v4.6: хлор значком Cl, через плюс
    ['phone', 'Аварии сразу<br>в&nbsp;телефоне и&nbsp;ПК', 'и&nbsp;удалённое управление', 1],                // v4.6: «и ПК»
    ['motor', 'Защита двигателя', 'от&nbsp;сухого хода<br>и&nbsp;максимальной нагрузки', 1], // отец 00:00, вместо «сухой ход»
    ['floor', 'Защита от&nbsp;затопления', 'отключит оборудование<br>и&nbsp;включит дренажный насос', 1],   // Миша: «ЗАЩИТА ОТ ЗАТОПЛЕНИЯ», одной строкой; v4.6: пояснение отца 26.12
  ],
  kitHead: 'Четыре основные комплектации',                                // отец: «3 или 4 основных комплектаций»; на сайте их четыре
  kit: [                                                                  // подписи — по указанию координатора 25.12; переносы под плашку 170 мм
    ['Aquaservice', 'фильтрация, нагрев,<br>аттракционы'],                    // v4.7: две строки, плашка шире (202)
    ['Plus', '+&nbsp;автодолив<br>воды'],
    ['PRO', '+&nbsp;химия:<br>pH и&nbsp;Redox'],
    ['PRO&nbsp;Cl', '+&nbsp;Cl'],                                          // v4.7: у отца «pH, Redox + Cl»
  ],
  kitFoot: 'Дополнительные опции можно купить сразу или установить свои',   // отец, дословно; v4.6: одной строкой (23 мм), чтобы стенд влез до 1950
  cta: ['Контроллер работает на&nbsp;стенде.', 'Попробуйте'],               // критик: разбить по смыслу; v4.2 — точка после «стенде»
  qr: ['bloki', null],                                                     // QR → https://aquaservice.pro/bloki/; подпись «Все комплектации» снята (v4.4)
};
// подписи к модулям героя. Точки — пиксели box-hero2.png (рендер 2796 × 3501 с полем 60 px, см. render3d.cjs и box-hero2.json):
// route — высота горизонтального хода выноски: полоса над верхним рядом модулей, полоса между рядами, полоса под нижним;
// так выноски не идут ни через крышку с плашкой PRO Cl, ни через модули 24V и 12V. at — конец выноски на модуле. line — от какой строки подписи.
// v4.2: камера та же, что у box-hero.png v4.1, дверца прикрыта до 101° — кадр уже, все точки сдвинулись на −1306 px по x (ctrl0 2610 → 1304)
const HERO = 'assets/box-hero2.png';
const LABELS = [
  { t: 'Контроллер<br>с&nbsp;экраном', route: 1074, at: [1304, 1221], line: 2 },                // ctrl0: верх лица контроллера
  { t: 'Модуль связи:<br>аварии в&nbsp;телефоне и&nbsp;ПК', route: 1744, at: [1964, 1559], line: 1 },   // v4.7: «и ПК». Одной строкой — ≈ 530 мм при месте 368: две строки, как было, выноска на прежней высоте     // низ лица GSM
  { t: 'Модули pH и&nbsp;Redox', route: 2654, at: [1104, 2509], line: 1 },                       // стык pH и Rx, снизу
];
const T2 = {
  n: '20', l: 'лет', vdele: 'в&nbsp;деле',                                // отец 00:00: «20 лет в центре, ниже в деле… крупнее»
  // v4.7б (координатор): «строим» одно в средней строке выглядело ошибкой вёрстки. Две строки, кегль 56 → 46,5 (−17 %, см. README):
  // при ≤ 10 % вторая строка 770 мм > 710, а у трёх строк (WHAT3=1) короткая строка ≤ 48 % длинной
  what: process.env.WHAT3 === '1' ? 'Монтируем<br>оборудование, строим<br>и&nbsp;обслуживаем бассейны' : 'Монтируем оборудование,<br>строим и&nbsp;обслуживаем бассейны',
  sub: process.env.SUB_ALT === '1'
    ? 'от&nbsp;частных спа-комплексов до&nbsp;больших муниципальных бассейнов' // второй вариант отца
    : 'от&nbsp;небольших частных до&nbsp;муниципальных',                       // первый вариант отца
  help: 'Поможем укомплектовать объект,<br>смонтировать оборудование и&nbsp;провести пусконаладку', // v4.6: отец 26.12, дословно; перенос по смыслу
  cta: 'Покажем объекты в&nbsp;работе',                                    // v4.6: отец 26.12 (было «Покажем объекты и свяжем с инженером»)
  qr: ['obekty', null],                                                    // QR → https://aquaservice.pro/obekty/; подпись «Наши объекты» снята (v4.4)
  lupa: 'Блок управления<br>Aquaservice',                                 // критик: связь стенда с контроллером через схему
};
// v4.6 (отец 26.12): «20» меньше и на ступень легче (800 → 700): высота цифр по краске ≤ 2 высоты строчных «лет»; «в деле» чуть крупнее
const N20 = +(process.env.N20 || 163), L20 = 110, V20 = +(process.env.V20 || 112);   // кегли «20», «лет», «в деле», мм (v4.5: 232, 110, 105)
const WHATK = +(process.env.WHATK || (process.env.WHAT3 === '1' ? 56 : 46.5));   // v4.7б: «Монтируем…» в две строки (было 56 в три)
const HELP = +(process.env.HELPK || 28);   // v4.7: 23 → 28 (критик), цвет темнее (v4.css)                                  // v4.6: «Поможем укомплектовать…» — кегль пояснений стенда 1
// заголовок «Контроллера»: при 80 мм строка «Система управления» шире колонки 710 (749 мм) и залезает в поля 70 мм.
// Поля важнее: 77 мм и трекинг −0,05 em — строка 708 мм, в поля не выходит
const H1 = 77;

// ---------- фото «Строительства»: 6 реальных кадров в сетке 3 × 2 (v4.2, критик Б2), без подписей ----------
// Щитов в старом корпусе на стенде нет (решение 25.12: утверждён IP40, корпус показываем только рендером — блок на стенде 1, лупа на схеме).
// Чужих станций, щитов и табличек с марками тоже нет: на техпомещении стёрта станция дозации и настенный блок с дисплеем
// (ИИ-ретушь, output/foto-v3/tehpom-nasosy-bez-stancii.jpg — одна ретушь на стенд, буклет и сайт; там же убраны бутылки, ведро
// с ветошью и рюкзак справа внизу; v2 мастера (v4.3) — дочищены остаток бокса, голубая распаечная коробка между трубами
// и (по README v4.3) синий датчик на полу — на деле он оставался, снят клон-ретушью в v4.7; см. README). Закат убран (критик).
// Ряд 1: пловчиха, дорожки 25 м, техпомещение. Ряд 2: монтаж плёнки, спортивный бассейн с мозаикой, два фильтра на стройке.
// v4.9 (отец, голосовое № 12: «один бассейн и аквапарк сняты дважды»): ряд 2, 2 — база отдыха (повтор ряда 1, 1) → foto-v4/02-sport-mozaika.jpg,
// ряд 2, 3 — 25 м с поручнями (повтор ряда 1, 2) → foto-v4/03-filtry-stroyka.jpg. Фото восстановлены через Higgsfield (foto-v4/README.md), без ретуши.
// win — окно кадра в пикселях исходника [x0, y0, x1]: ширина окна — x1 − x0, высота — по пропорции ячейки 228,7 × 146.
// Почему так (все кадры проверены в 100 %, см. README):
//   baza-plovec: во всю ширину, y 208–3190 — сверху целы постройки и пловчиха, фигура в накидке у бортика (x ≈ 830–950) в кадре;
//   sport-dorozhki: во всю ширину, середина по высоте;
//   tehpom: x 480–4380 — насосы на постаменте целиком, справа край фильтра (хлам справа стёрт ретушью, но окно прежнее);
//   montazh-plenka (assets/foto/montazh-plenka-cc.jpg — снят бирюзовый отлив): x 1050–3550, y 160–1756 — окно поднято,
//     пустого пола под ногами рабочих ≈ 20 % кадра (было 40 %), все трое рабочих целиком (третий присел у дальней стены);
//   baza-otdyha (v4.3, критик к v4.2): тот же кадр с лежаками, но из foto-v3/baza-otdyha.jpg — там возвращена сидящая фигура
//     у левого края (в foto-v2/baza-otdyha-voda.jpg человек стёрт, его не брать); окно x 0–4672, y 450–3433: небо, лес,
//     павильоны и лежаки справа, бассейн, решётка перелива и газон; ≈ 20 пикс/мм (≈ 520 dpi);
//   (v4.8 и раньше: baza-otdyha — окно x 0–4672, y 450–3433; sport-25m — во всю ширину, y 323–3306)
//   02-sport-mozaika (v4.9): во всю высоту (ширина окна 4793 — предел при 3060 по высоте), x 620–5413: справа кресла у дальнего
//     бортика целиком (кончаются на x 5357), слева край кадра по мозаике между тёмным проёмом (до x 345) и белой дверью (от x 725),
//     дверь целиком; потолка в кадре нет, сверху стена с окнами; ≈ 21 пикс/мм (≈ 530 dpi);
//   03-filtry-stroyka (v4.9): во всю высоту, x 300–5093: оба фильтра с поддонами (x 980–4625), низ левого поддона ≈ y 3050 —
//     окно до низа исходника; слева целиком стальная стойка с коробкой (x ≈ 320–420), сверху кран, фермы и небо.
const F4 = (f) => `/output/foto-v4/${f}`;
const F3 = (f) => `/output/foto-v3/${f}`, F2 = (f) => `/output/bannery-vystavka/foto-v2/${f}`, FA = (f) => `/output/bannery-vystavka/v4/src/assets/foto/${f}`;
const PHOTOS = [
  { f: F3('baza-plovec.jpg'), sz: [4672, 3504], win: [0, 208, 4672] },
  { f: F3('sport-dorozhki.jpg'), sz: [4672, 3504], win: [0, 260, 4672] },
  { f: F3('tehpom-nasosy-bez-stancii.jpg'), sz: [5440, 3060], win: [480, 280, 4380] },
  { f: FA('montazh-plenka-cc.jpg'), sz: [5000, 2812], win: [1050, 160, 3550] },
  { f: F4('02-sport-mozaika.jpg'), sz: [5440, 3060], win: [620, 0, 5413] },     // v4.9: было F3('baza-otdyha.jpg'), [4672, 3504], [0, 450, 4672]
  { f: F4('03-filtry-stroyka.jpg'), sz: [5440, 3060], win: [300, 0, 5093] },     // v4.9: было F2('sport-25m.jpg'), [4672, 3504], [0, 323, 4672]
];
// окно кадра → background-size и background-position в мм (ячейка PH_W × PH_H)
const phStyle = (p) => {
  const [W0] = p.sz, [x0, y0, x1] = p.win, k = PH_W / (x1 - x0);
  if ((y0 + (x1 - x0) * PH_H / PH_W) > p.sz[1] + 0.5) throw new Error('окно кадра ниже края: ' + p.f);
  return `background-image:url(${p.f});background-size:${(W0 * k).toFixed(2)}mm auto;background-position:${(-x0 * k).toFixed(2)}mm ${(-y0 * k).toFixed(2)}mm`;
};

// ---------- иконки 48 × 48 ----------
const ICONS = {
  // фильтрация и нагрев: волна и термометр (вместо часов)
  filter: '<path d="M5 31c3.2-2.6 6.4-2.6 9.6 0s6.4 2.6 9.6 0"/><path d="M5 39c3.2-2.6 6.4-2.6 9.6 0s6.4 2.6 9.6 0"/><path d="M33.5 6.5a3.8 3.8 0 0 1 3.8 3.8v17.4a7.6 7.6 0 1 1-7.6 0V10.3a3.8 3.8 0 0 1 3.8-3.8z"/><path d="M33.5 17v15"/>',
  drop: '<path d="M24 6.5c6.5 9 11.5 14.6 11.5 21.5a11.5 11.5 0 0 1-23 0C12.5 21.1 17.5 15.5 24 6.5z"/><path d="M24 23v11M18.5 28.5h11"/>',
  flask: '<path d="M18.5 7h11M21 7v13L10.6 37.4A3.2 3.2 0 0 0 13.4 42h21.2a3.2 3.2 0 0 0 2.8-4.6L27 20V7"/><path d="M15 31h18"/>',
  // защита двигателя: электродвигатель — корпус с рёбрами, вал, лапы (вместо щита с «play»)
  motor: '<rect x="7" y="14" width="25" height="19" rx="3.5"/><path d="M13 14v19M19.5 14v19M26 14v19"/><path d="M32 20.5h4v6h-4"/><path d="M36 23.5h6.5"/><path d="M11 33v5.5h17V33"/><path d="M15 10h9v4h-9z"/>',
  floor: '<path d="M24 6.5c4.6 6.6 7.2 10 7.2 13.6a7.2 7.2 0 0 1-14.4 0c0-3.6 2.6-7 7.2-13.6z"/><path d="M6 37c6-3.6 12-3.6 18 0s12 3.6 18 0"/>',
  phone: '<rect x="14" y="5.5" width="20" height="37" rx="4"/><path d="M21.5 37h5"/><path d="M24 13.5v11"/><path d="M24 29.6v.2" stroke-width="4.4"/>',
};
const ic = (k) => `<i class="ic"><svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[k]}</svg></i>`;

// ---------- общие детали ----------
const logoSrc = (th) => (th === 'd2' ? '/output/logo/aquaservice_logo_blue.svg' : '/site/src/assets/img/logo-white.svg');
const logo = (th) => `<img class="logo" data-m="logo" src="${logoSrc(th)}" style="width:${LOGO_W}mm;height:${LOGO_H.toFixed(1)}mm" alt="AQUA SERVICE">`;
// QR: svg вставлен в страницу (в PDF остаётся вектором). Фирменный синий, поле 4 модуля входит в белую плашку. Файлы: output/qr/qr-<name>-blue.svg
const qr = (name, s, cap, align) => {
  const svg = fs.readFileSync(path.join(ROOT, `output/qr/qr-${name}-blue.svg`), 'utf8').replace(/width="[^"]+" height="[^"]+"/, `width="${s}mm" height="${s}mm"`);
  // ширина блока = ширина QR; подпись шире кода и уходит в сторону текста (на «Контроллере» — влево, под свободное место после телефона)
  // v4.4: подписи под QR сняты (заказчик) — cap = null
  return `<div class="qrbox ${align}" data-m="qrbox" style="width:${s}mm"><div class="qr" data-m="qr" style="width:${s}mm;height:${s}mm">${svg}</div>${cap ? `<p class="qr-cap" data-m="qr-cap">${cap}</p>` : ''}</div>`;
};
// изображение с тенью: тень — отдельный размытый силуэт под картинкой (в PDF растрируется только он, сама картинка остаётся исходным файлом)
const shadowed = (cls, src, style, alt, extra = '') => `<img class="${cls}-sh" src="${src}" style="${style}" alt="" aria-hidden="true"><img class="${cls}" ${extra} src="${src}" style="${style}" alt="${alt}">`;
function water(th, w) {
  // v4.2: без каустики (критик В4) — чистый градиент
  const y = w, h = H - y + 40;
  const c = th === 'd2' ? ['#1A3FA8', '#1B2665', 1] : ['#3555BD', '#1F295B', 0.5];   // синие подобраны под ISO Coated v2 (ΔE2000 ≤ 4,5)
  return `<div class="base" data-m="water" style="top:${y - 30}mm;height:${h}mm">
  <svg viewBox="0 0 850 ${h}" style="height:${h}mm"><defs><linearGradient id="bw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}" stop-opacity="${c[2]}"/><stop offset=".6" stop-color="${c[1]}" stop-opacity="${c[2]}"/><stop offset="1" stop-color="${c[1]}" stop-opacity="${th === 'd2' ? 1 : 0.8}"/></linearGradient></defs>
  <path d="${WV} L860,${h} L-10,${h} Z" fill="url(#bw)"/>
  <path d="${WV}" fill="none" stroke="${th === 'd2' ? '#83A3EF' : '#97BEFE'}" stroke-width="2.2" opacity=".9"/></svg></div>`;
}

// ---------- «Контроллер» ----------
// Блок: видимая высота 420 мм (критик: ≥ 420), рендер с полем 60 px по краям. Блок стоит в потоке сразу под пунктами,
// комплектации и призыв — следом, в воде. Отступы подобраны по замерам zamery.py (по видимым краям)
const HB_INK = +(process.env.HB || 410);   // v4.6: видимая высота блока, мм (см. README «Что изменилось в v4.6»)
const KIT_GAP = 9.3, KIT_W2 = 160, KIT_W1 = CW - 3 * KIT_GAP - 3 * KIT_W2;  // v4.7: 202,1 / 160 / 160 / 160 — «фильтрация, нагрев, / аттракционы» в две строки (было 4 × 170,3)
function kontroller(th) {
  const t = T1;
  return `
  ${water(th, WAVE1)}
  <div class="stack" style="top:${TOP}mm;left:${M}mm;width:${CW}mm">
    ${logo(th)}
    <h1 class="h1" data-m="h1" style="margin-top:${G1.h1}mm;font-size:${H1}mm">${t.head}</h1>
    <p class="sub" data-m="sub" style="margin-top:${G1.sub}mm;font-size:42mm">${t.sub}</p>
    <ul class="feat" data-m="feat" style="margin-top:${G1.feat}mm;row-gap:${FEAT_ROW}mm;column-gap:${FEAT_COL}mm">${t.feat.map(([k, b, s, al], i) => `<li data-m="f${i}"${al ? ' class="al"' : ''}>${ic(k)}<div><b data-m="fh${i}">${b}</b><span>${s}</span></div></li>`).join('')}</ul>
    ${hero(th)}
    <div class="inwater">
      <p class="kit-h" data-m="kit-h" style="margin-top:${G1.kits}mm">${t.kitHead}</p>
      <div class="kit" data-m="kit" style="margin-top:${G1.kitT}mm;grid-template-columns:${KIT_W1.toFixed(2)}mm repeat(3, ${KIT_W2}mm);column-gap:${KIT_GAP}mm">${t.kit.map(([n, s]) => `<div><b>${n}</b><span>${s}</span></div>`).join('')}</div>
      <p class="kit-f" data-m="kit-f" style="margin-top:${G1.kitF}mm">${t.kitFoot}</p>
      <div class="ctarow c1" data-m="ctarow" style="margin-top:${G1.cta}mm">
        <div class="ctatext" data-m="ctatext"><p class="cta" data-m="cta1">${t.cta[0]}<br>${t.cta[1]}</p>${contacts('contact')}</div>
        ${qr(t.qr[0], QR1, null, 'r')}
      </div>
    </div>
  </div>`;
}
// герой: PRO Cl в щите IP40 на 24 модуля, дверца прикрыта до 101° — узкая полоса у левого бортика (assets/box-hero2.png из render3d.cjs).
// Блок в потоке: рамка .herobox высотой с картинку; видимый край блока — по левому полю 70 мм. Подписи справа, выноски оранжевые 1,6 мм.
function hero(th) {
  const A = JSON.parse(fs.readFileSync(path.join(__dirname, HERO.replace('.png', '.json')), 'utf8'));
  const [pw, ph] = A.size, PAD = 60;
  const s = HB_INK / (ph - 2 * PAD), hh = ph * s, ww = pw * s, x0 = -PAD * s;   // мм; x0 — от левого поля
  const GAP = 18, LX = x0 + (pw - PAD) * s + GAP;                // подписи справа от видимого края щита
  const LH = LAB * 1.1;                                          // строка подписи, мм
  const lines = [], labs = [];
  LABELS.forEach(({ t, route, at, line }, i) => {
    const Y = route * s, X = x0 + at[0] * s, TY = at[1] * s;
    const top = Y - LH * (line - 0.5);                             // место подписи прежнее (строка line — на высоте route)
    // v4.5 (критик п. 6): каждая выноска приходит в одно место подписи — на середину строчных последней строки.
    // Не первой: у «Контроллер / с экраном» горизонталь на первой строке ложится на низ значка PRO Cl корпуса.
    // Места подписей прежние; точную высоту подписи (по базовой линии Chromium) ставит ALIGN по data-y
    const n = t.split('<br>').length, YL = top + LH * (n - 0.5);
    lines.push(`<path d="M${(LX - 6).toFixed(2)},${YL.toFixed(2)} H${X.toFixed(2)} V${TY.toFixed(2)}"/><circle cx="${X.toFixed(1)}" cy="${TY.toFixed(1)}" r="5"/>`);
    labs.push(`<p class="lab" data-m="lab${i}" data-y="${YL.toFixed(2)}" style="left:${LX.toFixed(1)}mm;top:${top.toFixed(1)}mm;width:${(CW - LX).toFixed(1)}mm;line-height:${LH.toFixed(2)}mm;font-size:${LAB}mm">${t}</p>`);
  });
  const src = `/output/bannery-vystavka/v4/src/${HERO}?${fs.statSync(path.join(__dirname, HERO)).mtimeMs | 0}`;
  return `<div class="herobox" data-m="herobox" data-ink="${PAD * s}" style="margin-top:${G1.hero}mm;height:${hh.toFixed(2)}mm">
    ${shadowed('hero', src, `left:${x0.toFixed(2)}mm;top:0;width:${ww.toFixed(2)}mm;height:${hh.toFixed(2)}mm`, 'Блок управления Aquaservice PRO Cl в щите', 'data-m="hero"')}
    <svg class="leaders" style="left:0;top:0;width:${CW}mm;height:${hh.toFixed(2)}mm" viewBox="0 0 ${CW} ${hh.toFixed(2)}">${lines.join('')}</svg>
    ${labs.join('')}
  </div>`;
}

// ---------- «Строительство» ----------
// строка QR и призыва на «Строительстве» по центру колонки (критик: справа было пусто 152 мм): сдвиг на половину пустого места
const C2_SHIFT = +(process.env.C2_SHIFT || 77.35);   // v4.5: стартовый сдвиг; точный центр ставит ALIGN по видимым краям
const C2_FIX = +(process.env.C2_FIX || 0);          // поправка центра строки, мм (рамки текста в браузере ≠ краска)
//   // v4.4: без подписи под QR строка уже — центр по видимым краям (модули QR … конец телефона)
const QR2 = 100;                                  // QR «Строительства», мм (плашка с полем 4 модуля из 37: видимый код 78,4)
const LUPA = 165;                                 // лупа на щит: круг справа от схемы, мм
// в лупе — рендер того же корпуса крупно (щит на shema-print.png всего 149 × 195 px: увеличенный, он дал бы ~2 px/мм в круге)
// v4.2: рендер с другого бока (видна левая боковина, как у щита на схеме) — не зеркало: output/korpus-3d/src/render-ip40.cjs print-pro-cl-sleva
const LUPA_IMG = '/output/bannery-vystavka/v4/src/assets/lupa/print/pro-cl-sleva.png';
// описанная окружность силуэта рендера (cv2.minEnclosingCircle по контуру альфы > 8; 2108 × 3014 px): центр и радиус, px
const LUPA_MEC = { w: 2108, h: 3014, cx: 1032.6, cy: 1585.6, r: 1548.5 };
const LUPA_RING = 2.4;                            // белый ободок лупы (box-shadow в v4.css): круг сдвинут влево на него, ободок кончается на поле 780
const LUPA_GAP = 6;                               // зазор от силуэта блока до края круга, мм (заказчик: ≥ 4)
const lupaBoxStyle = () => {
  const s = (LUPA / 2 - LUPA_GAP) / LUPA_MEC.r;   // мм на пиксель рендера
  return `width:${(LUPA_MEC.w * s).toFixed(2)}mm;height:${(LUPA_MEC.h * s).toFixed(2)}mm;left:${(LUPA / 2 - LUPA_MEC.cx * s).toFixed(2)}mm;top:${(LUPA / 2 - LUPA_MEC.cy * s).toFixed(2)}mm`;
};
function stroitelstvo(th) {
  const t = T2;
  const photos = PHOTOS.map((p, i) => `<div class="ph" data-m="ph${i}" style="width:${PH_W.toFixed(2)}mm;height:${PH_H}mm;${phStyle(p)}"></div>`).join('');
  const has = fs.existsSync(path.join(ROOT, SCHEMA));
  // схема слева, справа место под лупу. Высота 316 мм (верх на 34 мм ниже средней линии волны): так правый край техпомещения
  // проходит левее подписи лупы, а подпись «Блок управления» (26 мм, 214 мм в ширину) встаёт под кругом по правому полю
  const SY = WAVE2 + 34, SH = SAFE - SY, SW = CW - LUPA + 30;
  let bbox = null;
  if (process.env.LUPA_TEST) bbox = JSON.parse(process.env.LUPA_TEST);           // только для проверки вёрстки, в сдачу не идёт
  else if (fs.existsSync(BBOX)) bbox = JSON.parse(fs.readFileSync(BBOX, 'utf8'));
  const ss = has ? fs.statSync(path.join(ROOT, SCHEMA)).mtimeMs | 0 : 0;
  const schema = has
    ? shadowed('schema', `${SCHEMA}?${ss}`, `left:${M}mm;top:${SY}mm;width:${SW}mm;height:${SH}mm`, 'Техническая схема бассейна с техпомещением', `data-m="schema" data-trim ${bbox ? `data-bbox='${JSON.stringify(bbox)}'` : ''}`)
    : `<div class="schema stub" data-m="schema" style="left:${M}mm;top:${SY}mm;width:${SW}mm;height:${SH}mm"><b>СХЕМА</b><span>техсхема из&nbsp;output/tehshema/shema-print.png</span></div>`;
  // v4.4 (заказчик): синий прямоугольник под блоком снят — светло-серый круг и на нём блок с антенной.
  // Блок вписан по описанной окружности силуэта (альфа > 8): её центр — в центре круга, радиус = радиус круга − LUPA_GAP
  const lupaIn = fs.existsSync(path.join(ROOT, LUPA_IMG)) ? `<div class="lupa-in"><img class="lupa-box" style="${lupaBoxStyle()}" src="${LUPA_IMG}?${fs.statSync(path.join(ROOT, LUPA_IMG)).mtimeMs | 0}" alt="Блок управления Aquaservice PRO Cl"></div>` : '';
  const lupa = bbox && has ? `<div class="lupa" data-m="lupa" style="left:${W - M - LUPA - LUPA_RING}mm;width:${LUPA}mm;height:${LUPA}mm">${lupaIn}</div><p class="lupa-cap" data-m="lupa-cap" style="left:${W - M - 260}mm;width:260mm">${t.lupa}</p>
  <svg class="leaders lupa-l" style="left:0;top:0;width:${W}mm;height:${H}mm" viewBox="0 0 ${W} ${H}"><path d=""/><rect/></svg>` : '';
  return `
  <div class="stack" style="top:${TOP}mm;left:${M}mm;width:${CW}mm">
    ${logo(th)}
    <div class="y20" data-m="y20" style="margin-top:${G2.y20}mm;transform:translateX(-3.25mm)"><span class="n" data-m="n20" style="font-size:${N20}mm">${t.n}</span><span class="l" data-m="l20" style="font-size:${L20}mm">${t.l}</span></div>
    <p class="vdele" data-m="vdele" style="margin-top:${G2.vdele}mm;font-size:${V20}mm;transform:translateX(-2.3mm)">${t.vdele}</p>
    <p class="what" data-m="what" style="margin-top:${G2.what}mm;font-size:${WHATK}mm">${t.what}</p>
    <p class="sub" data-m="sub" style="margin-top:${G2.sub}mm;font-size:34mm">${t.sub}</p>
    <p class="help" data-m="help" style="margin-top:${G2.help}mm;font-size:${HELP}mm">${t.help}</p>
    <div class="grid" data-m="photos" style="margin-top:${G2.photos}mm;grid-template-columns:repeat(3, ${PH_W.toFixed(2)}mm);gap:12mm">${photos}</div>
    <div class="ctarow c2" data-m="ctarow" style="margin-top:${G2.cta}mm;transform:translateX(${C2_SHIFT}mm)">
      ${qr(t.qr[0], QR2, null, 'l')}
      <div class="ctatext" data-m="ctatext"><p class="cta" data-m="cta2">${t.cta}</p>${contacts()}</div>
    </div>
  </div>
  ${water(th, WAVE2)}
  ${schema}${lupa}`;
}

const PAGES = { kontroller, stroitelstvo };
// в браузере: срезать прозрачные поля схемы (object-view-box) и, если есть рамка щита, собрать лупу
const TRIM = `<script>
const MM = 96 / 25.4;
for (const im of document.querySelectorAll('img[data-trim]')) {
  const sh = im.previousElementSibling && im.previousElementSibling.classList.contains('schema-sh') ? im.previousElementSibling : null;
  im.decode().then(() => {
    const k = 8, w = Math.ceil(im.naturalWidth / k), h = Math.ceil(im.naturalHeight / k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    let cx0 = 0, cy0 = 0, cw = im.naturalWidth, ch = im.naturalHeight;
    if (x1 >= 0) {
      cx0 = Math.max(0, x0 - 1) * k; cy0 = Math.max(0, y0 - 1) * k;
      cw = Math.min(im.naturalWidth, (x1 + 2) * k) - cx0; ch = Math.min(im.naturalHeight, (y1 + 2) * k) - cy0;
      const ovb = 'inset(' + [cy0, im.naturalWidth - cx0 - cw, im.naturalHeight - cy0 - ch, cx0].map((v) => Math.max(0, v) + 'px').join(' ') + ')';
      im.style.objectViewBox = ovb; if (sh) sh.style.objectViewBox = ovb;
    }
    // вписать по рамке: схема прижата влево и к низу (object-position: 0 100%)
    const r = im.getBoundingClientRect(), s = Math.min(r.width / cw, r.height / ch);
    const ox = r.left, oy = r.top + (r.height - ch * s);
    im.dataset.view = JSON.stringify({ x: ox / MM, y: oy / MM, w: cw * s / MM, h: ch * s / MM, cx0, cy0, mmPerPx: s / MM });   // для сверки лупы с shchit-bbox.json
    let bb = im.dataset.bbox && JSON.parse(im.dataset.bbox);
    if (bb && bb.shchit) bb = bb.shchit;   // формат output/tehshema/shchit-bbox.json: {shchit:{x,y,w,h}, …} — берём корпус щита (панели за ним с 26.12 нет)
    const L = document.querySelector('.lupa');
    if (bb && L) {
      // рамка щита: [x0,y0,x1,y1], {x,y,w,h}, {x0,y0,x1,y1} или {shchit:{x,y,w,h}}; доли (≤ 1) или пиксели shema-print.png
      let b = Array.isArray(bb) ? bb : ('x0' in bb ? [bb.x0, bb.y0, bb.x1, bb.y1] : [bb.x ?? bb.left, bb.y ?? bb.top, (bb.x ?? bb.left) + (bb.w ?? bb.width), (bb.y ?? bb.top) + (bb.h ?? bb.height)]);
      if (Math.max(...b) <= 1.001) b = [b[0] * im.naturalWidth, b[1] * im.naturalHeight, b[2] * im.naturalWidth, b[3] * im.naturalHeight];
      const P = (x, y) => [ox + (x - cx0) * s, oy + (y - cy0) * s];
      const [ax, ay] = P(b[0], b[1]), [bx, by] = P(b[2], b[3]);
      const D = L.getBoundingClientRect().width, Z = (D * 0.62) / Math.max(bx - ax, by - ay); // щит занимает 62 % круга
      const cyc = (ay + by) / 2, top = Math.max(r.top + (r.height - ch * s) - D * 0.1, Math.min(cyc - D / 2, r.bottom - D - 60 * MM));
      L.style.top = top / MM + 'mm';
      const lr = L.getBoundingClientRect();
      if (!L.querySelector('.lupa-in')) {                        // нет рендера — увеличиваем саму схему
        L.style.backgroundImage = 'url(' + im.src + ')';
        L.style.backgroundSize = (im.naturalWidth * s * Z) + 'px ' + (im.naturalHeight * s * Z) + 'px';
        const fx = ((b[0] + b[2]) / 2) * s * Z, fy = ((b[1] + b[3]) / 2) * s * Z;
        L.style.backgroundPosition = (D / 2 - fx) + 'px ' + (D / 2 - fy) + 'px';
      }
      const cap = document.querySelector('.lupa-cap'); cap.style.top = (lr.bottom / MM + 8) + 'mm';
      const sv = document.querySelector('.lupa-l'), rc = sv.querySelector('rect'), pa = sv.querySelector('path');
      const m = (v) => v / MM, pad = 2;
      rc.setAttribute('x', m(ax) - pad); rc.setAttribute('y', m(ay) - pad); rc.setAttribute('width', m(bx - ax) + 2 * pad); rc.setAttribute('height', m(by - ay) + 2 * pad); rc.setAttribute('rx', 2);
      // v4.5: конец линии — ровно на внешнем крае белого ободка (spread первой тени .lupa), конец линии срезан (butt)
      const ring = parseFloat((getComputedStyle(L).boxShadow.match(/(?:-?[\\d.]+px\\s+){3}(-?[\\d.]+)px/) || [0, 0])[1]) / MM;
      const cx = m(lr.left + D / 2), cy = m(lr.top + D / 2), R = m(D / 2) + ring, tx = m(bx) + pad, ty = m((ay + by) / 2);
      L.dataset.ring = ring.toFixed(3);
      const ang = Math.atan2(ty - cy, tx - cx);
      pa.setAttribute('d', 'M' + tx + ',' + ty + ' L' + (cx + R * Math.cos(ang)) + ',' + (cy + R * Math.sin(ang)));
    }
    im.dataset.trimmed = '1';
  });
}
</script>`;
// v4.4: верх QR = верх прописных первой строки призыва. Базовую линию берём у Chromium (нулевой inline-block на базовой линии):
// по формуле half-leading она выходит на 0,1–0,4 мм ниже, чем Chromium ставит на деле (округление метрик строки до px).
// Верх прописных = базовая линия − 1490/2048 em (cap height Inter Tight, одинаковый для всех начертаний).
// Видимый верх QR: на воде («Контроллер») — край белой плашки; на белом («Строительство») — верх модулей (поле 4 из 37 модулей).
const ALIGN = `<script>
// v4.4: QR по верху прописных призыва. v4.5: QR ещё и по базе строки контактов (видимая часть — от линии до линии),
// строка «Строительства» по центру колонки, подписи выносок по середине строчных последней строки
document.fonts.ready.then(() => {
  const MM = 96 / 25.4, XH = 1118 / 2048, CAP = 1490 / 2048;           // Inter Tight: высота строчных и прописных, доли кегля
  const base = (el, end) => {                                          // базовая линия первой (end: последней) строки, px
    const s = document.createElement('span'); s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    end ? el.append(s) : el.prepend(s); const b = s.getBoundingClientRect().bottom; s.remove(); return b;
  };
  for (const lab of document.querySelectorAll('.lab[data-y]')) {
    const fs = parseFloat(getComputedStyle(lab).fontSize), want = lab.closest('.herobox').getBoundingClientRect().top + parseFloat(lab.dataset.y) * MM;
    for (let it = 0; it < 2; it++) lab.style.top = (parseFloat(getComputedStyle(lab).top) + want - (base(lab, true) - XH / 2 * fs)) + 'px';
    lab.dataset.xmid = ((base(lab, true) - XH / 2 * fs) / MM).toFixed(3); lab.dataset.lead = (want / MM).toFixed(3);
  }
  for (const row of document.querySelectorAll('.ctarow')) {
    const ks = row.querySelectorAll('.contact'), c = row.querySelector('.cta'), k = ks[ks.length - 1], q = row.querySelector('.qrbox'); if (!c || !q) continue;   // v4.6: низ QR — по базе последней строки контактов (сайт)
    const qr = q.querySelector('.qr'), l = q.classList.contains('l');
    for (let it = 0; it < 3; it++) {
      const cap = base(c) - CAP * parseFloat(getComputedStyle(c).fontSize), kb = base(k, true);
      const s = (kb - cap) * (l ? 37 / 29 : 1);                        // «Строительство»: видны модули (29 из 37), «Контроллер»: плашка
      q.style.width = qr.style.width = qr.style.height = s + 'px';
      const vis = l ? qr.getBoundingClientRect().height * 4 / 37 : 0;
      q.style.marginTop = (parseFloat(getComputedStyle(q).marginTop) + cap - (qr.getBoundingClientRect().top + vis)) + 'px';
      if (l) {                                                         // центр строки по видимым краям: модули QR … конец текста
        const pg = document.querySelector('.page').getBoundingClientRect(), M = 70 * MM;
        const rg = document.createRange(); rg.selectNodeContents(row.querySelector('.ctatext'));
        const L = qr.getBoundingClientRect().left + vis, R = Math.max(...[...rg.getClientRects()].map((r) => r.right));
        const now = new DOMMatrix(getComputedStyle(row).transform).m41;
        row.style.transform = 'translateX(' + (now + ((pg.left + pg.width - M - R) - (L - pg.left - M)) / 2 + C2_FIX * MM) + 'px)';
      }
      q.dataset.capTop = (cap / MM).toFixed(3); q.dataset.base = (kb / MM).toFixed(3); q.dataset.size = (s / MM).toFixed(3);
    }
  }
  document.body.dataset.aligned = '1';
});
</script>`;
function page(th, name) {
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>v4.7 · ${th} · ${name}</title>
<!-- Ролл-ап PoolM 2027, v4.7. Тема ${th}, ролл-ап «${name}». Печатный файл 850 × 2160 мм: видимое поле 0–2000 мм, кассета 2000–2160,
     ничего важного ниже 1950. Собран output/bannery-vystavka/v4/src/build.cjs, стили v4.css. -->
<link rel="stylesheet" href="/output/bannery-vystavka/v4/src/v4.css">
</head><body><div class="page ${th} ${name}${name === 'kontroller' ? ' proba-' + PROBA : ''}">${PAGES[name](th)}</div>${TRIM}${ALIGN.replace('C2_FIX', C2_FIX)}</body></html>`;
}

// ---------- сборка ----------
const MMPX = 96 / 25.4;
// длина клипа в css px, чтобы в PNG вышло ровно round(mm · pxmm) пикселей (без +0.25 Chromium срезал 6480 до 6479)
const cpx = (mm, pxmm) => (Math.round(mm * pxmm) + 0.25) * MMPX / pxmm;
const cpo = (mm, pxmm) => (Math.round(mm * pxmm) + 0.01) * MMPX / pxmm;   // начало клипа — на целом пикселе PNG
async function open(b, port, th, name, pxmm) {
  const f = path.join(HTML, `${th}-${name}.html`);
  fs.writeFileSync(f, page(th, name));
  const p = await b.newPage({ viewport: { width: Math.ceil(W * MMPX) + 2, height: Math.ceil(H * MMPX) + 2 }, deviceScaleFactor: pxmm / MMPX });
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  await p.goto(`http://localhost:${port}/output/bannery-vystavka/v4/src/html/${th}-${name}.html`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForFunction(() => [...document.querySelectorAll('img[data-trim]')].every((i) => i.dataset.trimmed) && document.body.dataset.aligned, null, { timeout: 60000 });
  await p.waitForTimeout(300);
  return p;
}
// рамки всех [data-m] в мм от верха холста; у текста — по строкам (Range); у схемы — видимая картинка после вписывания
async function measure(p) {
  return p.evaluate(() => {
    const mm = 96 / 25.4, R = {};
    const box = (r) => [r.left / mm, r.top / mm, r.right / mm, r.bottom / mm].map((v) => Math.round(v * 10) / 10);
    for (const e of document.querySelectorAll('[data-m]')) {
      let r = e.getBoundingClientRect();
      if (/^(P|H1|B)$/.test(e.tagName) || e.classList.contains('ctatext')) { const g = document.createRange(); g.selectNodeContents(e); const rs = [...g.getClientRects()].filter((q) => q.width > 0); if (rs.length) r = { left: Math.min(...rs.map((q) => q.left)), right: Math.max(...rs.map((q) => q.right)), top: Math.min(...rs.map((q) => q.top)), bottom: Math.max(...rs.map((q) => q.bottom)) }; }
      if (e.dataset.view) { const v = JSON.parse(e.dataset.view); R[e.dataset.m] = [v.x, v.y, v.x + v.w, v.y + v.h].map((q) => Math.round(q * 10) / 10); continue; }
      R[e.dataset.m] = box(r);
    }
    return R;
  });
}

// куски в 100 % (x, y, ширина, высота в мм)
const KUSKI = {
  // v4.4: окна сдвинуты под новую вёрстку (волна 973–1009 над блоком 1050–1470, комплектации 1527–1763)
  // v4.6: окна сдвинуты под новую вёрстку (пункты 597–987, волна 1035–1069, блок 1111–1477, комплектации 1530–1736, призыв 1787–1942);
  // новые куски: kontakty (стенд 1), pomozhem (стенд 2)
  kontroller: { 'logo-zagolovok': [0, 40, 850, 520], 'h1-j': [60, 320, 420, 200], 'punkty': [0, 575, 850, 430], 'punkty-zagolovki': [60, 590, 730, 150],
    'volna-antenna': [0, 1000, 850, 200], 'blok-vynoski': [40, 1080, 770, 430], 'vynoski-100': [360, 1150, 300, 270], 'dverca': [40, 1090, 160, 400],
    'blok-niz': [60, 1400, 360, 100], 'komplektacii': [0, 1505, 850, 250], 'plashki-100': [60, 1570, 730, 130], 'prizyv-qr': [0, 1770, 850, 190],
    'kontakty': [40, 1860, 560, 95] },
  stroitelstvo: { '20-let': [0, 40, 850, 620], 'v-dele': [230, 430, 390, 160], 'tekst-foto': [0, 590, 850, 740], 'pomozhem': [100, 790, 650, 140],
    'foto-ryad-1': [60, 995, 730, 170], 'foto-ryad-2': [60, 1153, 730, 170], 'foto-tehpom': [541, 997, 250, 166], 'foto-montazh': [60, 1155, 250, 166],
    'foto-lezhaki': [300, 1155, 250, 166], 'qr-stroka': [0, 1360, 850, 170], 'qr-shema': [0, 1340, 850, 630], 'lupa': [540, 1650, 270, 300] },
};

const BLEED = +(process.env.BLEED || 5);           // вылеты печатного PDF, мм (v4.4)
const THEMES = (process.env.THEMES || 'd2').split(',');   // v4.4: заказчик выбрал D2; K2 — THEMES=d2,k2
(async () => {
  const mode = process.argv[2] || 'full';
  const only = process.argv[3];
  const srv = await serve();
  const port = srv.address().port;
  const b = await chromium.launch();
  try {
    const zf = path.join(__dirname, 'zamery.json');
    const all = fs.existsSync(zf) ? JSON.parse(fs.readFileSync(zf, 'utf8')) : {};
    for (const th of THEMES) for (const name of Object.keys(PAGES)) {
      const id = `${th}-${name}`;
      if (only && !id.includes(only)) continue;
      const pxmm = mode === 'kuski' ? 6 : 3;
      const p = await open(b, port, th, name, pxmm);
      all[id] = await measure(p);
      const w = name === 'kontroller' ? WAVE1 : WAVE2;
      all[id]._wave = w; all[id]._crest = Math.round(crestOf(w) * 10) / 10; all[id]._trough = Math.round(troughOf(w) * 10) / 10;
      if (name === 'stroitelstvo') all[id]._lupa = await p.evaluate(() => {
        const im = document.querySelector('img[data-trim]'), rc = document.querySelector('.lupa-l rect'), pa = document.querySelector('.lupa-l path');
        return im && rc ? { view: JSON.parse(im.dataset.view || 'null'), bbox: JSON.parse(im.dataset.bbox || 'null'), src: im.getAttribute('src'),
          rect: ['x', 'y', 'width', 'height'].map((k) => +rc.getAttribute(k)), path: pa.getAttribute('d'),
          // v4.4: круг лупы и рендер блока в нём (мм) — zamery.py считает зазор от силуэта блока (альфа) до края круга
          fit: (() => { const mm = 96 / 25.4, c = document.querySelector('.lupa').getBoundingClientRect(), g = document.querySelector('.lupa-box').getBoundingClientRect();
            return { krug: [(c.left + c.width / 2) / mm, (c.top + c.height / 2) / mm, c.width / 2 / mm], blok: [g.left / mm, g.top / mm, g.width / mm, g.height / mm] }; })() } : null;
      });
      // v4.4: верх прописных первой строки призыва (базовая линия Chromium − cap height; см. ALIGN)
      all[id]._capTop = await p.evaluate(() => { const R = {}; for (const e of document.querySelectorAll('[data-m^="cta"]')) { const q = e.closest('.ctarow').querySelector('.qrbox'); if (q) R[e.dataset.m] = +q.dataset.capTop; } return R; });
      // v4.5: база строки контактов (низ QR по ней) и размер QR, мм
      all[id]._qrBase = await p.evaluate(() => { const R = {}; for (const e of document.querySelectorAll('[data-m^="cta"]')) { const q = e.closest('.ctarow').querySelector('.qrbox'); if (q) R[e.dataset.m] = { base: +q.dataset.base, size: +q.dataset.size }; } return R; });
      // v4.5: выноски — высота горизонтали и середина строчных первой строки подписи, мм
      all[id]._labs = await p.evaluate(() => [...document.querySelectorAll('.lab[data-y]')].map((e) => ({ lead: +e.dataset.lead, xmid: +e.dataset.xmid })));
      if (name === 'stroitelstvo') all[id]._kegli = { n20: N20, l20: L20, vdele: V20, help: HELP };   // v4.6: для zamery.py
      if (name === 'stroitelstvo') all[id]._lupaRing = await p.evaluate(() => { const L = document.querySelector('.lupa'), pa = document.querySelector('.lupa-l path'); return L ? { ring: +L.dataset.ring, path: pa.getAttribute('d') } : null; });
      if (name === 'kontroller') {   // v4.4: по неокруглённой рамке картинки (раньше округление рамки давало 419,9 вместо 420,0)
        const hb = await p.evaluate(() => { const r = document.querySelector('[data-m="hero"]').getBoundingClientRect(), mm = 96 / 25.4; return [r.left / mm, r.top / mm, r.right / mm, r.bottom / mm]; });
        const k = (hb[3] - hb[1]) / 3501, pad = 60 * k; all[id]._heroInk = [hb[0] + pad, hb[1] + pad, hb[2] - pad, hb[3] - pad].map((v) => Math.round(v * 100) / 100); all[id]._proba = PROBA;
      }
      if (mode === 'full') {
        const file = path.join(OUT, `${id}.png`);
        await p.screenshot({ path: file, clip: { x: 0, y: 0, width: cpx(W, pxmm), height: cpx(H, pxmm) } });   // ровно W·pxmm × H·pxmm (2550 × 6480)
        console.log('ok', path.relative(OUT, file));
      }
      if (mode === 'kuski') {
        fs.mkdirSync(path.join(OUT, 'kuski'), { recursive: true });
        for (const [k, [x, y, w, h]] of Object.entries(KUSKI[name])) {
          const file = path.join(OUT, 'kuski', `${id}-${k}.png`);
          await p.screenshot({ path: file, clip: { x: cpo(x, pxmm), y: cpo(y, pxmm), width: cpx(w, pxmm), height: cpx(h, pxmm) } });
          console.log('ok', path.relative(OUT, file));
        }
      }
      if (mode === 'pdf') {
        // v4.4: вылеты BLEED мм со всех сторон. Полотно (.page) растёт на 2·BLEED, его содержимое сдвигается на BLEED (translate),
        // вода (путь волны x −10…860, низ заливки H + 10) рисуется за край полотна: у svg воды overflow: visible.
        // .page остаётся overflow: hidden — иначе сдвинутая строка QR «Строительства» вылезает за страницу и Chromium
        // ужимает всю страницу под ширину (так было в первой пробе v4.4: масштаб 0,983). Обрез (TrimBox) ставит cmyk.py
        fs.mkdirSync(path.join(OUT, 'pdf'), { recursive: true });
        const file = path.join(OUT, 'pdf', `${id}.pdf`);
        await p.addStyleTag({ content: `body, .page { width: ${W + 2 * BLEED}mm; height: ${H + 2 * BLEED}mm; }
          .page > * { translate: ${BLEED}mm ${BLEED}mm; } .base svg { overflow: visible; }` });
        // v4.5: градиенты в PDF — картинками. gs pdfwrite при переводе в CMYK растрирует любой шейдинг в картинку не больше
        // MaxShadingBitmapSize (при большем значении gs 10.02 теряет заливку целиком) и округляет число пикселей вниз:
        // у «Контроллера» вода стала 190 px × 12,8 pt = 2432 pt при странице 2439 pt, и справа синий кончался на 852,9 мм
        // (вылет 2,9 вместо 5). Картинка проходит gs как картинка, её рамка в PDF точная. Градиент тот же: те же стопы,
        // та же рамка (getBBox пути = objectBoundingBox градиента), 2 px/мм по высоте.
        // Серый круг лупы — тоже картинка, 2 px/мм (330 × 330): по этому размеру cmyk.py находит её и ставит серый на чёрной основе
        await p.evaluate(({ LUPA_PX }) => {
          const NS = 'http://www.w3.org/2000/svg';
          const rgba = (hex, a) => { const v = parseInt(hex.slice(1), 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };
          document.querySelectorAll('[data-m="water"] svg').forEach((svg, i) => {
            const path = svg.querySelector('path[fill^="url"]'), g = svg.querySelector('linearGradient'), bb = path.getBBox();
            const c = document.createElement('canvas'); c.width = 8; c.height = Math.ceil(bb.height * 2);
            const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, c.height);
            for (const st of g.querySelectorAll('stop')) gr.addColorStop(+st.getAttribute('offset'), rgba(st.getAttribute('stop-color'), +(st.getAttribute('stop-opacity') ?? 1)));
            x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
            const cp = document.createElementNS(NS, 'clipPath'); cp.id = 'wclip' + i;
            const cl = path.cloneNode(); cl.removeAttribute('fill'); cp.appendChild(cl); svg.querySelector('defs').appendChild(cp);
            const im = document.createElementNS(NS, 'image');
            for (const [k, v] of Object.entries({ x: bb.x, y: bb.y, width: bb.width, height: bb.height, preserveAspectRatio: 'none', 'clip-path': `url(#${cp.id})`, href: c.toDataURL('image/png') })) im.setAttribute(k, v);
            path.replaceWith(im);
          });
          for (const el of document.querySelectorAll('.lupa-in')) {
            // radial-gradient(70% 70% at 45% 40%, #E6E7E9 0%, #D3D5D8 100%) из v4.css — квадрат, поэтому круг r = 0,7 стороны
            const c = document.createElement('canvas'); c.width = c.height = LUPA_PX;
            const x = c.getContext('2d'), gr = x.createRadialGradient(0.45 * LUPA_PX, 0.40 * LUPA_PX, 0, 0.45 * LUPA_PX, 0.40 * LUPA_PX, 0.7 * LUPA_PX);
            gr.addColorStop(0, '#E6E7E9'); gr.addColorStop(1, '#D3D5D8'); x.fillStyle = gr; x.fillRect(0, 0, LUPA_PX, LUPA_PX);
            el.style.background = `url(${c.toDataURL('image/png')}) 0 0 / 100% 100% no-repeat`;
          }
        }, { LUPA_PX: Math.round(LUPA * 2) });
        await p.waitForTimeout(200);
        const left = await p.evaluate(() => [...document.querySelectorAll('[data-m="water"] svg path[fill^="url"]')].length);
        if (left) throw new Error(`${id}: в PDF остался градиент воды`);
        const sw = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight].map((v) => Math.round(v / (96 / 25.4) * 10) / 10));
        if (sw[0] > W + 2 * BLEED + 0.5 || sw[1] > H + 2 * BLEED + 0.5) throw new Error(`${id}: документ ${sw} мм шире страницы — Chromium ужмёт PDF`);
        await p.emulateMedia({ media: 'screen' });
        await p.pdf({ path: file, width: `${W + 2 * BLEED}mm`, height: `${H + 2 * BLEED}mm`, printBackground: true, pageRanges: '1', margin: { top: 0, right: 0, bottom: 0, left: 0 } });
        console.log('ok', path.relative(OUT, file), Math.round(fs.statSync(file).size / 1024) + ' KB');
      }
      await p.close();
    }
    fs.writeFileSync(zf, JSON.stringify(all, null, 1));
  } finally { await b.close(); srv.close(); }
})();
