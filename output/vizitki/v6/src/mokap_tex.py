"""Текстуры мокапа К3: цветопроба печатного PDF (ISO Coated v2 300 % → sRGB), 32 px/мм, по резу 90 × 50 мм.
    python3 mokap_tex.py   →   ../mokap/tex/k3/dark.png (лицо), light.png (оборот); имена как в сцене мокапа v5."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
from PIL import Image  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
PDF = os.path.join(HERE, '..', 'print', 'k3-zagolovok.pdf')
OUT = os.path.join(HERE, '..', 'mokap', 'tex', 'k3')
os.makedirs(OUT, exist_ok=True)
dpi = 32 * 25.4
k = dpi / 25.4
for page, name in zip(lib.gs_cmyk(PDF, dpi), ('dark', 'light')):
    im = lib.proof_rgb(page)
    im = (im if isinstance(im, Image.Image) else Image.fromarray(im)).convert('RGB')
    im = im.crop((round(lib.B * k), round(lib.B * k), round((lib.W + lib.B) * k), round((lib.H + lib.B) * k)))
    im.save(os.path.join(OUT, name + '.png'))
    print(name, im.size)
