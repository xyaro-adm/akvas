import { label, badge, arr, leadForm } from '../layout.mjs';

const DOCS = [
  ['PDF', 'Схема электрических подключений', 'Куда подключать насосы, клапаны, электроды и поплавки. Для Basic, Plus и Max.', '[[файл]]'],
  ['PDF', 'Инструкция по эксплуатации', 'Меню блока, режимы, расписания и аварии. Что настраивает монтажник и что видит владелец.', '[[файл]]'],
  ['Скан', 'Сертификат соответствия', '[[Тип и номер документа, срок действия]]', '[[файл]]'],
];

export default {
  path: '/dokumenty',
  title: 'Схема подключения, инструкция и сертификат · Aquaservice',
  description: 'Схема электрических подключений, инструкция по эксплуатации и сертификат на блоки управления бассейном Aquaservice.',
  body: `
<section class="page-hero">
  <div class="container">
    ${label('Документы')}
    <h1 data-glow="soft">Схема, инструкция и сертификат</h1>
    <p class="lead">Всё, что нужно, чтобы оценить блок до заказа и подключить его на объекте.</p>
  </div>
</section>
<section class="section">
  <div class="container">
    <div class="docs" data-glow>
      ${DOCS.map(([b, h, p, f], i) => `<a class="doc rv${i ? ' rv-d' + i : ''}" href="#">${badge(b, 'water')}<h3>${h}</h3><p>${p}</p><span class="link-arrow link-arrow--brand">Скачать ${f} ${arr('doc')}</span></a>`).join('')}
    </div>
  </div>
</section>
${leadForm({ tone: 'tile', lbl: 'Вопрос', title: 'Не нашли ответ?', lead: 'Напишите, подскажем, как подключить блок к вашему оборудованию.' })}`,
};
