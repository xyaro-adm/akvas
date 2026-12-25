import cfg from '../config.mjs';
import { TIERS, TIER_ROWS, MUNI, BAZA } from '../data.mjs';
import { u, arr, label, badge, tiers, img, picture, nowCard, screens, faq, leadForm, buyRow } from '../layout.mjs';

// Главная v4: output/2026-12-21-glavnaya-v4.md. Сверху вниз: что это → что делает → приложение → версии →
// было и стало → как купить → условия → кто мы → вопросы → заявка.

const META = {
  title: 'Автоматика для бассейна: контроллер Aquaservice',
  description: 'Контроллер в щит техпомещения: фильтрация и нагрев по расписанию, долив, дозация химии, защита насосов. С модулем связи весь бассейн видно в телефоне. Четыре версии, цена по запросу.',
  // Превью ссылки в мессенджерах: заголовок и лид первого экрана
  ogTitle: 'Контроллер, который сам управляет бассейном',
  ogDescription: 'Ставится в щит техпомещения и по расписанию ведёт фильтрацию, нагрев, долив и химию. Насосы бережёт от сухого хода и перегрузки, а с модулем связи весь бассейн видно в телефоне.',
};

// ---------- 1. первый экран ----------
const FACTS = [
  ['Вода и химия', 'долив и дозация без ручных замеров'],
  ['Защита оборудования', 'насосы и техпомещение под присмотром'],
  ['Программа уже внутри', 'режимы задаются в меню'],
  ['Бассейн в телефоне', 'параметры и уведомления в приложении'],
];
const hero = `
<section class="hero">
  <div class="container hero-in">
    <div class="hero-text">
      ${label('Автоматика для бассейна')}
      <h1 class="display">Контроллер, который сам управляет бассейном</h1>
      <p class="lead">Ставится в щит техпомещения и по расписанию ведёт фильтрацию, нагрев, долив и химию. Насосы бережёт от сухого хода и перегрузки, а с модулем связи весь бассейн видно в телефоне.</p>
      <div class="btn-row">
        <a class="btn btn--l" href="#zayavka">Запросить цену</a>
        <a class="btn btn--l btn--ghost hero-more" href="#umeet">Что он умеет ${arr('down')}</a>
      </div>
    </div>
    <div class="stage" data-stage="hero" data-glow>
      <img class="poster" src="${u('/assets/img/hero-poster.webp')}" width="992" height="717" alt="Контроллер Aquaservice PRO Cl в навесном боксе с прозрачной дверцей: контроллер, модуль связи, модули pH и Redox и блок питания датчика хлора на DIN-рейке" fetchpriority="high">
      <canvas aria-hidden="true"></canvas>
      ${nowCard({ anim: true })}
      <p class="stage-note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/></svg><span>Контроллер в навесном боксе, версия PRO Cl.<span class="stage-note-x"> Модель можно покрутить.</span></span></p>
    </div>
  </div>
  <div class="container">
    <ul class="hero-facts">${FACTS.map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('')}</ul>
  </div>
</section>`;

// ---------- 2. что он делает: схема бассейна с точками ----------
const ALL = ['Aquaservice', 'Plus', 'PRO', 'PRO Cl'];
const NODES = [
  { x: 79.1, y: 46.9, mx: 75.1, my: 44.8, main: true, t: 'Контроллер Aquaservice', p: 'Стоит в щите техпомещения. Режимы и расписания для всех узлов задаются в одном меню.', on: ALL },
  { x: 73.5, y: 63.7, mx: 64.7, my: 62.9, t: 'Фильтрация', p: 'Насос гоняет воду через фильтр по расписанию или круглосуточно. Контроллер знает, какой ток у насоса в норме. Если ток упал, насос качает воздух, а если вырос, насос перегружен. Тогда контроллер остановит его, пока тот цел, а с модулем связи ещё и сообщит вам.', on: ALL },
  { x: 68.5, y: 45.9, mx: 56.8, my: 43.6, t: 'Нагрев', p: 'Вы задаёте температуру воды, и контроллер её держит: круглосуточно или по недельному расписанию. С расписанием вода нагреется как раз к вашему приезду.', on: ALL },
  { x: 42.3, y: 44.4, mx: 14.0, my: 42.9, t: 'Долив', p: 'Вода уходит с испарением и при промывке фильтра. Контроллер доливает её сам: по поплавку, а если поплавка нет, по расписанию. Набирается вода слишком долго — контроллер поднимет аварию «Время доливки превышено».', on: ['Plus', 'PRO', 'PRO Cl'] },
  { x: 79.7, y: 64.0, mx: 74.9, my: 62.9, t: 'Химия воды', p: 'Какой pH и Redox держать, решаете вы. Контроллер сам меряет воду и добавляет средство, коагулянт тоже, так что ежедневные замеры вручную не нужны. PRO Cl меряет ещё и хлор и дозирует по нему.', on: ['PRO', 'PRO Cl'] },
  { x: 56.0, y: 42.0, mx: 36.1, my: 43.7, t: 'Аттракцион', p: 'Противоток или другой аттракцион. Мотор защищён от сухого хода и перегрузки так же, как насос фильтрации.', on: ALL },
  { x: 52.7, y: 36.4, mx: 31.6, my: 33.8, t: 'Кнопка у бортика', p: 'Пьезокнопка включает аттракцион прямо из воды, в техпомещение идти не нужно.', on: ['[[Aquaservice?]]', 'Plus', 'PRO', 'PRO Cl'] },
  { x: 76.2, y: 80.6, mx: 68.4, my: 81.8, t: 'Техпомещение и дренаж', p: 'Датчик воды на полу и поплавок в приямке. Пришла вода, и контроллер включает дренажный насос, а с модулем связи сразу сообщает вам. Пока дренажный насос простаивает, контроллер время от времени прокручивает его вал, чтобы его не заклинило.', on: ALL },
  { x: 80.3, y: 31.0, mx: 75.6, my: 27.1, t: 'Сауна и другое', p: 'Сауну или другое оборудование можно включить с телефона по дороге домой и проверить, что оно работает. До 6 каналов, нужен модуль связи.', on: ALL },
];
const OPEN = 1; // по умолчанию открыта «Фильтрация»
const plus = '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 2v10M2 7h10"/></svg>';
const map = `
<section class="section section--tile" id="umeet">
  <div class="container">
    <div class="head head--split">
      <div>${label('Что он делает')}<h2>Что контроллер делает за вас</h2></div>
      <p class="lead">Всё оборудование на схеме подключено к контроллеру. Нажмите на узел: покажем, что контроллер делает с ним без вас и в какой версии.</p>
    </div>
    <div class="map" data-map data-open="${OPEN}">
      <div class="map-img rv-ph" data-glow>
        ${picture('skhema', 'skhema-m', 'Схема: бассейн, техпомещение с насосом, фильтром, теплообменником, канистрами химии и щитом с Aquaservice, сауна за стеной', { mq: '(max-width: 1023px)', sizes: '(max-width: 1440px) 100vw, 1312px' })}
        ${NODES.map((n, i) => `<button class="hs${n.main ? ' hs--main' : ''}" type="button" style="--x:${n.x}%;--y:${n.y}%;--mx:${n.mx}%;--my:${n.my}%" data-n="${i + 1}" aria-expanded="false" aria-controls="hs${i}" aria-label="${n.t}">${plus}</button>`).join('')}
      </div>
      ${NODES.map((n, i) => `<div class="hs-card" id="hs${i}" role="dialog" aria-label="${n.t}">${n.main ? '' : tiers(n.on)}<h4>${n.t}</h4><p>${n.p}</p></div>`).join('')}
      <p class="map-hint">Иллюстрация. Синяя точка обозначает контроллер, белые точки показывают узлы, которыми он управляет.</p>
      <ol class="map-list">${NODES.map((n, i) => `<li${n.main ? ' class="main"' : ''}><button class="ml-h" type="button" data-i="${i}" aria-controls="hs${i}" aria-pressed="false"><i>${i + 1}</i><b>${n.t}</b></button><p>${n.p}</p>${n.main ? '' : tiers(n.on)}</li>`).join('')}</ol>
    </div>
    <div class="btn-row map-cta"><a class="btn" href="#versii">Какая версия нужна вашему бассейну ${arr('down')}</a></div>
  </div>
</section>`;

// ---------- 3. приложение ----------
const app = `
<section class="section" id="prilozhenie">
  <div class="container">
  <div class="panel app" data-glow="off">
    <div class="app-head">
      <div>
        ${label('Приложение')}
        <h2>Бассейн у вас в телефоне</h2>
        <p class="lead">С модулем связи контроллер передаёт данные в приложение, открыть его можно в телефоне или в браузере. Нагрев или сауну включаете оттуда же, хоть с работы.</p>
      </div>
      <ul class="app-facts">
        <li>Температура воды, pH, Redox и работа насосов</li>
        <li>Включение оборудования и смена режимов <span>· с телефона</span></li>
        <li>Журнал и графики <span>· видно, как вода вела себя ночью</span></li>
        <li>Уведомления <span>· в приложение и на почту, по желанию SMS</span></li>
        <li>Пропала связь <span>· контроллер работает дальше, а в приложении объект помечен «Прибор не на связи»</span></li>
      </ul>
    </div>
    <div class="phones app-row" data-rail>
      <figure class="rv">${screens.list()}<figcaption>Все объекты одним списком</figcaption></figure>
      <figure class="rv rv-d1">${screens.pool()}<figcaption>Текущие данные бассейна</figcaption></figure>
      <figure class="rv rv-d2">${screens.ph()}<figcaption>pH на одном из объектов с часу ночи до обеда. Задано 7,2, вода держится от 7,17 до 7,21</figcaption></figure>
      <figure class="rv rv-d3">${screens.alarms()}<figcaption>Аварии по всем объектам</figcaption></figure>
    </div>
    <p class="app-note">Пример экрана. Разделы и тексты аварий взяты из приложения, график pH построен по данным с объекта.</p>
  </div>
  </div>
</section>`;

// ---------- 4. версии ----------
export const tierCard = (t, i) => `
<article class="tier${t.id === 'pro-cl' ? ' tier--top' : ''} rv${i ? ' rv-d' + i : ''}"${t.id === 'pro-cl' ? ' data-glow' : ''}>
  <div class="tier-scene"><img src="${u(`/assets/img/${t.img[0]}.webp`)}" width="${t.img[1]}" height="${t.img[2]}" style="--w:${(t.img[1] / 835).toFixed(3)}" alt="${t.name}, сборка в боксе на ${t.box}" loading="lazy"></div>
  ${badge(t.cardTag || t.tag, t.id === 'pro-cl' ? 'brand' : 'water')}
  <h3>${t.abbr}</h3>
  <p class="tier-sub">${t.text}</p>
  <ul class="tier-list">
    ${TIER_ROWS.map((r) => `<li${!r[i + 1] ? ' class="no"' : i && !r[i] ? ' class="add"' : ''}><span>${r[0]}</span>${r[i + 1] ? '<i class="yes" aria-label="есть"></i>' : '<i class="no-mark" aria-label="нет"></i>'}</li>`).join('')}
  </ul>
  <p class="tier-price">Цена [[по запросу]]</p>
  <div class="tier-foot"><a class="btn" href="#zayavka" data-tier="${t.abbr}">Запросить цену</a><a class="link-arrow" href="${u('/bloki')}#${t.id}">Подробнее ${arr()}</a></div>
</article>`;
const lineup = `
<section class="section" id="versii">
  <div class="container">
    <div class="head head--split">
      <div>${label('Версии')}<h2>Выберите, сколько контроллер возьмёт на себя</h2></div>
      <p class="lead">Во всех четырёх версиях программа Aquaservice и одно меню. Чем старше версия, тем больше контроллер делает сам. Модуль связи и панель 7″ подходят к любой.</p>
    </div>
    <div class="tiers-grid" data-rail>${TIERS.map(tierCard).join('')}</div>
    <p class="tier-note">Синим отмечено, что версия добавляет к предыдущей</p>
    <p class="more-link"><a class="link-arrow link-arrow--brand" href="${u('/bloki')}#sravnenie">Сравнить версии подробно ${arr()}</a></p>
  </div>
</section>`;

// ---------- 5. было и стало ----------
const PINS = [
  [17, 22, 'Пульт фильтрации и нагрева'],
  [44, 18, 'Станция дозации'],
  [65, 30, 'Блок переливной ёмкости'],
  [84, 30, 'Блок аттракционов'],
];
const ba = `
<section class="section" id="bylo">
  <div class="container">
    <div class="head head--split">
      <div>${label('Было и стало')}<h2>В PRO один контроллер заменяет четыре прибора</h2></div>
      <p class="lead">Пульт фильтрации и нагрева, станция дозации, блок переливной ёмкости, блок аттракционов. Приборы разных производителей, у каждого своё меню. В Aquaservice PRO и PRO Cl их работу делает один контроллер.</p>
    </div>
    <div class="ba rv-ph" data-ba>
      ${img('shchit-stalo', 'Техпомещение после: на стене один бокс Aquaservice', { sizes: '(max-width: 1440px) 100vw, 1312px', cls: 'ba-after' })}
      ${img('shchit-bylo', 'Техпомещение до: четыре прибора разных производителей и пучки проводов', { sizes: '(max-width: 1440px) 100vw, 1312px', cls: 'ba-before' })}
      ${PINS.map(([x, y, t], i) => `<span class="ba-pin" data-x="${x}" style="left:${x}%;top:${y}%"><i>${i + 1}</i>${t}</span>`).join('')}
      <span class="ba-pin ba-pin--ok" data-x="49" data-after style="left:49%;top:12%"><i>1</i>Aquaservice</span>
      <span class="ba-tag ba-tag--l badge">Было: 4 прибора</span>
      <span class="ba-tag ba-tag--r badge badge--brand">Стало: 1 контроллер</span>
      <input type="range" min="0" max="100" value="90" step="0.5" aria-label="Сравнить щит до и после">
      <span class="ba-line" aria-hidden="true"></span>
      <span class="ba-knob" aria-hidden="true"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 9l-5 5 5 5M18 9l5 5-5 5"/></svg></span>
    </div>
    <div class="ba-foot">
      <p class="ba-note">Иллюстрация. Потяните ползунок, чтобы сравнить.</p>
      <div class="ba-sum">
        <div class="ba-count">4 <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg> 1</div>
        <p>прибора в щите сводятся к одному контроллеру</p>
      </div>
    </div>
  </div>
</section>`;

// ---------- 6. как купить ----------
// заголовок карточки совпадает с вариантом в поле формы «Что нужно»
const BUY_HOME = [
  ['Только контроллер', 'С программой нужной версии, уходит со склада сразу. Щит собираете под свой объект.', 'Заказать контроллер'],
  ['Сборка в боксе', 'Соберём контроллер с опциями в бокс под ваш объект. Останется повесить его и подключить оборудование, срок обсудим при заказе.', 'Заказать сборку'],
  ['Монтаж и наладка', 'Смонтируем и наладим на объекте сами. Цена зависит от расстояния до объекта.', 'Рассчитать монтаж'],
];
const buy = `
<section class="section" id="kupit">
  <div class="container">
    <div class="head head--split">
      <div>${label('Как купить')}<h2>От одного контроллера до монтажа на объекте</h2></div>
      <p class="lead">Выберите, какую часть работы оставить себе.</p>
    </div>
    ${buyRow(BUY_HOME, { lbl: '', cls: 'buy--full' })}
    <p class="buy-note">Отправим из Липецка в любой регион СДЭК или другой транспортной компанией. Цены с НДС или без, как вам удобнее.</p>
  </div>
</section>`;

// ---------- 7. скидки и техподдержка ----------
const ROWS = [
  ['Ставьте привычное оборудование', 'Электроды pH и Redox подходят стандартные, насосы дозации трёх типов управления. Своих нет, возьмите у нас.'],
  ['Программировать не нужно', 'Программа уже в контроллере. На объекте вы задаёте режимы и расписания в меню.'],
  ['Меньше выездов', 'Контроллер бережёт насосы от сухого хода и перегрузки. С модулем связи вы видите объект в телефоне, по журналу смотрите, что было ночью, и едете, уже зная, что там.'],
  ['Все объекты одним списком', 'Обслуживаете двадцать бассейнов с модулями связи, видите все двадцать в одном приложении.'],
];
const terms = `
<section class="section" id="usloviya">
  <div class="container split">
    <div class="split-media">
      <figure class="ph-fig">
        <div class="ph ph--45 rv-ph" data-glow>
          ${img('shchit-ugol', 'Щит управления бассейном с контроллером Aquaservice на стене техпомещения, рядом силовой шкаф насосов', { sizes: '(max-width: 1023px) 100vw, 40vw' })}
        </div>
        <figcaption class="cap">Щит с контроллером Aquaservice в техпомещении</figcaption>
      </figure>
    </div>
    <div>
      <div class="head head--near">${label('Условия')}<h2>Скидки и полная техподдержка</h2><p class="lead">Если нужно, научим подключать: покажем на схеме, куда что идёт. На вопросы по вашим объектам отвечаем сами.</p></div>
      <ul class="rows" data-rail>${ROWS.map(([h, p]) => `<li class="rv"><h3>${h}</h3><p>${p}</p></li>`).join('')}</ul>
      <div class="btn-row"><a class="btn" href="#zayavka" data-org>Получить условия</a><a class="btn btn--ghost" href="${u('/dokumenty')}">Скачать схему подключения ${arr('doc')}</a></div>
    </div>
  </div>
</section>`;

// ---------- 8. кто мы: настоящие фото ----------
// большое фото бассейна на базе отдыха рядом с рассказом о компании, ниже ряд «На объектах»: щит, техпомещение
// и карточка муниципального бассейна. Плашки «Иллюстрация» на настоящих фото нет
const who = `
<section class="section" id="kto-my">
  <div class="container">
    <div class="who">
      <div class="head head--near">${label('Кто мы')}<h2>Сделали контроллер для своих бассейнов</h2><p class="lead">Аквасервис строит и обслуживает бассейны. Контроллер мы сделали, чтобы следить за своими объектами на расстоянии, несколько лет доводили его на них и теперь продаём отдельно. Мы и сейчас смотрим за ними через то же приложение, что получают клиенты.</p></div>
      <figure class="who-fig">
        <div class="ph who-ph rv-ph" data-glow>
          ${img('otdyh-01', 'Общий бассейн на базе отдыха: чаша с лестницей и переливной решёткой, за водой навесы и домики', { sizes: '(max-width: 1023px) 100vw, 56vw' })}
        </div>
        <figcaption class="cap">${BAZA.join(' ')}</figcaption>
      </figure>
      <div class="who-g">
        <b>12<small>месяцев</small></b>
        <p><span>Гарантия</span>За программу и сборку отвечаем мы, при сбое программу восстановим сами.</p>
      </div>
    </div>
    <div class="onsite">
      ${label('На объектах')}
      <div class="onsite-row" data-rail>
        <figure class="onsite-card rv">
          <div class="ph ph--45 zoom">${img('shchit-front', 'Щит управления с контроллером Aquaservice: ряды подписаны по-русски, на дверце наклейка AQUA SERVICE', { sizes: '(max-width: 767px) 80vw, (max-width: 1023px) 50vw, 330px' })}</div>
          <figcaption class="cap">Щит с контроллером Aquaservice на объекте с большой и малой ванной</figcaption>
        </figure>
        <figure class="onsite-card rv rv-d1">
          <div class="ph ph--45 zoom">${img('tehpom-nasosy', 'Техпомещение: насосы фильтрации, на стене щит Aquaservice', { sizes: '(max-width: 767px) 80vw, (max-width: 1023px) 50vw, 330px' })}</div>
          <figcaption class="cap">Насосы фильтрации и щит Aquaservice в техпомещении</figcaption>
        </figure>
        <figure class="onsite-card onsite-obj rv rv-d2">
          <div class="ph zoom">${img('sport-01', 'Муниципальный бассейн 25 м с дорожками', { sizes: '(max-width: 767px) 80vw, (max-width: 1023px) 100vw, 660px' })}</div>
          <figcaption><b>${MUNI.type}</b><span>${MUNI.text}</span></figcaption>
        </figure>
      </div>
      <div class="who-foot">
        <p class="who-line">Можем связать вас с инженером объекта, где контроллер уже работает.</p>
        <a class="btn btn--ghost" href="${u('/obekty')}">Фото с объектов ${arr()}</a>
      </div>
    </div>
  </div>
</section>`;

// ---------- 9. вопросы ----------
const QA = [
  ['Подойдёт ли Aquaservice к нашему бассейну?', 'Aquaservice работает на частных и муниципальных бассейнах, скиммерных и переливных. Самый большой из наших объектов — муниципальный бассейн с ванной на 650 м³. Насос фильтрации до [[8]] кВт. Пришлите параметры, подберём версию.'],
  ['Кто поставит и настроит контроллер?', 'Монтажная или сервисная компания. Программа уже в контроллере, на объекте она задаёт режимы и расписания в меню. Если ей нужна помощь, смонтируем и наладим сами, цена зависит от расстояния.'],
  ['Сколько стоит контроллер?', 'Зависит от версии и опций, а ещё от того, нужна ли сборка или монтаж. Оставьте заявку, пришлём расчёт с НДС или без.'],
  ['Как контроллер понимает, что насос работает всухую?', 'По току. Для насоса задают нижний и верхний предел. Когда насос качает воздух, ток падает, а когда его клинит, растёт. Стоит току выйти за предел, контроллер останавливает насос и поднимает аварию. С модулем связи она приходит в телефон.'],
  ['Что будет, если на объекте пропала связь?', 'Контроллер продолжает работать по своей программе. В приложении объект будет помечен «Прибор не на связи», и вы сразу поймёте, что дело в связи.'],
  ['Можно управлять на месте, без телефона?', 'Да, через меню на самом контроллере. Для удобства ставится выносная сенсорная панель 7″.'],
  ['Можно купить только контроллер?', 'Да. Контроллер с программой нужной версии уходит со склада сразу, датчики и модули докупаете под объект. Можем собрать всё в боксе. Монтаж и наладку на объекте делаем по отдельному прайсу, цена зависит от расстояния.'],
  ['Какие скидки и условия?', 'Скидки и полная техподдержка. Если нужно, научим подключать: покажем на схеме, куда что идёт. Оставьте заявку с названием организации, пришлём условия и расчёт.'],
  ['Можно поставить насосы и электроды, с которыми мы уже работаем?', `Да. Подходят стандартные электроды pH и Redox и насосы дозации трёх типов управления, список на <a href="${u('/bloki')}#podklyuchenie">странице версий</a>. Своих нет, возьмите у нас.`],
  ['Нужно ли программировать контроллер?', 'Нет. Программа уже в контроллере. На объекте вы задаёте режимы и расписания через меню.'],
  ['Кто платит за SIM-карту?', 'SIM-карта нужна только сотовому модулю: ставите свою, тариф выбираете сами.'],
  ['Нужно ли обновлять прошивку?', 'Обычно не нужно. Если понадобится, приедет наш инженер или контроллер можно отправить нам.'],
  ['Что с гарантией на насосы и электроды?', 'На них действует гарантия производителя. Если брали их у нас, с гарантийным случаем поможем сами. Нужен срочный ремонт контроллера? Позвоните, подскажем самый быстрый путь.'],
];
const questions = `
<section class="section" id="voprosy">
  <div class="container faq-grid" data-glow="off">
    <div>${label('Вопросы')}<h2>Что спрашивают про Aquaservice</h2></div>
    ${faq(QA).replace('<div class="faq">', '<div class="faq" data-more="5">')}
  </div>
</section>`;

export default {
  path: '/',
  ...META,
  bodyClass: 'home',
  body: hero + map + app + lineup + ba + buy + terms + who + questions + leadForm({
    tone: 'stone',
    trustPhone: false,
    title: 'Рассчитаем контроллер для вашего бассейна',
    lead: 'Напишите, что за бассейн и в каком виде нужен контроллер. Подберём версию и пришлём расчёт с условиями [[в течение рабочего дня]].',
  }),
  scripts: `<script type="module" src="${u('/assets/js/scene.js')}?v=__V__"></script>`,
  ld: [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Контроллер для бассейна Aquaservice',
      brand: { '@type': 'Brand', name: 'Aquaservice' },
      description: META.description,
      image: cfg.siteUrl + '/assets/img/hero-poster.webp',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: QA.filter(([, a]) => !a.includes('[[')).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })),
    },
  ],
};
