# Маски: где «было» отличается от чистой стены (приборы, провода, шланги) и где на старом «стало» серый ящик.
import numpy as np, cv2
from common import *

B = bylo(); S = stalo_old()
Hh, Ww = B.shape[:2]

def rects(rs):
    m = np.zeros((Hh, Ww), np.uint8)
    for x0, y0, x1, y1 in rs: m[y0:y1, x0:x1] = 1
    return m

def poly(pts):
    m = np.zeros((Hh, Ww), np.uint8)
    cv2.fillPoly(m, [np.array(pts, np.int32)], 1)
    return m

# Зона, где на «было» висят приборы и идут провода/шланги (ручная разметка по кадру)
ROI = rects([
    (70, 200, 485, 655),       # пульт «Насос» с тенью и гофрами снизу
    (225, 180, 370, 290),      # концы металлорукавов, входивших в пульт «Насос»
    (280, 168, 965, 235),      # провода поверх приборов
    (485, 175, 965, 700),      # щит дозации, провода и бирки под ним
    (935, 285, 1135, 565),     # «Перелив»
    (1115, 275, 1262, 645),    # серый кабель между «Переливом» и «Таймером»
    (1238, 295, 1478, 570),    # «Таймер» с тенью справа
    (935, 520, 1410, 662),     # чёрные кабели под приборами
    (1262, 0, 1302, 335),      # белый кабель с потолка к таймеру
    (240, 560, 312, 800),      # гофра от пульта вниз за трубу
    (585, 560, 662, 885),      # прозрачный шланг дозатора
    (668, 560, 780, 870),      # жёлтый шланг дозатора
    (945, 520, 995, 700),      # шланг у «Перелива»
    (1335, 520, 1395, 800),    # чёрный кабель таймера вниз
    (655, 640, 1000, 700),     # провода над трубой справа от тройника
])
d = np.abs(cv2.GaussianBlur(B, (0, 0), 1.5) - cv2.GaussianBlur(S, (0, 0), 1.5)).max(2)
core = ((d > 11) & (ROI > 0)).astype(np.uint8)
core = cv2.morphologyEx(core, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
core = cv2.dilate(core, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) & ROI

# Серый ящик старого «стало» с антенной, тенью и двумя стойками-коробами вниз
OLDBOX = poly([(606, 176), (924, 168), (950, 190), (964, 200), (966, 628), (930, 630), (606, 626)])
OLDBOX |= rects([(822, 100, 852, 190),              # антенна
                 (734, 590, 782, 900), (796, 590, 846, 760)])  # стойки-короба (вниз за трубу)

# Трубы и арматура на переднем плане (по цвету, только низ кадра): синие ПВХ, тёмная арматура
hsv = cv2.cvtColor(B.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
isblue = lambda I, h: (I[..., 2] > I[..., 0] + 25) & (I[..., 2] > I[..., 1] + 8) & (h[..., 1] > 80)
hsvS = cv2.cvtColor(S.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
blue = isblue(B, hsv) | isblue(S, hsvS)   # на старом «стало» трубы без шлангов поверх
red = (B[..., 0] > B[..., 1] + 45) & (B[..., 0] > B[..., 2] + 45)
fg = (blue | red).astype(np.uint8)
# тёмная арматура под тройником: накидная гайка и кран (по кадру)
fg |= poly([(768, 812), (852, 812), (856, 900), (766, 900)])
# «не стена» на весь кадр: чтобы при заполнении кладки не брать куски труб, арматуры, лампы
yy = np.arange(Hh)[:, None]
nonwall = (blue | red | ((B.max(2) < 70) & (yy > 600)) | (B.min(2) > 235) | (yy < 70)).astype(np.uint8)
nonwall = cv2.dilate(cv2.morphologyEx(nonwall, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), np.ones((7, 7), np.uint8))
np.save(os.path.join(WORK, 'm_nonwall.npy'), nonwall)
fg[:600] = 0
fg[:, :560] = 0; fg[:, 1010:] = 0
fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
keep = np.zeros(n, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] > 300
fg = keep[lab].astype(np.uint8)

np.save(os.path.join(WORK, 'm_core.npy'), core)
np.save(os.path.join(WORK, 'm_oldbox.npy'), OLDBOX)
np.save(os.path.join(WORK, 'm_fg.npy'), fg)
vis = B.copy()
vis[core > 0] = vis[core > 0] * 0.4 + np.array([255, 60, 60]) * 0.6
vis[OLDBOX > 0] = vis[OLDBOX > 0] * 0.4 + np.array([60, 220, 60]) * 0.6
vis[fg > 0] = vis[fg > 0] * 0.4 + np.array([60, 60, 255]) * 0.6
save(os.path.join(WORK, 'masks_vis.png'), vis)
print('core', core.mean(), 'oldbox', OLDBOX.mean(), 'fg', fg.mean())
