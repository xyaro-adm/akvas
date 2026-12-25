# Вариант 4 «Вода»: подготовка кадра к печати. Без генерации и перерисовки, без зеркала.
# Вход:  voda-upscale-4k.png — ИИ-восстановление средней полосы оригинала (voda-original.jpg 960×1280, полоса
#        voda-seredina.png, y 298–981), 4096×2925.
# Выход: voda-retush.png (без сжатия с потерями) — его берёт вёрстка.
#
# В дальней (верхней) зоне апскейл оставил артефакты: рыжие и бирюзовые точки на мелкой ряби и «червячки» —
# слишком чёткие извилистые блики. Ближняя рябь внизу чистая и не трогается.
#   1. Цветной шум: в дальней зоне цветовые каналы (a, b в Lab) заменяются медианой по окну CHROMA_K px. Яркость при
#      этом не меняется, поэтому рисунок ряби остаётся, уходят только цветные точки.
#   2. По всему кадру — только явные рыжие точки (b выше локальной медианы на WARM+ единиц): им тоже ставится
#      цвет медианы. В воде без людей рыжему неоткуда взяться.
#   3. «Червячки»: в дальней зоне лёгкое размытие яркости, гаусс σ = BLUR_S px (0,1 мм в печати), смешано на
#      BLUR_A. Дальняя рябь и в жизни мягче ближней, перспектива сохраняется.
# Дальняя зона: вес 1 до FAR0 высоты кадра, к FAR1 плавно сходит на нет.
# Запуск из этой папки: python3 -I prep-voda.py
import os
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
FAR0, FAR1 = 0.22, 0.50
CHROMA_K, WARM, BLUR_S, BLUR_A = 15, 12, 1.4, 0.6

def sm(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

def clean(rgb):
    H, W, _ = rgb.shape
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB)
    L, a, b = [lab[..., i].astype(np.float32) for i in range(3)]
    am = cv2.medianBlur(lab[..., 1], CHROMA_K).astype(np.float32)
    bm = cv2.medianBlur(lab[..., 2], CHROMA_K).astype(np.float32)
    far = (1 - sm(FAR0, FAR1, np.arange(H, dtype=np.float32) / H))[:, None] * np.ones((1, W), np.float32)
    warm = sm(WARM * 0.6, WARM, b - bm)                     # явные рыжие точки по всему кадру
    wc = np.maximum(far, warm)
    a2 = a + (am - a) * wc
    b2 = b + (bm - b) * wc
    Lb = cv2.GaussianBlur(L, (0, 0), BLUR_S)
    L2 = L + (Lb - L) * far * BLUR_A
    out = cv2.cvtColor(np.dstack([L2, a2, b2]).clip(0, 255).round().astype(np.uint8), cv2.COLOR_LAB2RGB)
    return out, far, warm

if __name__ == '__main__':
    src = np.asarray(Image.open(os.path.join(HERE, 'voda-upscale-4k.png')).convert('RGB'))
    out, far, warm = clean(src)
    Image.fromarray(out).save(os.path.join(HERE, 'voda-retush.png'), compress_level=6)
    d = np.abs(out.astype(int) - src.astype(int)).max(axis=2)
    print('voda-retush.png: рыжих точек вне дальней зоны исправлено %d px; изменение канала: медиана %d, 99 %% ≤ %d'
          % (int(((warm > 0.5) & (far < 0.5)).sum()), np.median(d), np.percentile(d, 99)))
