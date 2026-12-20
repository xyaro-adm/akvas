import { TIERS, COMPARE } from '../data.mjs';
import { u, arr, label, badge, leadForm } from '../layout.mjs';

const hero = `
<section class="page-hero">
  <div class="container">
    ${label('Блоки управления')}
    <h1>Basic, Plus или Max: что нужно вашему объекту</h1>
    <p class="lead">Все три блока работают на одной программе и настраиваются одинаково. Разница в том, сколько оборудования бассейна каждый берёт на себя. Модуль связи и выносная панель 7″ ставятся к любому.</p>
    <div class="trio">
      ${TIERS.map((t) => `<a href="#${t.id}"><img src="${u(`/assets/img/${t.img[0]}.webp`)}" width="${t.img[1]}" height="${t.img[2]}" alt="Блок Aquaservice ${t.name}"><span>${t.name}</span><small>${t.short} · ${t.box}</small></a>`).join('')}
    </div>
  </div>
</section>`;

const cell = (v) =>
  v === 1 ? '<i class="yes" aria-label="есть"></i>' : v === 0 ? '<i class="no-mark" aria-label="нет"></i>' : v === 'опция' ? badge('опция', 'line') : v;
const compare = `
<section class="section" id="sravnenie">
  <div class="container">
    <div class="head">${label('Сравнение')}<h2>Что умеет каждый блок</h2></div>
    <table class="cmp">
      <thead><tr><th scope="col">Возможность</th>${TIERS.map((t) => `<th scope="col"><img src="${u(`/assets/img/${t.img[0]}.webp`)}" width="${t.img[1]}" height="${t.img[2]}" alt="" loading="lazy"><b>${t.name}</b></th>`).join('')}</tr></thead>
      <tbody>
        ${COMPARE.map((r) => (r.length === 1 ? `<tr class="grp"><th colspan="4" scope="rowgroup">${r[0]}</th></tr>` : `<tr><th scope="row">${r[0]}${r[1] ? `<small>${r[1]}</small>` : ''}</th>${r[0] === 'Цена' && new Set(r.slice(2)).size === 1 ? `<td colspan="3">${cell(r[2])}</td>` : r.slice(2).map((v) => `<td>${cell(v)}</td>`).join('')}</tr>`)).join('')}
      </tbody>
    </table>
    <p class="cmp-note">Электроды и насосы дозации можно взять у нас или поставить своих марок.</p>
  </div>
</section>`;

const BOX = {
  basic: { lead: 'Для бассейна, где химию добавляют вручную, а за уровнем следят сами. Basic берёт на себя то, что дороже всего в ремонте: насосы и техпомещение.', title: 'Что в боксе', list: ['Контроллер с программой Aquaservice', 'Два датчика тока: насос фильтрации и аттракцион', 'Датчик температуры воды', 'Поплавок затопления техпомещения', 'Промежуточное реле', 'Схема подключения и инструкция'], note: '[[Пьезокнопка в Basic: входит или нет]]' },
  plus: { lead: 'Для бассейна, где воду приходится доливать постоянно. Она уходит с испарением и при промывке фильтра, а Plus сам держит уровень по поплавку. Всё остальное как в Basic.', title: 'Дополнительно к Basic', list: ['Пьезокнопка аттракциона', 'Поплавок уровня воды', 'Второе промежуточное реле', 'Электромагнитный клапан долива'] },
  max: { lead: 'Для бассейнов, где химию хотят доверить автоматике. Частный бассейн, хозяин которого не хочет возиться с тест-полосками. Муниципальный, где за водой следят каждый день. Max сам меряет pH и Redox и дозирует средства.', title: 'Дополнительно к Plus', list: ['Модули pH и Redox с электродами', 'Блок перистальтических насосов дозации', 'Блок питания', 'Клапаны впрыска и арматура забора химии из канистры', 'Бокс на 18 модулей'], opt: 'Опция: датчик хлора, блок дозирует по хлору.' },
};
const details = `
<section class="section section--tile">
  <div class="container">
    ${TIERS.map((t, i) => {
      const b = BOX[t.id];
      const media = t.id === 'max'
        ? `<figure class="ph ph--34 rv-ph" style="max-width:520px"><video autoplay muted loop playsinline preload="none" poster="${u('/assets/img/photo/blok-loop-poster.webp')}" aria-label="Блок Max с открытой дверцей на стене техпомещения"><source src="${u('/assets/video/blok-loop.mp4')}" type="video/mp4"></video><span class="tag badge">Иллюстрация</span></figure>`
        : `<div class="tier-scene rv-ph"><img src="${u(`/assets/img/${t.img[0]}.webp`)}" width="${t.img[1]}" height="${t.img[2]}" alt="Блок Aquaservice ${t.name}" loading="lazy"></div>`;
      return `<article class="tier-detail" id="${t.id}">
        ${media}
        <div>
          ${badge(t.tag, t.id === 'max' ? 'brand' : 'water')}
          <h2>Aquaservice ${t.name}</h2>
          <p class="lead">${b.lead}</p>
          <h4 style="margin-bottom:12px">${b.title}</h4>
          <ul class="box-list">${b.list.map((l) => `<li>${l}</li>`).join('')}${b.opt ? `<li class="plus">${b.opt}</li>` : ''}</ul>
          ${b.note ? `<p class="muted" style="margin-top:12px">${b.note}</p>` : ''}
          <div class="btn-row"><a class="btn" href="#zayavka" data-tier="${t.name}">Запросить цену ${t.name}</a></div>
        </div>
      </article>`;
    }).join('')}
  </div>
</section>`;

const options = `
<section class="section">
  <div class="container">
    <div class="head">${label('Опции')}<h2>Ставятся к любому блоку</h2></div>
    <div class="opts">
      <div class="opt" style="background:var(--tile-50)"><h3>Модуль связи</h3><p>Бассейн в приложении: параметры и управление с телефона. Аварии приходят в приложение и на почту. Работает через сотовую сеть.</p></div>
      <div class="opt" style="background:var(--tile-50)"><h3>Выносная сенсорная панель 7″</h3><p>Управление на месте с большого экрана.</p></div>
      <div class="opt" style="background:var(--tile-50)"><h3>Электроды и насосы дозации</h3><p>Возьмите у нас или подключите свои: стандартные электроды pH и Redox, насосы на 220 В, с аналоговым управлением или по Modbus.</p></div>
    </div>
    <p style="margin-top:40px"><a class="link-arrow link-arrow--brand" href="${u('/dokumenty')}">Схема подключения и инструкция ${arr()}</a></p>
  </div>
</section>`;

export default {
  path: '/bloki',
  title: 'Basic, Plus, Max: сравнение блоков управления бассейном · Aquaservice',
  description: 'Чем отличаются блоки управления бассейном Aquaservice, что лежит в боксе и какие опции ставятся к каждому. Цена по запросу.',
  body: hero + compare + details + options + leadForm({ tone: 'stone', title: 'Запросить цену', lead: 'Напишите, какой блок интересует и что за объект. Пришлём расчёт [[в течение рабочего дня]].' }),
};
