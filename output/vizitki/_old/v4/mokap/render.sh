#!/bin/sh
# Мокап визиток: печатные PDF → текстуры (tex.py) → рендер Blender (Cycles, CPU) → mokap.jpg 1920 × 1200.
# Запуск после build.cjs:  sh output/vizitki/mokap/render.sh   (≈15 мин на CPU)
set -e
cd "$(dirname "$0")"
python3 tex.py
blender -b -P scene.py -- "$PWD/tex/render.png" ${RX:-2880} ${RY:-1800} ${SAMPLES:-128} > tex/render.log 2>&1
python3 - <<'PY'
from PIL import Image, ImageFilter
im = Image.open('tex/render.png').convert('RGB').resize((1920, 1200), Image.LANCZOS)
im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=40, threshold=2))
im.save('mokap.jpg', quality=92, subsampling=0)
print('mokap.jpg', im.size)
PY
