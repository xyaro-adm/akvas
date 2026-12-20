import cfg from './config.mjs';

export const u = (p = '/') => (cfg.base + p).replace(/\/{2,}/g, '/') || '/';
export const abs = (p = '/') => cfg.siteUrl + p;

export const NAV = [
  ['/bloki', 'Блоки'],
  ['/vladelcam', 'Владельцам'],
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
export const tiers = (on) =>
  on.length === 3
    ? '<span class="tiers"><span class="badge badge--water">Во всех блоках</span></span>'
    : `<span class="tiers">${['Basic', 'Plus', 'Max'].map((t) => `<span class="badge${on.includes(t) ? ' badge--water' : ' off'}">${t}</span>`).join('')}</span>`;

// фото: имя → [большая ширина, малая ширина, ширина/высота]
const PH = {
  'blok-max': [1100, 640, 1100 / 1375],
  'dom-zima': [1920, 960, 16 / 9],
  leto: [1600, 800, 16 / 9],
  montazhnik: [1000, 600, 0.8],
  municipal: [1600, 800, 16 / 9],
  nasos: [1000, 600, 0.8],
  perelivnoy: [1600, 800, 16 / 9],
  ruki: [1000, 600, 0.8],
  'shchit-bylo': [1600, 800, 16 / 9],
  'shchit-stalo': [1600, 800, 16 / 9],
  skhema: [2000, 1000, 16 / 9],
  'vladelec-zima': [1100, 640, 0.8],
  voda: [1920, 960, 16 / 9],
  zatoplenie: [1600, 800, 16 / 9],
};
export const img = (name, alt, { sizes = '100vw', cls = '', eager = false } = {}) => {
  const [big, small, r] = PH[name];
  const p = (w) => u(`/assets/img/photo/${name}-${w}.webp`);
  return `<img${cls ? ` class="${cls}"` : ''} src="${p(big)}" srcset="${p(small)} ${small}w, ${p(big)} ${big}w" sizes="${sizes}" width="${big}" height="${Math.round(big / r)}" alt="${alt}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
};

// уведомление на экране телефона (пример)
export const push = ({ text, time = 'сейчас', dot = 'alarm', anim = false, cls = '' }) => `
<div class="push${cls ? ' ' + cls : ''}"${anim ? ' data-anim' : ''} role="img" aria-label="Пример уведомления: ${text.replace(/<[^>]+>/g, '')}">
  <span class="push-ico"><img src="${u('/assets/img/logo-white.svg')}" alt="" width="24" height="23"></span>
  <span class="push-top"><b>Aquaservice</b><span>${time}</span></span>
  <span class="push-text">${dot ? `<i class="dot dot--${dot}"></i>` : ''}${text}</span>
</div>`;

// экраны приложения (нарисованы условно)
export const screens = {
  list: () => `
<div class="phone" aria-hidden="true"><div class="scr">
  <div class="scr-h"><b>Объекты</b><span>12 бассейнов</span></div>
  ${[
    ['Бассейн 1', 'ФОК, переливной', 'ok', '28,1 °C'],
    ['Бассейн 2', 'частный, скиммерный', 'alarm', 'авария'],
    ['Бассейн 3', 'частный, переливной', 'ok', '27,4 °C'],
    ['Бассейн 4', 'школа, переливной', 'ok', '26,9 °C'],
    ['Бассейн 5', 'частный, скиммерный', 'warn', 'нет связи'],
    ['Бассейн 6', 'частный, скиммерный', 'ok', '29,0 °C'],
  ].map(([n, s, d, v]) => `<div class="scr-card scr-obj"><b>${n}</b><span><i class="dot dot--${d}"></i></span><small>${s}</small><small>${v}</small></div>`).join('')}
</div></div>`,
  pool: () => `
<div class="phone" aria-hidden="true"><div class="scr">
  <div class="scr-h"><b>Бассейн 1</b><span><i class="dot"></i> на связи</span></div>
  <div class="scr-card"><small>Вода</small><div class="scr-big">28,1<small> °C</small></div><small>нагрев по расписанию</small></div>
  <div class="scr-2">
    <div class="scr-card"><small>pH</small><b>7,2</b></div>
    <div class="scr-card"><small>Redox</small><b>705<small> мВ</small></b></div>
  </div>
  <div class="scr-card">
    ${[['Фильтрация', 'авто', true], ['Нагрев', 'до 28 °C', true], ['Противоток', 'выключен', false], ['Сауна', 'канал 1', false]]
      .map(([n, s, on]) => `<div class="scr-row"><span>${n}<small>${s}</small></span><i class="tg${on ? ' on' : ''}"></i></div>`).join('')}
  </div>
</div></div>`,
  alarm: () => `
<div class="phone" aria-hidden="true"><div class="scr">
  <div class="scr-h"><b>Бассейн 2</b><span>02:14</span></div>
  <div class="scr-alarm"><b><i class="dot dot--alarm"></i> Вода в техпомещении</b>Сработал поплавок на полу. Дренажный насос включён.</div>
  <div class="scr-card">
    <div class="scr-row"><span>Дренажный насос<small>работает 4 мин</small></span><i class="tg on"></i></div>
    <div class="scr-row"><span>Фильтрация<small>остановлена</small></span><i class="tg"></i></div>
    <div class="scr-row"><span>Нагрев<small>остановлен</small></span><i class="tg"></i></div>
  </div>
  <div class="scr-card"><small>Уведомление ушло</small><p>в приложение и на почту</p></div>
  <div class="scr-btn">Позвонить владельцу</div>
</div></div>`,
};

// ---------- вопросы ----------
export const faq = (items) => `<div class="faq">${items.map(([q, a]) => `<details><summary>${q}</summary><div class="faq-a"><p>${a}</p></div></details>`).join('')}</div>`;

// ---------- форма заявки ----------
const seg = (name, opts, checked = 0) =>
  `<div class="seg">${opts.map((o, i) => `<label><input type="radio" name="${name}" value="${o}"${i === checked ? ' checked' : ''}><span>${o}</span></label>`).join('')}</div>`;
const chips = (name, opts, type = 'checkbox') =>
  `<div class="chips">${opts.map((o) => `<label><input type="${type}" name="${name}" value="${o}"><span>${o}</span></label>`).join('')}</div>`;

// опора под контактами формы: только факты, которые уже есть на сайте
const ico = {
  prog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5"/><path d="M9 2.5v2.5M15 2.5v2.5M9 19v2.5M15 19v2.5M2.5 9H5M2.5 15H5M19 9h2.5M19 15h2.5M9.5 12.2l1.7 1.7 3.4-3.6"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/></svg>',
  tool: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5"/><path d="M14.5 6.5 17 4l3 3-2.5 2.5"/></svg>',
  time: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
};
const trust = (owner) => `<ul class="trust" data-glow>
        <li><i>12</i><b>месяцев</b><span>гарантия на блок</span></li>
        ${owner
          ? `<li><i class="ico">${ico.tool}</i><b>Ставит и настраивает мастер</b><span>Обычно тот подрядчик, который строил или обслуживает ваш бассейн</span></li>
        <li><i class="ico">${ico.time}</i><b>[[Ответим в течение рабочего дня]]</b></li>`
          : `<li><i class="ico">${ico.prog}</i><b>Программа уже в блоке</b><span>На объекте вы задаёте режимы и расписания в меню</span></li>
        <li><i class="ico">${ico.box}</i><b>Собранный блок</b><span>Схема подключения и инструкция</span></li>`}
      </ul>`;

export const leadForm = ({ owner = false, tone = 'tile', lbl = 'Заявка', title, lead } = {}) => {
  title ??= owner ? 'Расскажите про ваш бассейн' : 'Пришлите параметры объекта';
  lead ??= owner
    ? 'Подскажем, какой блок подойдёт и во что он обойдётся.'
    : 'Ответим, какой блок подойдёт, и пришлём расчёт [[в течение рабочего дня]].';
  const pick = `
      <fieldset class="f wide"><legend>Какой блок интересует</legend>${chips('tier', ['Basic', 'Plus', 'Max', 'Пока не знаю'], 'radio')}</fieldset>
      <fieldset class="f wide"><legend>Опции</legend>${chips('opts', ['Модуль связи', 'Панель 7″', 'Электроды и насосы дозации'])}</fieldset>`;
  const fields = owner
    ? `
      <label class="f"><span>Имя</span><input name="name" autocomplete="name" required></label>
      <label class="f"><span>Телефон</span><input name="contact" type="tel" autocomplete="tel" inputmode="tel" required></label>
      <label class="f"><span>Город</span><input name="city" autocomplete="address-level2"></label>
      <label class="f"><span>Объём бассейна, м³ <em>если знаете</em></span><input name="volume" inputmode="decimal"></label>
      <fieldset class="f wide"><legend>Есть подрядчик по бассейну?</legend>${seg('contractor', ['Есть', 'Нет', 'Не знаю'])}</fieldset>
      ${pick}`
    : `
      <label class="f"><span>Имя</span><input name="name" autocomplete="name" required></label>
      <label class="f"><span>Телефон или почта</span><input name="contact" autocomplete="tel" required></label>
      <fieldset class="f wide"><legend>Кто вы</legend>${seg('role', ['Строю бассейны', 'Обслуживаю', 'Свой бассейн'])}</fieldset>
      <label class="f"><span>Объём бассейна, м³</span><input name="volume" inputmode="decimal"></label>
      <fieldset class="f"><legend>Тип</legend>${chips('type', ['Скиммерный', 'Переливной', 'Не знаю'], 'radio')}</fieldset>
      ${pick}`;
  return `
<section class="section section--${tone}" id="zayavka">
  <div class="container form-wrap">
    <div class="form-side">
      ${label(lbl)}
      <h2>${title}</h2>
      <p class="lead">${lead}</p>
      <a class="contact-big" href="tel:${cfg.phoneHref}" data-goal="phone">[[${cfg.phone}]]</a>
      <a class="contact-line" href="mailto:${cfg.email}">[[${cfg.email}]]</a>
      <p class="muted">Удобнее в мессенджере?</p>
      <div class="messengers">${cfg.telegram ? `<a class="btn btn--s btn--ghost" href="${cfg.telegram}" target="_blank" rel="noopener" data-goal="tg">Telegram</a>` : badge('[[Telegram]]', 'line')}${cfg.whatsapp ? `<a class="btn btn--s btn--ghost" href="https://wa.me/${cfg.whatsapp}" target="_blank" rel="noopener" data-goal="wa">WhatsApp</a>` : badge('[[WhatsApp]]', 'line')}${badge('[[Max]]', 'line')}</div>
      ${trust(owner)}
    </div>
    <form class="lead-form" data-endpoint="${cfg.formEndpoint}" data-email="${cfg.email}" data-kind="${owner ? 'owner' : 'pro'}" novalidate>
      ${fields}
      <label class="f wide"><span>Комментарий <em>необязательно</em></span><textarea name="message" rows="3" placeholder="${owner ? 'Например: бассейн на улице, хотим, чтобы вода грелась к выходным' : 'Например: переливной, 120 м³, сдача объекта в мае'}"></textarea></label>
      <label class="consent wide"><input type="checkbox" name="consent" required><span>Согласен на <a href="${u('/soglasie')}">обработку персональных данных</a> по <a href="${u('/politika')}">политике конфиденциальности</a></span></label>
      <button class="btn btn--l wide" type="submit">${owner ? 'Отправить' : 'Получить расчёт'}</button>
      <p class="form-status wide" role="status" aria-live="polite"></p>
    </form>
  </div>
</section>`;
};

// ---------- шапка и подвал ----------
const header = (path, hasForm) => `
${cfg.preview ? '<div class="preview-bar">Черновик сайта. <b>Жёлтым</b> отмечены места, где нужны данные от владельца</div>' : ''}
<header class="header">
  <div class="container header-in">
    <a class="logo" href="${u('/')}" aria-label="Aquaservice, на главную"><img class="logo-c" src="${u('/assets/img/logo.svg')}" alt="" width="43" height="40"><img class="logo-w" src="${u('/assets/img/logo-white.svg')}" alt="" width="43" height="40"><span>Aquaservice<small>блоки управления бассейном</small></span></a>
    <button class="burger" aria-label="Меню" aria-expanded="false" aria-controls="nav"><span></span><span></span></button>
    <nav class="nav" id="nav">
      ${NAV.map(([h, t]) => `<a href="${u(h)}"${path === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
      <a class="phone-link" href="tel:${cfg.phoneHref}">[[${cfg.phone}]]</a>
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
      <p>Блоки управления бассейном. Собственная разработка на российском оборудовании.</p>
    </div>
    <div class="footer-col">
      <h4>Продукт</h4>
      <a href="${u('/bloki')}">Блоки</a><a href="${u('/vladelcam')}">Владельцам</a><a href="${u('/obekty')}">Объекты</a>
    </div>
    <div class="footer-col">
      <h4>Компания</h4>
      <a href="${u('/dokumenty')}">Документы</a><a href="${u('/kontakty')}">Контакты</a>
    </div>
    <div class="footer-contacts">
      <h4>Связаться</h4>
      <a class="contact-big" href="tel:${cfg.phoneHref}">[[${cfg.phone}]]</a>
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
    <p class="fab-title" id="fab-title">Подберём блок под ваш бассейн</p>
    <a class="btn fab-cta" href="${hasForm ? '#zayavka' : u('/kontakty') + '#zayavka'}" data-fab-form>Оставить заявку ${arr(hasForm ? 'down' : 'right')}</a>
    <a class="fab-phone" href="tel:${cfg.phoneHref}" data-goal="phone"><i>${FAB_ICO.phone}</i><span><small>Позвонить</small>[[${cfg.phone}]]</span></a>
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

export function render({ path, title, description, body, ld = [], ogImage = '/assets/img/og.png', form = true, bodyClass = '', scripts = '' }) {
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
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${abs(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F3F6FC">
<link rel="icon" href="${u('/favicon.ico')}" sizes="any">
<link rel="icon" href="${u('/assets/img/logo.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${u('/apple-touch-icon.png')}">
<link rel="preload" href="${u('/assets/fonts/inter-tight-cyrillic-wght-normal.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${u('/assets/fonts/inter-tight-latin-wght-normal.woff2')}" as="font" type="font/woff2" crossorigin>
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
