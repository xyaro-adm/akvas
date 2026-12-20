import cfg from '../config.mjs';
import { eyebrow, leadForm } from '../layout.mjs';

export default {
  path: '/kontakty',
  title: 'Контакты | Aquaservice — блоки управления бассейном',
  description: 'Контакты компании Аквасервис: телефон, почта, адрес, реквизиты. Запросить цену на блоки управления бассейном.',
  body: `
<section class="page-hero section--dark">
  <div class="container">
    ${eyebrow('Контакты')}
    <h1>Свяжитесь <mark>с нами</mark></h1>
    <p class="lead">Ответим на вопросы по блокам, подберём блок под объект и пришлём расчёт.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <dl class="contacts">
      <div><dt>Телефон</dt><dd><a href="tel:${cfg.phoneHref}">[[${cfg.phone}]]</a></dd></div>
      <div><dt>Почта</dt><dd><a href="mailto:${cfg.email}">[[${cfg.email}]]</a></dd></div>
      <div><dt>Мессенджеры</dt><dd>[[Telegram, WhatsApp]]</dd></div>
      <div><dt>Адрес</dt><dd>[[${cfg.address}]]</dd></div>
      <div><dt>Реквизиты</dt><dd>[[${cfg.legal.name}<br>ИНН ${cfg.legal.inn}, ОГРН ${cfg.legal.ogrn}]]</dd></div>
    </dl>
  </div>
</section>

${leadForm()}
`,
};
