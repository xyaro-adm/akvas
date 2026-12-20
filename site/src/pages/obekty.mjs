import { eyebrow, leadForm } from '../layout.mjs';

export default {
  path: '/obekty',
  title: 'Объекты: бассейны с блоками управления Aquaservice',
  description: 'Частные и муниципальные бассейны, где работают блоки управления Aquaservice: фото, объём, что автоматизировали.',
  body: `
<section class="page-hero section--dark">
  <div class="container">
    ${eyebrow('Объекты')}
    <h1>Где работают <mark>наши блоки</mark></h1>
    <p class="lead">Сначала блоки работали на бассейнах, которые мы строили и обслуживали сами. Здесь собраны частные и муниципальные объекты: что за бассейн, какой блок стоит и что он делает.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="objects objects--page">
      ${[1, 2, 3, 4, 5, 6]
        .map(
          () => `<article class="object"><div class="object-img">[[Фото бассейна]]</div><div class="object-body"><h3>[[Город, частный или муниципальный]]</h3><dl><div><dt>Объём</dt><dd>[[… м³]]</dd></div><div><dt>Блок</dt><dd>[[Basic / Plus / Max]]</dd></div></dl><p>[[Что автоматизировали, фото щита]]</p></div></article>`
        )
        .join('')}
    </div>
  </div>
</section>

${leadForm()}
`,
};
