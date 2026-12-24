# Вектор C: шапка календаря 2027, круг 3

Восемь направлений шапки. Каждая шапка задумана как плакат: одна картинка, без поясняющих подписей. Логотип, телефон, сайт и год стоят внизу как подпись автора.

## Что где

| № | Название | SVG | Как сделано |
|---|---|---|---|
| 1 | Преломление | `svg/c-refr.svg` | Код. Цифры «2027» (Inter Black) разрезаны линией воды. Нижняя половина сдвинута и плавно искажена, как предмет в воде |
| 2 | Тень на дне | `svg/c-caus.svg` | Код + Recraft. Блики на дне считаются трассировкой лучей через волновую поверхность (`caustics.py`). Силуэт пловца сгенерирован Recraft (g7), обведён и стоит тенью, где бликов нет |
| 3 | Круги на воде | `svg/c-op.svg` | Код. Две капли, кольца в перспективе, наложены «исключающим или», отсюда муар (оп-арт) |
| 4 | Вышка | `svg/c-tower.svg` | Recraft (g5) + перекраска в палитру + год Abril Fatface в небе. Щель между солнцем и вышкой закрашена вручную |
| 5 | Глубина | `svg/c-depth.svg` | Код. «2027» вырезан в стопке из 6 листов бумаги, к дну цвет темнеет, у каждого слоя мягкая тень |
| 6 | Гравюра | `svg/c-lino.svg` | Recraft (g1), в две краски. Оттиск целиком, с рваным краем, на поле листа. Год курсивом Instrument Serif, как карандашная надпись под эстампом |
| 7 | Нырок | `svg/c-dive.svg` | Recraft (g9) + перекраска. Голову ныряльщика генерация не нарисовала, она дорисована кодом. Картинка увеличена и сдвинута влево, чтобы люверс не попал на ноги |
| 8 | Чертёж | `svg/c-blue.svg` | Код. План и разрез чаши в проекционной связи, белые линии на синем, в цвете только вода. Подпись стоит в штампе, шрифт IBM Plex Mono |

Отбракованы, код остался в `build.py`:
- `c-top` (вид сверху, плоско, похоже на интерфейс);
- `c-night` (ночной бассейн по g6: настроение есть, идея слабая, похоже на сток);
- `c-lanes` (дорожки сверху: аккуратно, но спортивная иллюстрация).

Генерации g0 (ретро), g2 (поп-арт сверху), g3 (силуэт кролем) и g4 (укиё-э, GPT) в работу не пошли.

## Сборка

```
cd output/kalendar-2027/vektor-c/src
python3 build.py              # все концепции → svg/c-*.svg
python3 build.py refr dive    # только выбранные
node render.js all            # c1…c8-shapka.png и moodboard.png в vektor-c/
node render.js png svg/c-refr.svg out.png 4    # просто растр, 4 пикс/мм
```

Нужны Python 3 с `shapely`, `numpy` и `opencv-python`, Node с `playwright` (Chromium). `caustics.py` пересчитывает `assets/caustic.json`; сейчас он уже посчитан.

Порядок и названия на мудборде задаёт `board.json`.

## Геометрия

- Лист SVG 301×214 мм: под обрез 297×210 плюс по 2 мм вылетов.
- Люверс Ø6 мм с центром в точке (150,5; 12). Нижние 12 мм (y > 202) уходят под пружину. Важного там нет ни в одной шапке.
- Весь текст переведён в кривые: `tools/glyphs.js` на opentype.js. Шрифтов в SVG нет.
- Логотип взят из `context/media/logo-aquaservice.svg` (контуры в `assets/logo.json`).

## Перед печатью

- Цвета сейчас RGB. Типография просит CMYK ISOcoated_v2_300_eci. Перевод и проверку синего `#102A83` и бирюзы делаем в Illustrator.
- В «Глубине» тени слоёв сделаны SVG-фильтром. Для печати их надо растрировать в 300 dpi или перерисовать прозрачностью в Illustrator.
- Генерации Recraft бывают с микрощелями между фигурами. Перед печатью «Вышку», «Гравюру» и «Нырок» смотреть в 400%.

## Генерации (Higgsfield)

Все Recraft V4.1 сделаны с `model_type: vector`, 1k, `use_case: illustration`. Цена 2,5 кредита за штуку. Ответ приходит в SVG, его скачиваем в `gen/`.

| Файл | Job ID | Модель | Кредиты | Промпт (суть) |
|---|---|---|---|---|
| g0-retro.svg | 565b163d-41ca-48ed-b3a1-831ce61953ff | Recraft V4.1, 3:2 | 2,5 | ретро-плакат курорта, первая попытка (брак) |
| g1-linocut.svg | a8e2fa41-ed17-4d60-9f39-52fab2da751c | Recraft V4.1, 3:2 | 2,5 | «Linocut relief print, hand carved, bold white gouge marks on deep navy ink. Top-down view of a single swimmer floating…», цвета #102A83 / #F4F1EA |
| g2-popart.svg | 1e717abd-b1da-4243-821e-5b612cf5208d | Recraft V4.1, 3:2 | 2,5 | поп-арт, бассейн сверху (брак) |
| g3-swimmer.svg | 747c7859-56b7-40c3-b00e-fd5404e1e640 | Recraft V4.1, 1:1 | 2,5 | силуэт пловца кролем |
| g4-ukiyoe.svg | 7f153604-36ee-440e-9624-0c05ef04707b | GPT Image 2.6, SVG high | 1,25 | всплеск в духе укиё-э (похоже на клипарт) |
| g5-retro2.svg | 623970b0-e079-426d-abb2-0b3a3573c75f | Recraft V4.1, 3:2 | 2,5 | «Mid-century modernist travel poster, silkscreen… tall slim concrete diving platform tower… diver swallow dive… huge pale coral sun disc… turquoise pool… cypress… No text» |
| g6-night.svg | d8f9f393-fdad-4976-99b6-ffc156ceffce | Recraft V4.1, 3:2 | 2,5 | ночной бассейн, модернистский дом, сосны, месяц |
| g7-floater.svg | 1ce0aec1-581d-42d0-a28a-46f4fb70baeb | Recraft V4.1, 1:1 | 2,5 | силуэт человека, лежащего на воде «звездой» |
| g8-below.svg | 6f632731-5b4c-44b8-a885-b671dff95c92 | Recraft V4.1, 3:2 | 2,5 | вид из-под воды на пловца у поверхности (не пошёл) |
| g9-dive.svg | 3d6e2776-94c8-461a-bbfd-8b946dffa043 | Recraft V4.1, 3:2 | 2,5 | «Mid-century modernist screen print… A diver seen from underwater at the exact moment of entering the pool… crown of bubbles… No text» |

**Итого: 23,75 кредита** (лимит 40).

## Шрифты

Все шрифты с лицензией SIL OFL, взяты из пакетов npm `@fontsource/*`:
- Inter: цифры 900;
- Inter Tight 500/600/800: подпись;
- IBM Plex Mono 300/400: «Чертёж»;
- Abril Fatface: «Вышка»;
- Instrument Serif Italic: «Гравюра».
