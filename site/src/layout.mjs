import cfg from './config.mjs';
import { TIERS, BUY } from './data.mjs';
import { PH_TRACE } from './ph-trace.mjs';

export const u = (p = '/') => (cfg.base + p).replace(/\/{2,}/g, '/') || '/';
export const abs = (p = '/') => cfg.siteUrl + p;

export const NAV = [
  ['/bloki', 'Версии'],
  ['/obekty', 'Объекты'],
  ['/dokumenty', 'Документы'],
  ['/kontakty', 'Контакты'],
];

// ---------- мелочи ----------
const ARR = {
  right: '<path d="M3 8h10M9 4l4 4-4 4"/>',
  down: '<path d="M8 3v10M4 9l4 4 4-4"/>',
  ext: '<path d="M6 3h7v7M13 3L4 12"/>',
  doc: '<path d="M8 2v9M4.5 7.5L8 11l3.5-3.5M3 14h10"/>',
};
export const arr = (dir = 'right') =>
  `<svg class="arr arr--${dir}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ARR[dir]}</svg>`;

export const label = (t) => `<p class="label">${t}</p>`;
export const badge = (t, mod = '') => `<span class="badge${mod ? ' badge--' + mod : ''}">${t}</span>`;
// бейджи версий: «Во всех версиях» только если есть каждая; значение вида [[PRO?]] — жёлтая заглушка
export const tiers = (on) =>
  TIERS.every((t) => on.includes(t.abbr))
    ? '<span class="tiers"><span class="badge badge--water">Во всех версиях</span></span>'
    : `<span class="tiers">${TIERS.map(({ abbr }) =>
        on.includes(abbr) ? badge(abbr, 'water') : on.includes(`[[${abbr}?]]`) ? badge(`[[${abbr}?]]`, 'line') : `<span class="badge off">${abbr}</span>`).join('')}</span>`;

// фото: имя → [большая ширина, малая ширина, ширина/высота]
const PH = {
  montazhnik: [1000, 600, 0.8],
  municipal: [1600, 800, 16 / 9],
  ruki: [1000, 600, 0.8],
  'shchit-bylo': [1600, 800, 16 / 9],
  'shchit-stalo': [1600, 800, 16 / 9],
  skhema: [2000, 1000, 16 / 9],
  'skhema-m': [1200, 600, 6 / 5],
  'vladelec-zima': [1100, 640, 0.8],
  // настоящие фото с объектов (23.12)
  'otdyh-01': [1280, 800, 16 / 9],
  'otdyh-01-k': [1280, 640, 3 / 2],
  'otdyh-02': [2560, 1280, 21 / 9],
  'otdyh-02-m': [1200, 600, 4 / 3],
  'sport-01': [1600, 800, 3 / 2],
  'sport-02': [1280, 640, 3 / 2],
  'obj-sport-vyshka': [1280, 640, 3 / 2],
  'obj-rekonstrukciya': [1280, 640, 3 / 2],
  'shchit-front': [1200, 600, 0.8],
  'shchit-ugol': [768, 480, 0.8],
  'tehpom-shchit': [576, 400, 0.8],
  'tehpom-nasosy': [576, 400, 0.8],
  'montazh-plenka': [1080, 640, 3 / 2],
  'tehpom-filtry': [900, 600, 3 / 2],
  'tehpom-nasosy2': [900, 600, 3 / 2],
};
export const img = (name, alt, { sizes = '100vw', cls = '', eager = false } = {}) => {
  const [big, small, r] = PH[name];
  const p = (w) => u(`/assets/img/photo/${name}-${w}.webp`);
  return `<img${cls ? ` class="${cls}"` : ''} src="${p(big)}" srcset="${p(small)} ${small}w, ${p(big)} ${big}w" sizes="${sizes}" width="${big}" height="${Math.round(big / r)}" alt="${alt}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
};

// фото с отдельным кадром для телефона (полоса 21:9 на /obekty → 4:3 на телефоне)
export const picture = (name, mName, alt, { mq = '(max-width: 767px)', ...opts } = {}) => {
  const [mb, ms, mr] = PH[mName];
  const p = (w) => u(`/assets/img/photo/${mName}-${w}.webp`);
  return `<picture><source media="${mq}" srcset="${p(ms)} ${ms}w, ${p(mb)} ${mb}w" sizes="100vw" width="${mb}" height="${Math.round(mb / mr)}">${img(name, alt, opts)}</picture>`;
};

// уведомление на экране телефона (пример). В шапке имя бассейна, как у клиента в приложении, иконка нейтральная.
// tag — метка над уведомлением, например «Пример экрана»
const POOL_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 15c1.5 0 1.5-1.5 3-1.5s1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5M3 19c1.5 0 1.5-1.5 3-1.5s1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5M8 12V5.5a1.5 1.5 0 0 1 3 0M16 12V5.5a1.5 1.5 0 0 0-3 0M8 8h5"/></svg>';
export const push = ({ text, pool = 'Бассейн 1', time = 'сейчас', dot = 'alarm', anim = false, cls = '', tag = '' }) => `
<div class="push${cls ? ' ' + cls : ''}"${anim ? ' data-anim' : ''} role="img" aria-label="Пример уведомления. ${pool}: ${text.replace(/<[^>]+>/g, '')}">
  ${tag ? `<span class="push-tag badge">${tag}</span>` : ''}<span class="push-ico">${POOL_ICO}</span>
  <span class="push-top"><b>${pool}</b><span>${time}</span></span>
  <span class="push-text">${dot ? `<i class="dot dot--${dot}"></i>` : ''}${text}</span>
</div>`;

// карточка «Текущие данные» на первом экране (вместо уведомления-сводки: такого приложение не присылает)
export const nowCard = ({ anim = false } = {}) => `
<div class="now"${anim ? ' data-anim' : ''} role="img" aria-label="Пример экрана приложения. Бассейн 1 на связи. Вода 28,1 °C, нагрев по расписанию. pH 7,20, Redox 640 мВ. Фильтрация: запущена, авто">
  <span class="push-tag badge">Пример экрана</span>
  <span class="now-h"><b>Бассейн 1</b><span><i class="dot"></i>на связи</span></span>
  <span class="now-ro">
    <span class="now-w"><small>Вода</small><b>28,1<small> °C</small></b><small>нагрев по расписанию</small></span>
    <span><small>pH</small><b>7,20</b></span>
    <span><small>Redox</small><b>640<small> мВ</small></b></span>
  </span>
  <span class="now-st"><i class="dot"></i>Фильтрация: запущена, авто</span>
</div>`;

// ---------- экраны приложения: нарисованы в нашем стиле ----------
// Разделы, названия параметров и тексты аварий как в приложении; значения в пределах настоящих уставок.
// Имена объектов условные. Линия pH — оцифровка скриншота с объекта (ph-trace.mjs).
// data-count — показание досчитывается от близкого значения, data-draw — линия и шкала встают на место (site.js)
const phone = (inner, cls = '') => `<div class="phone${cls ? ' ' + cls : ''}" aria-hidden="true"><div class="scr">${inner}</div></div>`;
const val = (v, from) => `<b class="scr-n" data-count="${v}" data-from="${from}">${v}</b>`;

// график pH: ось 7,1–7,3, время 01:00–13:00, пунктир — уставка 7,2
const phChart = () => {
  const W = 160, T = 8, B = 150, x = (m) => +((m - 60) * W / 720).toFixed(1), y = (v) => +(B - ((v - 7.1) * (B - T)) / 0.2).toFixed(1);
  const d = PH_TRACE.map(([m, v], i) => `${i ? 'L' : 'M'}${x(m)} ${y(v)}`).join('');
  const x0 = x(PH_TRACE[0][0]), x1 = x(PH_TRACE[PH_TRACE.length - 1][0]);
  return `<svg class="scr-chart" viewBox="0 0 184 170" width="184" height="170">
    <path class="ph-grid" d="M0 ${T}H${W}M0 ${B}H${W}${[120, 360, 600].map((m) => `M${x(m)} ${T}V${B}`).join('')}"/>
    <path class="ph-area" d="${d}L${x1} ${B}L${x0} ${B}Z"/>
    <path class="ph-set" d="M0 ${y(7.2)}H${W}"/>
    <path class="ph-line" d="${d}" pathLength="1"/>
    ${[['7,3', 7.3], ['7,2', 7.2], ['7,1', 7.1]].map(([t, v]) => `<text x="${W + 5}" y="${y(v) + 3}">${t}</text>`).join('')}
    ${[['02:00', 120], ['06:00', 360], ['10:00', 600]].map(([t, m]) => `<text x="${x(m)}" y="166" text-anchor="middle">${t}</text>`).join('')}
  </svg>`;
};

export const screens = {
  // все объекты списком, без числа в шапке
  list: () => phone(`
  <div class="scr-h"><b>Объекты</b></div>
  ${[
    ['Бассейн 1', 'ФОК, переливной', 'ok', '28,1 °C'],
    ['Бассейн 2', 'частный, скиммерный', 'alarm', 'авария'],
    ['Бассейн 3', 'частный, переливной', 'ok', '27,4 °C'],
    ['Бассейн 4', 'школа, переливной', 'ok', '26,9 °C'],
    ['Бассейн 5', 'частный, скиммерный', 'warn', 'не на связи'],
  ].map(([n, s, d, v]) => `<div class="scr-card scr-obj scr-obj--${d}"><b>${n}</b><span>${v}<i class="dot dot--${d}"></i></span><small>${s}</small></div>`).join('')}`),

  // текущие данные: ток насоса шкалой (допуск 2,4–3,1 А на шкале 0–4 А), нагрев, дозация, переключатели
  pool: () => phone(`
  <div class="scr-h"><b>Бассейн 1</b><span>текущие данные</span></div>
  <p class="scr-note">Данные получены 12:46</p>
  <div class="scr-card">
    <div class="scr-row"><b>Фильтрация</b><span class="scr-st">Запущена · Авто</span></div>
    <div class="scr-val">${val('2,6', '2,1')}<small>А, ток насоса</small></div>
    <div class="gauge" data-draw style="--lo:60%;--hi:77.5%;--at:65%"><span class="gauge-z"></span><span class="gauge-m"><i></i></span></div>
    <div class="scr-row scr-mm"><small>Мин. 2,4 А · Макс. 3,1 А</small><small>Авария насоса: нет</small></div>
  </div>
  <div class="scr-2">
    <div class="scr-card"><small>pH</small>${val('7,20', '7,12')}<small>уставка 7,2</small></div>
    <div class="scr-card"><small>Redox</small><b class="scr-n"><span data-count="640" data-from="600">640</span><small> мВ</small></b><small>уставка 620–645</small></div>
  </div>
  <div class="scr-card">
    <div class="scr-row"><span>Нагрев<small>по расписанию · уставка 28,0 °C</small></span><b class="scr-t">28,1 °C</b></div>
  </div>
  <div class="scr-card">
    ${[['Противоток', 'выключен'], ['Сауна', 'канал 1']].map(([n, s]) => `<div class="scr-row"><span>${n}<small>${s}</small></span><i class="tg"></i></div>`).join('')}
  </div>`),

  // график pH с объекта; название объекта не показываем
  ph: () => phone(`
  <div class="scr-h"><b>Графики</b></div>
  <div class="scr-seg"><span class="on">pH</span><span>Redox</span><span>t °C</span></div>
  <div class="scr-card scr-ph" data-draw>
    <div class="scr-row"><small>pH сейчас</small><span class="scr-st">в норме</span></div>
    <div class="scr-val">${val('7,20', '7,12')}<small>уставка 7,2</small></div>
    ${phChart()}
    <div class="scr-row scr-mm"><small>мин 7,17</small><small>макс 7,21</small></div>
  </div>`),

  // аварии одним списком, как в приложении: текст, объект, дата и время, новые сверху.
  // Активные жирным, прошлые обычным шрифтом, разделов и статусов в приложении нет.
  // Тексты только настоящие: «Время доливки превышено» и «Прибор не на связи».
  // Аварию затопления и «Канистра pH пустая» добавим после ответа отца (вопросы О3, О4)
  alarms: () => phone(`
  <div class="scr-h"><b>Аварии</b><span>все объекты</span></div>
  <div class="scr-card scr-hist">${[
    ['Время доливки превышено', 'Бассейн 2', '22.12, 12:28', 1],
    ['Прибор не на связи', 'Бассейн 5', '20.12, 10:27', 1],
    ['Прибор не на связи', 'Бассейн 3', '14.12, 03:12'],
    ['Время доливки превышено', 'Бассейн 1', '09.12, 18:05'],
    ['Прибор не на связи', 'Бассейн 4', '02.12, 22:40'],
  ].map(([t, o, w, on]) => `<div class="scr-hi${on ? ' scr-hi--on' : ''}"><b>${t}</b><span>${o}</span><small>${w}</small></div>`).join('')}</div>
  <p class="scr-note scr-note--end">Об аварии приходит уведомление в приложение и на почту</p>`),
};

// ---------- как купить: три карточки-ссылки в заявку, кнопка отмечает способ в поле «Что нужно» ----------
// items: [заголовок = вариант в поле формы, текст, кнопка]; на главной свои тексты и блок со своим заголовком
export const buyRow = (items = BUY, { lbl = 'Как купить', cls = '' } = {}) => `<div class="buy${cls ? ' ' + cls : ''}">
      ${lbl ? label(lbl) : ''}
      <div class="docs">${items.map(([h, p, b]) => `<a class="doc" href="#zayavka" data-buy="${h}"><h3>${h}</h3><p>${p}</p><span class="link-arrow link-arrow--brand"><span class="buy-cta">${b}</span> ${arr()}</span></a>`).join('')}</div>
    </div>`;

// ---------- вопросы: открыт один за раз (site.js) ----------
export const faq = (items) => `<div class="faq">${items.map(([q, a]) => `<details><summary>${q}</summary><div class="faq-a"><p>${a}</p></div></details>`).join('')}</div>`;

// ---------- форма заявки ----------
const chips = (name, opts, type = 'checkbox') =>
  `<div class="chips">${opts.map((o) => `<label><input type="${type}" name="${name}" value="${o}"><span>${o}</span></label>`).join('')}</div>`;

// опора под контактами формы: только факты, которые уже есть на сайте
const ico = {
  prog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5"/><path d="M9 2.5v2.5M15 2.5v2.5M9 19v2.5M15 19v2.5M2.5 9H5M2.5 15H5M19 9h2.5M19 15h2.5M9.5 12.2l1.7 1.7 3.4-3.6"/></svg>',
  tool: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5"/><path d="M14.5 6.5 17 4l3 3-2.5 2.5"/></svg>',
};
const trust = (phone = true) => `<ul class="trust${phone ? '' : ' trust--desk'}" data-glow>
        <li><i>12</i><b>месяцев</b><span>гарантия на контроллер</span></li>
        <li><i class="ico">${ico.prog}</i><b>Программа уже в контроллере</b><span>На объекте вы задаёте режимы и расписания в меню</span></li>
        <li><i class="ico">${ico.tool}</i><b>Скидки и полная техподдержка</b><span>Научим подключать, на вопросы по объектам отвечаем сами</span></li>
      </ul>`;

export const leadForm = ({ tone = 'tile', trustPhone = true, lbl = 'Заявка', title = 'Посчитаем ваш объект', lead = 'Напишите, что за бассейн и нужна ли сборка или монтаж. Подберём версию и опции, пришлём расчёт и условия [[в течение рабочего дня]].' } = {}) => `
<section class="section section--${tone}" id="zayavka">
  <div class="container form-wrap">
    <div class="form-side">
      ${label(lbl)}
      <h2>${title}</h2>
      <p class="lead">${lead}</p>
      <a class="contact-big" href="tel:${cfg.phoneHref}" data-goal="phone">${cfg.phone}</a>
      <a class="contact-line" href="mailto:${cfg.email}">[[${cfg.email}]]</a>
      <p class="muted">Удобнее в мессенджере?</p>
      <div class="messengers">${cfg.telegram ? `<a class="btn btn--s btn--ghost" href="${cfg.telegram}" target="_blank" rel="noopener" data-goal="tg">Telegram</a>` : badge('[[Telegram]]', 'line')}${cfg.whatsapp ? `<a class="btn btn--s btn--ghost" href="https://wa.me/${cfg.whatsapp}" target="_blank" rel="noopener" data-goal="wa">WhatsApp</a>` : badge('[[WhatsApp]]', 'line')}${badge('[[Max]]', 'line')}</div>
      ${trust(trustPhone)}
    </div>
    <form class="lead-form" data-endpoint="${cfg.formEndpoint}" data-email="${cfg.email}" novalidate>
      <label class="f"><span>Имя</span><input name="name" autocomplete="name" required></label>
      <label class="f"><span>Телефон или почта</span><input name="contact" autocomplete="tel" required></label>
      <label class="f f--pair"><span>Организация</span><input name="org" autocomplete="organization"></label>
      <label class="f f--pair"><span>Город объекта</span><input name="city" autocomplete="address-level2"></label>
      <fieldset class="f wide"><legend>Что нужно</legend>${chips('buy', [...BUY.map(([h]) => h), 'Пока не знаю'], 'radio')}</fieldset>
      <fieldset class="f wide"><legend>Какая версия интересует</legend>${chips('tier', [...TIERS.map((t) => t.abbr), 'Пока не знаю'], 'radio')}</fieldset>
      <fieldset class="f wide"><legend>Опции</legend>${chips('opts', ['Модуль связи', 'Панель 7″', 'Электроды и насосы дозации'])}</fieldset>
      <label class="f wide"><span>Об объекте <em>необязательно</em></span><textarea name="message" rows="3" placeholder="Например: переливной, 120 м³, какие насосы стоят, сдача в мае"></textarea></label>
      <label class="consent wide"><input type="checkbox" name="consent" required><span>Согласен на <a href="${u('/soglasie')}">обработку персональных данных</a> по <a href="${u('/politika')}">политике конфиденциальности</a></span></label>
      <button class="btn btn--l wide" type="submit">Получить расчёт</button>
      <p class="form-status wide" role="status" aria-live="polite"></p>
    </form>
  </div>
</section>`;

// ---------- шапка и подвал ----------
const header = (path, hasForm) => `
${cfg.preview ? '<div class="preview-bar">Черновик сайта. <b>Жёлтым</b> отмечены места, где нужны данные от владельца</div>' : ''}
<header class="header">
  <div class="container header-in">
    <a class="logo" href="${u('/')}" aria-label="Aquaservice, на главную"><img class="logo-c" src="${u('/assets/img/logo.svg')}" alt="" width="43" height="40"><img class="logo-w" src="${u('/assets/img/logo-white.svg')}" alt="" width="43" height="40"><span>Aquaservice<small>контроллер для бассейна</small></span></a>
    <button class="burger" aria-label="Меню" aria-expanded="false" aria-controls="nav"><span></span><span></span></button>
    <nav class="nav" id="nav">
      ${NAV.map(([h, t]) => `<a href="${u(h)}"${path === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
      <a class="phone-link" href="tel:${cfg.phoneHref}">${cfg.phone}</a>
      <a class="btn btn--s" href="${hasForm ? '#zayavka' : u('/kontakty') + '#zayavka'}">Запросить цену</a>
    </nav>
  </div>
</header>`;

const footer = (hasForm) => `
<footer class="footer">
 <div class="container">
 <div class="panel footer-panel" data-glow="off">
  <div class="footer-in">
    <div class="footer-brand">
      <img src="${u('/assets/img/logo-white.svg')}" alt="Aquaservice" width="77" height="72">
      <p>Контроллер для бассейна со своей программой. Отгружаем из Липецка в любой регион.</p>
    </div>
    <div class="footer-col">
      <h4>Продукт</h4>
      <a href="${u('/bloki')}">Версии</a><a href="${u('/obekty')}">Объекты</a>
    </div>
    <div class="footer-col">
      <h4>Компания</h4>
      <a href="${u('/dokumenty')}">Документы</a><a href="${u('/kontakty')}">Контакты</a>
    </div>
    <div class="footer-contacts">
      <h4>Связаться</h4>
      <a class="contact-big" href="tel:${cfg.phoneHref}">${cfg.phone}</a>
      <a href="mailto:${cfg.email}">[[${cfg.email}]]</a>
      <span class="muted">[[${cfg.address}]]</span><br>
      <a class="btn" href="${hasForm ? '#zayavka' : u('/kontakty') + '#zayavka'}">Запросить цену</a>
    </div>
  </div>
  <div class="footer-legal">
    <span>[[${cfg.legal.name}, ИНН ${cfg.legal.inn}, ОГРН ${cfg.legal.ogrn}]]</span>
    <a href="${u('/politika')}">Политика конфиденциальности</a>
    <a href="${u('/soglasie')}">Согласие на обработку данных</a>
    <span>© ${new Date().getFullYear()} ${cfg.company}</span>
  </div>
 </div>
 </div>
</footer>`;

// ---------- круглая кнопка связи в углу: заявка, звонок, мессенджеры ----------
// Где на странице есть форма, «Оставить заявку» прокручивает к ней, иначе ведёт на форму в контактах.
const FAB_ICO = {
  chat: '<svg class="fab-i fab-i--chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.75c4.83 0 8.5 3.36 8.5 7.6s-3.67 7.6-8.5 7.6c-1 0-1.97-.14-2.86-.42L4.5 20.25l1.2-3.75C4.3 15.13 3.5 13.32 3.5 11.35c0-4.24 3.67-7.6 8.5-7.6z"/></svg>',
  close: '<svg class="fab-i fab-i--close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.2 3.5h2.6l1.6 4.2-2.1 1.4a11.5 11.5 0 0 0 6.6 6.6l1.4-2.1 4.2 1.6v2.6a2 2 0 0 1-2.2 2A16.6 16.6 0 0 1 4.2 5.7a2 2 0 0 1 2-2.2z"/></svg>',
  // мессенджеры: бумажный самолётик, трубка в облачке, облачко с точками
  Telegram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 4.3 3.4 11c-.8.3-.8 1.4 0 1.7l4.2 1.4 1.7 5.1c.2.6 1 .8 1.5.3l2.4-2.4 4.3 3.1c.6.4 1.4.1 1.5-.6l2.8-13.4c.2-.8-.6-1.4-1.2-1.1z"/><path d="m7.6 14.1 9.6-6.3-6.9 7.4"/></svg>',
  WhatsApp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5a8.5 8.5 0 0 0-7.4 12.7L3.5 20.5l4.4-1.1A8.5 8.5 0 1 0 12 3.5z"/><path d="M9.3 8.2c.3-.3.7-.3.9 0l.8 1.5c.1.3.1.5-.1.7l-.6.6c.5 1.2 1.5 2.1 2.7 2.7l.6-.6c.2-.2.5-.2.7-.1l1.5.8c.3.2.3.6 0 .9-.6.6-1.5.9-2.4.6a7.4 7.4 0 0 1-4.4-4.4c-.3-.9 0-1.8.6-2.4z"/></svg>',
  Max: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 4.5h13a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-7.2l-4.8 3.4v-3.4h-1a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01" stroke-width="2.2"/></svg>',
};
const fab = (hasForm) => {
  const chip = (name, href) => (href ? `<a class="fab-chip" href="${href}" target="_blank" rel="noopener" data-goal="${name === 'Telegram' ? 'tg' : 'wa'}" aria-label="Написать в ${name}">${FAB_ICO[name]}${name}</a>` : `<span class="fab-chip">${FAB_ICO[name]}[[${name}]]</span>`);
  return `
<div class="fab" data-fab>
  <button class="fab-btn" type="button" aria-label="Связаться: заявка, телефон, мессенджеры" aria-expanded="false" aria-controls="fab-panel">${FAB_ICO.chat}${FAB_ICO.close}</button>
  <div class="fab-panel" id="fab-panel" role="dialog" aria-labelledby="fab-title" aria-hidden="true">
    <p class="fab-title" id="fab-title">Подберём версию под ваш объект</p>
    <a class="btn fab-cta" href="${hasForm ? '#zayavka' : u('/kontakty') + '#zayavka'}" data-fab-form>Оставить заявку ${arr(hasForm ? 'down' : 'right')}</a>
    <a class="fab-phone" href="tel:${cfg.phoneHref}" data-goal="phone"><i>${FAB_ICO.phone}</i><span><small>Позвонить</small>${cfg.phone}</span></a>
    <p class="fab-sub">Или напишите в мессенджер</p>
    <div class="fab-chips">${chip('Telegram', cfg.telegram)}${chip('WhatsApp', cfg.whatsapp ? `https://wa.me/${cfg.whatsapp}` : '')}${chip('Max', '')}</div>
  </div>
</div>`;
};

const metrika = () => cfg.metrikaId ? `
<script>(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");window.METRIKA_ID=${cfg.metrikaId};ym(${cfg.metrikaId},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true});</script>` : '';

const orgLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: cfg.company,
  alternateName: 'Aquaservice',
  url: cfg.siteUrl,
  logo: cfg.siteUrl + '/assets/img/logo.svg',
};

// [[текст]] → заглушка
const todos = (html) =>
  html.replace(/\[\[([\s\S]+?)\]\]/g, (_, t) => (cfg.preview ? `<span class="todo" title="Заглушка: заменить перед запуском">${t}</span>` : t));

// неразрывный пробел после коротких слов в тексте (не в тегах, скриптах и стилях)
const SHORT = /(^|[\s(«>])((?:[А-Яа-яЁё]{1,2}|без|для|над|под|при|про|или|что|как|это|все|наш|ваш|его|еды)) (?=[^\s<])/g;
const nbsp = (html) =>
  html.replace(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)|([^<]+)/g, (m, tag, text) =>
    tag ? tag : text.replace(SHORT, '$1$2\u00a0').replace(SHORT, '$1$2\u00a0').replace(/ (—|–) /g, '\u00a0$1 ').replace(/(\d) (?=(м³|°C|кВт|В|мВ|мес|модул|канал|м\b|₽))/g, '$1\u00a0'));

export function render({ path, title, description, ogTitle = title, ogDescription = description, body, ld = [], ogImage = '/assets/img/og.jpg', form = true, bodyClass = '', scripts = '' }) {
  const canonical = abs(path === '/' ? '/' : path);
  const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
${cfg.preview ? '<meta name="robots" content="noindex, nofollow">' : ''}
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Aquaservice">
<meta property="og:locale" content="ru_RU">
<meta property="og:title" content="${ogTitle}">
<meta property="og:description" content="${ogDescription}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${abs(ogImage)}?v=__V__">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Контроллер Aquaservice для бассейна">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F3F6FC">
<link rel="icon" href="${u('/favicon.ico')}" sizes="any">
<link rel="icon" href="${u('/assets/img/logo.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${u('/apple-touch-icon.png')}">
<link rel="preload" href="${u('/assets/fonts/inter-tight-cyrillic-wght-normal.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${u('/assets/fonts/inter-tight-latin-wght-normal.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${u('/assets/fonts/inter-tight-l-wght-normal.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${u('/assets/css/site.css')}?v=__V__">
<script>document.documentElement.classList.add('js')</script>
<script type="application/ld+json">${JSON.stringify([orgLd, ...ld])}</script>
</head>
<body class="${[cfg.preview ? 'is-preview' : '', bodyClass].filter(Boolean).join(' ')}">
<div class="bg-fx" aria-hidden="true"><i><b></b></i></div>
${header(path, form)}
<main>
${body}
</main>
${footer(form)}
${fab(form)}
<script src="${u('/assets/js/site.js')}?v=__V__" defer></script>
${scripts}
${metrika()}
</body>
</html>`;
  return nbsp(todos(html));
}
