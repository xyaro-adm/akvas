import { u, icon, eyebrow, heroDevice, phone, leadForm } from '../layout.mjs';
import { blocks, features, specs, steps, faqPro } from '../data.mjs';

export const faqHtml = (items) => `<div class="faq">${items
  .map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`)
  .join('')}</div>`;

export const lineup = () => `<div class="lineup">${blocks
  .map(
    (b) => `<article class="tier tier--${b.id}">
  <header><h3>${b.name}</h3><p>${b.short}</p></header>
  <ul class="ticks">${b.includes.map((t) => `<li>${icon('check', 'tick')}${t}</li>`).join('')}</ul>
  <p class="tier-meta">${b.box} · ОВЕН ${b.controller}</p>
  <footer><span class="price">Цена по запросу</span><a class="btn btn--small" href="#zayavka" data-tier="${b.name}">Запросить цену</a></footer>
</article>`
  )
  .join('')}</div>`;

export default {
  path: '/',
  title: 'Aquaservice — блок управления бассейном: фильтрация, нагрев, химия в одном устройстве',
  description:
    'Блоки управления бассейном Basic, Plus и Max на контроллере ОВЕН. Фильтрация, нагрев, долив, дозация pH и Redox, аттракционы, защита от затопления и управление со смартфона. Для строителей и монтажников бассейнов.',
  ld: [
    ...blocks.map((b) => ({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: `Блок управления бассейном Aquaservice ${b.name}`,
      description: b.short,
      brand: { '@type': 'Brand', name: 'Aquaservice' },
    })),
  ],
  body: `
<section class="hero section--dark">
  <div class="container hero-in">
    <div class="hero-text">
      ${eyebrow('Блок управления бассейном')}
      <h1>Весь бассейн <mark>в одном устройстве</mark></h1>
      <p class="lead">Aquaservice управляет фильтрацией, нагревом, доливом, химией и аттракционами из одного бокса в щите. Мы 20 лет строим бассейны, сделали этот блок для своих объектов и около десяти лет проверяли его в работе.</p>
      <div class="actions">
        <a class="btn btn--accent" href="#zayavka">Запросить цену</a>
        <button class="btn btn--ghost" data-video>${icon('play', 'ico ico--play')} Смотреть ролик · 1:22</button>
      </div>
    </div>
    <div class="hero-visual">${heroDevice()}</div>
  </div>
  <div class="container">
    <dl class="facts">
      <div><dt>20 лет</dt><dd>строим и обслуживаем бассейны</dd></div>
      <div><dt>до 500 м³</dt><dd>частные и муниципальные бассейны</dd></div>
      <div><dt>ОВЕН</dt><dd>российское железо, наша программа</dd></div>
      <div><dt>24/7</dt><dd>контроль со смартфона</dd></div>
    </dl>
  </div>
</section>

<section class="section">
  <div class="container split">
    <div>
      ${eyebrow('01 / Один блок')}
      <h2>Один блок <mark>вместо четырёх</mark></h2>
      <p>В техпомещении бассейна обычно стоит несколько блоков: управление фильтрацией и нагревом, станция дозации химии, блок переливной ёмкости и управление аттракционами. У каждого свой производитель, своя настройка и свой сервис.</p>
      <p>Aquaservice собирает всё это в одном боксе на DIN-рейке. В щите меньше коробок и проводов, на объекте настраивается одна программа, а по любому вопросу вы звоните нам.</p>
    </div>
    <div class="merge" aria-label="Четыре отдельных блока заменяет один блок Aquaservice">
      <ul class="merge-from">
        <li>Управление фильтрацией и нагревом</li>
        <li>Станция дозации химии</li>
        <li>Блок переливной ёмкости</li>
        <li>Управление аттракционами</li>
      </ul>
      <div class="merge-arrow">${icon('arrow')}</div>
      <div class="merge-to"><img src="${u('/assets/img/logo-white.svg')}" alt="" width="54" height="51"><b>Aquaservice</b><span>один бокс в щите</span></div>
    </div>
  </div>
</section>

<section class="section section--soft">
  <div class="container">
    ${eyebrow('02 / Что умеет')}
    <h2>Следит за бассейном <mark>круглые сутки</mark></h2>
    <p class="section-lead">Набор функций зависит от блока. Подробное сравнение на <a href="${u('/bloki')}">странице блоков</a>.</p>
    <div class="features">
      ${features
        .map(
          (f, i) => `<article class="feature">
        <div class="feature-head">${icon(f.icon, 'ico ico--feature')}<span class="num">${String(i + 1).padStart(2, '0')}</span></div>
        <h3>${f.title}</h3><p>${f.text}</p><span class="tag">${f.tag}</span>
      </article>`
        )
        .join('')}
    </div>
  </div>
</section>

<section class="section" id="linejka">
  <div class="container">
    ${eyebrow('03 / Линейка')}
    <h2>Три блока: <mark>Basic, Plus, Max</mark></h2>
    <p class="section-lead">Выбирайте по оборудованию бассейна. Модуль связи и сенсорная панель ставятся опцией к любому блоку.</p>
    ${lineup()}
    <p class="more"><a href="${u('/bloki')}">Сравнить блоки и посмотреть, что в боксе ${icon('arrow')}</a></p>
  </div>
</section>

<section class="section section--dark section--grid">
  <div class="container split split--top">
    <div>
      ${eyebrow('04 / Монтажнику')}
      <h2>Встанет <mark>в ваш щит</mark></h2>
      <p>Железо российское, ОВЕН. Программа наша. Насосы и электроды можно взять у нас или поставить те, с которыми вы уже работаете.</p>
      <p class="more"><a href="${u('/dokumenty')}">Схема подключения и инструкция ${icon('arrow')}</a></p>
    </div>
    <dl class="specs">
      ${specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}
    </dl>
  </div>
</section>

<section class="section section--soft">
  <div class="container split">
    <div>
      ${eyebrow('05 / Ролик')}
      <h2>Как это работает, <mark>за полторы минуты</mark></h2>
      <p>Фильтрация, нагрев, аттракционы, защита от затопления и управление со смартфона на примере одного бассейна.</p>
    </div>
    <button class="video-card" data-video aria-label="Смотреть ролик">
      <img src="${u('/assets/img/video-poster.webp')}" alt="Кадр из ролика: блок Aquaservice и его функции" width="1280" height="720" loading="lazy">
      <span class="video-play">${icon('play')}</span>
      <span class="video-time">1:22</span>
    </button>
  </div>
</section>

<section class="section">
  <div class="container split">
    <div>
      ${eyebrow('06 / Удалённый доступ')}
      <h2>Бассейн <mark>в телефоне</mark></h2>
      <p>С модулем связи блок подключается к облаку ОВЕН (OWEN Cloud). В приложении или в браузере видно, что происходит на бассейне, оттуда же включается оборудование. Об аварии приходит уведомление.</p>
      <ul class="ticks ticks--plain">
        <li>${icon('check', 'tick')}Температура, pH, Redox и режимы насосов онлайн</li>
        <li>${icon('check', 'tick')}Включение оборудования с телефона, до 6 внешних каналов</li>
        <li>${icon('check', 'tick')}Аварии в приложение, на почту и по SMS</li>
      </ul>
      <p>Если вы обслуживаете бассейны клиентов, все объекты видны в одном аккаунте, и об аварии вы узнаёте раньше владельца.</p>
    </div>
    ${phone()}
  </div>
</section>

<section class="section section--dark section--grid">
  <div class="container split split--top">
    <div>
      ${eyebrow('07 / Кто мы')}
      <h2>Мы бассейнщики. <mark>Сделали для себя</mark></h2>
      <blockquote>«Мы одни из вас. Для контроля над удалёнными объектами мы сделали свою систему управления, много лет обкатывали её на разных объектах и в итоге решили выйти с ней на рынок».<cite>Руководитель Аквасервиса</cite></blockquote>
    </div>
    <ol class="timeline">
      <li><b>20 лет</b><span>строим, монтируем и обслуживаем бассейны</span></li>
      <li><b>~10 лет назад</b><span>сделали систему управления для своих удалённых объектов</span></li>
      <li><b>2020</b><span>сертифицировали систему [[номер сертификата]]</span></li>
      <li><b>Сейчас</b><span>продаём блоки строителям и монтажникам</span></li>
    </ol>
  </div>
</section>

<section class="section">
  <div class="container">
    ${eyebrow('08 / Объекты')}
    <h2>Где работают <mark>наши блоки</mark></h2>
    <p class="section-lead">Частные и муниципальные бассейны.</p>
    <div class="objects">
      ${[1, 2, 3]
        .map(
          () => `<article class="object"><div class="object-img">[[Фото объекта]]</div><h3>[[Город, тип бассейна]]</h3><p>[[Объём · блок · что автоматизировали]]</p></article>`
        )
        .join('')}
    </div>
    <p class="more"><a href="${u('/obekty')}">Все объекты ${icon('arrow')}</a></p>
  </div>
</section>

<section class="section section--soft">
  <div class="container">
    ${eyebrow('09 / Как заказать')}
    <h2>От заявки <mark>до запуска</mark></h2>
    <ol class="steps">
      ${steps.map(([t, d], i) => `<li><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${t}</h3><p>${d}</p></li>`).join('')}
    </ol>
    <div class="warranty">
      <div><b>12 месяцев</b><span>гарантия на блок</span></div>
      <div><b>Сервис ОВЕН</b><span>гарантийный и послегарантийный ремонт железа в Москве</span></div>
      <div><b>Без прошивок</b><span>программу обновлять не нужно, при необходимости приедет инженер [[кто отвечает за программу и периферию]]</span></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container narrow">
    ${eyebrow('10 / Вопросы')}
    <h2>Частые <mark>вопросы</mark></h2>
    ${faqHtml(faqPro)}
  </div>
</section>

${leadForm()}
`,
};
