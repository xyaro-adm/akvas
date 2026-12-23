"""Контурный «чертёжный» рисунок бокса из двух проходов рендера (render3d.cjs):
_id-*.png — детали залиты разными цветами (границы деталей и силуэт), _nrm-*.png — нормали (рёбра внутри детали).
python3 lineart.py имя [толщина_px] → assets/line-имя.png: синие линии #102A83 на белой заливке силуэта, фон прозрачный.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

name = sys.argv[1]
w = int(sys.argv[2]) if len(sys.argv) > 2 else 5
d = 'assets/'
idm = np.asarray(Image.open(f'{d}_id-{name}.png').convert('RGBA')).astype(np.int32)
nrm = np.asarray(Image.open(f'{d}_nrm-{name}.png').convert('RGBA')).astype(np.int32)

a = idm[..., 3] > 128
key = (idm[..., 0] << 16) | (idm[..., 1] << 8) | idm[..., 2]
key[~a] = -1

edge = np.zeros(a.shape, bool)
for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
    k2 = np.roll(np.roll(key, -dy, 0), -dx, 1)
    edge |= key != k2
n = nrm[..., :3].astype(np.float32) / 255 * 2 - 1
for dy, dx in ((0, 2), (2, 0)):
    n2 = np.roll(np.roll(n, -dy, 0), -dx, 1)
    dot = (n * n2).sum(-1)
    edge |= (dot < 0.86) & a

edge[:3, :] = edge[-3:, :] = False
edge[:, :3] = edge[:, -3:] = False
m = Image.fromarray((edge * 255).astype(np.uint8))
if w > 1:
    m = m.filter(ImageFilter.MaxFilter(w if w % 2 else w + 1))
m = m.filter(ImageFilter.GaussianBlur(0.6))
fill = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))

H, W = a.shape
out = Image.new('RGBA', (W, H), (255, 255, 255, 0))
white = Image.new('RGBA', (W, H), (255, 255, 255, 255))
out.paste(white, (0, 0), fill)
blue = Image.new('RGBA', (W, H), (16, 42, 131, 255))
out.paste(blue, (0, 0), m)
bb = out.getbbox()
out = out.crop(bb)
out.save(f'{d}line-{name}.png')
import json, os
af = f'{d}_anchors-id-{name}.json'
if os.path.exists(af):
    A = json.load(open(af))
    json.dump({k: [v[0] - bb[0], v[1] - bb[1]] for k, v in A.items()} | {'_size': list(out.size)}, open(f'{d}line-{name}.json', 'w'))
print('ok', name, out.size)
