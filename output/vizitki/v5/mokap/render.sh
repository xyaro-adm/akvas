#!/bin/sh
# Мокап К1 «Макро» (К2 и К3 сняты 26.12): текстуры готовит src/build.py, здесь рендер Blender (Cycles, CPU) и уменьшение до 1800 × 1125.
#   sh output/vizitki/v5/mokap/render.sh [makro]
set -e
cd "$(dirname "$0")"
for c in ${@:-makro}; do
  TEX="tex/$c" blender -b -P scene.py -- "$PWD/tex/$c/render.png" ${RX:-2400} ${RY:-1500} ${SAMPLES:-96} > "tex/$c/render.log" 2>&1
  python3 - "$c" <<'PY'
import sys
from PIL import Image, ImageFilter
c = sys.argv[1]
im = Image.open(f'tex/{c}/render.png').convert('RGB').resize((1800, 1125), Image.LANCZOS)
im = im.filter(ImageFilter.UnsharpMask(radius=1.0, percent=35, threshold=2))
im.save(f'mokap-{c}.jpg', quality=92, subsampling=0)
print(f'mokap-{c}.jpg', im.size)
PY
done
