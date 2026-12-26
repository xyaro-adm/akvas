#!/bin/sh
# Мокап К3 «Заголовок» (v6) в сцене мокапа v5 без изменений (scene.py скопирован как есть: камень, свет, камера, ручка).
# Текстуры tex/k3/dark.png (лицо) и light.png (оборот) — цветопроба print/k3-zagolovok.pdf (ISO Coated v2 300 %), 32 px/мм (пишет src/mokap_tex.py).
# Рендер Blender (Cycles, CPU) 2400 × 1500, 96 сэмплов, уменьшение до 1800 × 1125.
#   sh output/vizitki/v6/mokap/render.sh
set -e
cd "$(dirname "$0")"
TEX="tex/k3" blender -b -P scene.py -- "$PWD/tex/k3/render.png" ${RX:-2400} ${RY:-1500} ${SAMPLES:-96} > "tex/k3/render.log" 2>&1
python3 - <<'PY'
from PIL import Image, ImageFilter
im = Image.open('tex/k3/render.png').convert('RGB').resize((1800, 1125), Image.LANCZOS)
im = im.filter(ImageFilter.UnsharpMask(radius=1.0, percent=35, threshold=2))
im.save('mokap-k3.jpg', quality=92, subsampling=0)
print('mokap-k3.jpg', im.size)
PY
