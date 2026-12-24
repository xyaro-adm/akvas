# Генерирует векторные заготовки для концепций: каустику (световая сетка на дне) и матрицу QR.
# Результат: assets/caustic.js и assets/qr.js. Запуск: python3 gen_assets.py (нужны numpy и shapely).
import json
import math
import os
import re

import numpy as np
from shapely import voronoi_polygons, MultiPoint, Polygon, box
from shapely.ops import unary_union
from shapely.geometry import MultiPolygon

HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(2027)


def poisson(w, h, r, k=30):
    """Точки Пуассона: равномерно, но без сгустков. Для ячеек каустики."""
    cell = r / math.sqrt(2)
    gw, gh = int(w / cell) + 1, int(h / cell) + 1
    grid = -np.ones((gh, gw), int)
    pts, active = [], []
    p0 = (rng.uniform(0, w), rng.uniform(0, h))
    pts.append(p0); active.append(0); grid[int(p0[1] / cell), int(p0[0] / cell)] = 0
    while active:
        i = active[rng.integers(len(active))]
        px, py = pts[i]
        ok = False
        for _ in range(k):
            a = rng.uniform(0, 2 * math.pi); d = rng.uniform(r, 2 * r)
            x, y = px + d * math.cos(a), py + d * math.sin(a)
            if not (0 <= x < w and 0 <= y < h):
                continue
            gx, gy = int(x / cell), int(y / cell)
            good = True
            for yy in range(max(gy - 2, 0), min(gy + 3, gh)):
                for xx in range(max(gx - 2, 0), min(gx + 3, gw)):
                    j = grid[yy, xx]
                    if j >= 0 and (pts[j][0] - x) ** 2 + (pts[j][1] - y) ** 2 < r * r:
                        good = False; break
                if not good:
                    break
            if good:
                pts.append((x, y)); active.append(len(pts) - 1); grid[gy, gx] = len(pts) - 1; ok = True
                break
        if not ok:
            active.remove(i)
    return pts


def warp(x, y, amp, seed):
    """Плавное смещение: края ячеек становятся волнистыми, как свет через рябь."""
    r = np.random.default_rng(seed)
    dx = np.zeros_like(x); dy = np.zeros_like(y)
    for _ in range(5):
        fx, fy = r.uniform(0.03, 0.11, 2)
        ph = r.uniform(0, 2 * math.pi, 2)
        a = amp * r.uniform(0.4, 1.0)
        dx += a * np.sin(fx * x + fy * y + ph[0])
        dy += a * np.sin(fy * x - fx * y + ph[1])
    return x + dx, y + dy


def caustic(w, h, r, line, round_r, amp, seed):
    """Сетка каустики в мм: из ячеек Вороного вычитаем скруглённые «капли», остаются светлые линии,
    утолщённые в узлах (как у настоящей каустики)."""
    pts = poisson(w + 2 * r, h + 2 * r, r)
    pts = [(x - r, y - r) for x, y in pts]
    frame = box(-r, -r, w + r, h + r)
    cells = voronoi_polygons(MultiPoint(pts), extend_to=frame)
    blobs = []
    for c in cells.geoms:
        c = c.intersection(frame)
        b = c.buffer(-line / 2, join_style='mitre')
        if b.is_empty:
            continue
        b = b.buffer(-round_r).buffer(round_r, quad_segs=6)  # скругляем углы: в узлах сетки линии толще
        if b.is_empty:
            continue
        b = b.segmentize(0.8)
        geoms = b.geoms if hasattr(b, 'geoms') else [b]
        for g in geoms:
            xs, ys = np.array(g.exterior.coords).T
            xs, ys = warp(xs, ys, amp, seed)
            blobs.append(Polygon(np.c_[xs, ys]).buffer(0))
    holes = unary_union(blobs)
    net = box(-2, -2, w + 2, h + 2).difference(holes)
    return net.simplify(0.05)


def to_path(geom, nd=2):
    f = lambda v: f'{v:.{nd}f}'.rstrip('0').rstrip('.')
    out = []
    polys = geom.geoms if isinstance(geom, MultiPolygon) else [geom]
    for p in polys:
        for ring in [p.exterior, *p.interiors]:
            c = list(ring.coords)
            out.append('M' + ' '.join(f'{f(x)} {f(y)}' for x, y in c[:-1]) + 'Z')
    return ''.join(out)


# Каустика для шапки «Мозаики»: поле 301×170 мм, ячейка ~17 мм
net_head = caustic(301, 170, 21, 0.45, 3.4, 2.6, 11)
# Мельче, для полос: поле 301×62
net_strip = caustic(301, 62, 13, 0.36, 2.2, 1.6, 12)

with open(os.path.join(HERE, 'assets', 'caustic.js'), 'w') as fh:
    fh.write('// Сгенерировано gen_assets.py: светлая сетка каустики, координаты в мм\n')
    fh.write('const CAUSTIC = ' + json.dumps({'head': to_path(net_head), 'strip': to_path(net_strip)}) + ';\n')

# QR https://aquaservice.pro: берём матрицу из готового SVG (output/qr), чтобы код совпадал с остальной печатью
svg = open(os.path.join(HERE, '..', '..', '..', 'qr', 'qr-aquaservice-pro-blue.svg')).read()
size = int(re.search(r'viewBox="0 0 (\d+) ', svg).group(1))
m = [[0] * size for _ in range(size)]
for x, y, w in re.findall(r'M(\d+) (\d+)h(\d+)', svg):
    for i in range(int(w)):
        m[int(y)][int(x) + i] = 1
quiet = 4
m = [row[quiet:size - quiet] for row in m[quiet:size - quiet]]
with open(os.path.join(HERE, 'assets', 'qr.js'), 'w') as fh:
    fh.write('// Сгенерировано gen_assets.py из output/qr/qr-aquaservice-pro-blue.svg: матрица QR без поля\n')
    fh.write('const QR = ' + json.dumps([''.join(map(str, r)) for r in m]) + ';\n')
print('caustic head', len(to_path(net_head)) // 1024, 'KB; strip', len(to_path(net_strip)) // 1024, 'KB; QR', len(m), 'modules')

# Логотип для вставки прямо в SVG: контуры из output/logo, цвет через currentColor (синий или белый)
logo_svg = open(os.path.join(HERE, '..', '..', '..', 'logo', 'aquaservice_logo_blue.svg')).read()
paths = re.findall(r'<path[^>]*/>', logo_svg)
body = ''.join(paths).replace('rgb(16,42,131)', 'currentColor')
with open(os.path.join(HERE, 'assets', 'logo.js'), 'w') as fh:
    fh.write('// Сгенерировано gen_assets.py из output/logo/aquaservice_logo_blue.svg; viewBox 200 250 5101 4801\n')
    fh.write('const LOGO = ' + json.dumps({'x': 200, 'y': 250, 'w': 5101, 'h': 4801, 'body': body}) + ';\n')
print('logo paths', len(paths))
