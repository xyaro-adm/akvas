// Настройки сайта. Всё, что помечено TODO, — заглушки: заменить, когда придут данные.
export default {
  siteUrl: 'https://aquaservice.pro',
  // Префикс адресов. Пусто для своего домена; для GitHub Pages проекта — '/akvas'. Задаётся при сборке: BASE=/akvas
  base: process.env.BASE ?? '',
  // Черновик: сайт закрыт от поисковиков, заглушки подсвечены, сверху плашка
  preview: process.env.PREVIEW !== '0',

  brand: 'Aquaservice',
  company: 'Аквасервис',
  email: 'info@aquaservice.pro', // TODO почта для заявок
  phone: '+7 (000) 000-00-00', // TODO
  phoneHref: '+70000000000', // TODO
  telegram: '', // TODO ник или ссылка, например https://t.me/aquaservice
  whatsapp: '', // TODO номер, например 79990000000
  address: 'Город, улица, дом', // TODO
  legal: { name: 'ООО «…»', inn: '0000000000', ogrn: '0000000000000' }, // TODO реквизиты

  // Куда отправлять форму (POST JSON). Пусто — форма открывает письмо на email выше.
  formEndpoint: '',
  // Яндекс Метрика: номер счётчика. Пусто — счётчик не подключается.
  metrikaId: '',
};
