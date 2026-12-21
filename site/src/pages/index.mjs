import cfg from '../config.mjs';
import { TIERS, TIER_ROWS, SPEC } from '../data.mjs';
import { u, arr, label, badge, tiers, img, push, screens, faq, leadForm, buyRow } from '../layout.mjs';

// ---------- 1. первый экран ----------
const hero = `
<section class="hero">
  <div class="container hero-in">
    <div class="hero-text">
      ${label('Для монтажных и строительных организаций')}
      <h1 class="display">Один контроллер на весь бассейн</h1>
      <p class="lead">Программа уже залита. Версию и опции подбираете под объект, контроллер ставите на DIN-рейку в свой щит. Сборку в боксе и монтаж можем взять на себя.</p>
      <div class="btn-row">
        <a class="btn btn--l" href="#zayavka">Запросить цену</a>
        <a class="btn btn--l btn--ghost" href="#vnutri">Из чего собирается ${arr('down')}</a>
      </div>
    </div>
    <div class="stage" data-stage="hero" data-glow>
      <img class="poster" src="${u('/assets/img/hero-poster.webp')}" width="992" height="717" alt="Aquaservice PRO Cl в сборке: бокс на DIN-рейке с контроллером, модулем связи, модулями pH и Redox и блоком питания датчика хлора" fetchpriority="high">
      <canvas aria-hidden="true"></canvas>
      ${push({ text: 'Бассейн 1: вода в техпомещении. Дренажный насос включён', anim: true })}
      <p class="stage-note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/></svg>Модель можно покрутить · экран уведомления условный</p>
    </div>
  </div>
  <div class="container">
    <ul class="hero-facts">
      <li><b>4</b><span>версии: от насосов и нагрева до хлора</span></li>
      <li><b><small class="pre">до</small>650<small>м³</small></b><span>частные и муниципальные, скиммерные и переливные</span></li>
      <li><b>3<small>способа</small></b><span>купить: от одного контроллера до монтажа на объекте</span></li>
      <li><b>12<small>месяцев</small></b><span>гарантия на контроллер</span></li>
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
      <div>${label('Было и стало')}<h2>Четыре прибора, которые больше не надо увязывать</h2></div>
      <p class="lead">Пульт фильтрации и нагрева, станция дозации, блок переливной ёмкости, блок аттракционов. Обычно это приборы разных производителей, у каждого своё меню и своя инструкция. В Aquaservice PRO и PRO Cl их работу ведёт один контроллер.</p>
    </div>
    <div class="ba rv-ph" data-ba>
      ${img('shchit-stalo', 'Техпомещение после: на стене один бокс Aquaservice', { sizes: '(max-width: 1440px) 100vw, 1312px', cls: 'ba-after' })}
      ${img('shchit-bylo', 'Техпомещение до: четыре прибора разных производителей и пучки проводов', { sizes: '(max-width: 1440px) 100vw, 1312px', cls: 'ba-before' })}
      ${PINS.map(([x, y, t], i) => `<span class="ba-pin" data-x="${x}" style="left:${x}%;top:${y}%"><i>${i + 1}</i>${t}</span>`).join('')}
      <span class="ba-pin ba-pin--ok" data-x="49" data-after style="left:49%;top:22%"><i>1</i>Aquaservice</span>
      <span class="ba-tag ba-tag--l badge">Было: 4 прибора</span>
      <span class="ba-tag ba-tag--r badge badge--brand">Стало: 1 контроллер</span>
      <input type="range" min="0" max="100" value="30" step="0.5" aria-label="Сравнить щит до и после">
      <span class="ba-line" aria-hidden="true"></span>
      <span class="ba-knob" aria-hidden="true"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 9l-5 5 5 5M18 9l5 5-5 5"/></svg></span>
    </div>
    <p class="ba-note">Иллюстрация. Потяните ползунок, чтобы сравнить.</p>
    <div class="ba-foot">
      <div>
        <div class="ba-count">4 <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg> 1</div>
        <p>прибора в щите сводятся к одному контроллеру</p>
      </div>
      <div>
        <p class="lead">Насосы, нагрев, долив и химию ведёт одна программа, провода сходятся в одно место. В младших версиях то же меню, просто узлов меньше.</p>
        <ul class="ba-list">
          <li><s>Четыре инструкции</s> · одна схема подключения</li>
          <li><s>Четыре меню</s> · одно меню на контроллере</li>
          <li><s>Четыре производителя</s> · один поставщик</li>
          <li><s>Пучки проводов</s> · всё сходится к одному контроллеру</li>
        </ul>
      </div>
    </div>
  </div>
</section>`;

// ---------- 3. что внутри: липкая 3D-сцена ----------
const STEPS = [
  { h2: 'Так комплектуется PRO Cl', p: 'Основа у всех версий одна: контроллер с залитой программой. Датчики и модули добавляете под объект. Щит можно собрать самим или заказать у нас сборку в боксе, тогда останется повесить его и подключить.' },
  { b: 'Основа', h3: 'Контроллер с программой Aquaservice', p: 'В нём расписания и вся логика аварий. Режимы задаются через меню прямо на контроллере, программировать ничего не нужно.', c: ['ctrl'] },
  { b: 'Во всех версиях', h3: 'Защита насосов и техпомещения', p: 'Датчики тока следят за насосом фильтрации и мотором аттракциона: при сухом ходе или перегрузке контроллер останавливает насос. Поплавок на полу ловит воду в техпомещении, и контроллер включает дренажный насос.', c: ['relay'] },
  { b: 'PRO и PRO Cl', h3: 'Химия', p: 'Модули и электроды pH и Redox, перистальтические насосы дозации, клапаны впрыска и арматура для канистр. Контроллер сам меряет воду и добавляет средство, коагулянт тоже. Хлор меряет только PRO Cl. Датчик хлора к PRO Cl можно поставить сразу или позже.', c: ['ph', 'rx', 'cl'] },
  { b: 'К любой версии', h3: 'Модуль связи', p: 'Бассейн появляется в приложении: параметры, управление и аварии в телефоне. С сотовым модулем Wi-Fi клиента не нужен. Есть и модули под Wi-Fi или кабель, цена у всех одна.', c: ['gsm'] },
  { b: 'Сборка', h3: 'Что ещё в сборке', list: ['Датчик температуры воды и поплавок затопления', 'В Plus: поплавок уровня, клапан долива, пьезокнопка', 'В PRO и PRO Cl: блок питания и всё для дозации', 'Схема подключения и инструкция'], cta: true },
];
const CALLOUTS = { ctrl: 'Контроллер', relay: 'Реле и защита по току', ph: 'pH', rx: 'Redox', cl: 'Питание датчика хлора', gsm: 'Модуль связи' };
const inside = `
<section class="inside" id="vnutri" data-inside>
  <div class="inside-pin">
    <div class="inside-canvas">
      <img class="inside-poster" data-glow src="${u('/assets/img/inside-poster.webp')}" width="960" height="669" alt="Сборка Aquaservice PRO Cl в разборе: корпус, модули на DIN-рейке и прозрачная крышка" loading="lazy">
      <canvas aria-hidden="true"></canvas>
      ${Object.entries(CALLOUTS).map(([k, t]) => `<span class="callout" data-anchor="${k}"><i></i><span>${t}</span></span>`).join('')}
    </div>
    <div class="container">
      <div class="inside-copy">
        ${label('Пример сборки')}
        <div class="inside-steps">
          ${STEPS.map((s, i) => `<div class="inside-step${i === 0 ? ' on' : ''}" data-c="${(s.c || []).join(' ')}">
            ${s.b ? badge(s.b, 'water') : ''}
            ${s.h2 ? `<h2>${s.h2}</h2>` : `<h3>${s.h3}</h3>`}
            ${s.p ? `<p>${s.p}</p>` : ''}
            ${s.list ? `<ul class="box-list">${s.list.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}
            ${s.cta ? `<div class="btn-row step-cta"><a class="btn" href="${u('/bloki')}">Сравнить четыре версии</a></div>` : ''}
          </div>`).join('')}
        </div>
        <div class="inside-progress" aria-hidden="true">${STEPS.map((_, i) => `<i${i === 0 ? ' class="on"' : ''}></i>`).join('')}</div>
      </div>
    </div>
  </div>
</section>`;

// ---------- 4. чем управляет ----------
const ALL = ['Aquaservice', 'Plus', 'PRO', 'PRO Cl'];
const NODES = [
  { x: 73.3, y: 42, main: true, t: 'Контроллер Aquaservice', p: 'Все узлы на схеме подключены к нему. Одна программа и одно меню на весь бассейн.', on: ALL },
  { x: 70.6, y: 64, t: 'Фильтрация', p: 'По расписанию, круглосуточно или вручную. При сухом ходе или перегрузке контроллер останавливает насос.', on: ALL },
  { x: 57, y: 63.4, t: 'Нагрев', p: 'Круглосуточно или по недельному расписанию. Температуру контроллер берёт с датчика в воде.', on: ALL },
  { x: 52.4, y: 59, t: 'Долив', p: 'Клапан открывается по поплавку уровня, когда вода ушла с испарением или при промывке фильтра.', on: ['Plus', 'PRO', 'PRO Cl'] },
  { x: 59.9, y: 42.5, t: 'Химия: pH, Redox и хлор', p: 'Контроллер меряет pH и Redox и сам добавляет pH-минус, pH-плюс или хлорсодержащее средство. Дозирует и коагулянт. PRO Cl меряет ещё и хлор и дозирует по нему.', on: ['PRO', 'PRO Cl'] },
  { x: 48.9, y: 35, t: 'Аттракцион', p: 'Противоток или другой аттракцион. Мотор защищён от сухого хода и перегрузки так же, как насос фильтрации.', on: ALL },
  { x: 42.3, y: 56.2, t: 'Кнопка у бортика', p: 'Пьезокнопка включает аттракцион прямо из воды, в техпомещение идти не нужно.', on: ['[[Aquaservice?]]', 'Plus', 'PRO', 'PRO Cl'] },
  { x: 65, y: 78.4, t: 'Техпомещение и дренаж', p: 'Поплавок на полу. Пришла вода, и контроллер включает дренажный насос и отправляет аварию. Пока насос простаивает, контроллер время от времени прокручивает его вал, чтобы тот не закис.', on: ALL },
  { x: 85.7, y: 47, t: 'Сауна и другое', p: 'Включение с телефона и контроль работы, до 6 каналов. Нужен модуль связи.', on: ALL },
];
const plus = '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 2v10M2 7h10"/></svg>';
const map = `
<section class="section section--tile" id="upravlenie">
  <div class="container">
    <div class="head head--split">
      <div>${label('Чем управляет')}<h2>От насоса фильтрации до сауны</h2></div>
      <p class="lead">Нажмите на точку на схеме, чтобы увидеть, что контроллер делает с этим узлом.</p>
    </div>
    <div class="map" data-map>
      <div class="map-img rv-ph" data-glow>
        ${img('skhema', 'Схема: бассейн, техпомещение с насосом, фильтром, теплообменником, канистрами химии и щитом с Aquaservice, сауна за стеной', { sizes: '(max-width: 1440px) 100vw, 1312px' })}
        ${NODES.map((n, i) => `<button class="hs${n.main ? ' hs--main' : ''}" type="button" style="left:${n.x}%;top:${n.y}%" data-n="${i + 1}" aria-expanded="false" aria-controls="hs${i}" aria-label="${n.t}">${plus}</button>`).join('')}
      </div>
      ${NODES.map((n, i) => `<div class="hs-card" id="hs${i}" role="dialog" aria-label="${n.t}">${n.main ? '' : tiers(n.on)}<h4>${n.t}</h4><p>${n.p}</p></div>`).join('')}
      <p class="map-hint">Иллюстрация. Синяя точка обозначает контроллер, белые точки показывают узлы, которыми он управляет.</p>
      <ol class="map-list">${NODES.map((n, i) => `<li${n.main ? ' class="main"' : ''}><button class="ml-h" type="button" data-i="${i}" aria-controls="hs${i}" aria-pressed="false"><i>${i + 1}</i><b>${n.t}</b></button><p>${n.p}</p>${n.main ? '' : tiers(n.on)}</li>`).join('')}</ol>
    </div>
    <div class="btn-row map-cta"><a class="btn" href="#zayavka">Подобрать версию под объект</a></div>
  </div>
</section>`;

// ---------- 5. монтажнику ----------
const ROWS = [
  ['Один контроллер на рейке', 'Одна схема подключения на всю автоматику бассейна. Увязывать между собой приборы разных производителей не нужно.'],
  ['Свои электроды и насосы', 'Электроды pH и Redox подходят стандартные. Насосы дозации на 220 В, с аналоговым управлением или по Modbus. Привыкли к своему бренду, ставьте его. Нет своего, возьмите у нас.'],
  ['Настройка через меню', 'Программа уже в контроллере. На объекте вы задаёте режимы и расписания в меню. Прошивку обновлять тоже не придётся.'],
  ['Меньше гарантийных случаев', 'Вода ушла, и насос побежал всухую. Контроллер замечает это по току и останавливает его. Звонков «насос сгорел» в первый сезон становится меньше.'],
  ['Авария в телефоне', 'С модулем связи вы видите параметры и режимы удалённо, аварии приходят в приложение и на почту. Если ехать всё-таки нужно, едете уже зная, что случилось.'],
  ['Все объекты одним списком', 'Обслуживаете двадцать бассейнов, видите двадцать бассейнов в одном приложении. С сотовым модулем роутер клиента и пароль от его Wi-Fi не нужны.'],
];
const installer = `
<section class="section" id="montazhnikam">
  <div class="container split">
    <div class="split-media">
      <figure class="ph ph--45 rv-ph" data-glow>
        ${img('montazhnik', 'Монтажник проверяет контроллер Aquaservice в щите техпомещения и смотрит параметры в телефоне', { sizes: '(max-width: 1023px) 100vw, 40vw' })}
        <span class="tag badge">Иллюстрация</span>
      </figure>
    </div>
    <div>
      <div class="head head--near">${label('Для монтажника и сервисной компании')}<h2>Меньше выездов и сгоревших насосов</h2></div>
      <ul class="rows" data-rail>${ROWS.map(([h, p]) => `<li class="rv"><h3>${h}</h3><p>${p}</p></li>`).join('')}</ul>
      <div class="offer rv">
        <h3>Условия для монтажных и строительных организаций</h3>
        <ul class="box-list"><li>Скидки</li><li>Полная техподдержка</li><li>Обучение подключению: покажем на схеме, куда что идёт</li></ul>
        <p>Оставьте заявку с названием организации, пришлём условия и расчёт.</p>
        <div class="btn-row"><a class="btn" href="#zayavka" data-org>Получить условия</a><a class="btn btn--ghost offer-doc" href="${u('/dokumenty')}">Скачать схему подключения</a></div>
      </div>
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
      <p class="lead">С модулем связи контроллер передаёт данные в приложение. Смотреть их можно в телефоне или в браузере.</p>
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
        <li>Химия в норме без ежедневных замеров <small>· PRO и PRO Cl</small></li>
        <li>Насос фильтрации защищён от сухого хода</li>
        <li>О воде в техпомещении владелец узнаёт сразу, а дренажный насос к этому моменту уже работает</li>
        <li>Сауна включается по дороге домой</li>
      </ul>
    </div>
  </div>
</section>`;

// ---------- 8. линейка ----------
export const tierCard = (t, i) => `
<article class="tier${t.id === 'pro-cl' ? ' tier--top' : ''} rv${i ? ' rv-d' + i : ''}"${t.id === 'pro-cl' ? ' data-glow' : ''}>
  <div class="tier-scene"><img src="${u(`/assets/img/${t.img[0]}.webp`)}" width="${t.img[1]}" height="${t.img[2]}" style="--w:${(t.img[1] / 835).toFixed(3)}" alt="${t.name}, сборка в боксе на ${t.box}" loading="lazy"></div>
  ${badge(t.tag, t.id === 'pro-cl' ? 'brand' : 'water')}
  <h3>${t.abbr}</h3>
  <p class="tier-sub">${t.text}</p>
  <ul class="tier-list">
    ${TIER_ROWS.map((r) => `<li${r[i + 1] ? '' : ' class="no"'}><span>${r[0]}</span>${r[i + 1] ? '<i class="yes" aria-label="есть"></i>' : '<i class="no-mark" aria-label="нет"></i>'}</li>`).join('')}
    <li><span>Сборка в боксе</span><span>${t.box}</span></li>
  </ul>
  <p class="tier-price">Цена [[по запросу]]</p>
  <div class="tier-foot"><a class="btn" href="#zayavka" data-tier="${t.abbr}">Запросить цену</a><a class="link-arrow" href="${u('/bloki')}#${t.id}">Подробнее ${arr()}</a></div>
</article>`;
const lineup = `
<section class="section" id="linejka">
  <div class="container">
    <div class="head head--split">
      <div>${label('Линейка')}<h2>Четыре версии, одна основа</h2></div>
      <p class="lead">Во всех четырёх контроллер с программой Aquaservice и одно меню. Версия определяет, сколько оборудования бассейна он берёт на себя. Модуль связи и панель 7″ ставятся к любой.</p>
    </div>
    <div class="tiers-grid" data-rail>${TIERS.map(tierCard).join('')}</div>
    <p class="tier-note">Синим отмечено, что версия добавляет к предыдущей</p>
    ${buyRow()}
    <p class="more-link"><a class="link-arrow link-arrow--brand" href="${u('/bloki')}">Сравнить подробно и посмотреть состав сборки ${arr()}</a></p>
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
        ${img('ruki', 'Монтажник подключает провода к клеммам контроллера на DIN-рейке', { sizes: '(max-width: 1023px) 100vw, 40vw' })}
        <span class="tag badge">Иллюстрация</span>
      </figure>
    </div>
  </div>
</section>`;

// ---------- 10. объекты ----------
// первый объект настоящий, остальные ждут данных
const OBJECTS = [
  { type: 'Муниципальный бассейн', text: 'Большая ванна 25×16 м, 650 м³, малая ванна 6×8 м, 30 м³. Управляет Aquaservice PRO' },
];
export const objCards = (n = 3) => Array.from({ length: n }, (_, i) => {
  const o = OBJECTS[i] || { type: '[[Тип бассейна]]', text: '[[Ванны: размеры и объём]]. Управляет [[версия]]' };
  return `
<figure class="obj rv${i % 3 ? ' rv-d' + (i % 3) : ''}">
  <div class="obj-ph">[[Фото техпомещения с контроллером и бассейна снаружи]]</div>
  <figcaption><b>${o.type}</b><span>${o.text}</span></figcaption>
</figure>`;
}).join('');
const objects = `
<section class="section" id="obekty">
  <div class="container">
    <div class="head head--split">
      <div>${label('Объекты')}<h2>Где уже работает Aquaservice</h2></div>
      <p class="lead">Частные и муниципальные бассейны: что за бассейн и какая версия им управляет. Можем связать вас с инженером объекта, где контроллер уже стоит.</p>
    </div>
    <div class="obj-band rv-ph" data-glow>
      ${img('municipal', 'Муниципальный крытый бассейн с дорожками', { sizes: '(max-width: 1440px) 100vw, 1312px' })}
      <div class="obj-band-text"><b>До 650 м³</b><span>Aquaservice работает на частных и муниципальных бассейнах, скиммерных и переливных</span></div>
      <span class="tag badge">Иллюстрация</span>
    </div>
    <div class="objs" data-rail>${objCards(3)}</div>
    <div class="btn-row"><a class="btn btn--ghost" href="${u('/obekty')}">Все объекты ${arr()}</a></div>
  </div>
</section>`;

// ---------- 11. шаги ----------
const STEPS5 = [
  ['Заявка', 'Напишите, какой бассейн и какое оборудование на нём стоит или будет стоять.'],
  ['Подбор', 'Подберём версию, опции и способ поставки, пришлём расчёт [[в течение рабочего дня]].'],
  ['Поставка', 'Контроллер со склада уходит сразу, сборку в боксе делаем под заказ. Отправим из Липецка в любой регион СДЭК или другой транспортной компанией.'],
  ['Монтаж и настройка', 'Вы ставите контроллер или бокс в щит, подключаете оборудование и настраиваете через меню. Если нужно, смонтируем и наладим сами по отдельному прайсу, цена зависит от расстояния.'],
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
      <p>Гарантия на контроллер. За программу и сборку отвечаем мы, при сбое программу восстановим сами.</p>
      <a class="btn btn--light" href="#zayavka">Оставить заявку</a>
    </div>
  </div>
  </div>
</section>`;

// ---------- 12. вопросы ----------
const QA = [
  ['Можно купить только контроллер?', 'Да. Контроллер с программой нужной версии уходит со склада сразу, датчики и модули докупаете под объект. Можем собрать всё в боксе. Монтаж и наладку на объекте делаем по отдельному прайсу, цена зависит от расстояния.'],
  ['Подойдёт ли Aquaservice к нашему бассейну?', 'Aquaservice работает на частных и муниципальных бассейнах до 650 м³, скиммерных и переливных. Насос фильтрации до [[8]] кВт. Пришлите параметры объекта, подберём версию.'],
  ['Какие условия для монтажных организаций?', 'Скидки и полная техподдержка. Если нужно, научим подключать: покажем на схеме, куда что идёт. Оставьте заявку с названием организации, пришлём условия и расчёт.'],
  ['Можно поставить насосы и электроды, с которыми мы уже работаем?', 'Да. Подходят стандартные электроды pH и Redox, насосы дозации на 220 В в режиме вкл/выкл, с аналоговым управлением и цифровые по Modbus. Если своих нет, возьмите у нас.'],
  ['Нужно ли программировать контроллер?', 'Нет. Программа уже в контроллере. На объекте вы задаёте режимы и расписания через меню.'],
  ['Сколько стоит контроллер?', 'Зависит от версии и опций, а ещё от того, нужна ли сборка или монтаж. Оставьте заявку, пришлём расчёт с НДС или без, как вам удобнее.'],
  ['Нужно ли обновлять прошивку?', 'Обычно не нужно. Если понадобится, приедет наш инженер или контроллер можно отправить нам.'],
  ['Можно управлять на месте, без телефона?', 'Да, через меню на самом контроллере. Для удобства ставится выносная сенсорная панель 7″.'],
  ['Что будет, если на объекте пропала связь?', 'Контроллер продолжает работать по своей программе. Связь нужна только для приложения и уведомлений.'],
  ['Кто платит за SIM-карту?', 'SIM-карта нужна только сотовому модулю: ставите свою, тариф выбираете сами.'],
  ['Что с гарантией на насосы и электроды?', 'На них действует гарантия производителя. Если брали их у нас, с гарантийным случаем поможем сами. Нужен срочный ремонт контроллера? Позвоните, подскажем самый быстрый путь.'],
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
  title: 'Контроллер для бассейна на DIN-рейку · Aquaservice',
  description: 'Контроллер управления бассейном на DIN-рейку в четырёх версиях: фильтрация, нагрев, долив, дозация pH, Redox и хлора, аварии в телефоне. Только контроллер, сборка в боксе или монтаж. Скидки монтажным организациям.',
  body: hero + ba + inside + map + installer + app + client + lineup + connect + objects + steps + questions + leadForm({ tone: 'stone', trustPhone: false }),
  scripts: `<script type="module" src="${u('/assets/js/scene.js')}?v=__V__"></script>`,
  ld: [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Контроллер для бассейна Aquaservice',
      brand: { '@type': 'Brand', name: 'Aquaservice' },
      description: 'Контроллер на DIN-рейку: фильтрация, нагрев, долив, дозация pH, Redox и хлора, защита насосов по току, контроль затопления техпомещения, удалённый доступ.',
      image: cfg.siteUrl + '/assets/img/hero-poster.webp',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: QA.filter(([, a]) => !a.includes('[[')).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })),
    },
  ],
};
