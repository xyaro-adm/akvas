import { label, img, leadForm } from '../layout.mjs';
import { objCards } from './index.mjs';

export default {
  path: '/obekty',
  title: 'Объекты: бассейны с блоками управления Aquaservice',
  description: 'Частные и муниципальные бассейны с блоками Aquaservice: объём, тип бассейна, какой блок стоит и что он делает.',
  body: `
<section class="page-hero">
  <div class="container">
    ${label('Объекты')}
    <h1 data-glow="soft">Где стоят блоки Aquaservice</h1>
    <p class="lead">Частные и муниципальные бассейны. По каждому объекту: объём, тип, какой блок стоит и что он делает.</p>
  </div>
</section>
<section class="section">
  <div class="container">
    <div class="obj-band rv-ph" data-glow>
      ${img('municipal', 'Муниципальный крытый бассейн с дорожками', { sizes: '(max-width: 1440px) 100vw, 1312px', eager: true })}
      <div class="obj-band-text"><b>[[Муниципальные]]</b><span>[[Город, название бассейна, блок, с какого года работает]]</span></div>
      <span class="tag badge">Иллюстрация</span>
    </div>
    <div class="objs">${objCards(6)}</div>
  </div>
</section>
${leadForm({ tone: 'tile', title: 'Хотите так же на своём объекте?', lead: 'Пришлите параметры, подберём блок.' })}`,
};
