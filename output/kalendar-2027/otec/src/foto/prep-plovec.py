# Вариант 3 «Пловец»: подготовка кадра к печати. Без генерации и перерисовки, без зеркала, без ретуши фигуры.
# Вход:  plovec-upscale-4k.png (ИИ-апскейл оригинала plovec-original.jpg, 4096×3089, сверен с оригиналом в 100 %).
# Выход: plovec-print.png (без сжатия с потерями) — его берёт вёрстка.
#
# Единственная правка — избирательная цветовая коррекция синих тонов воды под охват ISO Coated v2 300 %.
# Замер (README, раздел «Вариант 3»): насыщенный синий воды (Oklab C ≈ 0,15–0,16, тон ≈ 251°) в печати теряет
# 13–15 % насыщенности, темнеет и чуть уходит в фиолет: на пробе вода (14,114,196) → (35,108,181), серее и лиловее.
# Поправка в Oklab (там тон синих не загибается в фиолет при снижении насыщенности):
#   - тон насыщенной воды на DH° к голубому;
#   - светлота самых насыщенных синих +DL (на пробе они темнеют сильнее всего);
#   - мягкое колено насыщенности выше KNEE: (C − KNEE) × (1 − COMP). Печать всё равно срежет лишнее, а колено
#     сохраняет разницу между светлыми и тёмными плитками мозаики, которую срез бы сплющил.
# Маска мягкая: насыщенность C от 0,07 до 0,11 и тон от 215° до 290°. Кожа (тёплая и в тени под водой, с малой
# насыщенностью), розовые очки, волосы и оранжевые отражения в маску не попадают.
#
# Точечная ретушь (по образцу «Смеха»): светлые пузырьки следа под столбиком текста. Столбик стоит внизу слева
# (VARIANTS[3] в lib.js: x 14, y 143 мм файла), след пузырьков от тела уходит вниз на x 65–120 мм и попадает
# под строки 1–3. Пузырёк под белым глифом даёт худшую точку контраста 1,9:1. Убираются только компактные светлые
# точки (пятно ярче локальной медианы на 28+, пик на 40+, площадь ≤ 250 px, не вытянутое, R > 55) внутри рамок
# глифов трёх строк, x ≥ 58 мм. Светлые швы мозаики вытянутые и голубые (R < 55), они остаются.
# Выше столбика и между ним и телом след не тронут. Кадр без сдвига (x 0, y 0, z 1): мм файла = px × 301 / 4096.
# Если раскладку «Пловца» поменяют, рамки BUBBLE_BOXES пересчитать.
# Раскладка v2 (26.12): столбик ушёл вправо, логотип встал внизу слева левее следа. Под рамками текста больше нет,
# поэтому ретушь откатили к кадру: BUBBLE_BOXES пустой, пузырьки следа на месте (цвет по-прежнему правит шаг 2).
#
# Круг критика 25.12 (README, «Вариант 3», «Правки по критику»): апскейл дорисовал лишнее в нескольких местах.
#   Шаг 1 (from_original): участки ORIG_PATCHES возвращаются к оригиналу. Оригинал растягивается Lanczos до размера
#     апскейла (×1,590 по ширине, ×1,599 по высоте: апскейл чуть вытянут по вертикали), сдвиг до пикселя уточняется
#     фазовой корреляцией по окрестности, резкость USM радиус 1,5 px / 60 %. Тон вклейки подгоняется по кольцу вокруг
#     участка (сдвиг среднего по каналам), зерно — по остатку высоких частот там же. Вклейка по мягкой маске,
#     растушёвка FEATHER px. Пальцы правой кисти в брызгах (апскейл слепил их в бурое пятно с чёрной точкой, у запястья
#     синие «зубья»), чёрная точка на правом предплечье, глаза за стёклами очков (апскейл дорисовал прищур
#     с ресницами), повтор дуг «((((» у отражения, гроздь колец «ooOo» над левой рукой.
#   Шаг 2 (bubble_chroma): в облаке пузырьков у тела и в следе под столбиком апскейл раскрасил пузырьки в зелёные
#     и розовые блёстки. Цвет (a, b в Lab) заменяется медианой по окну CHROMA_K px, яркость не трогается — как шаг 1
#     в prep-voda.py. Чтобы пузырьки остались белыми, светлым пикселям возвращается сдвиг цвета к белому, который
#     у пузырьков в оригинале: Δa = −0,20·dL, Δb = +0,17·dL, dL — превышение яркости над медианой (до 70). Замер на
#     оригинале: пузырьки с dL > 60 имеют a −16, b −30 при медиане вокруг a −2, b −42. Ребёнок (контур PLOVEC из
#     tools/proverka.py) исключён, кожа не меняется.
# Запуск из этой папки: python3 -I prep-plovec.py
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DH, DL, KNEE, COMP = -4.0, 0.02, 0.125, 0.4
MM = 301 / 4096                                       # мм файла шапки на пиксель кадра
# рамки глифов строк столбика, мм файла (x0, y0, x1, y1), с запасом 1 мм; слева от 58 мм пузырьков нет.
# Раскладка v1: [(58, 144.2, 117, 156.8), (58, 153.6, 121, 169.1), (58, 166.3, 108, 181.5)]; в v2 текста здесь нет
BUBBLE_BOXES = []

# Шаг 1: (что, форма, x0, y0, x1, y1) в px апскейла 4096×3089 (= px кадра; мм файла = px × 301 / 4096)
ORIG_PATCHES = [
    ('пальцы правой кисти в брызгах и запястье', 'rect', 2740, 795, 3135, 925),
    ('чёрная точка на правом предплечье', 'rect', 2570, 895, 2600, 925),
    ('глаз за левым стеклом очков', 'ellipse', 1550, 855, 1690, 965),
    ('глаз за правым стеклом очков', 'ellipse', 1785, 800, 1945, 910),
    ('повтор дуг у отражения', 'rect', 1100, 545, 1310, 610),
    # найдено при проверке правок: вытянутые пузырьки над левой рукой апскейл превратил в гроздь колец «ooOo»
    ('кольца вместо пузырьков над левой рукой', 'rect', 895, 808, 1060, 880),
]
FEATHER, GROW, USM_R, USM_A = 25, 10, 1.5, 0.6     # растушёвка, запас прямоугольника наружу, резкость вклейки
# Шаг 2: облако пузырьков, мм файла (x0, y0, x1, y1): над рукой, под рукой и у тела, след под столбиком
CLOUD_BOXES = [(42, 60, 112, 92), (55, 90, 125, 145), (60, 140, 125, 185)]
CLOUD_FEATHER, CHROMA_K, WHITE_A, WHITE_B = 3.0, 21, -0.20, 0.17

M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]])
iM1, iM2 = np.linalg.inv(M1), np.linalg.inv(M2)

def s2l(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def l2s(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055) * 255

def sm(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

def correct(rgb8):
    """rgb8: (N, 3) uint8 → (N, 3) uint8 и вес маски (N,)"""
    ok = np.cbrt(s2l(rgb8.astype(np.float64)) @ M1.T) @ M2.T
    L, C, h = ok[:, 0], np.hypot(ok[:, 1], ok[:, 2]), np.degrees(np.arctan2(ok[:, 2], ok[:, 1])) % 360
    w = sm(0.07, 0.11, C) * sm(215, 232, h) * (1 - sm(272, 290, h))
    L2 = L + DL * w * sm(0.11, 0.16, C)
    C2 = np.where(C > KNEE, C - (C - KNEE) * COMP * w, C)
    hr = np.radians(h + DH * w)
    ok2 = np.stack([L2, C2 * np.cos(hr), C2 * np.sin(hr)], -1)
    out = l2s(((ok2 @ iM2.T) ** 3) @ iM1.T)
    return np.clip(out + 0.5, 0, 255).astype(np.uint8), w

def polygon_plovec():
    import importlib.util, sys
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location('proverka', os.path.join(HERE, '..', 'tools', 'proverka.py'))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return np.array(mod.PLOVEC, np.int32)

def from_original(up, log):
    """Шаг 1. up: uint8 RGB апскейла → uint8 RGB с вклейками из оригинала."""
    import cv2
    H, W, _ = up.shape
    orig = np.asarray(Image.open(os.path.join(HERE, 'plovec-original.jpg')).convert('RGB'))
    big = cv2.resize(orig, (W, H), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    out = up.astype(np.float32)
    gu = cv2.cvtColor(up, cv2.COLOR_RGB2GRAY).astype(np.float32)
    gb = cv2.cvtColor(np.clip(big, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    rng = np.random.default_rng(25)
    hp = lambda g: g - cv2.GaussianBlur(g, (0, 0), 1.2)
    for name, shape, x0, y0, x1, y1 in ORIG_PATCHES:
        m = 3 * FEATHER + GROW
        X0, Y0, X1, Y1 = max(0, x0 - m), max(0, y0 - m), min(W, x1 + m), min(H, y1 + m)
        # сдвиг оригинала до пикселя: фазовая корреляция по окну 320 px вокруг участка
        cx, cy, R = (x0 + x1) // 2, (y0 + y1) // 2, 160
        a, b = gb[cy - R:cy + R, cx - R:cx + R], gu[cy - R:cy + R, cx - R:cx + R]
        (dx, dy), resp = cv2.phaseCorrelate(a, b, cv2.createHanningWindow((2 * R, 2 * R), cv2.CV_32F))
        if resp < 0.15 or abs(dx) > 3 or abs(dy) > 3:
            dx = dy = 0.0
        T = np.float32([[1, 0, dx - X0], [0, 1, dy - Y0]])
        P = cv2.warpAffine(big, T, (X1 - X0, Y1 - Y0), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        P = P + USM_A * (P - cv2.GaussianBlur(P, (0, 0), USM_R))
        U = out[Y0:Y1, X0:X1]
        mask = np.zeros((Y1 - Y0, X1 - X0), np.float32)
        if shape == 'rect':
            cv2.rectangle(mask, (x0 - X0 - GROW, y0 - Y0 - GROW), (x1 - X0 + GROW, y1 - Y0 + GROW), 1, -1)
        else:
            cv2.ellipse(mask, ((x0 + x1) // 2 - X0, (y0 + y1) // 2 - Y0), ((x1 - x0) // 2, (y1 - y0) // 2), 0, 0, 360, 1, -1)
        mask = cv2.GaussianBlur(mask, (0, 0), FEATHER / 3)
        ring = (mask > 0.02) & (mask < 0.5)                       # переход и край: по нему подгоняются тон и зерно
        off = U[ring].mean(0) - P[ring].mean(0)
        P = P + off
        su = hp(cv2.cvtColor(np.clip(U, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32))[ring].std()
        sp = hp(cv2.cvtColor(np.clip(P, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32))[ring].std()
        grain = 0.0
        if su > sp * 1.05:                                        # вклейка глаже апскейла — добавить зерно
            n = cv2.GaussianBlur(rng.standard_normal(mask.shape).astype(np.float32), (0, 0), 0.6)
            grain = float(np.sqrt(su ** 2 - sp ** 2))
            P = P + (n / n.std() * grain)[..., None]
        out[Y0:Y1, X0:X1] = U * (1 - mask[..., None]) + P * mask[..., None]
        log.append('%s: сдвиг оригинала %+.1f/%+.1f px (корреляция %.2f), тон %+.1f/%+.1f/%+.1f, зерно апскейла %.1f, '
                   'вклейки %.1f, добавлено %.1f' % (name, dx, dy, resp, *off, su, sp, grain))
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)

def bubble_chroma(img, log):
    """Шаг 2. Медиана цвета в облаке пузырьков, пузырьки белые, ребёнок исключён."""
    import cv2
    H, W, _ = img.shape
    zone = np.zeros((H, W), np.float32)
    for x0, y0, x1, y1 in CLOUD_BOXES:
        zone[int(y0 / MM):int(y1 / MM), int(x0 / MM):int(x1 / MM)] = 1
    zone = cv2.GaussianBlur(zone, (0, 0), CLOUD_FEATHER / MM / 3)
    child = np.zeros((H, W), np.uint8)
    cv2.fillPoly(child, [polygon_plovec()], 1)
    child = cv2.GaussianBlur(child.astype(np.float32), (0, 0), 2)
    w = zone * (1 - np.clip(child * 2, 0, 1))
    ys, xs = np.where(w > 0.001)
    Y0, Y1, X0, X1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    lab = cv2.cvtColor(img[Y0:Y1, X0:X1], cv2.COLOR_RGB2LAB)
    L = lab[..., 0].astype(np.float32)
    dL = np.clip(L - cv2.medianBlur(lab[..., 0], CHROMA_K).astype(np.float32), 0, 70)
    a2 = cv2.medianBlur(lab[..., 1], CHROMA_K).astype(np.float32) + WHITE_A * dL
    b2 = cv2.medianBlur(lab[..., 2], CHROMA_K).astype(np.float32) + WHITE_B * dL
    ww = w[Y0:Y1, X0:X1]
    new = lab.astype(np.float32)
    new[..., 1] += (a2 - new[..., 1]) * ww
    new[..., 2] += (b2 - new[..., 2]) * ww
    out = img.copy()
    out[Y0:Y1, X0:X1] = cv2.cvtColor(np.clip(new + 0.5, 0, 255).astype(np.uint8), cv2.COLOR_LAB2RGB)
    dev = np.hypot(lab[..., 1].astype(np.float32) - new[..., 1], lab[..., 2].astype(np.float32) - new[..., 2])[ww > 0.5]
    log.append('облако пузырьков: в зоне %.1f Мпикс, сдвиг цвета Lab ab медиана %.1f, 99 %% ≤ %.1f'
               % ((ww > 0.5).sum() / 1e6, np.median(dev), np.percentile(dev, 99)))
    return out

if __name__ == '__main__':
    import sys
    # --bez-cveta путь.png — та же ретушь пузырьков без цветовой поправки: «до» для цветопробы (README)
    plain = sys.argv[sys.argv.index('--bez-cveta') + 1] if '--bez-cveta' in sys.argv else None
    src = np.asarray(Image.open(os.path.join(HERE, 'plovec-upscale-4k.png')).convert('RGB'))
    H, W, _ = src.shape
    log = []
    up = bubble_chroma(from_original(src, log), log)
    print('\n'.join(log))
    out = np.empty_like(src); wmap = np.zeros((H, W), np.float32)
    if plain:
        out[:] = up
    else:
        for y in range(0, H, 256):
            o, w = correct(up[y:y + 256].reshape(-1, 3))
            out[y:y + 256] = o.reshape(-1, W, 3); wmap[y:y + 256] = w.reshape(-1, W)
    # пузырьки под столбиком
    import cv2
    # пузырёк: компактное светлое пятно (пик ярче медианы на 40+, площадь ≤ 250 px, не вытянутое) с красным каналом > 55;
    # светлые швы мозаики — вытянутые и голубые (R < 55), их не трогаем
    g = cv2.cvtColor(out, cv2.COLOR_RGB2GRAY)
    d = g.astype(np.int16) - cv2.medianBlur(g, 21).astype(np.int16)
    n, lab, st, _ = cv2.connectedComponentsWithStats((d > 28).astype(np.uint8))
    peak = np.zeros(n); np.maximum.at(peak, lab.ravel(), d.ravel())
    rsum = np.bincount(lab.ravel(), out[..., 0].ravel().astype(np.float64), n) / np.maximum(st[:, 4], 1)
    w_, h_ = st[:, 2], st[:, 3]
    keep = (peak > 40) & (st[:, 4] <= 250) & (np.maximum(w_, h_) <= 3 * np.minimum(w_, h_) + 2) & (rsum > 55)
    keep[0] = False
    box = np.zeros((H, W), bool)
    for x0, y0, x1, y1 in BUBBLE_BOXES:
        box[int(y0 / MM):int(y1 / MM), int(x0 / MM):int(x1 / MM)] = True
    m = keep[lab] & box
    m = cv2.dilate(m.astype(np.uint8), np.ones((3, 3), np.uint8))
    out = cv2.inpaint(out, m, 3, cv2.INPAINT_TELEA)
    print('пузырьков под столбиком убрано: %d' % (len(np.unique(lab[keep[lab] & box]))))
    if plain:
        Image.fromarray(out).save(plain, compress_level=1); print('без цветовой поправки →', plain); sys.exit()
    Image.fromarray(out).save(os.path.join(HERE, 'plovec-print.png'), compress_level=6)
    d = np.abs(out.astype(int) - src.astype(int)).max(axis=2)
    print('plovec-print.png: в маске %.1f %% кадра (w > 0,05); изменение канала: медиана %d, 99 %% ≤ %d, макс. %d'
          % ((wmap > 0.05).mean() * 100, np.median(d), np.percentile(d, 99), d.max()))
    # 26.12: форсунка в стене чаши под строкой «Наслаждайтесь…» (раскладка стопкой) — убрать
    import subprocess; subprocess.run([sys.executable, '-I', os.path.join(HERE, 'prep-plovec-forsunka.py')], check=True)
