# Маска тонировки «Пловца» вокруг ребёнка: тонировка снизу слева не должна ложиться на кожу и брызги.
#   python3 -I tools/maska-rebenok.py  → assets/maska-plovec-rebenok.png и assets/maska-plovec-rebenok.js
# В вёрстку маска идёт data-URI из .js (MASKA_PLOVEC): страница открыта как file://, и Chromium не даёт mask-image
# грузить url() с диска (CORS) — слой с такой маской просто пропадает. PNG рядом — чтобы маску было видно глазами.
# Контур — PLOVEC из tools/proverka.py (кисти, руки, голова, тело, брызги; px кадра, мм файла = px × 301 / 4096,
# кадр в шапке без сдвига). Маска в координатах файла шапки 301×214 мм, 5 px/мм (край 4 мм = 20 px, при растяжении плавный). Альфа 0 внутри контура (тонировки нет),
# снаружи плавно растёт до 1 на полосе FEATHER мм (smoothstep): мягкий край без ступеньки. В CSS это mask-image слоя
# тонировки с mask-size 100% 100%: слой .tone занимает всю шапку.
import os, sys, base64, importlib.util
import numpy as np, cv2
from PIL import Image
sys.dont_write_bytecode = True
SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W_MM, H_MM, K, FEATHER = 301, 214, 5, 4.0
sp = importlib.util.spec_from_file_location('proverka', os.path.join(SRC, 'tools', 'proverka.py'))
pv = importlib.util.module_from_spec(sp); sp.loader.exec_module(pv)
S = 301 / 4096
m = np.zeros((H_MM * K, W_MM * K), np.uint8)
cv2.fillPoly(m, [np.array([[x * S * K, y * S * K] for x, y in pv.PLOVEC], np.int32)], 1)
d = cv2.distanceTransform(1 - m, cv2.DIST_L2, 5) / K                 # мм до контура снаружи, 0 внутри
t = np.clip(d / FEATHER, 0, 1); a = t * t * (3 - 2 * t)
rgba = np.zeros(m.shape + (4,), np.uint8); rgba[..., :3] = 255; rgba[..., 3] = np.round(a * 255).astype(np.uint8)
out = os.path.join(SRC, 'assets', 'maska-plovec-rebenok.png')
Image.fromarray(rgba, 'RGBA').save(out, optimize=True)
js = os.path.join(SRC, 'assets', 'maska-plovec-rebenok.js')
open(js, 'w').write('// создано tools/maska-rebenok.py — маска нижней левой тонировки «Пловца» вокруг ребёнка, не править руками\n'
                    "const MASKA_PLOVEC = 'data:image/png;base64," + base64.b64encode(open(out, 'rb').read()).decode() + "';\n")
print(out, rgba.shape[1], '×', rgba.shape[0], 'px; внутри контура альфа 0, край %.0f мм' % FEATHER, '; файл %d КБ' % (os.path.getsize(out) // 1024))
