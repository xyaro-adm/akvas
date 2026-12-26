import { label, img, picture, leadForm, arr } from '../layout.mjs';
import { MUNI, BAZA } from '../data.mjs';

// Фоторепортаж на настоящих фото: output/2026-12-23-plan-sayt/vizual.md (раздел 4) и smysl-i-teksty.md (1.8, 2.9).
// Фото сгруппированы по тому, что снято. Названий объектов, счёта и нумерации нет, плашки «Иллюстрация» тоже.
// Новые фото от отца добавляем в свою группу: пара становится тройкой, ряд щитов листается.
const shot = (name, alt, cap, { sizes = '(max-width: 767px) 100vw, 50vw', d = 0, cls = '' } = {}) => `
<figure class="shot rv${d ? ' rv-d' + d : ''}${cls ? ' ' + cls : ''}">
  <div class="ph zoom">${img(name, alt, { sizes })}</div>
  ${cap ? `<figcaption class="cap">${cap}</figcaption>` : ''}
</figure>`;

const SHIELDS = [
  ['shchit-front', 'Щит управления с контроллером Aquaservice: ряды подписаны по-русски, на дверце наклейка AQUA SERVICE', 'Щит с контроллером Aquaservice на объекте с большой и малой ванной'],
  ['shchit-ugol', 'Щит с контроллером Aquaservice с открытой дверцей, рядом силовой шкаф насосов', 'Он же рядом с силовым шкафом насосов'],
  ['tehpom-shchit', 'Щит Aquaservice на синей стене техпомещения', 'Щит на стене техпомещения'],
  ['tehpom-nasosy', 'Техпомещение: насосы фильтрации, на стене щит Aquaservice', 'Насосы фильтрации, за ними на стене щит Aquaservice'],
];

export default {
  path: '/obekty',
  title: 'Объекты: бассейны и щиты с Aquaservice',
  description: 'Фото бассейнов, техпомещений и щитов, где работает контроллер Aquaservice. Свяжем с инженером объекта.',
  body: `
<section class="page-hero obj-hero">
  <div class="container">
    ${label('Объекты')}
    <h1 data-glow="soft">Aquaservice на объектах</h1>
    <p class="lead">Настоящие фото с бассейнов, где стоит контроллер: сами бассейны, техпомещения и щиты. Хотите поговорить с тем, кто уже работает с Aquaservice? Свяжем вас с инженером объекта.</p>
  </div>
</section>
<section class="section section--flush">
  <div class="container">
    <figure class="obj-band rv-ph" data-glow>
      ${picture('otdyh-02', 'otdyh-02-m', 'Бассейн на базе отдыха: в воде отражается небо, вдоль чаши навесы и шезлонги', { sizes: '(max-width: 1440px) 100vw, 1312px', eager: true })}
      <figcaption class="obj-band-text"><b>${BAZA[0].replace(/\.$/, '')}</b><span>${BAZA[1]}</span></figcaption>
    </figure>

    <div class="obj-group">
      <h2>Бассейны</h2>
      <div class="obj-sport" data-glow>
        ${shot('sport-01', 'Муниципальный бассейн 25 м с дорожками, на переднем плане лестница', '', { sizes: '(max-width: 767px) 100vw, 58vw', cls: 'obj-sport-main' })}
        <div class="obj-sport-side">
          ${shot('obj-sport-vyshka', 'Пустой спортивный бассейн: слева вышка судьи, справа на бортике стартовые тумбы', 'Другой объект: спортивный бассейн перед заполнением', { sizes: '(max-width: 767px) 100vw, 42vw', d: 1 })}
          <div class="obj-card rv rv-d2">
            <h3>${MUNI.type}</h3>
            <dl>${MUNI.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
          </div>
        </div>
      </div>
      <div class="obj-pair">
        ${shot('otdyh-01-k', 'Бассейн на базе отдыха: шезлонги и навесы вдоль всей чаши', 'Шезлонги стоят вдоль всей чаши')}
        ${shot('obj-rekonstrukciya', 'Бассейн на реконструкции: со стен чаши сняли старую плёнку, виден бетон. На бортике ведро и инструмент', 'Реконструкция: старую плёнку сняли, готовим чашу', { d: 1 })}
      </div>
    </div>

    <div class="obj-group">
      <div class="obj-head">
        <h2>Техпомещения и щиты</h2>
        <p class="lead">Контроллер стоит в щите на стене техпомещения. Каждый ряд щита подписан по-русски: что за чем следит, видно сразу.</p>
      </div>
      <div class="obj-four" data-rail data-glow>
        ${SHIELDS.map(([n, alt, cap], i) => shot(n, alt, cap, { sizes: '(max-width: 767px) 80vw, (max-width: 1023px) 50vw, 310px', d: i })).join('')}
      </div>
    </div>

    <div class="obj-group">
      <div class="obj-head">
        <h2>Строим сами</h2>
        <p class="lead">Аквасервис строит и обслуживает бассейны, а контроллер сделал для своих объектов.</p>
      </div>
      <div class="obj-pair" data-glow>
        ${shot('montazh-plenka', 'Монтажники укладывают плёнку в чаше бассейна', 'Монтаж плёнки в чаше')}
        ${shot('tehpom-nasosy2', 'Техпомещение: насосы на постаменте, большой фильтр и обвязка с фланцевыми кранами', 'Насосы и обвязка фильтров в техпомещении', { d: 1 })}
      </div>
    </div>

    <div class="who-foot obj-foot rv">
      <p class="who-line">Можем связать вас с инженером объекта, где контроллер уже работает.</p>
      <a class="btn" href="#zayavka">Оставить заявку ${arr('down')}</a>
    </div>
  </div>
</section>
${/* «так же» не рвём, а «на своём объекте» уходит на вторую строку: <wbr> не даёт nbsp() приклеить «же» к «на» */''}
${leadForm({ tone: 'tile', title: 'Хотите так\u00a0же <wbr>на своём объекте?', lead: 'Пришлите параметры, подберём версию.' })}`,
};
