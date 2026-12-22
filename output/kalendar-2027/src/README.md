# Календарь 2027 «Трио Стандарт (М)»: шаблоны и рендер

- `page.html` + `lib.js` + `style.css`: шапка и полосы свёрстаны в мм; кадр, кроп (`x`, `y`, `z`) и цвет сетки каждого варианта задаются в `VARIANTS` в `lib.js`, тексты в `T` и `STRIPS`.
- Макеты: `node render.js maket` → `../maket/` (лист шести шапок, шесть календарей, сравнение сеток). Нужен Playwright (`require('playwright')`).
- Печать: `node render.js print 300` → `../print/`: `shapka-1..6.png` 301×214 мм (3555×2528 px), `polosa-1..3.png` 301×62 мм (3555×732 px). Вылеты внутри файла, перевод в CMYK и PDF делаем отдельно.
- Проверка зон: `node render.js one "view=head&v=1&guides=1" out.png 4` (рез, безопасная зона, люверс, пружина; для полосы `view=strip&n=1&guides=1`).
- Исходные кадры 3520×2336 в репозиторий не кладём: папка задаётся `CFG.photoDir` в `lib.js` или переменной `PHOTOS=/путь/`.
- Картинки полос: `assets/polosy/` (кропы сгенерированных фото сайта `site/raw/gen/techroom.jpg`, `site/raw/gen2/owner-winter.png`), контроллер берётся из `site/src/assets/img/blok-pro-cl.webp`. Сетки типографии лежат в `assets/setki/`.
- Логотип и QR подключаются из `output/logo/` и `output/qr/variants/` как есть; белый логотип получается фильтром из синего SVG.
- Ссылки на кадры шапки: `photos.txt` (скачать в папку и передать её через `PHOTOS=`).
