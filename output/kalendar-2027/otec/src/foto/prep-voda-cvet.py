# Вода в сгенерированных кадрах «Прыжок» и «Смех» под цвет фото отца (plovec-original, voda-original: тон 203–206°, насыщенность 0,8–0,95).
# 26.12: Миша — «вода зелёная, отличается по цвету от того, что скидывал он». Тон бирюзы (150–200°) переводится к 205°,
# насыщенность воды поднимается; кожа, волосы, листва (тон < 140°) и небо (> 215°) не трогаются. Исходники не меняются.
#   python3 -I prep-voda-cvet.py
import numpy as np
from PIL import Image
import os
D = os.path.dirname(os.path.abspath(__file__))
TARGET = 205.0

def rgb2hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1); mn = a.min(-1); d = mx - mn
    dd = np.where(d == 0, 1, d)
    h = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4)) * 60
    h = np.where(d == 0, 0, h) % 360
    s = np.where(mx > 0, d / np.where(mx == 0, 1, mx), 0)
    return h, s, mx

def hsv2rgb(h, s, v):
    c = v * s; hp = (h % 360) / 60; x = c * (1 - np.abs(hp % 2 - 1)); m = v - c
    z = np.zeros_like(h)
    conds = [(hp < 1), (hp < 2), (hp < 3), (hp < 4), (hp < 5), (hp <= 6)]
    rs = [c, x, z, z, x, c]; gs = [x, c, c, x, z, z]; bs = [z, z, x, c, c, x]
    r = np.select(conds, rs); g = np.select(conds, gs); b = np.select(conds, bs)
    return np.stack([r + m, g + m, b + m], -1)

def smooth(x, a, b):   # 0 до a, 1 после b
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def recolor(src, dst, ymin=0.0, sat_gain=1.6, sat_max=0.85, val_gain=1.08):
    im = np.asarray(Image.open(os.path.join(D, src)).convert('RGB')).astype(np.float64) / 255
    h, s, v = rgb2hsv(im)
    # вес воды: тон 140…215 с мягкими краями, хоть немного насыщенный
    w = smooth(h, 138, 152) * (1 - smooth(h, 212, 222)) * smooth(s, 0.05, 0.14)
    H = im.shape[0]
    if ymin > 0:
        yy = np.linspace(0, 1, H)[:, None]
        w = w * smooth(yy, ymin - 0.03, ymin + 0.03)
    h2 = h + w * (TARGET - h)
    s2 = s + w * (np.minimum(s * sat_gain, sat_max) - s)
    s2 = np.maximum(s2, s)
    v2 = np.clip(v * (1 + w * (val_gain - 1)), 0, 1)
    out = hsv2rgb(h2, s2, v2)
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(D, dst), quality=96, subsampling=0)
    m = w > 0.5
    hh, ss, _ = rgb2hsv(out)
    print(dst, 'вода: доля кадра %.0f %%, тон до %.0f° → после %.0f°, насыщ. %.2f → %.2f' % (
        100 * m.mean(), np.median(h[m]), np.median(hh[m]), np.median(s[m]), np.median(ss[m])))

recolor('smeh-04-retush.jpg', 'smeh-04-voda.jpg', sat_gain=2.3, sat_max=0.72, val_gain=1.06)
recolor('pryzhok-a-retush.jpg', 'pryzhok-a-voda.jpg', ymin=0.66)
