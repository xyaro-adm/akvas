"""Каустика на дне бассейна: честная трассировка лучей через волнистую поверхность → вектор.

Свет падает сверху, преломляется на поверхности воды h(x, y) и собирается на дне в яркие нити.
Плотность «фотонов» на дне считаем гистограммой, яркие нити обводим контурами (OpenCV) и
сглаживаем. Результат — SVG-путь (evenodd) в мм, кладём в assets/caustic.json.

  python3 caustics.py [seed]
"""
import json, os, sys, math
import numpy as np
import cv2

SRC = os.path.dirname(os.path.abspath(__file__))
W, H = 301.0, 214.0
PX = 0.2                          # мм на пиксель карты яркости


def surface(seed):
    rng = np.random.default_rng(seed)
    waves = []
    for i in range(9):
        ang = rng.uniform(0, 2 * np.pi)
        lam = rng.uniform(18, 50)          # длина волны, мм
        amp = rng.uniform(0.25, 0.55) * lam / 40
        ph = rng.uniform(0, 2 * np.pi)
        waves.append((math.cos(ang), math.sin(ang), 2 * np.pi / lam, amp, ph))
    return waves


def grad(waves, x, y):
    gx = np.zeros_like(x); gy = np.zeros_like(y)
    for cx, sy, k, a, ph in waves:
        c = np.cos(k * (cx * x + sy * y) + ph) * a * k
        gx += c * cx; gy += c * sy
    return gx, gy


def caustic_map(seed=3, depth=40.0, rays=6000):
    waves = surface(seed)
    m = 30.0  # поле лучей шире листа, чтобы края не пустели
    xs = np.linspace(-m, W + m, rays)
    ys = np.linspace(-m, H + m, int(rays * (H + 2 * m) / (W + 2 * m)))
    img = np.zeros((int(H / PX), int(W / PX)), np.float32)
    for row in np.array_split(ys, 40):
        X, Y = np.meshgrid(xs, row)
        gx, gy = grad(waves, X, Y)
        Xf = X + depth * gx
        Yf = Y + depth * gy
        hist, _, _ = np.histogram2d(Yf.ravel(), Xf.ravel(), bins=[img.shape[0], img.shape[1]], range=[[0, H], [0, W]])
        img += hist.astype(np.float32)
    img = cv2.GaussianBlur(img, (0, 0), 1.0)
    img /= np.median(img)
    return img


def chaikin(pts, it=2):
    for _ in range(it):
        q = 0.75 * pts + 0.25 * np.roll(pts, -1, axis=0)
        r = 0.25 * pts + 0.75 * np.roll(pts, -1, axis=0)
        pts = np.empty((len(pts) * 2, 2)); pts[0::2] = q; pts[1::2] = r
    return pts


def to_path(mask):
    cnts, hier = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    d = []
    for c in cnts:
        if len(c) < 8:
            continue
        p = c[:, 0, :].astype(np.float64)
        p = cv2.approxPolyDP(p.astype(np.float32), 0.9, True)[:, 0, :].astype(np.float64)
        if len(p) < 4:
            continue
        p = chaikin(p, 2) * PX
        d.append('M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in p) + 'Z')
    return ''.join(d)


if __name__ == '__main__':
    seed = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    img = caustic_map(seed)
    levels = {}
    for name, thr in (('hi', 4.0), ('mid', 2.35)):
        mask = (img > thr).astype(np.uint8) * 255
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
        levels[name] = to_path(mask)
    np.save(os.path.join(SRC, '.cache', f'caustic_{seed}.npy'), img)
    json.dump(levels, open(os.path.join(SRC, 'assets', 'caustic.json'), 'w'))
    print('ok', {k: len(v) for k, v in levels.items()}, float(np.percentile(img, 50)), float(np.percentile(img, 95)), float(img.max()))
