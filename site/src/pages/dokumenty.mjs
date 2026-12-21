import { label, badge, arr, leadForm } from '../layout.mjs';

const DOCS = [
  ['PDF', 'Схема электрических подключений', 'Куда подключать насосы, клапаны, электроды и поплавки. Для всех версий.', '[[файл]]'],
  ['PDF', 'Инструкция по эксплуатации', 'Меню контроллера, режимы, расписания и аварии. Что настраивает монтажник и что видит владелец.', '[[файл]]'],
];

export default {
  path: '/dokumenty',
  title: 'Схема подключения и инструкция · Aquaservice',
  description: 'Схема электрических подключений и инструкция по эксплуатации контроллера Aquaservice для бассейна. Скачать без заявки.',
  body: `
<section class="page-hero">
  <div class="container">
    ${label('Документы')}
    <h1 data-glow="soft">Схема подключения и инструкция</h1>
    <p class="lead">Всё, что нужно, чтобы оценить контроллер до заказа и подключить его на объекте. Скачать можно сразу, без заявки.</p>
  </div>
</section>
<section class="section">
  <div class="container">
    <div class="docs" data-glow>
      ${DOCS.map(([b, h, p, f], i) => `<a class="doc rv${i ? ' rv-d' + i : ''}" href="#">${badge(b, 'water')}<h3>${h}</h3><p>${p}</p><span class="link-arrow link-arrow--brand">Скачать ${f} ${arr('doc')}</span></a>`).join('')}
    </div>
  </div>
</section>
${leadForm({ tone: 'tile', lbl: 'Вопрос', title: 'Не нашли ответ?', lead: 'Напишите, подскажем, как подключить контроллер к вашему оборудованию.' })}`,
};
