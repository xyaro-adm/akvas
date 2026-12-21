// Настройки сайта. Всё, что помечено TODO, — заглушки: заменить, когда придут данные.
export default {
  // Адрес сайта для превью ссылок и canonical. На черновике GitHub Pages задаётся при сборке: SITE_URL
  siteUrl: (process.env.SITE_URL || 'https://aquaservice.pro').replace(/\/$/, ''),
  // Префикс адресов. Пусто для своего домена; для GitHub Pages проекта — '/akvas'. Задаётся при сборке: BASE=/akvas
  base: process.env.BASE ?? '',
  // Черновик: сайт закрыт от поисковиков, заглушки подсвечены, сверху плашка
  preview: process.env.PREVIEW !== '0',

  brand: 'Aquaservice',
  company: 'Аквасервис',
  email: 'intservis@mail.ru', // TODO подтвердить: данные из сертификата 2020 года
  phone: '+7 (4742) 22-59-97', // TODO подтвердить
  phoneHref: '+74742225997', // TODO подтвердить
  telegram: '', // TODO ник или ссылка, например https://t.me/aquaservice
  whatsapp: '', // TODO номер, например 79990000000
  address: '398059, Липецк, пл. Коммунальная, д. 9, оф. 506-2', // TODO подтвердить
  legal: { name: 'ООО «АКВАСЕРВИС»', inn: '0000000000', ogrn: '1194827008639' }, // TODO подтвердить, ИНН прислать

  // Куда отправлять форму (POST JSON). Пусто — форма открывает письмо на email выше.
  formEndpoint: '',
  // Яндекс Метрика: номер счётчика. Пусто — счётчик не подключается.
  metrikaId: '',
};
