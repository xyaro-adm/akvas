# Положение магистрали (горизонтальная труба вдоль стены) по её силуэту в кадре: Y оси, отступ от стены, радиус.
import numpy as np
from common import *
c = cam(); R = np.array(c['R']); t = np.array(c['t']); f = c['f']
K = np.array([[f, 0, 800], [0, f, 450], [0, 0, 1]])
C = np.array(c['C3'], float)
def proj(P):
    P = np.atleast_2d(P); Pc = np.stack([P[:, 0], -P[:, 1], -P[:, 2]], 1)
    p = (K @ (R @ Pc.T + t[:, None])).T; return p[:, :2] / p[:, 2:]
def x_at_u(u, Yc, Zc):
    lo, hi = -3000., 3000.
    for _ in range(50):
        m = (lo + hi) / 2
        if proj(np.array([m, Yc, Zc]))[0, 0] < u: lo = m
        else: hi = m
    return m
def sil(X, Yc, Zc, r):
    w = np.array([C[1] - Yc, C[2] - Zc]); L = np.linalg.norm(w); u = w / L; phi = np.arccos(r / L)
    pts = []
    for s in (1, -1):
        ca, sa = np.cos(s * phi), np.sin(s * phi)
        d = np.array([ca * u[0] - sa * u[1], sa * u[0] + ca * u[1]])
        pts.append([X, Yc + r * d[0], Zc + r * d[1]])
    return proj(np.array(pts))
meas = {1100: (753, 794), 1150: (758, 804), 1200: (762, 807), 1250: (767, 813), 1300: (773, 819)}
def err(Yc, Zc, r):
    e = []
    for u, (vt, vb) in meas.items():
        X = x_at_u(u, Yc, Zc); vs = np.sort(sil(X, Yc, Zc, r)[:, 1]); e += [vs[0] - vt, vs[1] - vb]
    return np.array(e)
if __name__ == '__main__':
    best = None
    for gap in (20, 35, 50):
        for r in np.arange(22, 42, 1.0):
            for Yc in np.arange(-560, -380, 2.0):
                e = err(Yc, r + gap, r); s = np.sqrt((e ** 2).mean())
                if best is None or s < best[0]: best = (s, Yc, r + gap, r, gap)
        print('зазор %d мм: лучшее' % gap, np.round(best, 1)); best = None
