# Чистая стена: «было» без четырёх приборов, проводов и шлангов.
# 1) где на «было» приборы — берём стену со старого «стало» (кадр того же размера и геометрии, приборы там уже убраны);
# 2) серый ящик старого «стало» с антенной, тенью и стойками-коробами заменяем кладкой: кадр выпрямляется
#    в плоскость стены (1 px = 1 мм, по камере из calib.py), дыра заполняется блоками той же кладки со сдвигом
#    на целое число блоков (ряды и швы совпадают), стык сглаживается Пуассоном, всё возвращается в кадр;
# 3) вне зоны правки — пиксели «было» без изменений.
import numpy as np, cv2
from common import *
from membrane import membrane

B = bylo(); S = stalo_old()
core = np.load(os.path.join(WORK, 'm_core.npy'))
oldbox = np.load(os.path.join(WORK, 'm_oldbox.npy'))
fg = np.load(os.path.join(WORK, 'm_fg.npy'))
c = cam(); Hw = np.array(c['Hw'])
Hh, Ww = B.shape[:2]

# --- 1. стена со старого «стало» в зоне приборов, мягкий край 3 px внутрь маски
# у старого «стало» местами чуть другой тон: гладкая поправка по краю маски, чтобы не было ступенек яркости
corr = membrane(cv2.GaussianBlur(B, (0, 0), 2) - cv2.GaussianBlur(S, (0, 0), 2), core, ring=3, iters=400)
S1 = S + corr * (core[..., None] > 0)
inner = cv2.erode(core, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
a1 = cv2.GaussianBlur(inner.astype(np.float32), (0, 0), 1.6)
a1 = np.maximum(a1, inner) * core            # вне маски строго 0
P = B * (1 - a1[..., None]) + S1 * a1[..., None]
# трубы и арматура в колонне старого ящика — пиксели «было» (на старом «стало» за ними стойки-короба)
P[(fg > 0) & (oldbox > 0)] = B[(fg > 0) & (oldbox > 0)]
a1 = np.where((fg > 0) & (oldbox > 0), 0, a1)

# --- 2. дыра на месте старого ящика (без труб переднего плана)
hole = (oldbox > 0) & (fg == 0)
hole = cv2.dilate(hole.astype(np.uint8), np.ones((5, 5), np.uint8)) & (fg == 0)

X0, X1, Y0, Y1 = -1300, 660, -980, 520         # окно стены, мм
Wr, Hr = X1 - X0, Y1 - Y0
T = np.array([[1, 0, X0], [0, -1, Y1], [0, 0, 1]], float)   # пиксель выпрямленной стены → (X, Y) мм
M = Hw @ T                                      # выпрямленная → кадр
rect = cv2.warpPerspective(P, M, (Wr, Hr), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT, borderValue=(-1, -1, -1))
inside = cv2.warpPerspective(np.ones((Hh, Ww), np.uint8), M, (Wr, Hr), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP)
hr = cv2.warpPerspective(hole, M, (Wr, Hr), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP)
nonwall = np.load(os.path.join(WORK, 'm_nonwall.npy'))
fr = cv2.warpPerspective(np.maximum(fg, nonwall).astype(np.uint8), M, (Wr, Hr), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP)
# источник годен, если это стена в кадре, не дыра, не труба и не зона бывших приборов слишком далеко от края кадра
valid = (inside > 0) & (hr == 0) & (cv2.dilate(fr, np.ones((9, 9), np.uint8)) == 0)
valid = cv2.erode(valid.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
Yr = Y1 - np.arange(Hr)[:, None]
valid &= (Yr < 340) & (Yr > -900)               # не брать верхний ряд у потолка с лампой и пол

# сдвиги на целое число блоков (400 × 200 мм, перевязка в полблока): ближние сначала
# справа от ящика кладка на кадре ровнее (швы по камере сходятся до 2–5 мм), слева на месте бывших приборов
# сгенерированная стена со швами, уехавшими на 15 мм, поэтому источники справа идут первыми
shifts = [(400, 0), (600, 200), (600, -200), (800, 0), (1000, 200), (1000, -200), (200, 400), (200, -400),
          (0, 400), (0, -400), (-400, 0), (-600, 200), (-600, -200), (-200, 400), (-200, -400), (-800, 0)]
# переносим только детали (швы, фактуру, пятна); общий тон дыры — гладкая интерполяция окружающей стены
from membrane import pullpush
sig = 22
vf = valid.astype(np.float32)
rc = np.clip(rect, 0, 255)
Lsrc = cv2.GaussianBlur(rc * vf[..., None], (0, 0), sig) / (cv2.GaussianBlur(vf, (0, 0), sig)[..., None] + 1e-4)
detail = rc - Lsrc
Ltgt = pullpush(Lsrc, vf * (hr == 0))
fill = rc.copy(); todo = hr > 0
src_id = np.full((Hr, Wr), -1, np.int16)
ys, xs = np.nonzero(todo)
for k, (dx, dy) in enumerate(shifts):
    sx = xs + dx; sy = ys - dy                  # Y вверх → строки вниз
    ok = (sx >= 0) & (sx < Wr) & (sy >= 0) & (sy < Hr)
    ok[ok] &= valid[sy[ok], sx[ok]]
    fill[ys[ok], xs[ok]] = Ltgt[ys[ok], xs[ok]] + detail[sy[ok], sx[ok]]
    src_id[ys[ok], xs[ok]] = k
    xs, ys = xs[~ok], ys[~ok]
    if len(xs) == 0: break
print('не заполнено пикселей:', len(xs))
np.save(os.path.join(WORK, 'src_id.npy'), src_id)

# Пуассон: заполнение + гармоническая поправка по краю дыры (то же, что клонирование по градиентам)
m = cv2.dilate(hr, np.ones((7, 7), np.uint8)) & (inside > 0)
srcf = np.clip(fill, 0, 255); dstf = np.clip(rect, 0, 255)
h = membrane(cv2.GaussianBlur(dstf, (0, 0), 1.5) - cv2.GaussianBlur(srcf, (0, 0), 1.5), m, ring=3, iters=600)
fill2 = np.where(m[..., None] > 0, srcf + h, dstf)

# обратно в кадр
back = cv2.warpPerspective(fill2, np.linalg.inv(M), (Ww, Hh), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
a2 = cv2.GaussianBlur(cv2.erode(hole, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.2)
a2 = np.maximum(a2, cv2.erode(hole, np.ones((5, 5), np.uint8))) * hole
P2 = P * (1 - a2[..., None]) + back * a2[..., None]

edit = np.maximum(a1, a2)  # зона правки чистой стены (0 — пиксели «было»)
np.save(os.path.join(WORK, 'clean.npy'), P2.astype(np.float32))
np.save(os.path.join(WORK, 'edit_clean.npy'), edit.astype(np.float32))
save(os.path.join(WORK, 'clean.png'), P2)
save(os.path.join(WORK, 'rect_fill.png'), fill2)
vis = np.clip(rect, 0, 255); vis[hr > 0] = vis[hr > 0] * 0.5 + np.array([0, 255, 0]) * 0.5
save(os.path.join(WORK, 'rect_hole.png'), vis)
print('ok')
