import { icon, eyebrow, leadForm } from '../layout.mjs';

const docs = [
  ['Инструкция по эксплуатации', 'PDF', '[[файл придёт от директора]]', '#'],
  ['Схема электрических подключений', 'PDF', '[[файл придёт от директора]]', '#'],
  ['Сертификат соответствия', 'PDF', '[[скан пришлёт Миша]]', '#'],
];

export default {
  path: '/dokumenty',
  title: 'Документы: инструкция, схема подключения, сертификат | Aquaservice',
  description: 'Инструкция по эксплуатации и схема подключения блоков управления бассейном Aquaservice, сертификат соответствия, документы на оборудование ОВЕН.',
  body: `
<section class="page-hero section--dark">
  <div class="container">
    ${eyebrow('Документы')}
    <h1>Инструкция, схема <mark>и сертификат</mark></h1>
    <p class="lead">Всё, что нужно монтажнику до заказа и на объекте.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="docs">
      ${docs.map(([t, f, n, href]) => `<a class="doc" href="${href}">${icon('doc', 'ico ico--doc')}<span><b>${t}</b><small>${f} · ${n}</small></span></a>`).join('')}
      <a class="doc" href="https://owen.ru/product/pr200" target="_blank" rel="noopener">${icon('ext', 'ico ico--doc')}<span><b>Документы на железо ОВЕН</b><small>Контроллер ПР200, панель СП307, модуль связи ПМ210 на сайте производителя</small></span></a>
    </div>
  </div>
</section>

${leadForm({ title: 'Нужна консультация?', lead: 'Если в документах не нашлось ответа, напишите. Подскажем, как подключить блок к вашему оборудованию.' })}
`,
};
