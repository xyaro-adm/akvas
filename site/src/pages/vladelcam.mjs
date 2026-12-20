import { u, icon, eyebrow, phone, leadForm } from '../layout.mjs';
import { faqOwner } from '../data.mjs';
import { faqHtml } from './index.mjs';

const guards = [
  ['filter', 'Насос не сгорит на сухом ходу', 'Датчик тока следит за насосом фильтрации. При сухом ходе или перегрузке блок его останавливает и сообщает вам.'],
  ['flood', 'Техпомещение не затопит', 'Если пришла вода, блок отключает оборудование и включает дренажный насос.'],
  ['rotate', 'Дренажный насос не закиснет', 'Пока насос стоит без дела, блок время от времени коротко прокручивает его вал.'],
  ['ph', 'Вода в норме без ручных замеров', 'Блок Max сам измеряет pH и Redox и дозирует химию. Датчик хлора ставится опцией.'],
  ['heat', 'Тёплая вода к вашему приезду', 'Нагрев работает по недельному расписанию, которое вы задаёте сами.'],
  ['bell', 'Об аварии вы узнаете первым', 'Уведомление приходит в приложение и на почту, можно подключить SMS.'],
];

export default {
  path: '/vladelcam',
  title: 'Автоматика для частного бассейна: управление со смартфона и защита оборудования | Aquaservice',
  description:
    'Блок Aquaservice сам включает насосы по графику, держит химию, доливает воду, защищает техпомещение от затопления и сообщает об аварии на телефон. Для владельцев бассейнов.',
  body: `
<section class="page-hero section--dark">
  <div class="container split">
    <div>
      ${eyebrow('Владельцам бассейнов')}
      <h1>Бассейн, который <mark>следит за собой</mark></h1>
      <p class="lead">Блок Aquaservice ставится в щит вашего бассейна и берёт на себя рутину: включает насосы по графику, держит химию, доливает воду и пишет вам на телефон, если что-то случилось.</p>
      <div class="actions"><a class="btn btn--accent" href="#zayavka">Оставить заявку</a><button class="btn btn--ghost" data-video>${icon('play', 'ico ico--play')} Смотреть ролик</button></div>
    </div>
    ${phone()}
  </div>
</section>

<section class="section">
  <div class="container">
    ${eyebrow('Что вы получаете')}
    <h2>Меньше поводов <mark>спускаться в техпомещение</mark></h2>
    <div class="features features--3">
      ${guards.map(([ic, t, d]) => `<article class="feature">${icon(ic, 'ico ico--feature')}<h3>${t}</h3><p>${d}</p></article>`).join('')}
    </div>
  </div>
</section>

<section class="section section--soft">
  <div class="container split">
    <div>
      ${eyebrow('Как поставить')}
      <h2>Покажите эту страницу <mark>своему подрядчику</mark></h2>
      <p>Блок монтирует и настраивает специалист по бассейнам. Если у вас есть подрядчик, который строил или обслуживает бассейн, отправьте ему ссылку на сайт.</p>
      <p>Если подрядчика нет, оставьте заявку. Расскажем, какой блок подойдёт вашему бассейну, и подскажем, как его поставить. [[Подбираете ли монтажника?]]</p>
    </div>
    <div class="mini-lineup">
      <a href="${u('/bloki#basic')}"><b>Basic</b><span>фильтрация, нагрев, аттракционы, защита</span></a>
      <a href="${u('/bloki#plus')}"><b>Plus</b><span>то же и автоматический долив</span></a>
      <a href="${u('/bloki#max')}"><b>Max</b><span>то же и химия pH и Redox, хлор опцией</span></a>
    </div>
  </div>
</section>

<section class="section">
  <div class="container narrow">
    ${eyebrow('Вопросы')}
    <h2>Что спрашивают <mark>владельцы</mark></h2>
    ${faqHtml(faqOwner)}
  </div>
</section>

${leadForm({ title: 'Оставить заявку', lead: 'Напишите, какой у вас бассейн и что хотите автоматизировать. Ответим и подскажем, какой блок подойдёт.', owner: true })}
`,
};
