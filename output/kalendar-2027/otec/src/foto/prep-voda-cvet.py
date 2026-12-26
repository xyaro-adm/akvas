# Вода в сгенерированных кадрах «Прыжок» и «Смех» под фото отца (plovec-original, voda-original).
# Цель в Lab по фото отца: светлота воды ~48–55, хрома ~40–50, угол тона ~265° (лазурь). Исходники не меняются.
# 26.12, круг 1: сдвиг тона → Миша: «Прыжок» тёмный, как болото; в «Смехе» осталась зелень.
# Круг 2: HSV по пикселям → зелёная кайма у волос и бортика, серые пятна боке (тон смешивался через зелёный).
# Круг 3 (этот): вода окрашивается целиком в Lab (светлота сохраняет рисунок ряби, тон и хрома задаются),
# смешение исходника и окраски идёт по маске области: «Смех» — всё, кроме фигуры девочки; «Прыжок» — ниже линии
# воды и правее стыка стенки чаши с водой. Пряди волос, кожа, отражения детей и бортика (оранжево-бежевые тона)
# защищены по пикселю, белые блики остаются белыми.
#   python3 -I prep-voda-cvet.py
import cv2, numpy as np, os
D = os.path.dirname(os.path.abspath(__file__))
ANG_T, C_T = 240.0, 27.0          # круг 4: «вода реактивная» → чистая бирюзово-голубая вода с поверхности, хрома как у реальной воды бассейна, не подводной съёмки

def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def lab_of(p):
    bgr = cv2.imread(os.path.join(D, p)).astype(np.float32) / 255
    return cv2.cvtColor(bgr, cv2.COLOR_BGR2Lab)

def warm_mask(lab):
    """кожа, волосы, бежевый камень и их отражения: угол тона 0–95° (и 340–360°) при заметной хроме"""
    a, b = lab[..., 1], lab[..., 2]
    C = np.hypot(a, b); ang = np.degrees(np.arctan2(b, a)) % 360
    ang2 = np.where(ang > 330, ang - 360, ang)
    return (1 - smooth(ang2, 92, 104)) * smooth(ang2, -32, -20) * smooth(C, 7, 13)

def colorize(lab, region, L_med_t, spread=1.08, ang_t=None, c_t=None):
    ang_t = ANG_T if ang_t is None else ang_t
    c_t = C_T if c_t is None else c_t
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    C = np.hypot(a, b); ang = np.degrees(np.arctan2(b, a)) % 360
    m = region > 0.6
    Lm, Cm = np.median(L[m]), np.median(C[m])
    L2 = np.clip(L_med_t + (L - Lm) * spread, 0, 100)
    k = (0.85 + 0.15 * np.clip(C / max(Cm, 1), 0, 2)) * (1 - 0.75 * smooth(L2, 82, 99)) * smooth(L2, 4, 18)
    C2 = c_t * k
    d = ((ang - ang_t + 180) % 360) - 180
    ang_n = np.radians(ang_t + np.clip(0.2 * d, -8, 8))
    out = np.stack([L2, C2 * np.cos(ang_n), C2 * np.sin(ang_n)], -1).astype(np.float32)
    return out, Lm, Cm

def finish(lab, out, w, dst, info):
    w3 = w[..., None]
    res = lab * (1 - w3) + out * w3
    bgr = cv2.cvtColor(res.astype(np.float32), cv2.COLOR_Lab2BGR)
    cv2.imwrite(os.path.join(D, dst), np.clip(bgr * 255 + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 96])
    m = w > 0.6
    print(dst, info, 'вода %.0f %% кадра: L %.1f→%.1f, хрома %.1f→%.1f' % (
        100 * m.mean(), np.median(lab[..., 0][m]), np.median(res[..., 0][m]),
        np.median(np.hypot(lab[..., 1], lab[..., 2])[m]), np.median(np.hypot(res[..., 1], res[..., 2])[m])))

# ---------- «Смех»: всё, кроме фигуры девочки ----------
lab = lab_of('smeh-04-retush.jpg'); H, W = lab.shape[:2]
warm = warm_mask(lab)
fig = (warm > 0.5).astype(np.uint8) * 255
fig = cv2.morphologyEx(fig, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))     # без отдельных прядей
fig = cv2.morphologyEx(fig, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
n, lbl, st, _ = cv2.connectedComponentsWithStats(fig)
keep = np.zeros_like(fig)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] > 0.02 * H * W: keep[lbl == i] = 255           # только крупное: фигура
ff = keep.copy(); msk = np.zeros((H + 2, W + 2), np.uint8)                       # залить дыры (глаза, рот, купальник)
cv2.floodFill(ff, msk, (0, 0), 255); keep = keep | cv2.bitwise_not(ff)
keep = cv2.dilate(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
figure = cv2.GaussianBlur(keep.astype(np.float32) / 255, (0, 0), 4)
cv2.imwrite('/tmp/claude-0/s/979590799962/scratchpad/kal/smeh-figura.png', (figure * 255).astype(np.uint8))
# тёплое вне фигуры: пряди держим чётко, крупные пятна (размытый край бассейна сверху) — с мягким краем
w8 = (warm * 255).astype(np.uint8)
blobs = cv2.morphologyEx(w8, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))).astype(np.float32) / 255
protect = np.maximum(np.clip(warm - blobs, 0, 1), cv2.GaussianBlur(blobs, (0, 0), 18))
protect = cv2.GaussianBlur(protect.astype(np.float32), (0, 0), 0.8)
# внутри фигуры перекрашиваем только явную воду: бирюза-голубой тон, светлая, не тёплая (купальник тёмный, не трогаем)
L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
ang = np.degrees(np.arctan2(b, a)) % 360
teal = smooth(ang, 140, 160) * (1 - smooth(ang, 285, 300)) * smooth(np.hypot(a, b), 3, 6) * smooth(L, 38, 48) * (1 - warm)
region = (1 - figure) * (1 - protect) + figure * teal
out, Lm, Cm = colorize(lab, region, L_med_t=63, spread=1.0, ang_t=247, c_t=27)
finish(lab, out, region, 'smeh-04-voda.jpg', 'исх. L %.1f C %.1f' % (Lm, Cm))

# ---------- «Прыжок»: ниже линии воды, правее стыка стенки с водой ----------
lab = lab_of('pryzhok-a-retush.jpg'); H, W = lab.shape[:2]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
y_far = 0.676 * H                                     # дальний край воды
x0, y0, slope = 1469.0, 1587.0, 0.685                 # стык стенки чаши с водой: (1469,1587)–(1250,1737) и дальше вниз
y_wall = np.where(xx < x0, y0 + (x0 - xx) * slope, y_far)
geo = smooth(yy - y_far, -3, 6) * smooth(yy - y_wall, -4, 8)
warm = warm_mask(lab)
region = geo * (1 - cv2.GaussianBlur(warm.astype(np.float32), (0, 0), 0.8))
t = np.clip((yy - y_far) / (H - y_far), 0, 1)                      # 0 — дальний край, 1 — низ кадра
ang_g = 247 - 13 * t; c_g = 22 + 8 * t
out, Lm, Cm = colorize(lab, region, L_med_t=52, spread=1.05, ang_t=ang_g, c_t=c_g)
out[..., 0] = np.clip(out[..., 0] + 7 * t ** 1.5, 0, 100)                 # мелкая часть у камеры светлее
finish(lab, out, region, 'pryzhok-a-voda.jpg', 'исх. L %.1f C %.1f' % (Lm, Cm))
