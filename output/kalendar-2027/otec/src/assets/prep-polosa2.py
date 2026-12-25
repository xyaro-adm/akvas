# Полоса 2: кадр монтажа плёнки — плотный кроп и мягкая чистка «голубизны». Без генерации.
# python3 -I prep-polosa2.py  →  assets/polosa2-montazh.jpg
# Рабочий у стенки: в исходнике рост 580 px (голова y≈893, стопы y≈1472, x 1330–1645).
# Масштаб 19,3 px/мм → рост 30 мм в печати. Окно картинки в полосе 112×62 мм → 2162×1197 px.
import os, cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '../../../../foto-v3/montazh-plenka.jpg')
OUT = os.path.join(HERE, 'polosa2-montazh.jpg')
K = 19.3                       # px исходника на мм печати
W, H = 112, 62                 # окно картинки, мм
X_WORKER, Y_HEAD = 46, 16      # центр рабочего по x и макушка по y в мм полосы
x0 = int(round(1490 - X_WORKER * K)); y0 = int(round(893 - Y_HEAD * K))
im = cv2.imread(SRC)
crop = im[y0:y0 + int(round(H * K)), x0:x0 + int(round(W * K))]
# «Голубизна»: плёнка (0,154,247) вне охвата CMYK и перетягивает полосу. В Lab у синих снижаем насыщенность на 30 %
# и чуть темним светлые синие; белые стены, красная плитка и тёмная спецовка почти не меняются.
lab = cv2.cvtColor(crop, cv2.COLOR_BGR2LAB).astype(np.float32)
L, a, b = lab[..., 0] * 100 / 255, lab[..., 1] - 128, lab[..., 2] - 128
C = np.hypot(a, b); h = (np.degrees(np.arctan2(b, a)) + 360) % 360
w = np.clip((C - 12) / 25, 0, 1) * np.clip(1 - np.abs(h - 268) / 45, 0, 1)   # вес «синести»
k = 1 - 0.30 * w
a2, b2 = a * k, b * k
L2 = L - 6 * w * np.clip((L - 40) / 40, 0, 1)
out = np.dstack([L2 * 255 / 100, a2 + 128, b2 + 128]).clip(0, 255).astype(np.uint8)
out = cv2.cvtColor(out, cv2.COLOR_LAB2BGR)
cv2.imwrite(OUT, out, [cv2.IMWRITE_JPEG_QUALITY, 95])
print('кроп', x0, y0, out.shape[1], out.shape[0], '→', OUT)
