import cfg from '../config.mjs';
import { TIERS, TIER_ROWS, SPEC } from '../data.mjs';
import { u, arr, label, badge, tiers, img, push, screens, faq, leadForm } from '../layout.mjs';

// ---------- 1. первый экран ----------
const hero = `
<section class="hero">
  <div class="container hero-in">
    <div class="hero-text">
      ${label('Блок управления бассейном для монтажников и строителей')}
      <h1 class="display">Вся автоматика бассейна на одной DIN-рейке</h1>
      <p class="lead">Aquaservice ставится в щит, сам ведёт фильтрацию и нагрев и бережёт насосы по току. Plus ещё доливает воду, Max держит химию. С модулем связи об аварии на объекте вы узнаёте в телефоне.</p>
      <div class="btn-row">
        <a class="btn btn--l" href="#zayavka">Запросить цену</a>
        <a class="btn btn--l btn--ghost" href="#vnutri">Что внутри блока ${arr('down')}</a>
      </div>
      <a class="hero-owner link-arrow link-arrow--brand" href="${u('/vladelcam')}">У вас свой бассейн? Страница для владельцев ${arr()}</a>
    </div>
    <div class="stage" data-stage="hero" data-glow>
      <img class="poster" src="${u('/assets/img/hero-poster.webp')}" width="992" height="717" alt="Блок Aquaservice Max: бокс на DIN-рейке с контроллером, модулем связи, модулями pH и Redox" fetchpriority="high">
      <canvas aria-hidden="true"></canvas>
      ${push({ text: 'Бассейн 1: вода в техпомещении. Дренажный насос включён', anim: true })}
      <p class="stage-note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/></svg>Модель можно покрутить · экран уведомления условный</p>
    </div>
  </div>
  <div class="container">
    <ul class="hero-facts">
      <li><b>3</b><span>блока: Basic, Plus и Max под разные бассейны</span></li>
      <li><b><small class="pre">до</small>500<small>м³</small></b><span>частные и муниципальные, скиммерные и переливные</span></li>
      <li><b>6<small>каналов</small></b><span>для сауны и другого оборудования с телефона</span></li>
      <li><b>12<small>месяцев</small></b><span>гарантия на блок</span></li>
    </ul>
  </div>
</section>`;

// ---------- 2. было и стало ----------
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
      <div>${label('Было и стало')}<h2>Минус три коробки в щите</h2></div>
      <p class="lead">Пульт фильтрации и нагрева, станция дозации, блок переливной ёмкости, блок аттракционов. Обычно это четыре прибора разных производителей, у каждого своё меню и своя инструкция.</p>
    </div>
    <div class="ba rv-ph" data-ba>
      ${img('shchit-stalo', 'Техпомещение после: на стене один бокс Aquaservice Max', { sizes: '(max-width: 1440px) 100vw, 1312px', cls: 'ba-after' })}
      ${img('shchit-bylo', 'Техпомещение до: четыре прибора разных производителей и пучки проводов', { sizes: '(max-width: 1440px) 100vw, 1312px', cls: 'ba-before' })}
      ${PINS.map(([x, y, t], i) => `<span class="ba-pin" data-x="${x}" style="left:${x}%;top:${y}%"><i>${i + 1}</i>${t}</span>`).join('')}
      <span class="ba-pin ba-pin--ok" data-x="49" data-after style="left:49%;top:22%"><i>1</i>Aquaservice Max</span>
      <span class="ba-tag ba-tag--l badge">Было: 4 прибора</span>
      <span class="ba-tag ba-tag--r badge badge--brand">Стало: 1 блок</span>
      <input type="range" min="0" max="100" value="30" step="0.5" aria-label="Сравнить щит до и после">
      <span class="ba-line" aria-hidden="true"></span>
      <span class="ba-knob" aria-hidden="true"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 9l-5 5 5 5M18 9l5 5-5 5"/></svg></span>
    </div>
    <p class="ba-note">Иллюстрация. Потяните ползунок, чтобы сравнить.</p>
    <div class="ba-foot">
      <div>
        <div class="ba-count">4 <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg> 1</div>
        <p>прибора в щите превращаются в один блок</p>
      </div>
      <div>
        <p class="lead">В Aquaservice их работу делает одна программа на одном контроллере. Вы тянете провода к одному боксу, настраиваете одно меню и по любому вопросу звоните в одно место.</p>
        <ul class="ba-list">
          <li><s>Четыре инструкции</s> · одна схема подключения</li>
          <li><s>Четыре меню</s> · одно меню на блоке</li>
          <li><s>Четыре производителя</s> · один поставщик</li>
          <li><s>Пучки проводов</s> · всё сходится в один бокс</li>
        </ul>
      </div>
    </div>
  </div>
</section>`;

// ---------- 3. что внутри: липкая 3D-сцена ----------
const STEPS = [
  { h2: 'Приходит собранным. Вам остаётся подключить', p: 'Блок собран в боксе на DIN-рейке, программа уже залита. В комплекте схема подключения и инструкция.' },
  { b: 'Голова системы', h3: 'Контроллер с программой Aquaservice', p: 'В нём расписания и вся логика аварий. Режимы задаются через меню прямо на блоке, программировать ничего не нужно.', c: ['ctrl'] },
  { b: 'Во всех блоках', h3: 'Защита насосов и техпомещения', p: 'Датчики тока следят за насосом фильтрации и мотором аттракциона: при сухом ходе или перегрузке блок останавливает насос. Поплавок на полу ловит воду в техпомещении, и блок включает дренажный насос.', c: ['relay'] },
  { b: 'Только в Max', h3: 'Химия: pH и Redox', p: 'Модули и электроды pH и Redox, перистальтические насосы дозации, клапаны впрыска и арматура для канистр. Блок сам меряет воду и добавляет средство. Датчик хлора ставится опцией.', c: ['ph', 'rx'] },
  { b: 'Опция к любому блоку', h3: 'Модуль связи', p: 'Бассейн появляется в приложении: параметры, управление и аварии в телефоне. Работает через сотовую сеть, Wi-Fi клиента не нужен.', c: ['gsm'] },
  { b: 'Комплект', h3: 'Что ещё в коробке', list: ['Датчик температуры воды и поплавок затопления', 'В Plus: поплавок уровня, клапан долива, пьезокнопка', 'В Max: блок питания и всё для дозации', 'Схема подключения и инструкция'], cta: true },
];
const CALLOUTS = { ctrl: 'Контроллер', relay: 'Реле и защита по току', ph: 'pH', rx: 'Redox', gsm: 'Модуль связи' };
const inside = `
<section class="inside" id="vnutri" data-inside>
  <div class="inside-pin">
    <div class="inside-canvas">
      <img class="inside-poster" data-glow src="${u('/assets/img/inside-poster.webp')}" width="960" height="669" alt="Блок Aquaservice Max в разборе: корпус, модули на DIN-рейке и прозрачная крышка" loading="lazy">
      <canvas aria-hidden="true"></canvas>
      ${Object.entries(CALLOUTS).map(([k, t]) => `<span class="callout" data-anchor="${k}"><i></i><span>${t}</span></span>`).join('')}
    </div>
    <div class="container">
      <div class="inside-copy">
        ${label('Что в коробке')}
        <div class="inside-steps">
          ${STEPS.map((s, i) => `<div class="inside-step${i === 0 ? ' on' : ''}" data-c="${(s.c || []).join(' ')}">
            ${s.b ? badge(s.b, 'water') : ''}
            ${s.h2 ? `<h2>${s.h2}</h2>` : `<h3>${s.h3}</h3>`}
            ${s.p ? `<p>${s.p}</p>` : ''}
            ${s.list ? `<ul class="box-list">${s.list.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}
            ${s.cta ? `<div class="btn-row step-cta"><a class="btn" href="${u('/bloki')}">Сравнить Basic, Plus и Max</a></div>` : ''}
          </div>`).join('')}
        </div>
        <div class="inside-progress" aria-hidden="true">${STEPS.map((_, i) => `<i${i === 0 ? ' class="on"' : ''}></i>`).join('')}</div>
      </div>
    </div>
  </div>
</section>`;

// ---------- 4. чем управляет ----------
const ALL = ['Basic', 'Plus', 'Max'];
const NODES = [
  { x: 73.3, y: 42, main: true, t: 'Блок Aquaservice', p: 'Все узлы на схеме подключены к нему. Одна программа и одно меню на весь бассейн.', on: ALL },
  { x: 70.6, y: 64, t: 'Фильтрация', p: 'По расписанию, круглосуточно или вручную. При сухом ходе или перегрузке блок останавливает насос.', on: ALL },
  { x: 57, y: 63.4, t: 'Нагрев', p: 'Круглосуточно или по недельному расписанию. Температуру блок берёт с датчика в воде.', on: ALL },
  { x: 52.4, y: 59, t: 'Долив', p: 'Клапан открывается по поплавку уровня, когда вода ушла с испарением или при промывке фильтра.', on: ['Plus', 'Max'] },
  { x: 59.9, y: 42.5, t: 'Химия: pH и Redox', p: 'Блок меряет pH и Redox и сам добавляет pH-минус, pH-плюс или хлорсодержащее средство. С датчиком хлора дозирует по хлору. [[Коагулянт: в каком блоке]]', on: ['Max'] },
  { x: 48.9, y: 35, t: 'Аттракцион', p: 'Противоток или другой аттракцион. Мотор защищён от сухого хода и перегрузки так же, как насос фильтрации.', on: ALL },
  { x: 42.3, y: 56.2, t: 'Кнопка у бортика', p: 'Пьезокнопка включает аттракцион прямо из воды, в техпомещение идти не нужно.', on: ['[[Basic?]]', 'Plus', 'Max'] },
  { x: 65, y: 78.4, t: 'Техпомещение и дренаж', p: 'Поплавок на полу. Пришла вода, и блок включает дренажный насос и отправляет аварию. Пока насос простаивает, блок время от времени прокручивает его вал, чтобы тот не закис.', on: ALL },
  { x: 85.7, y: 47, t: 'Сауна и другое', p: 'Включение с телефона и контроль работы, до 6 каналов. Нужен модуль связи.', on: ALL },
];
const plus = '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 2v10M2 7h10"/></svg>';
const map = `
<section class="section section--tile" id="upravlenie">
  <div class="container">
    <div class="head head--split">
      <div>${label('Чем управляет')}<h2>От насоса фильтрации до сауны</h2></div>
      <p class="lead">Нажмите на точку на схеме, чтобы увидеть, что блок делает с этим узлом.</p>
    </div>
    <div class="map" data-map>
      <div class="map-img rv-ph" data-glow>
        ${img('skhema', 'Схема: бассейн, техпомещение с насосом, фильтром, теплообменником, канистрами химии и блоком Aquaservice, сауна за стеной', { sizes: '(max-width: 1440px) 100vw, 1312px' })}
        ${NODES.map((n, i) => `<button class="hs${n.main ? ' hs--main' : ''}" type="button" style="left:${n.x}%;top:${n.y}%" data-n="${i + 1}" aria-expanded="false" aria-controls="hs${i}" aria-label="${n.t}">${plus}</button>`).join('')}
      </div>
      ${NODES.map((n, i) => `<div class="hs-card" id="hs${i}" role="dialog" aria-label="${n.t}">${n.main ? '' : tiers(n.on)}<h4>${n.t}</h4><p>${n.p}</p></div>`).join('')}
      <p class="map-hint">Иллюстрация. Синяя точка — сам блок, белые — узлы, которыми он управляет.</p>
      <ol class="map-list">${NODES.map((n, i) => `<li${n.main ? ' class="main"' : ''}><button class="ml-h" type="button" data-i="${i}" aria-controls="hs${i}" aria-pressed="false"><i>${i + 1}</i><b>${n.t}</b></button><p>${n.p}</p>${n.main ? '' : tiers(n.on)}</li>`).join('')}</ol>
    </div>
    <div class="btn-row map-cta"><a class="btn" href="#zayavka">Подобрать блок под объект</a></div>
  </div>
</section>`;

// ---------- 5. монтажнику ----------
const ROWS = [
  ['Один бокс на рейку', 'Одна схема подключения на всю автоматику бассейна. Увязывать между собой приборы разных производителей не нужно.'],
  ['Свои электроды и насосы', 'Электроды pH и Redox подходят стандартные. Насосы дозации на 220 В, с аналоговым управлением или по Modbus. Привыкли к своему бренду, ставьте его. Нет своего, возьмите у нас.'],
  ['Настройка через меню', 'Программа уже в блоке. На объекте вы задаёте режимы и расписания в меню. Прошивку обновлять тоже не придётся.'],
  ['Меньше гарантийных случаев', 'Вода ушла, и насос побежал всухую. Блок замечает это по току и останавливает его. Звонков «насос сгорел» в первый сезон становится меньше.'],
  ['Авария в телефоне', 'С модулем связи вы видите параметры и режимы удалённо, аварии приходят в приложение и на почту. Если ехать всё-таки нужно, едете уже зная, что случилось.'],
  ['Все объекты одним списком', 'Обслуживаете двадцать бассейнов, видите двадцать бассейнов в одном приложении. Связь идёт по сотовой сети, роутер клиента и пароль от его Wi-Fi не нужны.'],
];
const installer = `
<section class="section" id="montazhnikam">
  <div class="container split">
    <div class="split-media">
      <figure class="ph ph--45 rv-ph" data-glow>
        ${img('montazhnik', 'Монтажник проверяет блок Aquaservice в щите техпомещения и смотрит параметры в телефоне', { sizes: '(max-width: 1023px) 100vw, 40vw' })}
        <span class="tag badge">Иллюстрация</span>
      </figure>
    </div>
    <div>
      <div class="head head--near">${label('Для монтажника и сервисной компании')}<h2>Меньше выездов и сгоревших насосов</h2><p class="lead">Что меняется в работе, когда на объекте стоит Aquaservice.</p></div>
      <ul class="rows" data-rail>${ROWS.map(([h, p]) => `<li class="rv"><h3>${h}</h3><p>${p}</p></li>`).join('')}</ul>
      <div class="btn-row"><a class="btn" href="${u('/dokumenty')}">Получить схему подключения</a></div>
    </div>
  </div>
</section>`;

// ---------- 6. приложение ----------
const app = `
<section class="section" id="prilozhenie">
  <div class="container">
  <div class="panel app-grid" data-glow="off">
    <div>
      ${label('Удалённый доступ')}
      <h2>Авария приходит раньше звонка клиента</h2>
      <p class="lead">С модулем связи блок передаёт данные в приложение. Смотреть их можно в телефоне или в браузере.</p>
      <ul class="app-facts">
        <li>Температура воды, pH, Redox и работа насосов <span>в реальном времени</span></li>
        <li>Включение оборудования и смена режимов <span>с телефона</span></li>
        <li>Аварии <span>в приложение и на почту, по желанию SMS</span></li>
      </ul>
      <p class="app-note">Экраны нарисованы для примера. [[Заменим снимками с телефона]]</p>
    </div>
    <div class="phones" data-rail>
      <figure class="rv">${screens.list()}<figcaption>Все ваши объекты списком</figcaption></figure>
      <figure class="rv rv-d1">${screens.pool()}<figcaption>Параметры бассейна</figcaption></figure>
      <figure class="rv rv-d2">${screens.alarm()}<figcaption>Авария: вода в техпомещении</figcaption></figure>
    </div>
  </div>
  </div>
</section>`;

// ---------- 7. клиенту ----------
const client = `
<section class="section section--stone">
  <div class="container client">
    <figure class="ph rv-ph" data-glow>
      ${img('vladelec-zima', 'Владелец бассейна смотрит в телефон, за окном зима, вода в бассейне тёплая', { sizes: '(max-width: 1023px) 100vw, 50vw' })}
      ${push({ text: 'Вода нагрета: 28 °C. Всё в порядке', dot: 'ok', time: '18:05' })}
      <span class="tag badge">Иллюстрация</span>
    </figure>
    <div>
      ${label('Для заказчика')}
      <h2>Владелец видит свой бассейн в телефоне</h2>
      <p class="lead" style="margin-top:24px">Заказчику не нужно разбираться в щите. Температура воды, химия и аварии видны у него в телефоне, поэтому объяснить, за что он платит, проще.</p>
      <ul class="checks">
        <li>Вода тёплая к приезду: нагрев по расписанию или кнопкой в телефоне</li>
        <li>Химия в норме без ежедневных замеров <small>· Max</small></li>
        <li>Насос фильтрации защищён от сухого хода</li>
        <li>О воде в техпомещении владелец узнаёт сразу, а дренажный насос к этому моменту уже работает</li>
        <li>Сауна включается по дороге домой</li>
      </ul>
      <div class="btn-row">
        <a class="btn" href="${u('/vladelcam')}">Что получает владелец ${arr()}</a>
      </div>
    </div>
  </div>
</section>`;

// ---------- 8. линейка ----------
export const tierCard = (t, i) => `
<article class="tier${t.id === 'max' ? ' tier--max' : ''} rv${i ? ' rv-d' + i : ''}"${t.id === 'max' ? ' data-glow' : ''}>
  <div class="tier-scene"><img src="${u(`/assets/img/${t.img[0]}.webp`)}" width="${t.img[1]}" height="${t.img[2]}" style="--w:${(t.img[1] / 835).toFixed(3)}" alt="Блок Aquaservice ${t.name}, бокс на ${t.box}" loading="lazy"></div>
  ${badge(t.tag, i === 2 ? 'brand' : 'water')}
  <h3>${t.name}</h3>
  <p class="tier-sub">${t.text}</p>
  <ul class="tier-list">
    ${TIER_ROWS.map((r) => `<li${r[i + 1] ? '' : ' class="no"'}><span>${r[0]}</span>${r[i + 1] ? '<i class="yes" aria-label="есть"></i>' : '<i class="no-mark" aria-label="нет"></i>'}</li>`).join('')}
    <li><span>Бокс</span><span>${t.box}</span></li>
  </ul>
  <p class="tier-price">Цена [[по запросу]]</p>
  <div class="tier-foot"><a class="btn" href="#zayavka" data-tier="${t.name}">Запросить цену</a><a class="link-arrow" href="${u('/bloki')}#${t.id}">Подробнее ${arr()}</a></div>
</article>`;
const lineup = `
<section class="section" id="linejka">
  <div class="container">
    <div class="head head--split">
      <div>${label('Линейка')}<h2>Basic, Plus и Max</h2></div>
      <p class="lead">Одна программа и одно меню во всех трёх. Разница в том, сколько оборудования бассейна берёт на себя блок. Модуль связи и панель 7″ ставятся к любому.</p>
    </div>
    <div class="tiers-grid" data-rail>${TIERS.map(tierCard).join('')}</div>
    <p class="more-link"><a class="link-arrow link-arrow--brand" href="${u('/bloki')}">Сравнить подробно и посмотреть, что в боксе ${arr()}</a></p>
  </div>
</section>`;

// ---------- 9. подключение ----------
const specMore = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'характеристика' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'характеристики' : 'характеристик'}`;
const connect = `
<section class="section section--tile" id="podklyuchenie">
  <div class="container split split--rev">
    <div>
      <div class="head head--near">${label('Подключение')}<h2>Подключается к тому, что вы уже ставите</h2><p class="lead">Совместимость проверена со стандартными электродами и с насосами дозации трёх типов управления.</p></div>
      <table class="spec" id="spec"><tbody>${SPEC.map(([k, v], i) => `<tr${i >= 4 ? ' class="spec-x"' : ''}><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>
      <button class="spec-more" type="button" aria-expanded="false" aria-controls="spec">Ещё ${specMore(SPEC.length - 4)}</button>
      <div class="btn-row"><a class="btn" href="${u('/dokumenty')}">Схема подключения ${arr('doc')}</a><a class="btn btn--ghost" href="${u('/dokumenty')}">Инструкция</a></div>
    </div>
    <div class="split-media">
      <figure class="ph ph--45 rv-ph" data-glow>
        ${img('ruki', 'Монтажник подключает провода к клеммам блока на DIN-рейке', { sizes: '(max-width: 1023px) 100vw, 40vw' })}
        <span class="tag badge">Иллюстрация</span>
      </figure>
    </div>
  </div>
</section>`;

// ---------- 10. объекты ----------
export const objCards = (n = 3) => Array.from({ length: n }, (_, i) => `
<figure class="obj rv${i % 3 ? ' rv-d' + (i % 3) : ''}">
  <div class="obj-ph">[[Фото бассейна и щита с блоком]]</div>
  <figcaption><b>[[Город, муниципальный бассейн «Название»]]</b><span>[[объём]] м³ · [[переливной]] · [[Max]] · [[какие опции]]</span></figcaption>
</figure>`).join('');
const objects = `
<section class="section" id="obekty">
  <div class="container">
    <div class="head head--split">
      <div>${label('Объекты')}<h2>Где уже стоят блоки</h2></div>
      <p class="lead">Частные и муниципальные бассейны. По каждому: что за бассейн, какой блок и что он делает.</p>
    </div>
    <div class="obj-band rv-ph" data-glow>
      ${img('municipal', 'Муниципальный крытый бассейн с дорожками', { sizes: '(max-width: 1440px) 100vw, 1312px' })}
      <div class="obj-band-text"><b>До 500 м³</b><span>Блок рассчитан на частные и муниципальные бассейны, скиммерные и переливные</span></div>
      <span class="tag badge">Иллюстрация</span>
    </div>
    <div class="objs" data-rail>${objCards(3)}</div>
    <div class="btn-row"><a class="btn btn--ghost" href="${u('/obekty')}">Все объекты ${arr()}</a></div>
  </div>
</section>`;

// ---------- 11. шаги ----------
const STEPS5 = [
  ['Заявка', 'Напишите, какой бассейн и какое оборудование на нём стоит или будет стоять.'],
  ['Подбор', 'Подберём блок и опции, пришлём расчёт [[в течение рабочего дня]].'],
  ['Поставка', 'Собранный блок, схема подключения и инструкция. [[Сроки и регионы доставки]]'],
  ['Монтаж и настройка', 'Вы ставите блок в щит, подключаете оборудование и настраиваете через меню.'],
  ['Приложение', 'Если стоит модуль связи, объект появляется у вас в телефоне.'],
];
const steps = `
<section class="section" id="kak-zakazat">
  <div class="container">
  <div class="panel" data-glow="off">
    <div class="head">${label('Как заказать')}<h2>От заявки до объекта в телефоне</h2></div>
    <ol class="steps" data-steps>${STEPS5.map(([h, p], i) => `<li class="step"><span class="step-node"></span><span class="step-n">Шаг ${i + 1}</span><h4>${h}</h4><p>${p}</p></li>`).join('')}</ol>
    <div class="guarantee">
      <b>12<small>месяцев</small></b>
      <p>Гарантия на блок. [[Кто отвечает за программу, сборку и периферию]]</p>
      <a class="btn btn--light" href="#zayavka">Оставить заявку</a>
    </div>
  </div>
  </div>
</section>`;

// ---------- 12. вопросы ----------
const QA = [
  ['Подойдёт ли блок к нашему бассейну?', 'Блок рассчитан на частные и муниципальные бассейны, скиммерные и переливные, объёмом до 500 м³. Насос фильтрации до [[8]] кВт. Пришлите параметры объекта, подберём блок.'],
  ['Можно поставить насосы и электроды, с которыми мы уже работаем?', 'Да. Подходят стандартные электроды pH и Redox, насосы дозации на 220 В в режиме вкл/выкл, с аналоговым управлением и цифровые по Modbus. Если своих нет, возьмите у нас.'],
  ['Нужно ли программировать контроллер?', 'Нет. Программа уже в блоке. На объекте вы задаёте режимы и расписания через меню.'],
  ['Нужно ли обновлять прошивку?', 'Обычно не нужно. Если понадобится, приедет наш инженер или блок можно отправить нам.'],
  ['Можно управлять на месте, без телефона?', 'Да, через меню на самом блоке. Для удобства ставится выносная сенсорная панель 7″.'],
  ['Что будет, если на объекте пропала связь?', '[[Блок продолжает работать по своей программе. Связь нужна только для приложения и уведомлений.]]'],
  ['Кто платит за SIM-карту и есть ли абонентская плата?', '[[Ответ владельца]]'],
  ['Есть сертификат?', `[[Тип и номер документа.]] Скан лежит в разделе <a href="${u('/dokumenty')}">Документы</a>.`],
  ['Сколько стоит блок?', 'Зависит от блока и опций. Оставьте заявку, пришлём расчёт.'],
];
const questions = `
<section class="section" id="voprosy">
  <div class="container faq-grid" data-glow="off">
    <div>${label('Вопросы')}<h2>Что спрашивают монтажники</h2></div>
    ${faq(QA).replace('<div class="faq">', '<div class="faq" data-more="5">')}
  </div>
</section>`;

export default {
  path: '/',
  title: 'Блок управления бассейном на DIN-рейку · Aquaservice',
  description: 'Блоки Basic, Plus и Max ставятся в щит бассейна: фильтрация, нагрев, долив, дозация pH и Redox, защита насосов и аварии в телефоне. Для монтажников.',
  body: hero + ba + inside + map + installer + app + client + lineup + connect + objects + steps + questions + leadForm({ tone: 'stone' }),
  scripts: `<script type="module" src="${u('/assets/js/scene.js')}?v=__V__"></script>`,
  ld: [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Блок управления бассейном Aquaservice',
      brand: { '@type': 'Brand', name: 'Aquaservice' },
      description: 'Блок на DIN-рейку: фильтрация, нагрев, долив, дозация pH и Redox, защита насосов по току, контроль затопления техпомещения, удалённый доступ.',
      image: cfg.siteUrl + '/assets/img/hero-poster.webp',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: QA.filter(([, a]) => !a.includes('[[')).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })),
    },
  ],
};
