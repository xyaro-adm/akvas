# «Смех» (кадр 04): убрать резкие светлые капли только под столбиком текста и под «2027». Без генерации: OpenCV inpaint.
import cv2, numpy as np, sys, json
SRC = '/home/user/akvas/output/kalendar-2027/otec/src/foto/smeh-04.jpg'
OUT = sys.argv[1]
im = cv2.imread(SRC); log = {}
rng = np.random.default_rng(4)
for name, (x0, y0, x1, y1) in {'text': (200, 520, 1660, 1210), 'year': (2840, 90, 3360, 340)}.items():
    roi = im[y0:y1, x0:x1].copy()
    L = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
    med = cv2.medianBlur(L, 21).astype(np.float32)
    sp = ((L.astype(np.float32) - med) > 16).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(sp)
    rm = np.zeros_like(sp); cnt = 0
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a > 450 or max(w, h) > 34: continue          # не трогаем пряди волос и крупные блики
        if a / float(w * h) < 0.3 and max(w, h) > 8: continue   # вытянутое — прядь
        rm[lab == i] = 1; cnt += 1
    rm = cv2.dilate(rm, np.ones((7, 7), np.uint8))
    out = cv2.inpaint(roi, rm * 255, 6, cv2.INPAINT_TELEA)
    m = cv2.GaussianBlur(rm.astype(np.float32), (0, 0), 1.2)[..., None]
    noise = rng.normal(0, 1.4, out.shape[:2]).astype(np.float32)[..., None]
    im[y0:y1, x0:x1] = np.clip(out.astype(np.float32) * 1 + noise * m, 0, 255).astype(np.uint8)
    log[name] = cnt
# блик на кончике пряди прямо под «2027» (3043, 239): гасим до тона пряди
sm = np.zeros(im.shape[:2], np.uint8); cv2.circle(sm, (3043, 239), 7, 255, -1)
im = cv2.inpaint(im, sm, 5, cv2.INPAINT_TELEA)
cv2.imwrite(OUT, im, [cv2.IMWRITE_JPEG_QUALITY, 95])
print(json.dumps(log))
