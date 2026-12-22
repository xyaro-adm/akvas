# Футболки AQUA SERVICE: сборка принтов и макетов

1. Зависимости: `pip install fonttools brotli uharfbuzz shapely cairosvg opencv-python-headless numpy pillow`, для листов Node с `playwright` (Chromium).
2. `python3 prints.py` пишет векторные принты в `../print/` (мм, текст в кривых, краски в группах `ink-RRGGBB`). Логотип берётся из `LOGO_SVG`, шрифты из `FONT_DIR` (Inter Tight сайта) и `MONO_DIR` (JetBrains Mono).
3. `TEE_DIR=/путь/к/фото WORK_DIR=/tmp/futbolki python3 build.py` собирает макеты в `../maket/`. Фото футболок в output не копируются; нужны `w-front-2.png`, `w-back-1.png`, `b-front-2.png`, `b-back-2.png` (1817×2272), их разметка в `mockup.py: PHOTOS`.
4. `python3 check_print.py` проверяет принты: размер до 30×40 см, не больше 3 красок, линии и просветы не тоньше 0,5 мм (`DEBUG_DIR=...` сохраняет картинки с отметками).
5. Масштаб макета: ширина груди на фото = 52 см (футболка M). Грудь: логотип 8,5 см, центр в 12,5 см от середины, около 19 см вниз от плечевого шва. Спина: отступ верха от шва воротника задан в `build.py: META[...]['top']`.
