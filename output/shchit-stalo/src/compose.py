# Сборка кадра «стало»: чистая стена (cleanplate.py → retouch.py) + рендер щита и дозаторов
# (output/korpus-3d/src/render-stalo.cjs: beauty, lcd, mask — R дверца, G перед трубой, B на стене; shade).
# Всё смешивание в линейном свете. Вне зоны правки кадр побитно равен «было» (проверка в конце).
import os, json
import numpy as np, cv2
from PIL import Image
from common import *

R = os.path.join(WORK, 'render')
cfg = json.load(open(os.path.join(R, 'cfg.json')))
vx, vy, vw, vh = cfg['view']
H, W = 900, 1600

def lin(a):    # sRGB 0..1 → линейный
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
def srgb(a):
    a = np.clip(a, 0, None)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)

def place(img):
    """Окно рендера → полный кадр 1600×900 (вне окна нули)."""
    out = np.zeros((H, W) + img.shape[2:], np.float32)
    out[vy:vy + vh, vx:vx + vw] = img
    return out

def down(path, premul=True):
    """PNG прохода (окно в k раз крупнее) → окно кадра, усреднение по площади в линейном свете."""
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255
    rgb, al = lin(a[..., :3]), a[..., 3:]
    if premul:
        rgb = rgb * al
    s = cv2.resize(np.dstack([rgb, al]), (vw, vh), interpolation=cv2.INTER_AREA)
    return place(s[..., :3]), place(s[..., 3])

B = bylo()                                         # 0..255
P = np.clip(np.load(os.path.join(WORK, 'clean2.npy')), 0, 255)
edit = np.load(os.path.join(WORK, 'edit_clean2.npy'))
fg = np.load(os.path.join(WORK, 'm_fg.npy')).astype(np.float32)
Pl = lin(P / 255)

# ---------- 1. освещение стены: тень от трубки и рассеянная (контактная) тень
sh = np.asarray(Image.open(os.path.join(R, 'shade.png')).convert('RGB')).astype(np.float32) / 255
sh = place(cv2.resize(sh, (vw, vh), interpolation=cv2.INTER_AREA))
inwin = np.zeros((H, W), np.float32); inwin[vy:vy + vh, vx:vx + vw] = 1
Rt = np.where(inwin > 0, sh[..., 0], 1)            # свет трубки за щитом / без щита
Ao = np.where(inwin > 0, sh[..., 1], 1)            # рассеянный свет за щитом / без щита
D = sh[..., 2]                                     # прямой свет трубки на стене (отн.)
Rt = cv2.GaussianBlur(Rt, (0, 0), 2.0)             # 48 точек трубки → убрать ступеньки полутени
Ao = cv2.GaussianBlur(Ao, (0, 0), 1.2)
# доля трубки в освещении стены: D / (D + рассеянный); рассеянный берём как долю от D на высоте щита
bx, by = cfg['box']['X'], cfg['box']['Y']
Dref = np.median(D[300:330, 620:650])              # стена слева от щита, середина его высоты
TUBE = 0.8                                        # трубка — не точка: диффузор и потолок подсвечивают тень
wgt = D / (D + 0.5 * Dref + 1e-6)
Mt = 1 - TUBE * wgt * (1 - Rt)                     # тень от трубки
M = Mt * (0.25 + 0.75 * Ao)                         # контактная тень: рассеянный свет закрыт не весь (свет от пола, бликов)
# к краям окна рендера тень гасим в 1, чтобы за окном кадр не менялся
fade = np.ones((H, W), np.float32)
fade[:] = 0; fade[vy:vy + vh, vx:vx + vw] = 1
fade = cv2.GaussianBlur(cv2.erode(fade, np.ones((61, 61), np.uint8)), (0, 0), 14)
M = 1 - (1 - M) * fade
# трубы стоят перед стеной на 60…130 мм: контактная тень гофр до них не достаёт, остаётся тень от трубки
Mt = 1 - (1 - cv2.GaussianBlur(Mt, (0, 0), 4)) * fade
fgw = cv2.GaussianBlur(fg, (0, 0), 1.0)
M = M * (1 - fgw) + Mt * fgw
Pl_sh = Pl * M[..., None]

# ---------- 2. щит: цвет, яркость, свечение экрана
col, al = down(os.path.join(R, 'beauty.png'))      # премультиплицированный линейный цвет
lcd, _ = down(os.path.join(R, 'lcd.png'), premul=False)
mk, _ = down(os.path.join(R, 'mask.png'))          # доли покрытия: R дверца, G перед трубой, B лежит на стене
mk = np.clip(srgb(mk), 0, 1)                       # маска рисовалась чистыми цветами: вернуть доли из sRGB
door, front, onwall = mk[..., 0], mk[..., 1], mk[..., 2]

# баланс белого и экспозиция: белый пластик в этом свете как светло-серый корпус «Перелива»,
# только светлее (белый ABS против серого RAL 7035): цель для лицевой полосы козырька — G ≈ 180
vis = (al > 0.99) & (door < 0.01) & (onwall < 0.01) & (front < 0.01)
dys, dxs = np.where((al > 0.5) & (door > 0.5))
dy0, dx0, dx1 = dys.min(), dxs.min(), dxs.max()
probe = np.zeros_like(vis)                          # лицевая полоса козырька над дверцей, между логотипом и «PRO Cl»
probe[dy0 - 22:dy0 - 6, int(dx0 + 0.35 * (dx1 - dx0)):int(dx0 + 0.6 * (dx1 - dx0))] = 1
probe &= vis
g_now = np.median((col[..., 1] / np.maximum(al, 1e-6))[probe])
TGT = np.array([1.02, 1.0, 0.93])                # белый пластик: теплее нейтрального (свет лампы), но холоднее стены
tgt_lin = lin(np.array(198 / 255.0) * TGT)
gain = tgt_lin / max(g_now, 1e-6)
col = col * gain
print('козырёк G (лин) было %.3f, усиление по каналам' % g_now, np.round(gain, 3))

# свет сверху: козырёк чуть светлее, низ щита темнее (лампа над щитом); только сам щит, не трубки на стене
yy = np.arange(H, dtype=np.float32)[:, None]
ramp = np.clip(1.03 - 0.09 * (yy - dy0 + 40) / 310.0, 0.86, 1.03)
col = col * (1 + (ramp[..., None] - 1) * (1 - onwall / np.maximum(al, 1e-6))[..., None])

# гофры, клипсы, всасывающие трубки на стене — светом самой стены в этом месте: стена под трубой в тени
# (там ≈ 50…60 уровней, а не 120+), над трубой светлее. Отношение освещённости стены к стене у щита, где
# настроен рендер (там же, где Dref), по чистой стене без щита, сглажено σ 14 px
Plum = (Pl @ np.array([0.2126, 0.7152, 0.0722])).astype(np.float32)
wallm = (1 - np.load(os.path.join(WORK, 'm_nonwall.npy')).astype(np.float32)) if os.path.exists(os.path.join(WORK, 'm_nonwall.npy')) else np.ones((H, W), np.float32)
wallm = wallm * (1 - fg)
Lw = cv2.GaussianBlur(Plum * wallm, (0, 0), 14) / (cv2.GaussianBlur(wallm, (0, 0), 14) + 1e-4)
Lref = np.median(Lw[300:330, 620:650])
fw = np.clip(Lw / Lref, 0.2, 1.25)
fw = fw * (0.45 + 0.55 * M)                         # и тень самого щита (контактная, от трубки)
wsh = np.clip(onwall / np.maximum(al, 1e-6), 0, 1)
col = col * (1 + (fw - 1) * wsh)[..., None]

# дымчатая дверца: в рендере дымка с отражением комнаты слишком светлая и плоская. Линейно (в линейном
# свете) убираем общий «туман» h0 и растягиваем: фон за дверцей ≈ 30 уровней, светлые модули (p95) ≈ 101;
# отражение комнаты сохраняется (масштабируется вместе со всем)
dfr = np.clip(door / np.maximum(al, 1e-6), 0, 1) * (al > 0.5)
dmask = cv2.erode(((al > 0.99) & (dfr > 0.95)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
cl = col / np.maximum(al, 1e-6)[..., None]
Ld = (cl @ np.array([0.2126, 0.7152, 0.0722]))[dmask]
lo, hi = np.percentile(Ld, 10), np.percentile(Ld, 95)
t_lo, t_hi = lin(np.array(30 / 255.0)), lin(np.array(101 / 255.0))
g_d = (t_hi - t_lo) / max(hi - lo, 1e-6); h0 = lo - t_lo / g_d
print('дверца: туман h0 %.3f, растяжка %.2f' % (h0, g_d))
cd = np.clip((cl - h0) * g_d, 0, None) * al[..., None]
col = col * (1 - dfr[..., None]) + cd * dfr[..., None]

# экран контроллера сквозь дымку: в beauty он уже виден; ореол в стекле — слабый
lcd = lcd * (door > 0.5)[..., None]
glow = cv2.GaussianBlur(lcd, (0, 0), 3.0) * 0.5 + cv2.GaussianBlur(lcd, (0, 0), 9.0) * 0.3
col = col + (lcd * 0.02 + glow * 0.025) * (door > 0.3)[..., None] * al[..., None]

# ---------- 3. оптика кадра: мягкость, шум
SOFT = 0.6                                         # σ, px — края в кадре мягче рендера (см. README: замер по «Переливу»)
colb = cv2.GaussianBlur(col, (0, 0), SOFT)
alb = cv2.GaussianBlur(al, (0, 0), SOFT)
frontb = cv2.GaussianBlur(front, (0, 0), SOFT)

# всё, что за трубами, уходит за трубы фото (маска переднего плана); врезки и подача на трубе — перед ней
fgs = cv2.GaussianBlur(fg, (0, 0), 0.8)
occ = fgs * (1 - np.clip(frontb / np.maximum(alb, 1e-6), 0, 1))
alb_v = alb * (1 - occ)
colb_v = colb * (1 - occ)[..., None]

out_l = Pl_sh * (1 - alb_v[..., None]) + colb_v
out = srgb(out_l) * 255

# баланс белого пластика и гофр к фото: чуть теплее (R ×1,04, B ×0,96), только на отрендеренном
out[..., 0] *= 1 + 0.04 * alb_v
out[..., 2] *= 1 - 0.04 * alb_v

# зерно как на фото: яркостное σ ≈ 3,6 и цветовое ≈ 1,2 уровня после уменьшения, чуть сглажено (Bayer/JPEG)
rng = np.random.default_rng(7)
nl = cv2.GaussianBlur(rng.normal(0, 1.0, (H, W)).astype(np.float32), (0, 0), 0.55)
nc = cv2.GaussianBlur(rng.normal(0, 1.0, (H, W, 3)).astype(np.float32), (0, 0), 0.55)
nl *= 3.6 / nl.std(); nc *= 1.2 / nc.std()
out = out + (nl[..., None] + nc) * alb_v[..., None]

# ---------- 4. сборка: вне правки — «было» побитно
changed = (edit > 0) | (alb_v > 1e-4) | (np.abs(M - 1) > 1e-4)
res = np.where(changed[..., None], np.clip(np.round(out), 0, 255), B).astype(np.uint8)
Image.fromarray(res).save(os.path.join(OUT, 'shchit-stalo-1600.png'))
np.save(os.path.join(WORK, 'm_changed.npy'), changed.astype(np.uint8))
d = np.abs(res.astype(int) - B.astype(int)).max(2)
print('пикселей вне зоны правки с отличием:', int((d[~changed] > 0).sum()), '| зона правки: %.1f %% кадра' % (changed.mean() * 100))
# пиксели щита в кадре (для пина и проверки)
ys, xs = np.where(alb_v > 0.5)
print('щит+антенна+гофры: x %d…%d, y %d…%d' % (xs.min(), xs.max(), ys.min(), ys.max()))
ys, xs = np.where((al > 0.5) & (door > 0.5))
print('дверца: x %d…%d, y %d…%d' % (xs.min(), xs.max(), ys.min(), ys.max()))
dm = cv2.erode(((al > 0.99) & (door > 0.95)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
lum = res.astype(np.float32) @ np.array([0.2126, 0.7152, 0.0722])
print('дверца, яркость: p10 %.0f, p50 %.0f, p90 %.0f, p98 %.0f' % tuple(np.percentile(lum[dm], [10, 50, 90, 98])))
wm = (onwall > 0.5) & (alb_v > 0.9)
for nm, rr_ in (('над трубой', wm & (yy[:, 0][:, None] < 680)), ('под трубой', wm & (yy[:, 0][:, None] > 735))):
    if rr_.any(): print('трубки на стене %s: медиана %.0f (стена рядом %.0f)' % (nm, np.median(lum[rr_]),
                         np.median(lum[cv2.dilate(rr_.astype(np.uint8), np.ones((15, 15), np.uint8)).astype(bool) & ~(alb_v > 0.05)])))

ys, xs = np.where(lcd.max(2) > 0.05)
print('экран: x %d…%d, y %d…%d' % (xs.min(), xs.max(), ys.min(), ys.max()))
