import { TIERS } from '../data.mjs';
import { u, arr, label, badge, img, push, screens, faq, leadForm } from '../layout.mjs';

const hero = `
<section class="owner-hero" data-glow="off">
  ${img('dom-zima', 'Крытый бассейн в частном доме зимним вечером: тёплый свет, пар над водой, за окном снег', { eager: true })}
  <div class="container">
    <div>
      ${label('Владельцам бассейнов')}
      <h1>Приезжаете, а вода уже тёплая и чистая</h1>
      <p class="lead">Блок Aquaservice стоит в техпомещении и по расписанию включает фильтрацию и нагрев. Если что-то пойдёт не так, вы узнаете об этом в телефоне.</p>
      <div class="btn-row">
        <a class="btn btn--l btn--light" href="#zayavka">Подобрать блок для моего бассейна</a>
        <a class="btn btn--l btn--ghost" href="#scenarii">Как это выглядит ${arr('down')}</a>
      </div>
    </div>
    ${push({ text: 'Вода нагрета: 28 °C', dot: 'ok', anim: true, time: 'пт, 17:40' })}
  </div>
</section>`;

const SCEN = [
  { ph: 'leto', alt: 'Частный бассейн летом, чистая вода', wide: true, h: 'Уехали на неделю', p: 'Фильтрация работает по графику, вода доливается сама, химия держится в норме. Раз в день можно открыть приложение и посмотреть температуру и pH. А можно и не открывать.', push: ['Всё в порядке · 27,8 °C · pH 7,2', 'ok'], t: ['долив в Plus и Max', 'химия в Max'] },
  { ph: 'vladelec-zima', alt: 'Владелец бассейна с телефоном в руках', h: 'Едете на выходные', p: 'В четверг включаете нагрев с телефона, в субботу купаетесь. Или один раз задаёте расписание, и вода нагревается к каждой пятнице сама.', push: ['Нагрев включён. Сейчас 22 °C', 'ok'] },
  { ph: 'nasos', alt: 'Насос фильтрации в техпомещении', h: 'Насос не сгорит', p: 'Если уровень упал и насос начал гонять воздух, блок его остановит и пришлёт сообщение. На сухом ходу насос перегревается быстро, а замена обходится дорого.', push: ['Насос фильтрации остановлен: сухой ход', 'alarm'] },
  { ph: 'zatoplenie', alt: 'Вода на полу техпомещения', h: 'Вода в техпомещении', p: 'На полу лежит поплавок. Пришла вода, и блок сам включает дренажный насос и пишет вам. О протечке вы узнаёте раньше, чем зальёт оборудование.', push: ['Вода в техпомещении. Дренажный насос включён', 'alarm'] },
  { ph: 'voda', alt: 'Прозрачная вода бассейна с бликами', h: 'Химия без пробирок', p: 'Блок Max сам меряет pH и Redox и добавляет нужное средство. Вам остаётся вовремя менять канистры.', push: ['pH 7,2 · Redox в норме', 'ok'], t: ['Max'] },
  { ph: 'perelivnoy', alt: 'Переливной бассейн с ровной кромкой воды', wide: true, push: ['Противоток включён', 'ok'], h: 'Противоток кнопкой у бортика', p: 'Аттракцион включается кнопкой прямо из воды, в техпомещение идти не нужно. Мотор защищён от сухого хода так же, как насос фильтрации.' },
];
const scenarios = `
<section class="section" id="scenarii">
  <div class="container">
    <div class="head head--split">
      <div>${label('Как это выглядит в жизни')}<h2>Бассейн, о котором можно не помнить</h2></div>
      <p class="lead">Несколько обычных ситуаций и то, что в них делает блок. Уведомления на фото условные.</p>
    </div>
    <div class="scen">
      ${SCEN.map((s, i) => `<article class="scen-card rv${s.wide ? ' scen-card--wide' : ''}${i % 3 && !s.wide ? ' rv-d' + (i % 3) : ''}">
        <figure class="ph rv-ph"${s.wide ? ' data-glow' : ''}>${img(s.ph, s.alt, { sizes: s.wide ? '(max-width: 767px) 100vw, 66vw' : '(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw' })}${s.push ? push({ text: s.push[0], dot: s.push[1] }) : ''}</figure>
        <h3>${s.h}</h3><p>${s.p}</p>
        ${s.t ? `<span class="tiers">${s.t.map((t) => badge(t, 'water')).join('')}</span>` : ''}
      </article>`).join('')}
      <article class="scen-card scen-card--text rv">
        <div class="scen-box" data-glow>${push({ text: 'Сауна включена. Будет готова к 19:30', dot: 'ok', time: '18:02' })}</div>
        <h3>Баня к приезду</h3><p>Сауну и другое оборудование можно включить с телефона, пока вы в дороге.</p>
      </article>
    </div>
  </div>
</section>`;

const yours = `
<section class="section section--stone" id="telefon">
  <div class="container share">
    <div>
      ${label('Ваша часть')}
      <h2>Ставит и настраивает мастер. Вам остаётся телефон</h2>
      <p class="lead" style="margin-top:24px">Блок ставит и настраивает специалист по бассейнам. Вам остаётся смотреть, что с водой, и включать нагрев или сауну, когда захочется. Если удобнее управлять на месте, к блоку ставится выносная сенсорная панель.</p>
      <p class="muted" style="margin-top:24px">Чтобы бассейн был в телефоне, к блоку добавляется модуль связи. Он работает через сотовую сеть, домашний Wi-Fi ему не нужен.</p>
    </div>
    <div class="phones" data-glow>
      <figure class="rv">${screens.pool()}<figcaption class="muted">Пример экрана</figcaption></figure>
    </div>
  </div>
</section>`;

const choose = `
<section class="section section--tile" id="vybor">
  <div class="container">
    <div class="head">${label('Выбор')}<h2>Какой блок подойдёт вашему бассейну</h2></div>
    <div class="choose">
      ${TIERS.map((t, i) => `<article class="choose-card${t.id === 'max' ? ' choose-card--max' : ''} rv${i ? ' rv-d' + i : ''}"${t.id === 'max' ? ' data-glow' : ''}>
        <div class="tier-scene"><img src="${u(`/assets/img/${t.img[0]}.webp`)}" width="${t.img[1]}" height="${t.img[2]}" style="--w:${(t.img[1] / 835).toFixed(3)}" alt="Блок Aquaservice ${t.name}" loading="lazy"></div>
        <h3>${t.name}</h3><p>${t.owner}</p>
      </article>`).join('')}
    </div>
    <p class="lead">Не знаете, что выбрать? Напишите объём бассейна и что в нём есть: подогрев, противоток, сауна. Подскажем, какой блок нужен.</p>
    <div class="btn-row" style="margin-top:24px"><a class="btn" href="#zayavka">Подобрать блок</a></div>
  </div>
</section>`;

const contractor = `
<section class="section" id="podryadchik">
  <div class="container share">
    <figure class="ph ph--45 rv-ph" data-glow>
      ${img('montazhnik', 'Специалист по бассейнам настраивает блок Aquaservice в щите', { sizes: '(max-width: 1023px) 100vw, 50vw' })}
      <span class="tag badge">Иллюстрация</span>
    </figure>
    <div>
      ${label('Установка')}
      <h2>Кто поставит блок</h2>
      <p class="lead" style="margin-top:24px">Блок встаёт в щит бассейна. Подключает и настраивает его специалист: обычно тот подрядчик, который строил или обслуживает ваш бассейн. [[Можно ли поставить на уже построенный бассейн]]</p>
      <p style="margin-top:16px">Подрядчика нет? Оставьте заявку, подскажем, какой блок нужен.</p>
      <div class="btn-row" style="margin-top:32px">
        <a class="btn" href="#zayavka">Оставить заявку</a>
      </div>
    </div>
  </div>
</section>`;

const QA = [
  ['Мне нужно что-то настраивать самому?', 'Нет. Блок настраивает специалист при установке. Вы меняете только то, что захотите сами, например расписание нагрева.'],
  ['Можно ли управлять бассейном, когда меня нет дома?', 'Да, если к блоку подключён модуль связи. Всё видно в приложении на телефоне или в браузере, об авариях приходят уведомления.'],
  ['Что будет, если пропадёт связь?', '[[Блок продолжит работать по расписанию. Уведомления придут, когда связь вернётся.]]'],
  ['Можно поставить на бассейн, который уже построен?', '[[Ответ владельца]]'],
  ['Нужно платить за приложение или связь каждый месяц?', '[[Ответ владельца]]'],
  ['Кто будет обслуживать?', '[[Ваш подрядчик или мы]]'],
  ['Сколько это стоит?', 'Зависит от блока и опций. Оставьте заявку, посчитаем для вашего бассейна.'],
];
const questions = `
<section class="section section--tile" id="voprosy">
  <div class="container faq-grid" data-glow="off">
    <div>${label('Вопросы')}<h2>Что спрашивают владельцы</h2></div>
    ${faq(QA)}
  </div>
</section>`;

export default {
  path: '/vladelcam',
  bodyClass: 'body-owner',
  title: 'Автоматика для частного бассейна с управлением из телефона · Aquaservice',
  description: 'Блок сам включает фильтрацию и нагрев, держит химию, доливает воду, защищает насосы и сообщает о воде в техпомещении. Для владельцев бассейнов.',
  ogImage: '/assets/img/photo/dom-zima-1920.webp',
  body: hero + scenarios + yours + choose + contractor + questions + leadForm({ owner: true }),
};
