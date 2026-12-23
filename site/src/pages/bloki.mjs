import { TIERS, COMPARE, SPEC, BUY } from '../data.mjs';
import { u, arr, label, badge, img, leadForm, screens, push, buyRow } from '../layout.mjs';

const hero = `
<section class="page-hero">
  <div class="container">
    ${label('Версии')}
    <h1>Четыре версии Aquaservice: что нужно вашему объекту</h1>
    <p class="lead">В основе каждой версии контроллер с программой Aquaservice, настраиваются они одинаково. Версия определяет, чем контроллер управляет. Датчики, модуль связи, панель 7″, электроды и насосы дозации докупаете под объект.</p>
    <div class="trio">
      ${TIERS.map((t) => `<a href="#${t.id}"${t.id === 'pro-cl' ? ' class="trio--top" data-glow' : ''}><img src="${u(`/assets/img/${t.img[0]}.webp`)}" width="${t.img[1]}" height="${t.img[2]}" style="--w:${(t.img[1] / 835).toFixed(3)}" alt="${t.name}"><span>${t.abbr}</span><small>${t.short}&nbsp;·&nbsp;${t.box}</small></a>`).join('')}
    </div>
  </div>
</section>`;

// ---------- как купить и как заказать: одним блоком перед заявкой ----------
// шаги «Поставка» и «Монтаж и настройка» повторяли карточки «Как купить», от них осталась строка про доставку
const STEPS = [
  ['Заявка', 'Напишите, какой бассейн и какое оборудование на нём стоит или будет стоять.'],
  ['Подбор', 'Подберём версию, опции и способ поставки, пришлём расчёт [[в течение рабочего дня]].'],
  ['Приложение', 'Если стоит модуль связи, объект появляется у вас в телефоне.'],
];
const order = `
<section class="section" id="kak-zakazat">
  <div class="container">
    <div class="head">${label('Как заказать')}<h2>От заявки до объекта в телефоне</h2></div>
    <ol class="steps" data-steps style="--n:${STEPS.length}">${STEPS.map(([h, p], i) => `<li class="step"><span class="step-node"></span><span class="step-n">Шаг ${i + 1}</span><h4>${h}</h4><p>${p}</p></li>`).join('')}</ol>
    ${buyRow(BUY, { cls: 'buy--full buy--steps' })}
    <p class="buy-note">Отправим из Липецка в любой регион СДЭК или другой транспортной компанией.</p>
  </div>
</section>`;

// ---------- что внутри: липкая 3D-сцена (переехала с главной; 3D ведёт scene.js, шаги — site.js) ----------
const INSIDE = [
  { h2: 'Что внутри сборки PRO Cl', p: 'Основа у всех версий одна: контроллер с программой Aquaservice. Датчики и модули добавляете под объект. Щит можно собрать самим или заказать у нас сборку в боксе, тогда останется повесить его и подключить.' },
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
          ${INSIDE.map((s, i) => `<div class="inside-step${i === 0 ? ' on' : ''}" data-c="${(s.c || []).join(' ')}">
            ${s.b ? badge(s.b, 'water') : ''}
            ${s.h2 ? `<h2>${s.h2}</h2>` : `<h3>${s.h3}</h3>`}
            ${s.p ? `<p>${s.p}</p>` : ''}
            ${s.list ? `<ul class="box-list">${s.list.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}
            ${s.cta ? `<div class="btn-row step-cta"><a class="btn" href="#sravnenie">Сравнить четыре версии ${arr('down')}</a></div>` : ''}
          </div>`).join('')}
        </div>
        <div class="inside-progress" aria-hidden="true">${INSIDE.map((_, i) => `<i${i === 0 ? ' class="on"' : ''}></i>`).join('')}</div>
      </div>
    </div>
  </div>
</section>`;

const cell = (v) =>
  v === 1 ? '<i class="yes" aria-label="есть"></i>' : v === 0 ? '<i class="no-mark" aria-label="нет"></i>' : v === 'опция' ? badge('опция', 'line') : v;
const compare = `
<section class="section" id="sravnenie">
  <div class="container">
    <div class="head">${label('Сравнение')}<h2>Что умеет каждая версия</h2></div>
    <p class="cmp-hint">Листайте таблицу вбок ${arr()}</p>
    <div class="cmp-card" data-glow="off" data-cmp>
    <div class="cmp-x">
    <table class="cmp">
      <thead><tr><th scope="col">Возможность</th>${TIERS.map((t) => `<th scope="col"><img src="${u(`/assets/img/${t.img[0]}.webp`)}" width="${t.img[1]}" height="${t.img[2]}" alt="" loading="lazy"><b>${t.abbr}</b></th>`).join('')}</tr></thead>
      <tbody>
        ${COMPARE.map((r) => (r.length === 1 ? `<tr class="grp"><th scope="rowgroup">${r[0]}</th>${TIERS.map((t) => `<td><span class="cmp-col" aria-hidden="true">${t.abbr}</span></td>`).join('')}</tr>` : `<tr${r[0] === 'Цена' && new Set(r.slice(2)).size === 1 ? ' class="cmp-all"' : ''}><th scope="row">${r[0]}${r[1] ? `<small>${r[1]}</small>` : ''}</th>${r[0] === 'Цена' && new Set(r.slice(2)).size === 1 ? `<td colspan="4">${cell(r[2])}</td></tr><tr class="cmp-each"><th scope="row">${r[0]}</th>${r.slice(2).map((v) => `<td>${cell(v)}</td>`).join('')}` : r.slice(2).map((v) => `<td>${cell(v)}</td>`).join('')}</tr>`)).join('')}
      </tbody>
    </table>
    </div>
    </div>
    <p class="cmp-note">Электроды и насосы дозации можно взять у нас или поставить своих марок.</p>
  </div>
</section>`;

const BOX = {
  aquaservice: { lead: 'Для бассейна, где химию добавляют вручную, а за уровнем следят сами. Базовая версия берёт на себя то, что дороже всего в ремонте: насосы и техпомещение.', title: 'Что входит в сборку', list: ['Контроллер с программой Aquaservice', 'Два датчика тока: насос фильтрации и аттракцион', 'Датчик температуры воды', 'Поплавок затопления техпомещения', 'Промежуточное реле', 'Схема подключения и инструкция'], note: '[[Пьезокнопка в базовой версии: входит или нет]]' },
  plus: { lead: 'Для бассейна, где воду приходится доливать постоянно. Она уходит с испарением и при промывке фильтра, а Plus сам держит уровень по поплавку. Всё остальное как в базовой версии.', title: 'Дополнительно к базовой версии', list: ['Пьезокнопка аттракциона', 'Поплавок уровня воды', 'Второе промежуточное реле', 'Электромагнитный клапан долива'] },
  pro: { lead: 'Для бассейнов, где химию хотят доверить автоматике. Частный бассейн, хозяин которого не хочет возиться с тест-полосками. Муниципальный, где за водой следят каждый день. PRO сам меряет pH и Redox и дозирует средства, коагулянт тоже. На одном из объектов pH с часу ночи до обеда держится от 7,17 до 7,21 при заданном значении 7,2.', title: 'Дополнительно к Plus', list: ['Модули pH и Redox с электродами', 'Блок перистальтических насосов дозации', 'Блок питания', 'Клапаны впрыска и арматура забора химии из канистры', 'Бокс на 24 модуля, два ряда по 12'], note: 'Хлор меряет только PRO Cl.' },
  'pro-cl': { lead: 'Для бассейнов, где нужно следить и за хлором. PRO Cl делает всё то же, что PRO, и ещё меряет хлор и дозирует по нему.', title: 'Дополнительно к PRO', list: ['Датчик хлора: можно поставить сразу или добавить позже', 'Блок питания 12 В для датчика'] },
};
const details = `
<section class="section section--tile">
  <div class="container">
    ${TIERS.map((t, i) => {
      const b = BOX[t.id];
      // у старшей версии вместо картинки ролик из той же 3D-модели (tools/render_loop.cjs);
      // адрес ролика в data-src: site.js подставляет его, когда ролик подходит к экрану, без JS остаётся постер
      const media = t.id === 'pro-cl'
        ? `<div class="tier-scene tier-scene--video rv-ph"><video autoplay muted loop playsinline preload="none" poster="${u('/assets/img/blok-pro-cl-loop.webp')}" aria-label="${t.name}, сборка в боксе на ${t.box}"><source data-src="${u('/assets/video/blok-pro-cl.mp4')}" type="video/mp4"></video></div>`
        : `<div class="tier-scene rv-ph" data-glow><img src="${u(`/assets/img/${t.img[0]}.webp`)}" width="${t.img[1]}" height="${t.img[2]}" style="--w:${(t.img[1] / 835).toFixed(3)}" alt="${t.name}, сборка в боксе на ${t.box}" loading="lazy"></div>`;
      return `<article class="tier-detail${t.id === 'pro-cl' ? ' tier-detail--top panel" data-glow="off' : ''}" id="${t.id}">
        ${media}
        <div>
          ${badge(t.tag, t.id === 'pro-cl' ? 'brand' : 'water')}
          <h2>${t.name}</h2>
          <p class="lead">${b.lead}</p>
          <h4 style="margin-bottom:12px">${b.title}</h4>
          <ul class="box-list">${b.list.map((l) => `<li>${l}</li>`).join('')}${b.opt ? `<li class="plus">${b.opt}</li>` : ''}</ul>
          ${b.note ? `<p class="muted" style="margin-top:12px">${b.note}</p>` : ''}
          <div class="btn-row"><a class="btn" href="#zayavka" data-tier="${t.abbr}">Запросить цену ${t.name}</a></div>
        </div>
      </article>`;
    }).join('')}
  </div>
</section>`;

// электроды pH и Redox и блок перистальтических насосов: рисунок вместо фото
const DOSE = `<svg class="dose" viewBox="0 0 330 200" aria-hidden="true">
  <defs>
    <linearGradient id="dose-probe" x1="0" x2="1"><stop offset="0" stop-color="#0C2069"/><stop offset=".45" stop-color="#2F4FB8"/><stop offset="1" stop-color="#102A83"/></linearGradient>
    <linearGradient id="dose-glass" x1="0" x2="1"><stop offset="0" stop-color="#C3D8FF"/><stop offset=".5" stop-color="#F5F9FF"/><stop offset="1" stop-color="#AFC8F7"/></linearGradient>
    <linearGradient id="dose-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1C3DA4"/><stop offset="1" stop-color="#0A1C57"/></linearGradient>
    <radialGradient id="dose-head" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCE7FB"/></radialGradient>
  </defs>
  <ellipse cx="170" cy="186" rx="150" ry="7" fill="#102A83" opacity=".1"/>
  <path d="M41 30C41 4 112 4 136 62" fill="none" stroke="#0C1424" stroke-width="3" stroke-linecap="round"/>
  <path d="M87 30C87 16 116 18 136 78" fill="none" stroke="#0C1424" stroke-width="3" stroke-linecap="round"/>
  <g>
    <rect x="32" y="28" width="18" height="14" rx="4" fill="#0C1424"/>
    <rect x="33" y="40" width="16" height="100" rx="5" fill="url(#dose-probe)"/>
    <rect x="35" y="138" width="12" height="38" rx="6" fill="url(#dose-glass)" stroke="#9DB8F0"/>
    <circle cx="41" cy="168" r="4.5" fill="#fff"/>
    <rect x="21" y="70" width="40" height="22" rx="11" fill="#fff" stroke="#C3D8FF"/>
    <text x="41" y="85.5" text-anchor="middle" font-family="Inter Tight, system-ui, sans-serif" font-size="12" font-weight="600" fill="#102A83">pH</text>
  </g>
  <g>
    <rect x="78" y="28" width="18" height="14" rx="4" fill="#0C1424"/>
    <rect x="79" y="40" width="16" height="100" rx="5" fill="url(#dose-probe)"/>
    <rect x="81" y="138" width="12" height="38" rx="6" fill="url(#dose-glass)" stroke="#9DB8F0"/>
    <rect x="83" y="160" width="8" height="10" rx="2" fill="#F2C94C" opacity=".9"/>
    <rect x="61" y="96" width="52" height="22" rx="11" fill="#fff" stroke="#C3D8FF"/>
    <text x="87" y="111.5" text-anchor="middle" font-family="Inter Tight, system-ui, sans-serif" font-size="12" font-weight="600" fill="#102A83">Redox</text>
  </g>
  <rect x="134" y="42" width="184" height="122" rx="20" fill="url(#dose-body)"/>
  <rect x="134.5" y="42.5" width="183" height="121" rx="19.5" fill="none" stroke="#fff" stroke-opacity=".14"/>
  <path d="M176 164v20M210 164v20M248 164v20M282 164v20" stroke="#8FB5FF" stroke-width="5" stroke-linecap="round" opacity=".85"/>
  <g>
    <circle cx="190" cy="104" r="36" fill="url(#dose-head)"/>
    <path d="M168 138v-18a26 26 0 1 1 44 0v18" fill="none" stroke="#5B8CFA" stroke-width="6" stroke-linecap="round" opacity=".55"/>
    <g class="rotor"><circle cx="190" cy="104" r="27" fill="none"/><circle cx="190" cy="83" r="6" fill="#102A83"/><circle cx="208.2" cy="114.5" r="6" fill="#102A83"/><circle cx="171.8" cy="114.5" r="6" fill="#102A83"/><circle cx="190" cy="104" r="8" fill="#2F64E0"/></g>
  </g>
  <g>
    <circle cx="265" cy="104" r="36" fill="url(#dose-head)"/>
    <path d="M243 138v-18a26 26 0 1 1 44 0v18" fill="none" stroke="#5B8CFA" stroke-width="6" stroke-linecap="round" opacity=".55"/>
    <g class="rotor rotor--b"><circle cx="265" cy="104" r="27" fill="none"/><circle cx="265" cy="83" r="6" fill="#102A83"/><circle cx="283.2" cy="114.5" r="6" fill="#102A83"/><circle cx="246.8" cy="114.5" r="6" fill="#102A83"/><circle cx="265" cy="104" r="8" fill="#2F64E0"/></g>
  </g>
  <circle cx="152" cy="58" r="3.5" fill="#3DDC97"/>
  <circle cx="152" cy="70" r="3.5" fill="#fff" opacity=".35"/>
</svg>`;

const options = `
<section class="section">
  <div class="container">
    <div class="head head--split">
      <div>${label('Опции')}<h2>Что добавить к контроллеру</h2></div>
      <p class="lead">Модуль связи и панель подходят к любой версии. Электроды и насосы дозации нужны для химии в PRO и PRO Cl.</p>
    </div>
    <div class="opts">
      <article class="opt opt--main rv" data-glow>
        <div class="opt-main-text">
          <h3>Модуль связи</h3>
          <p>Бассейн появляется в приложении на телефоне: температура, химия, насосы и кнопки управления. Там же журнал и графики, по ним видно, как вода вела себя ночью. Об аварии приходит уведомление в приложение и на почту. Модуль бывает сотовый, под Wi-Fi или под кабель, цена одна. Сотовый по умолчанию работает в 2G: эта сеть ловит почти везде. 4G по запросу, SIM-карта ваша.</p>
          ${push({ pool: 'Бассейн 2', text: 'Время доливки превышено', time: '12:28' })}
          <p class="opt-fit"><b>Все версии</b><span>Пример экрана</span></p>
        </div>
        <div class="opt-phone">${screens.pool()}</div>
      </article>
      <article class="opt rv">
        <div class="opt-vis"><div class="panel7" aria-hidden="true"><div>
          <div><small>Вода</small><b>28,1°</b><small>нагрев по расписанию</small></div>
          <ul><li>Фильтрация <i class="tg on"></i></li><li>Нагрев <i class="tg on"></i></li><li>Противоток <i class="tg"></i></li></ul>
        </div></div></div>
        <h3>Выносная сенсорная панель 7″</h3>
        <p>Управление на месте с большого экрана, без телефона.</p>
        <p class="opt-fit"><b>Все версии</b><span>Пример экрана</span></p>
      </article>
      <article class="opt rv rv-d1">
        <div class="opt-vis">${DOSE}</div>
        <h3>Электроды и насосы дозации</h3>
        <p>Возьмите у нас или подключите свои.</p>
        <ul class="opt-specs"><li>электроды pH и Redox</li><li>насосы на 220 В</li><li>аналоговое управление</li><li>Modbus</li></ul>
        <p class="opt-fit"><b>PRO · PRO Cl</b></p>
      </article>
    </div>
  </div>
</section>`;

// ---------- подключение: характеристики (переехали с главной), схема и инструкция ----------
// ссылка «Схема подключения и инструкция» под опциями стала кнопками этого блока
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

export default {
  path: '/bloki',
  title: 'Aquaservice: сравнение версий контроллера для бассейна',
  description: 'Четыре версии контроллера Aquaservice для бассейна: чем отличаются, что входит в сборку в боксе и что докупается под объект. Цена по запросу.',
  body: hero + inside + compare + details + options + connect + order + leadForm({ title: 'Запросить цену', lead: 'Напишите, какая версия интересует и что за объект. Пришлём расчёт [[в течение рабочего дня]].' }),
  scripts: `<script type="module" src="${u('/assets/js/scene.js')}?v=__V__"></script>`,
};
