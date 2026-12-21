import cfg from '../config.mjs';
import { label, leadForm } from '../layout.mjs';

export default {
  path: '/kontakty',
  title: 'Контакты · Aquaservice, контроллер для бассейна',
  description: 'Телефон, почта и реквизиты Aquaservice. Подберём контроллер под объект и пришлём расчёт, отгрузка из Липецка в любой регион.',
  ld: [{ '@context': 'https://schema.org', '@type': 'ContactPage', name: 'Контакты Aquaservice', url: cfg.siteUrl + '/kontakty' }],
  body: `
<section class="page-hero">
  <div class="container">
    ${label('Контакты')}
    <h1 data-glow="soft">Свяжитесь с нами</h1>
    <p class="lead">Подберём версию и опции под объект и пришлём расчёт. Контроллер со склада отгружаем сразу, из Липецка в любой регион.</p>
  </div>
</section>
<section class="section">
  <div class="container contacts">
    <div><h4>Телефон</h4><a class="contact-big" href="tel:${cfg.phoneHref}">[[${cfg.phone}]]</a></div>
    <div><h4>Почта</h4><a class="contact-big" href="mailto:${cfg.email}">[[${cfg.email}]]</a></div>
    <div><h4>Мессенджеры</h4><p>[[Telegram, WhatsApp, Max]]</p></div>
    <div><h4>Адрес</h4><p>[[${cfg.address}]]</p></div>
    <div><h4>Реквизиты</h4><p>[[${cfg.legal.name}, ИНН ${cfg.legal.inn}, ОГРН ${cfg.legal.ogrn}]]</p></div>
    <div><h4>Часы работы</h4><p>[[пн–пт, 9:00–18:00]]</p></div>
  </div>
</section>
${leadForm({ tone: 'tile' })}`,
};
