import cfg from './config.mjs';

export const u = (p = '/') => (cfg.base + p).replace(/\/{2,}/g, '/') || '/';
export const abs = (p = '/') => cfg.siteUrl + p;

const NAV = [
  ['/bloki', 'Блоки'],
  ['/vladelcam', 'Владельцам'],
  ['/obekty', 'Объекты'],
  ['/dokumenty', 'Документы'],
  ['/kontakty', 'Контакты'],
];

// ---------- значки ----------
const I = {
  filter: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 4v5.5M12 14.5V20M4 12h5.5M14.5 12H20"/>',
  heat: '<path d="M12 3c2.2 3 5.5 5.2 5.5 9.5a5.5 5.5 0 0 1-11 0c0-2.2 1-3.6 2.2-4.6 0 2 1 3.4 2.3 3.4 0-3.2-1.2-5.4 1-8.3z"/>',
  drop: '<path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/><path d="M8.5 15h7"/>',
  ph: '<circle cx="12" cy="12" r="9"/><text x="12" y="15.5" text-anchor="middle" font-size="9" font-family="JetBrains Mono, monospace" fill="currentColor" stroke="none">pH</text>',
  rx: '<circle cx="12" cy="12" r="9"/><text x="12" y="15.5" text-anchor="middle" font-size="9" font-family="JetBrains Mono, monospace" fill="currentColor" stroke="none">Rx</text>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>',
  button: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/>',
  flood: '<path d="M3 16c2 0 2-1.8 4.5-1.8S10 16 12 16s2-1.8 4.5-1.8S19 16 21 16M3 20c2 0 2-1.8 4.5-1.8S10 20 12 20s2-1.8 4.5-1.8S19 20 21 20"/><path d="M12 3v8M9 8l3 3 3-3"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.3h-4.3"/><circle cx="12" cy="12" r="2"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  panel: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
};
export const icon = (name, cls = 'ico') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name]}</svg>`;

export const eyebrow = (t) => `<p class="eyebrow">${t}</p>`;

// ---------- иллюстрация блока ----------
const deviceSymbol = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="device" viewBox="0 0 280 190">
  <rect x="2" y="2" width="276" height="186" rx="8" fill="#EEF1F6" stroke="#C3CBD8" stroke-width="2"/>
  <rect x="2" y="2" width="276" height="30" rx="8" fill="#DCE2EC"/>
  <rect x="2" y="158" width="276" height="30" rx="8" fill="#DCE2EC"/>
  ${Array.from({ length: 12 }, (_, i) => `<rect x="${14 + i * 21.5}" y="10" width="14" height="14" rx="2" fill="#C3CBD8"/><rect x="${14 + i * 21.5}" y="166" width="14" height="14" rx="2" fill="#C3CBD8"/>`).join('')}
  <rect x="24" y="50" width="160" height="58" rx="4" fill="#1D2B22"/>
  <rect x="29" y="55" width="150" height="48" rx="2" fill="#A9E06E"/>
  <text x="104" y="75" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="12" font-weight="500" fill="#1F3A12">AQUA SERVICE</text>
  <text class="lcd-blink" x="104" y="94" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" fill="#1F3A12">ВСЁ В НОРМЕ</text>
  <rect x="200" y="50" width="56" height="22" rx="4" fill="#fff" stroke="#C3CBD8"/><text x="228" y="65" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" fill="#5A6485">ESC</text>
  <rect x="200" y="86" width="56" height="22" rx="4" fill="#fff" stroke="#C3CBD8"/><text x="228" y="101" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" fill="#5A6485">OK</text>
  ${['ALT', '◀', '▶', 'SEL'].map((t, i) => `<rect x="${24 + i * 41}" y="120" width="34" height="22" rx="4" fill="#fff" stroke="#C3CBD8"/><text x="${41 + i * 41}" y="135" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" fill="#5A6485">${t}</text>`).join('')}
  <circle cx="214" cy="131" r="4" fill="#3FD0F0" class="led"/><circle cx="232" cy="131" r="4" fill="#3FD0F0" class="led led2"/><circle cx="250" cy="131" r="4" fill="#C3CBD8"/>
</symbol></defs></svg>`;

const LABELS_L = ['Фильтрация', 'Нагрев', 'Долив', 'Химия pH · Rx'];
const LABELS_R = ['Аттракционы', 'Дренаж', 'Модуль связи', 'Смартфон'];
export const heroDevice = () => {
  const ys = [92, 162, 232, 302];
  const line = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} H${(x1 + x2) / 2} V${y2} H${x2}" class="hl"/>`;
  return `${deviceSymbol}
<svg class="hero-device hero-device--wide" viewBox="0 0 800 400" role="img" aria-label="Блок Aquaservice управляет фильтрацией, нагревом, доливом, химией, аттракционами, дренажом и связью">
  ${LABELS_L.map((t, i) => `${line(170, ys[i], 260, 150 + i * 30)}<circle cx="170" cy="${ys[i]}" r="4" class="hd"/><text x="156" y="${ys[i] + 5}" text-anchor="end" class="hlbl">${t.toUpperCase()}</text>`).join('')}
  ${LABELS_R.map((t, i) => `${line(630, ys[i], 540, 150 + i * 30)}<circle cx="630" cy="${ys[i]}" r="4" class="hd"/><text x="644" y="${ys[i] + 5}" class="hlbl">${t.toUpperCase()}</text>`).join('')}
  <use href="#device" x="260" y="105" width="280" height="190"/>
</svg>
<svg class="hero-device hero-device--narrow" viewBox="0 0 280 190" role="img" aria-label="Блок Aquaservice"><use href="#device"/></svg>
<ul class="hero-chips">${[...LABELS_L, ...LABELS_R].map((t) => `<li>${t}</li>`).join('')}</ul>`;
};

// ---------- телефон с приложением (условно) ----------
export const phone = () => `
<figure class="phone-wrap">
  <div class="phone" aria-hidden="true">
    <div class="phone-notch"></div>
    <div class="phone-screen">
      <div class="app-top"><span class="app-title">Бассейн</span><span class="app-online">● онлайн</span></div>
      <div class="app-alert"><b>Авария</b> Сухой ход насоса фильтрации. Насос остановлен</div>
      <div class="app-grid">
        <div><small>Вода</small><b>28,0 °C</b></div>
        <div><small>pH</small><b>7,2</b></div>
        <div><small>Redox</small><b>680 мВ</b></div>
        <div><small>Уровень</small><b>норма</b></div>
      </div>
      ${[['Фильтрация', 'авто', true], ['Подогрев', 'по расписанию', true], ['Аттракционы', 'выключены', false], ['Дренаж', 'готов', true], ['Сауна', 'канал 1', false]]
        .map(([n, s, on]) => `<div class="app-row"><span>${n}<small>${s}</small></span><i class="tg${on ? ' on' : ''}"></i></div>`).join('')}
    </div>
  </div>
  <figcaption>Экран показан условно</figcaption>
</figure>`;

// ---------- форма заявки ----------
export const leadForm = ({ title = 'Запросить цену', lead = 'Расскажите про объект: какой бассейн и что нужно автоматизировать. Ответим и пришлём расчёт.', owner = false } = {}) => `
<section class="section section--dark" id="zayavka">
  <div class="container form-grid">
    <div class="form-intro">
      ${eyebrow('Заявка')}
      <h2>${title}</h2>
      <p class="lead">${lead}</p>
      <ul class="contact-list">
        <li><span>Почта</span><a href="mailto:${cfg.email}">[[${cfg.email}]]</a></li>
        <li><span>Телефон</span><a href="tel:${cfg.phoneHref}">[[${cfg.phone}]]</a></li>
        ${cfg.telegram ? `<li><span>Telegram</span><a href="${cfg.telegram}" target="_blank" rel="noopener" data-goal="tg">Написать</a></li>` : '<li><span>Мессенджеры</span>[[Telegram, WhatsApp]]</li>'}
      </ul>
    </div>
    <form class="lead-form" data-endpoint="${cfg.formEndpoint}" data-email="${cfg.email}" novalidate>
      <label>Имя<input name="name" autocomplete="name" required></label>
      <label>Телефон или почта<input name="contact" autocomplete="tel" required></label>
      <label>Кто вы
        <select name="role">
          ${(owner ? ['Владелец бассейна', 'Строю бассейны', 'Монтирую оборудование', 'Обслуживаю бассейны', 'Другое'] : ['Строю бассейны', 'Монтирую оборудование', 'Обслуживаю бассейны', 'Владелец бассейна', 'Другое']).map((o) => `<option>${o}</option>`).join('')}
        </select>
      </label>
      <label><span>Объём бассейна, м³ <em>необязательно</em></span><input name="volume" inputmode="decimal"></label>
      <label class="wide"><span>Комментарий <em>необязательно</em></span><textarea name="message" rows="3" placeholder="Например: переливной бассейн, нужна химия и управление с телефона"></textarea></label>
      <label class="check wide"><input type="checkbox" name="consent" required> <span>Согласен на <a href="${u('/soglasie')}">обработку персональных данных</a> по <a href="${u('/politika')}">политике конфиденциальности</a></span></label>
      <button class="btn btn--accent wide" type="submit">Отправить заявку</button>
      <p class="form-status wide" role="status" aria-live="polite"></p>
    </form>
  </div>
</section>`;

// ---------- шапка и подвал ----------
const header = (path, hasForm) => `
${cfg.preview ? '<div class="preview-bar">Черновик сайта. Жёлтым подсвечены заглушки</div>' : ''}
<header class="header">
  <div class="container header-in">
    <a class="logo" href="${u('/')}" aria-label="Aquaservice, на главную"><img src="${u('/assets/img/logo.svg')}" alt="" width="46" height="43"><span>Aquaservice<small>блоки управления бассейном</small></span></a>
    <button class="burger" aria-label="Меню" aria-expanded="false" aria-controls="nav"><span></span><span></span></button>
    <nav class="nav" id="nav">
      ${NAV.map(([h, t]) => `<a href="${u(h)}"${path === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
      <a class="btn btn--small" href="${hasForm ? '#zayavka' : u('/kontakty#zayavka')}">Запросить цену</a>
    </nav>
  </div>
</header>`;

const footer = () => `
<footer class="footer">
  <div class="container footer-in">
    <div class="footer-brand">
      <img src="${u('/assets/img/logo-white.svg')}" alt="Aquaservice" width="64" height="60">
      <p>Блоки управления бассейном. Сделали для своих объектов, теперь продаём строителям и монтажникам.</p>
    </div>
    <nav class="footer-nav">
      ${NAV.map(([h, t]) => `<a href="${u(h)}">${t}</a>`).join('')}
    </nav>
    <div class="footer-contacts">
      <a href="tel:${cfg.phoneHref}">[[${cfg.phone}]]</a>
      <a href="mailto:${cfg.email}">[[${cfg.email}]]</a>
      <span>[[${cfg.address}]]</span>
    </div>
  </div>
  <div class="container footer-legal">
    <span>[[${cfg.legal.name}, ИНН ${cfg.legal.inn}, ОГРН ${cfg.legal.ogrn}]]</span>
    <span><a href="${u('/politika')}">Политика конфиденциальности</a> · <a href="${u('/soglasie')}">Согласие на обработку данных</a></span>
    <span>© ${new Date().getFullYear()} ${cfg.company}</span>
  </div>
</footer>`;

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

export function render({ path, title, description, body, ld = [], ogImage = '/assets/img/og.png', form = true }) {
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
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${abs(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#102A83">
<link rel="icon" href="${u('/favicon.ico')}" sizes="any">
<link rel="icon" href="${u('/assets/img/logo.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${u('/apple-touch-icon.png')}">
<link rel="preload" href="${u('/assets/fonts/oswald-cyrillic-600-normal.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${u('/assets/fonts/inter-cyrillic-400-normal.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${u('/assets/css/site.css')}?v=__V__">
<script type="application/ld+json">${JSON.stringify([orgLd, ...ld])}</script>
</head>
<body${cfg.preview ? ' class="is-preview"' : ''}>
${header(path, form)}
<main>
${body}
</main>
${footer()}
<dialog class="video-dialog" aria-label="Ролик">
  <button class="video-close" aria-label="Закрыть">×</button>
  <video controls playsinline preload="none" poster="${u('/assets/img/video-poster.webp')}"><source src="${u('/assets/video/aquaservice-promo.mp4')}" type="video/mp4"></video>
</dialog>
<script src="${u('/assets/js/site.js')}?v=__V__" defer></script>
${metrika()}
</body>
</html>`;
  return todos(html);
}
