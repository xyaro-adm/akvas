# Гладкая поправка внутри маски по значениям на её краю (мембрана: пул-пуш + итерации Якоби).
import numpy as np, cv2

def pullpush(val, w):
    # val, w: H×W×C и H×W; заполняет нули веса гладкой интерполяцией
    levels = []
    v = val * w[..., None]; ww = w.copy()
    while min(ww.shape) > 4:
        levels.append((v, ww))
        v = cv2.resize(v, (max(1, v.shape[1] // 2), max(1, v.shape[0] // 2)), interpolation=cv2.INTER_AREA) * 4
        ww = cv2.resize(ww, (max(1, ww.shape[1] // 2), max(1, ww.shape[0] // 2)), interpolation=cv2.INTER_AREA) * 4
        sc = 1.0 / np.maximum(ww, 1.0)          # вес не больше 1: сумма → среднее
        v = v * sc[..., None]; ww = ww * sc
    est = v / np.maximum(ww, 1e-6)[..., None]
    for v, ww in reversed(levels):
        up = cv2.resize(est, (v.shape[1], v.shape[0]), interpolation=cv2.INTER_LINEAR)
        k = np.minimum(ww, 1.0)[..., None]
        est = v / np.maximum(ww, 1e-6)[..., None] * k + up * (1 - k)
    return est

def membrane(diff, mask, ring=3, iters=300):
    # diff: H×W×C — разница (цель − источник); mask: где считать поправку. Известно на кольце снаружи маски.
    m = mask > 0
    rg = (cv2.dilate(m.astype(np.uint8), np.ones((2 * ring + 1, 2 * ring + 1), np.uint8)) > 0) & ~m
    w = rg.astype(np.float32)
    c = pullpush(diff.astype(np.float32), w)
    k = np.array([[0, 1, 0], [1, 0, 1], [0, 1, 0]], np.float32) / 4
    fixed = ~m
    c[fixed] = diff[fixed]
    for _ in range(iters):
        nb = cv2.filter2D(c, -1, k, borderType=cv2.BORDER_REPLICATE)
        c[m] = nb[m]
    return c
