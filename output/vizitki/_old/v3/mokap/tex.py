"""Текстуры для мокапа: печатные PNG визиток (цветопроба CMYK) → обрез по резу 90 × 50 мм.
Строки под ручку в мокапе пустые: пример заполнения есть только на листе вариантов, с подписью.

    python3 tex.py   (из любой папки; читает ../print/, пишет ./tex/)
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PRINT = os.path.join(HERE, '..', 'print')
OUT = os.path.join(HERE, 'tex')
os.makedirs(OUT, exist_ok=True)
W, H, B = 90, 50, 3

for f in os.listdir(OUT):
    os.remove(os.path.join(OUT, f))
for v in ('v1', 'v2', 'v3'):
    for side, nm in (('blue', '1-sinyaya'), ('white', '2-belaya')):
        im = Image.open(os.path.join(PRINT, f'vizitka-{v}-{nm}.png')).convert('RGB')
        k = im.width / (W + 2 * B)
        im.crop((round(B * k), round(B * k), round((W + B) * k), round((H + B) * k))).save(os.path.join(OUT, f'{v}-{side}.png'))
print('ok', sorted(os.listdir(OUT)))
