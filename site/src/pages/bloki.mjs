import { u, icon, eyebrow, leadForm } from '../layout.mjs';
import { blocks, compare, options } from '../data.mjs';

const cell = (v) =>
  v === true ? `<td class="yes">${icon('check', 'tick')}<span class="sr">есть</span></td>` : v === false ? '<td class="no">—</td>' : `<td>${v}</td>`;

export default {
  path: '/bloki',
  title: 'Блоки управления бассейном Basic, Plus и Max — сравнение и состав | Aquaservice',
  description:
    'Сравнение блоков управления бассейном Aquaservice Basic, Plus и Max: функции, состав бокса, контроллер ОВЕН ПР200, опции. Цена по запросу.',
  ld: blocks.map((b) => ({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `Блок управления бассейном Aquaservice ${b.name}`,
    description: b.short,
    brand: { '@type': 'Brand', name: 'Aquaservice' },
    url: `https://aquaservice.pro/bloki#${b.id}`,
  })),
  body: `
<section class="page-hero section--dark">
  <div class="container">
    ${eyebrow('Блоки управления')}
    <h1>Basic, Plus <mark>и Max</mark></h1>
    <p class="lead">Все три блока собраны в боксе на DIN-рейке и работают на одной программе. Отличаются тем, сколько оборудования бассейна берут на себя.</p>
    <nav class="tabs">${blocks.map((b) => `<a href="#${b.id}">${b.name}</a>`).join('')}</nav>
  </div>
</section>

<section class="section">
  <div class="container">
    <h2>Сравнение</h2>
    <div class="table-wrap">
      <table class="compare">
        <thead><tr><th></th>${blocks.map((b) => `<th><a href="#${b.id}">${b.name}</a></th>`).join('')}</tr></thead>
        <tbody>
          ${compare.map(([name, ...v]) => `<tr><th scope="row">${name}</th>${v.map(cell).join('')}</tr>`).join('')}
          <tr class="price-row"><th scope="row">Цена</th>${blocks.map((b) => `<td><a class="btn btn--small" href="#zayavka" data-tier="${b.name}">По запросу</a></td>`).join('')}</tr>
        </tbody>
      </table>
    </div>
  </div>
</section>

${blocks
  .map(
    (b, i) => `
<section class="section ${i % 2 ? '' : 'section--soft'} block-detail" id="${b.id}">
  <div class="container split split--top">
    <div>
      ${eyebrow(`Блок ${String(i + 1).padStart(2, '0')}`)}
      <h2>Aquaservice <mark>${b.name}</mark></h2>
      <p class="lead-dark">${b.short}</p>
      <ul class="ticks">${b.includes.map((t) => `<li>${icon('check', 'tick')}${t}</li>`).join('')}</ul>
      <p class="tier-meta">${b.box} · контроллер ОВЕН ${b.controller}</p>
      <div class="actions"><a class="btn" href="#zayavka" data-tier="${b.name}">Запросить цену</a></div>
    </div>
    <div class="box-card">
      <div class="box-photo">[[Фото бокса ${b.name}]]</div>
      <h3>Что в боксе</h3>
      <ul class="dash">${b.contents.map((c) => `<li>${c}</li>`).join('')}</ul>
      ${b.option ? `<p class="note">${b.option}</p>` : ''}
    </div>
  </div>
</section>`
  )
  .join('')}

<section class="section section--dark section--grid">
  <div class="container">
    ${eyebrow('Опции')}
    <h2>Ставятся <mark>к любому блоку</mark></h2>
    <div class="options">
      ${options.map((o) => `<article><h3>${o.name}</h3><p>${o.text}</p></article>`).join('')}
      <article><h3>Насосы и электроды</h3><p>Электроды pH и Redox и насосы дозации можно взять у нас или поставить своих марок: стандартные электроды, насосы 220 В вкл/выкл, с аналоговым управлением или по Modbus.</p></article>
    </div>
    <p class="more"><a href="${u('/dokumenty')}">Схема подключения и инструкция ${icon('arrow')}</a></p>
  </div>
</section>

${leadForm()}
`,
};
