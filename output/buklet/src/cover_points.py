"""Точки кадра крупного плана по краске рендера (а не по габаритам частей модели): ими раскладка ставит блок в сетку
обложки, а замеры проверяют, что у реза и сгиба нет обрезков деталей.

    points(rgba, A) -> dict, всё в пикселях того же холста, что rgba

A — точки из box-cover.html (corners, sticker, screws, latch). Возвращает:
  doorTop    — верхний угол свободной кромки дверцы [x, y]: самый левый пиксель дверцы в первых рядах под её верхом;
  doorBottom — низ дверцы [x0, y, x1]: самый нижний ряд дверцы (это низ бортика свободной кромки) и его края по x;
  latch      — ручка (защёлка) дверцы по краске: тёмные пиксели в рамке защёлки из модели [x0, y0, x1, y1];
  lidEdge    — видимая кромка лица и боковины крышки на высоте плашки PRO Cl (блик на скруглении) [x, y];
  bodyEdge   — то же на корпусе, на высоте экрана [x, y];
  badgeInk, logoInk — плашка PRO Cl и логотип на крышке по синей краске [x0, y0, x1, y1];
  antenna    — антенна: верх [x, y], ось (середина стержня на половине высоты) x, низ основания y.
"""
import numpy as np


def _ink_box(rgb, r, pad=20):
    x0, y0, x1, y1 = [int(v) for v in r]
    X0, Y0 = max(0, x0 - pad), max(0, y0 - pad)
    reg = rgb[Y0:y1 + pad, X0:x1 + pad].astype(int)
    navy = (reg[..., 2] - reg[..., 0] > 40) & (reg[..., 0] < 180)
    ys, xs = np.nonzero(navy)
    if not len(xs):
        return None
    return [int(X0 + xs.min()), int(Y0 + ys.min()), int(X0 + xs.max()), int(Y0 + ys.max())]


def _edge(L, a, y, x_from):
    """кромка лица и боковины: самый яркий столбец (блик на скруглении) правее x_from в строке y, до силуэта"""
    row = L[y - 3:y + 4].mean(axis=0)
    xr = int(np.nonzero(a[y] > 250)[0].max())
    lo, hi = int(x_from) + 10, xr - 10
    seg = row[lo:hi]
    return [int(lo + np.argmax(seg)), int(y)]


def points(rgba, A):
    rgb, a = rgba[..., :3], rgba[..., 3].astype(int)
    L = rgb.astype(int).mean(axis=2)
    P = {}
    # дверца: всё левее левой передней кромки корпуса (с запасом), её верх, угол свободной кромки и низ
    xl = int(min(A['corners']['flt'][0], A['corners']['flb'][0])) - 30
    door = a[:, :xl] > 25
    rows = np.nonzero(door.any(axis=1))[0]
    top, bot = int(rows.min()), int(rows.max())
    xs_top = [np.nonzero(door[y])[0].min() for y in range(top, min(bot, top + 20))]
    P['doorTop'] = [int(min(xs_top)), top]
    xb = np.nonzero(door[bot])[0]
    P['doorBottom'] = [int(xb.min()), bot, int(xb.max())]
    if A.get('latch'):
        x0, y0, x1, y1 = [int(v) for v in A['latch']]
        reg = (L[y0 - 4:y1 + 5, x0 - 4:x1 + 5] < 120) & (a[y0 - 4:y1 + 5, x0 - 4:x1 + 5] > 60)
        ys, xs = np.nonzero(reg)
        P['latch'] = [int(x0 - 4 + xs.min()), int(y0 - 4 + ys.min()), int(x0 - 4 + xs.max()), int(y0 - 4 + ys.max())] if len(xs) else [x0, y0, x1, y1]
    lg, bd = A['sticker'][0], A['sticker'][-1]
    P['badgeInk'] = _ink_box(rgb, bd)
    P['logoInk'] = _ink_box(rgb, lg)
    P['lidEdge'] = _edge(L, a, int((bd[1] + bd[3]) / 2), (P['badgeInk'] or bd)[2])
    if A.get('lcdRow'):
        P['bodyEdge'] = _edge(L, a, int(A['lcdRow']), A['lcdRight'])
    # антенна: ряды сверху, где непрозрачная ширина узкая (стержень и основание), до крышки
    op = a > 200
    ys = np.nonzero(op.any(axis=1))[0]
    y_top = int(ys.min())
    y = y_top
    while y < a.shape[0] and op[y].sum() < 120:
        y += 1
    y_lid = y
    mid = (y_top + y_lid) // 2
    xm = np.nonzero(op[mid])[0]
    xt = np.nonzero(op[y_top + 2])[0]
    P['antenna'] = {'top': [int(xt.mean()), y_top], 'axis': float(xm.mean()), 'mid': mid, 'lid': y_lid}
    return P
