# Выгрузка на сайт: PNG-мастер 1600 → webp 1600 и 800 (те же размеры, что у «было»).
# 800: к «было-800» добавляется уменьшенная разница «стало − было», так что вне зоны правки
# PNG-800 тоже побитно равен «было-800». Лосси-webp добавляет свой шум ±1–2 уровня (замер печатается).
import os, io
import numpy as np, cv2
from PIL import Image
from common import *

Q = 86
m1600 = load(os.path.join(OUT, 'shchit-stalo-1600.png'))
B1600 = bylo()
B800 = load(os.path.join(PHOTO, 'shchit-bylo-800.webp'))
ch = np.load(os.path.join(WORK, 'm_changed.npy')).astype(bool)

delta = cv2.resize(m1600 - B1600, (800, 450), interpolation=cv2.INTER_AREA)
ch800 = cv2.resize(ch.astype(np.float32), (800, 450), interpolation=cv2.INTER_AREA) > 0
m800 = np.where(ch800[..., None], np.clip(np.round(B800 + delta), 0, 255), B800)
save(os.path.join(OUT, 'shchit-stalo-800.png'), m800)

for size, img, ref, zone in ((1600, m1600, B1600, ch), (800, m800, B800, ch800)):
    path = os.path.join(PHOTO, 'shchit-stalo-%d.webp' % size)
    Image.fromarray(img.astype(np.uint8)).save(path, 'WEBP', quality=Q, method=6)
    dec = load(path)
    d_png = np.abs(img - ref).max(2)[~zone]
    d_web = np.abs(dec - ref).max(2)[~zone]
    print('%d: %s, %d КБ | вне зоны правки: PNG макс. %d; webp средн. %.2f, 99 %% ≤ %d, макс. %d'
          % (size, os.path.relpath(path, ROOT), os.path.getsize(path) // 1024,
             d_png.max(), d_web.mean(), np.percentile(d_web, 99), d_web.max()))
