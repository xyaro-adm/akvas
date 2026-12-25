# Ручная ретушь кадра «Прыжок A» (дубль 10): без генерации, только OpenCV/numpy.
import cv2, numpy as np, sys, json
import os
# Исходник — PNG-оригинал дубля 10 (ссылка в photos.txt). Если его нет, берётся pryzhok-a.jpg (тот же кадр, JPEG q95).
SRC = os.environ.get('SRC_PNG', '/tmp/claude-0/s/979590799962/scratchpad/otec/hf/dl/j10.png')
if not os.path.exists(SRC): SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pryzhok-a.jpg')
OUT = sys.argv[1] if len(sys.argv) > 1 else 'a_ret.png'
STEPS = (sys.argv[2] if len(sys.argv) > 2 else 'drops,ripple,halo,clasp,hand').split(',')
rng = np.random.default_rng(10)
im = cv2.imread(SRC, cv2.IMREAD_COLOR)            # BGR uint8
log = {}

def lum(a): return cv2.cvtColor(a, cv2.COLOR_BGR2GRAY).astype(np.float32)

# ---------- 1. Капли между детьми: проредить ----------
if 'drops' in STEPS:
    x0, y0, x1, y1 = 1280, 1230, 2560, 1700
    roi = im[y0:y1, x0:x1].copy()
    B, G, R = [roi[..., i].astype(np.int16) for i in range(3)]
    L = lum(roi)
    med = cv2.medianBlur(L.astype(np.uint8), 11).astype(np.float32)
    diff = L - med
    skin = ((R - B > 28) & (L > 70)).astype(np.uint8)
    skin = cv2.morphologyEx(skin, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n_s, lab_s, st_s, _ = cv2.connectedComponentsWithStats(skin)
    big = np.zeros_like(skin)
    for i in range(1, n_s):
        if st_s[i, 4] > 400: big[lab_s == i] = 1           # только ноги/стопы, не сами капли
    near_skin_excl = cv2.dilate(big, np.ones((9, 9), np.uint8))
    dist = cv2.distanceTransform(1 - big, cv2.DIST_L2, 5)
    # капли видны только на тёмной изгороди и воде: фон вокруг должен быть тёмным и без крупных светлых краёв (небо, шорты)
    bg = cv2.medianBlur(L.astype(np.uint8), 31).astype(np.float32)
    bright = cv2.dilate(((L > 150) & (cv2.blur((L > 150).astype(np.float32), (15, 15)) > 0.25)).astype(np.uint8), np.ones((9, 9), np.uint8))
    speck = ((diff > 9) & (near_skin_excl == 0) & (med < 105) & (bg < 110) & (bright == 0)).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(speck)
    rm = np.zeros_like(speck); kept = 0; removed = 0
    for i in range(1, n):
        if st[i, 4] > 70: continue
        cx, cy = cen[i]
        d = dist[int(cy), int(cx)]
        keep_p = 0.38 if d < 110 else (0.12 if d < 260 else 0.03)
        if rng.random() < keep_p: kept += 1; continue
        rm[lab == i] = 1; removed += 1
    rm = cv2.dilate(rm, np.ones((5, 5), np.uint8))
    out = cv2.inpaint(roi, rm * 255, 4, cv2.INPAINT_TELEA)
    # подложить зерно, чтобы залатанные места не были гладкими
    noise = rng.normal(0, 1.6, out.shape[:2]).astype(np.float32)
    m = cv2.GaussianBlur(rm.astype(np.float32), (0, 0), 1.0)[..., None]
    out = np.clip(out.astype(np.float32) + noise[..., None] * m, 0, 255).astype(np.uint8)
    im[y0:y1, x0:x1] = out
    log['drops'] = {'removed': removed, 'kept': kept}

# ---------- 2. Рябь с точками под летящими детьми: сделать воду гладкой ----------
if 'ripple' in STEPS:
    x0, y0, x1, y1 = 1260, 1660, 2340, 1745
    roi = im[y0:y1, x0:x1].copy()
    L = lum(roi)
    med = cv2.medianBlur(L.astype(np.uint8), 7).astype(np.float32)
    sp = ((L - med) > 16).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(sp)
    rmm = np.zeros_like(sp)
    for i in range(1, n):
        if st[i, 4] <= 40: rmm[lab == i] = 1
    rmm = cv2.dilate(rmm, np.ones((5, 5), np.uint8))
    roi = cv2.inpaint(roi, rmm * 255, 3, cv2.INPAINT_TELEA)
    f = roi.astype(np.float32)
    smooth = cv2.GaussianBlur(f, (0, 0), sigmaX=28, sigmaY=1.6)
    # маска полосы: по высоте 1684..1726, мягкий край; по ширине затухание к концам
    h, w = L.shape
    yy = np.arange(h)[:, None] + y0; xx = np.arange(w)[None, :] + x0
    my = np.clip(np.minimum(yy - 1680, 1737 - yy) / 7.0, 0, 1)
    mx = np.clip(np.minimum((xx - 1320) / 40.0, (2290 - xx) / 90.0), 0, 1)
    mask = (my * mx).astype(np.float32)[..., None]
    # зерно как в спокойной воде рядом
    g = 1.5   # зерно кадра в ровных местах (небо 0.6, спокойная вода 1.5–3)
    noise = cv2.GaussianBlur(rng.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 0.7)
    noise *= g / (noise.std() + 1e-6)
    # тон полосы: плавный переход от отражения изгороди выше к воде ниже (как в спокойном бассейне),
    # поверх — слабые горизонтальные растяжки из самой полосы и зерно
    ya, yb = 1678 - y0, 1738 - y0
    # над отражением бортика (x < 1500) берём столбцы почти без размытия, чтобы тёплое отражение камня не размазалось
    kx = np.clip((xx - 1500) / 70.0, 0, 1).astype(np.float32)[..., None]
    def row(r0, r1):
        m_ = f[r0:r1].mean(0, keepdims=True)
        return cv2.GaussianBlur(m_, (0, 0), sigmaX=24, sigmaY=0.1) * kx[:1] + cv2.GaussianBlur(m_, (0, 0), sigmaX=3, sigmaY=0.1) * (1 - kx[:1])
    rowA = row(ya - 6, ya + 1)
    rowB = row(yb, yb + 7)
    tt = np.clip((yy - 1678) / (1738 - 1678.0), 0, 1).astype(np.float32)[..., None] * np.ones((1, w, 1), np.float32)
    tt = tt * tt * (3 - 2 * tt)
    grad = rowA * (1 - tt) + rowB * tt
    streak = smooth - cv2.GaussianBlur(smooth, (0, 0), sigmaX=60, sigmaY=6)
    res = grad + 0.6 * streak * kx + noise[..., None]
    out = f * (1 - mask) + res * mask
    im[y0:y1, x0:x1] = np.clip(out, 0, 255).astype(np.uint8)
    log['ripple'] = {'grain_std': round(g, 2), 'specks': int(rmm.sum())}

# ---------- 3. Светлый ореол по контуру детей на небе ----------
if 'halo' in STEPS:
    x0, y0, x1, y1 = 1400, 120, 3200, 1300
    roi = im[y0:y1, x0:x1].astype(np.float32)
    B, G, R = roi[..., 0], roi[..., 1], roi[..., 2]
    L = lum(roi.astype(np.uint8))
    sky = ((B - R > 12) & (L > 140)).astype(np.uint8)
    body = ((R - B > 10) | (L < 125)).astype(np.uint8)
    body = cv2.morphologyEx(body, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    S = (sky & (cv2.dilate(body, np.ones((15, 15), np.uint8)) == 0)).astype(np.float32)
    num = cv2.GaussianBlur(roi * S[..., None], (0, 0), 9); den = cv2.GaussianBlur(S, (0, 0), 9)[..., None]
    est = num / np.maximum(den, 1e-3)
    Lest = 0.114 * est[..., 0] + 0.587 * est[..., 1] + 0.299 * est[..., 2]
    band = (cv2.dilate(body, np.ones((11, 11), np.uint8)) > 0) & (body == 0) & (den[..., 0] > 0.02)
    exc = L - Lest
    a = np.clip(exc / 8.0, 0, 1) * band
    a = cv2.GaussianBlur(a.astype(np.float32), (0, 0), 0.6)
    out = roi * (1 - a[..., None]) + est * a[..., None]
    im[y0:y1, x0:x1] = np.clip(out, 0, 255).astype(np.uint8)
    log['halo'] = {'px': int((a > 0.3).sum())}

# ---------- 4. Сцепка рук: убрать мелкую «кашу», оставить крупные формы ----------
if 'clasp' in STEPS:
    x0, y0, x1, y1 = 2118, 885, 2245, 985
    roi = im[y0:y1, x0:x1].copy()
    f = roi.astype(np.float32)
    bil = cv2.bilateralFilter(roi, 7, 14, 3).astype(np.float32)
    # крупная форма: локальный контраст радиусом ~5 px (кисть против кисти), мелочь сглажена
    base = cv2.GaussianBlur(bil, (0, 0), 5)
    struct = bil + 0.45 * (bil - base)
    B, G, R = roi[..., 0].astype(int), roi[..., 1].astype(int), roi[..., 2].astype(int)
    skin = ((R - B > 10) | (lum(roi) < 125)).astype(np.uint8)
    skin = cv2.erode(skin, np.ones((5, 5), np.uint8))
    m = cv2.GaussianBlur(skin.astype(np.float32), (0, 0), 2.0)
    h, w = m.shape
    yy, xx = np.mgrid[0:h, 0:w]
    fall = np.clip(np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]) / 12.0, 0, 1)
    m = (m * fall)[..., None] * 0.85
    out = f * (1 - m) + struct * m
    im[y0:y1, x0:x1] = np.clip(out, 0, 255).astype(np.uint8)

# ---------- 5. Поднятая кисть мальчика: мизинец под третьим пальцем + пятно между пальцами ----------
if 'hand' in STEPS:
    # пятно-«прозрачность» между пальцами (2700..2712, 570..584) → тон ладони рядом
    sm = np.zeros(im.shape[:2], np.uint8)
    cv2.ellipse(sm, (2706, 577), (5, 6), 0, 0, 360, 255, -1)
    reg = im[560:600, 2690:2725].copy()
    reg = cv2.inpaint(reg, sm[560:600, 2690:2725], 4, cv2.INPAINT_TELEA)
    mm_ = cv2.GaussianBlur(sm[560:600, 2690:2725].astype(np.float32) / 255, (0, 0), 1.5)[..., None]
    im[560:600, 2690:2725] = np.clip(im[560:600, 2690:2725] * (1 - mm_) + reg * mm_, 0, 255).astype(np.uint8)
    # мизинец: копия третьего пальца, меньше и ниже
    fx0, fy0, fx1, fy1 = 2704, 562, 2740, 594
    patch = im[fy0:fy1, fx0:fx1].astype(np.float32)
    pb, pg, pr = patch[..., 0], patch[..., 1], patch[..., 2]
    alpha = np.clip(((pr - pb) - 8) / 30.0, 0, 1)
    ph, pw = alpha.shape
    yy, xx = np.mgrid[0:ph, 0:pw]
    # только сам третий палец: полоса вдоль его оси (от основания ~(2712,586) к кончику (2734,570))
    p0 = np.array([2711 - fx0, 586 - fy0], float); p1 = np.array([2735 - fx0, 571 - fy0], float)
    v = p1 - p0; t = ((xx - p0[0]) * v[0] + (yy - p0[1]) * v[1]) / (v @ v)
    dperp = np.abs((xx - p0[0]) * v[1] - (yy - p0[1]) * v[0]) / np.linalg.norm(v)
    alpha *= np.clip((7.0 - dperp) / 2.0, 0, 1) * np.clip((t + 0.05) / 0.25, 0, 1)
    sc, ang = 0.74, -15.0           # меньше и чуть круче вниз
    M = cv2.getRotationMatrix2D((float(p0[0]), float(p0[1])), ang, sc)
    dst_base = np.array([2712, 594], float)   # основание мизинца на кромке ладони
    M[:, 2] += dst_base - np.array([fx0, fy0]) - p0
    W_, H_ = 80, 60; ox, oy = 2690, 575
    M2 = M.copy(); M2[:, 2] += np.array([fx0 - ox, fy0 - oy])
    wp = cv2.warpAffine(patch, M2, (W_, H_), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    wa = cv2.warpAffine(alpha.astype(np.float32), M2, (W_, H_), flags=cv2.INTER_LINEAR)
    wa = cv2.GaussianBlur(wa, (0, 0), 0.5)[..., None]
    wp *= 0.93                       # чуть в тени соседнего пальца
    tgt = im[oy:oy + H_, ox:ox + W_].astype(np.float32)
    im[oy:oy + H_, ox:ox + W_] = np.clip(tgt * (1 - wa) + wp * wa, 0, 255).astype(np.uint8)

cv2.imwrite(OUT, im)
print(json.dumps(log, ensure_ascii=False))
