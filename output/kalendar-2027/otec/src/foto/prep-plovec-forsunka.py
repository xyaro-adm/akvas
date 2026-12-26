# «Пловец»: убрать форсунку в стене чаши справа от ребёнка (26.12: в раскладке стопкой она оказалась под «й»
# строки «Наслаждайтесь…» и читалась как грязь). Круг форсунки заменяется куском той же мозаики со сдвигом,
# при котором швы плитки совпадают (подбор по кольцу вокруг форсунки), край маски мягкий. Ребёнок и брызги не затронуты.
#   python3 -I prep-plovec-forsunka.py   (plovec-print.png → plovec-print.png, до ретуши — plovec-print-s-forsunkoj.png)
# prep-plovec.py вызывает этот шаг сам после записи plovec-print.png, так что пересборка фото форсунку не вернёт.
import numpy as np, cv2, os, shutil
D = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(D, 'plovec-print.png'); keep = os.path.join(D, 'plovec-print-s-forsunkoj.png')
import hashlib
mark = src + '.forsunka'                       # отпечаток уже обработанного файла: повторный запуск ничего не делает
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
if os.path.exists(mark) and open(mark).read().strip() == sha(src):
    print('форсунка уже убрана'); raise SystemExit
shutil.copy2(src, keep)
im = cv2.imread(keep).astype(np.float32)
CX, CY, R = 3436, 1839, 68                          # центр и радиус форсунки с ободом, px
yy, xx = np.mgrid[-130:131, -130:131]; rr = np.hypot(xx, yy)
ring = (rr > R + 4) & (rr < R + 40)
win = im[CY - 130:CY + 131, CX - 130:CX + 131]
best = []
for dy in range(-260, 261, 1):
    for dx in range(-260, 261, 1):
        if np.hypot(dx, dy) < 2.6 * R: continue
        s = im[CY + dy - 130:CY + dy + 131, CX + dx - 130:CX + dx + 131]
        if s.shape != win.shape: continue
        d = ((s[ring] - win[ring]) ** 2).mean()
        best.append((d, dx, dy))
best.sort(); d, dx, dy = best[0]
print('сдвиг', dx, dy, 'ошибка по кольцу %.1f' % d, 'следующие', best[1:4])
m = np.clip((R + 8 - rr) / 6, 0, 1).astype(np.float32)[..., None]   # 1 внутри, мягкий край 6 px
s = im[CY + dy - 130:CY + dy + 131, CX + dx - 130:CX + dx + 131]
# выровнять яркость куска по кольцу (свет по стене меняется)
gain = win[ring].mean(0) / np.maximum(s[ring].mean(0), 1)
out = im.copy(); out[CY - 130:CY + 131, CX - 130:CX + 131] = win * (1 - m) + (s * gain) * m
cv2.imwrite(src, np.clip(out, 0, 255).astype(np.uint8))
open(mark, 'w').write(sha(src))
cv2.imwrite('/tmp/claude-0/s/979590799962/scratchpad/kal/forsunka.png',
            np.concatenate([im[CY-150:CY+151, CX-150:CX+151], out[CY-150:CY+151, CX-150:CX+151]], 1).astype(np.uint8))
