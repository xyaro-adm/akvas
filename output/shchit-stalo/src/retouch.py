# Чистая стена, второй проход (после cleanplate.py): синтез кладки по блокам вместо сдвигов на 400 мм.
# Замечания критика: полоса-клон справа от щита (сдвиг 400 мм, двойной ржавый крюк), повторы над щитом,
# металлорукава с потолка и пустые кронштейны, «мыльные» блоки, заплатка с ложным швом, обрубок гофры с белым
# кабелем над трубой, призраки кабелей, тени от снятых приборов, светлое пятно под трубой.
#
# Как: кадр выпрямляется в плоскость стены (1 px = 1 мм). Каждый блок кладки 400 × 200 мм (с нахлёстом 12 мм),
# где есть что заменить, заполняется деталями другого целого блока той же перевязки: не ближе 600 мм,
# можно зеркально по горизонтали, каждый блок-источник только один раз. Источник выбирается по совпадению
# мелкой фактуры на известной части блока (кольцо вокруг заплатки и уже заполненные соседи), с подстройкой
# сдвига до ±8 мм по X и ±12 мм по Y — так сходятся швы. Общий тон — гладкая интерполяция окружающей стены.
# Потолочная балка над рукавами — столбцами балки слева. Тени и пятна — замена только низких частот (мембрана).
import numpy as np, cv2
from common import *
from membrane import membrane, pullpush

B = bylo()
P = np.clip(np.load(os.path.join(WORK, 'clean.npy')), 0, 255).astype(np.float32)
edit = np.load(os.path.join(WORK, 'edit_clean.npy')).astype(np.float32)
fg = np.load(os.path.join(WORK, 'm_fg.npy'))
oldbox = np.load(os.path.join(WORK, 'm_oldbox.npy'))
c = cam(); Hw = np.array(c['Hw'])
Hh, Ww = B.shape[:2]
S = '/tmp/claude-0/s/979590799962/scratchpad/stalo/'
yy, xx = np.mgrid[0:Hh, 0:Ww]

def rects(rs):
    m = np.zeros((Hh, Ww), np.uint8)
    for x0, y0, x1, y1 in rs: m[y0:y1, x0:x1] = 1
    return m

# ---------- маски в кадре
blue = (P[..., 2] > P[..., 0] + 25) & (P[..., 2] > P[..., 1] + 8)
red = (P[..., 0] > P[..., 1] + 45) & (P[..., 0] > P[..., 2] + 45)
pipes = cv2.dilate((blue | red).astype(np.uint8), np.ones((5, 5), np.uint8))
pipes = cv2.morphologyEx(pipes, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
pipes &= (yy > 560).astype(np.uint8)

# потолочная балка: нижний край по столбцам (светлая стена под тёмной балкой)
g = cv2.GaussianBlur(P.mean(2), (0, 0), 1.0)
edge = np.zeros(Ww, int)
for u in range(Ww):
    col = g[:60, u]
    best, bv = 0, 0
    for v in range(4, 50):
        d = col[v + 1:v + 5].mean() - col[max(0, v - 4):v].mean()
        if d > best: best, bv = d, v
    edge[u] = bv
# по рукавам (u 222…370) край балки виден плохо: прямая по соседним столбцам
uu = np.r_[120:215, 375:450]
kb, bb = np.polyfit(uu, edge[uu], 1)
beam_edge = np.round(kb * np.arange(Ww) + bb).astype(int)
print('край балки: v = %.3f·u + %.1f (u 150 → %d, u 433 → %d)' % (kb, bb, beam_edge[150], beam_edge[433]))
beam = (yy <= beam_edge[None, :] + 3)

# лампа с корпусом: светлая трубка и тёмный корпус под ней, по кадру до v ≈ 66 (u 440…1210)
lamp = ((P.min(2) > 225) & (yy < 50)) | ((yy < 66) & (xx > 440) & (xx < 1210))
lamp = cv2.dilate(lamp.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
dark_low = (P.max(2) < 70) & (yy > 600)

# что заменить (кадр)
# три металлорукава с потолка (коридоры по кадру с запасом 3–4 px: труба, хомуты, муфты, отводы) и пустые
# кронштейны с болтами (подтёки и дюбели вокруг остаются)
T_cond = rects([(229, 10, 257, 113), (236, 111, 272, 135), (228, 133, 263, 212), (226, 209, 257, 239), (228, 231, 282, 273),
                (278, 6, 317, 210), (284, 204, 323, 271),
                (305, 6, 341, 232), (313, 104, 356, 135), (305, 219, 361, 269), (236, 266, 362, 298),
                (200, 228, 235, 267), (446, 228, 481, 269)])
T_soap = rects([(88, 228, 212, 366), (84, 368, 206, 497)])                                # «мыльные» блоки
T_patch = rects([(218, 490, 300, 547)])                                                    # заплатка с ложным швом
T_ghost = rects([(1262, 40, 1292, 198), (1078, 292, 1097, 478), (1221, 412, 1240, 522)])  # призраки кабелей
# обрубок гофры и белый кабель над трубой: до верхнего края трубы, без хомута
T_stub = rects([(372, 634, 500, 700)])
tops = np.full(Ww, 999)
for u in range(300, 600):
    v = np.nonzero(blue[600:760, u])[0]
    if len(v): tops[u] = 600 + v[0]
uu = np.r_[300:370, 520:600]
uu = uu[tops[uu] < 999]
kp, bp = np.polyfit(uu, tops[uu], 1)
pipe_top = kp * np.arange(Ww) + bp
T_stub &= (yy < pipe_top[None, :] - 1).astype(np.uint8)
T_stub[:, 456:] = 0                                                                         # хомут и его болт
T_stub &= ~rects([(440, 660, 456, 700)]).astype(bool)                                      # лапка хомута
T_stub = T_stub.astype(np.uint8)
print('верх трубы над обрубком: v = %.3f·u + %.1f' % (kp, bp))
# дыра старого ящика (её первое заполнение — с полосой-клоном), без труб переднего плана
hole = ((oldbox > 0) & (fg == 0)).astype(np.uint8)
hole = cv2.dilate(hole, np.ones((5, 5), np.uint8)) & (fg == 0) & (pipes == 0)
# под новым щитом стену не видно: там дыру не заполняем (берём непрозрачную часть рендера с запасом 6 px)
import json
from PIL import Image
rcfg = json.load(open(os.path.join(WORK, 'render', 'cfg.json')))
vx, vy, vw, vh = rcfg['view']
ab = np.asarray(Image.open(os.path.join(WORK, 'render', 'beauty.png')).convert('RGBA'))[..., 3].astype(np.float32) / 255
ab = cv2.resize(ab, (vw, vh), interpolation=cv2.INTER_AREA)
solid = np.zeros((Hh, Ww), np.uint8); solid[vy:vy + vh, vx:vx + vw] = ab > 0.995
solid = cv2.erode(solid, np.ones((13, 13), np.uint8))
hole &= (solid == 0).astype(np.uint8)
# полоса справа от щита (бывший клон со сдвигом 400 мм, потом мягкая заливка со светлым пятном сверху) —
# заново, одним переносом со стены «было» правее
T_strip = rects([(904, 150, 978, 600)])
TGT = np.maximum.reduce([T_cond, T_patch, T_ghost, T_strip, hole]).astype(np.uint8)   # «мыло» — зерном, обрубок — со старого «стало»
TGT[beam] = 0                                                                               # балку — отдельно
TGT &= (lamp == 0)

# ---------- выпрямленная стена
X0, X1, Y0, Y1 = -1900, 800, -1150, 720
Wr, Hr = X1 - X0, Y1 - Y0
Tm = np.array([[1, 0, X0], [0, -1, Y1], [0, 0, 1]], float)
M = Hw @ Tm
def to_rect(img, nearest=False):
    f = cv2.INTER_NEAREST if nearest else cv2.INTER_CUBIC
    return cv2.warpPerspective(img, M, (Wr, Hr), flags=f | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
R = np.clip(to_rect(P), 0, 255)
inside = to_rect(np.ones((Hh, Ww), np.uint8), True) > 0
inside = cv2.erode(inside.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
notwall = (pipes > 0) | beam | lamp | dark_low          # ржавые подтёки на стене — стена (red только у труб)
nw_r = to_rect(cv2.dilate(notwall.astype(np.uint8), np.ones((7, 7), np.uint8)), True) > 0
tg_r = to_rect(TGT, True) > 0
tg_r = cv2.dilate(tg_r.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
# обрубок гофры и белый кабель лежат у самой трубы: для этой цели «не стена» — только сама труба (ниже её верха)
notwall_t = notwall & ~(T_stub > 0)
nw0_r = to_rect(notwall_t.astype(np.uint8), True) > 0
tg_r &= inside & ~nw0_r                    # цель — до самой балки и труб; источники и кольцо — с запасом (nw_r)
# источник: стена «было» и стена со старого «стало» на месте приборов (кроме целей, первой заливки дыры
# с её клонами и зон теней от приборов), не ближе 12 мм к цели
TONE = [((1393, 540, 1460, 655), 'тень таймера'),
        ((282, 600, 344, 690), 'ступень x≈310 над трубой'),
        ((272, 706, 360, 792), 'ступень x≈310 под трубой'),
        ((724, 748, 762, 822), 'светлое пятно под трубой')]
bad = np.zeros((Hh, Ww), np.uint8)
for (x0, y0, x1, y1), _ in TONE: bad[y0 - 10:y1 + 10, x0 - 10:x1 + 10] = 1
bad |= hole
bad |= T_soap                                   # «мыльные» блоки — не источник
core = np.load(os.path.join(WORK, 'm_core.npy'))
bad_r = to_rect(bad, True) > 0
known = inside & ~nw_r & ~tg_r
src_ok = known & ~cv2.dilate((tg_r | bad_r).astype(np.uint8), np.ones((25, 25), np.uint8)).astype(bool)
# крупные тёмные пятна (крюки, дюбели с подтёками) в источнике не нужны
sig = 22
kf = known.astype(np.float32)
L = cv2.GaussianBlur(R * kf[..., None], (0, 0), sig) / (cv2.GaussianBlur(kf, (0, 0), sig)[..., None] + 1e-4)
D = R - L
# общий тон для заливки — без тёмных подтёков и пятен (иначе тёмное облако растекается в заплатку)
lum_ = R.mean(2)
lb_ = cv2.GaussianBlur(lum_ * kf, (0, 0), 15) / (cv2.GaussianBlur(kf, (0, 0), 15) + 1e-4)
kfl = (known & (lum_ > lb_ - 18)).astype(np.float32)
kfl = cv2.erode(kfl, np.ones((5, 5), np.uint8))
Lc = cv2.GaussianBlur(R * kfl[..., None], (0, 0), sig) / (cv2.GaussianBlur(kfl, (0, 0), sig)[..., None] + 1e-4)
blob = (D.mean(2) < -38) & known
blob = cv2.dilate(blob.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
Ltgt = pullpush(Lc, kfl)

# ---------- заплатки: каждая цель (или её кусок до 2 блоков) — одним переносом из другого места стены.
# Перенос сохраняет перевязку: X' = s·X + tx, Y' = Y + ty, s = ±1 (зеркало), ty = 200·j, tx ≡ 200·j (mod 400);
# затем подстройка ±20 мм по совпадению фактуры в кольце 40 мм вокруг заплатки (калибровка ошибается на 4–5 px).
def bandpass(img):
    l = img.mean(2) if img.ndim == 3 else img
    return cv2.GaussianBlur(l, (0, 0), 1.0) - cv2.GaussianBlur(l, (0, 0), 5.0)
BP = bandpass(R).astype(np.float32)
# признак швов: светлые линии раствора — гребни яркости поперёк шва (вторая производная), нормированные по месту
def joints(img):
    l = cv2.GaussianBlur(img.mean(2) if img.ndim == 3 else img, (0, 0), 2.5)
    hj = np.maximum(-cv2.Sobel(l, cv2.CV_32F, 0, 2, ksize=5), 0)
    vj = np.maximum(-cv2.Sobel(l, cv2.CV_32F, 2, 0, ksize=5), 0)
    sd = np.sqrt(cv2.GaussianBlur(hj ** 2 + vj ** 2, (0, 0), 40)) + 1e-3
    return (hj / sd).astype(np.float32), (vj / sd).astype(np.float32)
JH, JV = joints(R)
srcf = src_ok.astype(np.float32)
# эталон резкости: мелкая фактура настоящей стены «было» (вне всех правок) по столбцам X
ed_r = to_rect((edit > 0.01).astype(np.uint8), True) > 0
real = known & ~cv2.dilate(ed_r.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
Ebp = BP ** 2
def e_ref(Xc):
    xa, xb = int(max(0, Xc - 300 - X0)), int(min(Wr, Xc + 300 - X0))
    m = real[:, xa:xb]
    return float(np.sqrt(np.median(Ebp[:, xa:xb][m]))) if m.sum() > 5000 else None
# разрешение кадра на стене: пикселей кадра на мм (слева кадр видит стену вдвое грубее, чем справа)
def pxmm(X, Y):
    f = lambda X, Y: (lambda p: p[:2] / p[2])(Hw @ np.array([X, Y, 1.0]))
    a_ = f(X, Y); return np.sqrt(abs(np.linalg.det(np.array([f(X + 1, Y) - a_, f(X, Y + 1) - a_]))))
SIG = 0.75                                          # мягкость кадра, px: деталь источника размываем до мягкости цели
blobf = blob.astype(np.float32)

# куски: компоненты целей; большие режем по швам на куски до 2 блоков × 2 рядов
n, lab, st, _ = cv2.connectedComponentsWithStats(tg_r.astype(np.uint8))
pieces = []
for i in range(1, n):
    x, y, w, h, area = st[i]
    if area < 30: continue
    comp = lab == i
    Xa, Xb = x + X0, x + w + X0
    Ya, Yb = Y1 - (y + h), Y1 - y
    if w <= 820 and h <= 420:
        pieces.append(comp); continue
    # резать по горизонтальным швам (через 2 ряда) и по X через 800 мм (по шву нижнего ряда куска)
    for yk in range(int(np.floor(Ya / 400)) * 400, int(Yb) + 1, 400):
        for xk in range(int(np.floor((Xa - 200) / 800)) * 800 + 200, int(Xb) + 1, 800):
            m = np.zeros_like(comp)
            ys0, ys1 = max(0, Y1 - (yk + 400)), min(Hr, Y1 - yk)
            xs0, xs1 = max(0, xk - X0), min(Wr, xk + 800 - X0)
            m[ys0:ys1, xs0:xs1] = comp[ys0:ys1, xs0:xs1]
            if m.sum() > 30: pieces.append(m)
print('кусков:', len(pieces))

def mapping(bx0, by0, bx1, by1, s_, tx, ty, ddx, ddy):
    xs = np.arange(bx0, bx1, dtype=np.float32); ys = np.arange(by0, by1, dtype=np.float32)
    mx = (s_ * (xs + X0) + tx - X0 + ddx)[None, :].repeat(by1 - by0, 0)
    my = (ys - ty + ddy)[:, None].repeat(bx1 - bx0, 1)
    return mx.astype(np.float32), my.astype(np.float32)
def samp(a, mx, my, nearest=False):
    return cv2.remap(a, mx, my, cv2.INTER_NEAREST if nearest else cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)

used_src = np.zeros((Hr, Wr), np.float32)
acc = np.zeros((Hr, Wr, 3), np.float32); filled_w = np.zeros((Hr, Wr), np.float32)
log = []
def process(r, pi, mincov=0.97, small_ok=False, near=False, force=None):
    global used_src
    ring = cv2.dilate(r.astype(np.uint8), np.ones((81, 81), np.uint8)).astype(bool) & ~r & (known | (filled_w > 0))
    E = r | ring
    ys, xs = np.nonzero(E)
    bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    rr = r[by0:by1, bx0:bx1]; rg = ring[by0:by1, bx0:bx1]
    cur = np.where(filled_w[..., None] > 0, acc / np.maximum(filled_w, 1e-6)[..., None], R)
    pad = 60
    qy0, qx0 = max(0, by0 - pad), max(0, bx0 - pad)
    cc_ = cur[qy0:by1 + pad, qx0:bx1 + pad]
    Bt = bandpass(cc_)[by0 - qy0:, bx0 - qx0:][:by1 - by0, :bx1 - bx0]
    jh, jv = joints(cc_)
    Jh = jh[by0 - qy0:, bx0 - qx0:][:by1 - by0, :bx1 - bx0]; Jv = jv[by0 - qy0:, bx0 - qx0:][:by1 - by0, :bx1 - bx0]
    e_t = np.sqrt((Bt[rg] ** 2).mean()) if rg.sum() > 300 else None
    er = e_ref((bx0 + bx1) / 2 + X0)
    def jcorr(mx, my, m):
        sh, sv = samp(JH, mx, my), samp(JV, mx, my)
        a1, b1, a2, b2 = Jh[m], sh[m], Jv[m], sv[m]
        num = (a1 * b1).sum() + (a2 * b2).sum()
        return num / np.sqrt(((a1 * a1).sum() + (a2 * a2).sum()) * ((b1 * b1).sum() + (b2 * b2).sum()) + 1e-6)
    Xc = (bx0 + bx1) / 2 + X0; Yc = Y1 - (by0 + by1) / 2
    cands = []
    for j in range(-4, 5):
        ty = 200 * j
        for s_ in (1, -1):
            for tx in range(-4000 + (200 * j) % 400, 4001, 400):
                Xs = s_ * Xc + tx; Ys = Yc + ty
                if not (X0 + 50 < Xs < X1 - 50 and Y0 + 50 < Ys < Y1 - 50): continue
                dist = np.hypot(Xs - Xc, Ys - Yc)
                if force is not None:
                    if (s_, tx, ty) not in force: continue
                elif near:
                    if not (100 <= dist <= 900): continue
                elif dist < (250 if s_ < 0 else 600): continue   # зеркальный сосед через шов — можно ближе
                mx, my = mapping(bx0, by0, bx1, by1, s_, tx, ty, 0, 0)
                ok = samp(srcf, mx, my, True) > 0.5
                cov = ok[rr].mean()
                if cov < mincov: continue
                okr = ok & rg
                if okr.sum() < 0.4 * rg.sum(): continue
                Bs = samp(BP, mx, my)
                corr = jcorr(mx, my, okr)
                es = np.sqrt((Bs[rr] ** 2).mean() + 1e-6)
                ps, pt = pxmm(Xs, Ys), pxmm(Xc, Yc)
                # резкость: источник мягче цели — плохо (резкость не вернуть), резче — размоем
                cost = (1 - corr) + (4 * max(0.0, np.log(e_t / es) - 0.1) if e_t else 0) + 2 * max(0.0, np.log(pt / ps)) + 1.5 * max(0.0, np.log(ps / pt) - 0.1) + 0.0004 * dist + 4 * samp(blobf, mx, my, True)[rr].mean() \
                       + 1.0 * samp(used_src, mx, my, True)[rr].mean() + 3 * (1 - cov) + 0.05 * (s_ < 0)
                cands.append((cost, s_, tx, ty, ps, pt))
    if not cands or (len(cands) < 3 and not small_ok):
        return False                                 # мало выбора — лучше разрезать кусок по шву
    cands.sort()
    best = None
    for (cost0, s_, tx, ty, ps, pt) in cands[:6]:
        bc, bo = 9e9, (0, 0)
        for step, rad, base in ((2, 14, (0, 0)), (1, 1, None)):
            if base is None: base = bo
            for ddy in range(base[1] - rad, base[1] + rad + 1, step):
                for ddx in range(base[0] - rad, base[0] + rad + 1, step):
                    mx, my = mapping(bx0, by0, bx1, by1, s_, tx, ty, ddx, ddy)
                    ok = samp(srcf, mx, my, True) > 0.5
                    cov = ok[rr].mean()
                    okr = ok & rg
                    if okr.sum() < 0.3 * rg.sum(): continue
                    corr = jcorr(mx, my, okr)
                    c_ = (1 - corr) + 3 * (1 - cov) + 0.008 * np.hypot(ddx, ddy)
                    if c_ < bc: bc, bo = c_, (ddx, ddy)
        tot = bc + (cost0 - 0)  # грубая цена включает штрафы, уточнённая — совпадение
        if best is None or tot < best[0]: best = (tot, s_, tx, ty, bo, bc, ps, pt)
    tot, s_, tx, ty, (ddx, ddy), bc, ps, pt = best
    mx, my = mapping(bx0, by0, bx1, by1, s_, tx, ty, ddx, ddy)
    Ds = np.dstack([samp(np.ascontiguousarray(D[..., ch_]), mx, my) for ch_ in range(3)])
    # мягкость: источник ближе к камере — размыть до мягкости цели; контраст фактуры — как в кольце вокруг
    # размытие подбираем по энергии мелкой фактуры в кольце вокруг (не точнее геометрии, но учитывает мягкость
    # самого кадра по углам), затем контраст
    if e_t and near and ps / pt < 1.15:
        Ds = Ds * float(np.clip(e_t / (np.sqrt((bandpass(Ds + 128)[rr] ** 2).mean() + 1e-6)), 0.85, 1.15))   # сосед той же резкости: не размывать
    elif e_t:
        best_se, best_d = 0.0, 9e9
        for se in (0.0, 0.4, 0.7, 1.0, 1.3, 1.7, 2.2):
            Db = cv2.GaussianBlur(Ds, (0, 0), se) if se > 0 else Ds
            eb = np.sqrt((bandpass(Db + 128)[rr] ** 2).mean() + 1e-6)
            if abs(np.log(eb / e_t)) < best_d: best_d, best_se, best_eb = abs(np.log(eb / e_t)), se, eb
        if best_se > 0: Ds = cv2.GaussianBlur(Ds, (0, 0), best_se)
        Ds = Ds * float(np.clip(e_t / best_eb, 0.75, 1.25))
    else:
        se = np.sqrt(max(0.0, (SIG / pt) ** 2 - (SIG / ps) ** 2))
        if se > 0.2: Ds = cv2.GaussianBlur(Ds, (0, 0), se)
    ok = samp(srcf, mx, my, True) > 0.5
    take = cv2.dilate(rr.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool) & ok
    w = cv2.GaussianBlur(take.astype(np.float32), (0, 0), 2.0) * take + 1e-4 * take
    sl = (slice(by0, by1), slice(bx0, bx1))
    if near:
        # стена целиком: источник с подогнанной мягкостью + сдвиг среднего тона по кольцу
        Rs = np.dstack([samp(np.ascontiguousarray(R[..., ch_]), mx, my) for ch_ in range(3)])
        Ls = Rs - np.dstack([samp(np.ascontiguousarray(D[..., ch_]), mx, my) for ch_ in range(3)])
        okr_ = rg & (samp(srcf, mx, my, True) > 0.5)
        off = (R[sl][okr_].mean(0) - Rs[okr_].mean(0)) if okr_.sum() > 50 else 0
        acc[sl] += w[..., None] * (Ls + Ds + off)
    else:
        acc[sl] += w[..., None] * (Ltgt[sl] + Ds)
    filled_w[sl] += w
    # отметить использованный источник
    src_pts = np.stack([mx[rr], my[rr]], 1).astype(int)
    src_pts = src_pts[(src_pts[:, 0] >= 0) & (src_pts[:, 0] < Wr) & (src_pts[:, 1] >= 0) & (src_pts[:, 1] < Hr)]
    um = np.zeros((Hr, Wr), np.uint8); um[src_pts[:, 1], src_pts[:, 0]] = 1
    used_src = np.maximum(used_src, cv2.dilate(um, np.ones((41, 41), np.uint8)).astype(np.float32))
    log.append((pi, int(Xc), int(Yc), int(rr.sum()), s_, tx, ty, ddx, ddy, round(bc, 3), round(tot, 3)))
    print('кусок %s (X %d, Y %d, %d px): зерк %d, tx %d, ty %d, подстройка (%d,%d), совпадение %.3f, итог %.3f' % log[-1])
    return True

def split(r):
    ys, xs = np.nonzero(r)
    x0_, x1_, y0_, y1_ = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    out = []
    if (x1_ - x0_) >= (y1_ - y0_):
        # по X: ближайший к середине вертикальный шов (кратно 200 мм)
        xm = int(round(((x0_ + x1_) / 2 + X0) / 200) * 200 - X0)
        xm = min(max(xm, x0_ + 20), x1_ - 20)
        a_ = r.copy(); a_[:, xm:] = False; b_ = r.copy(); b_[:, :xm] = False
        out = [a_, b_]
    else:
        ym = int(Y1 - round((Y1 - (y0_ + y1_) / 2) / 200) * 200)
        ym = min(max(ym, y0_ + 20), y1_ - 20)
        a_ = r.copy(); a_[ym:] = False; b_ = r.copy(); b_[:ym] = False
        out = [a_, b_]
    return [o for o in out if o.sum() > 30]

# ---------- узкие цели (рукава, кронштейны, призраки кабелей, ложный шов): одним переносом на всю цель, с
# соседнего участка стены (200–900 мм, по перевязке, можно зеркально) — тот же свет и та же резкость;
# переносится стена целиком (не только мелкая фактура), средний тон — по кольцу вокруг цели.
narrow = to_rect(np.maximum.reduce([T_cond, T_ghost, T_patch, T_strip]), True) > 0
narrow = cv2.dilate(narrow.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & tg_r
n_, lab_, st_, _ = cv2.connectedComponentsWithStats(narrow.astype(np.uint8))
for i in range(1, n_):
    comp = lab_ == i
    if comp.sum() < 30: continue
    ys_, xs_ = np.nonzero(comp)
    if xs_.min() + X0 < -1100 and Y1 - ys_.min() > 400:
        # три рукава: верх — зеркально через шов X = −1000 и на два ряда ниже (та же стена со старого «стало»);
        # низ (колена, грязь под ними, кронштейн) — со стены правее в том же ряду или так же, как верх
        top = comp.copy(); top[Y1 - 300:] = False
        bot = comp & ~top
        process(top, 'рукава, верх', 0.75, small_ok=True, near=True, force=[(-1, -2000, -400), (1, 0, -400)])
        process(bot, 'рукава, низ', 0.7, small_ok=True, near=True, force=[(1, 400, 0), (-1, -2000, -400), (1, 0, -400)])
        continue
    if -160 < xs_.min() + X0 < 0 and xs_.max() + X0 < 60 and Y1 - ys_.min() > 100:
        # полоса справа от щита: со стены «было» правее в тех же рядах (зеркально через шов X = 200/400/0 или через 800 мм; не через 400 — там крюк)
        # бледные призраки кабелей правее (x≈1087, 1230) как источник не мешают — разрешить их здесь
        srcf_keep = srcf
        gh = cv2.dilate(T_ghost, np.ones((31, 31), np.uint8))
        srcf = np.maximum(srcf, ((to_rect(gh, True) > 0) & inside & ~nw_r).astype(np.float32))
        ok_ = process(comp, 'полоса у щита', 0.7, small_ok=True, near=True, force=[(-1, 400, 0), (-1, 800, 0), (1, 800, 0), (-1, 0, 0)])
        srcf = srcf_keep
        if ok_: continue
    if xs_.min() + X0 < -1150 and Y1 - ys_.max() < -150:
        # ложный шов: зеркально через шов X = −1000 в том же ряду — швы −1000 и −600 встают на место
        if process(comp, 'ложный шов', 0.7, small_ok=True, near=True, force=[(-1, -2000, 0)]):
            continue
    if not process(comp, 'узкая %d' % i, 0.97, small_ok=True, near=True):
        print('узкая %d: нет соседнего источника — общим порядком' % i)
# остальное — общими кусками (без уже заполненного)
pieces = [p & ~(filled_w > 0) for p in pieces]
pieces = [p for p in pieces if p.sum() > 30]
queue = sorted([(p, str(i)) for i, p in enumerate(pieces)], key=lambda t: -t[0].sum())
while queue:
    r, name = queue.pop(0)
    ys, xs = np.nonzero(r)
    small = (xs.max() - xs.min() < 220) and (ys.max() - ys.min() < 220)
    if process(r, name, 0.6 if small else 0.97, small_ok=small):
        continue
    if small:
        print('кусок %s: нет источника даже для малого, гладко' % name); continue
    parts = split(r)
    print('кусок %s: нет источника — делю на %d' % (name, len(parts)))
    queue = [(p, name + '.' + str(k)) for k, p in enumerate(parts)] + queue
# что осталось без источника (кусок взял источник, покрывший его не целиком) — добить отдельными кусками
for rnd in range(2):
    left_ = tg_r & (filled_w <= 0)
    n2, lab2, st2, _ = cv2.connectedComponentsWithStats(left_.astype(np.uint8))
    if n2 <= 1: break
    print('проход %d: непокрытых участков %d (%d px)' % (rnd + 2, n2 - 1, left_.sum()))
    for i in range(1, n2):
        if st2[i][4] < 8: continue
        r = cv2.dilate((lab2 == i).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & tg_r
        queue = [(r, 'д%d.%d' % (rnd, i))]
        while queue:
            r, name = queue.pop(0)
            ys, xs = np.nonzero(r)
            small = (xs.max() - xs.min() < 140) and (ys.max() - ys.min() < 140)
            if process(r, name, 0.6 if small else 0.9, small_ok=small, near=True): continue
            if process(r, name, 0.6 if small else 0.9, small_ok=small): continue
            if small: continue
            queue = [(p, name + '.' + str(k)) for k, p in enumerate(split(r))] + queue
fillv = acc / np.maximum(filled_w, 1e-6)[..., None]
Fx = np.where((filled_w > 0)[..., None], fillv, R)        # заливка выходит за цели на 3 px
unc = tg_r & (filled_w <= 0)
if unc.any():
    print('не покрыто источниками: %d px — гладко по соседям' % unc.sum())
    Fx = np.where(unc[..., None], pullpush(Fx, (~unc).astype(np.float32)), Fx)
# шов: разница тона стены и заливки сразу за краем цели (стена — без пикселей цели), внутрь — гармонически
# (тон по крупному масштабу σ 6 мм и с ограничением ±22: тёмные подтёки у края не растекаются внутрь)
nt = ((~tg_r) & ~nw_r).astype(np.float32)
Rb = cv2.GaussianBlur(R * nt[..., None], (0, 0), 6) / (cv2.GaussianBlur(nt, (0, 0), 6)[..., None] + 1e-4)
fw_ = (filled_w > 0).astype(np.float32)
Fb = cv2.GaussianBlur(Fx * fw_[..., None], (0, 0), 6) / (cv2.GaussianBlur(fw_, (0, 0), 6)[..., None] + 1e-4)
diff = np.clip(Rb - Fb, -40, 40)
diff[(filled_w <= 0) | (nt <= 0)] = 0
h = membrane(diff, tg_r.astype(np.uint8), ring=3, iters=1500)
F = np.where(tg_r[..., None], Fx + h, R)
np.save(os.path.join(WORK, 'retouch_log.npy'), np.array(log, dtype=object), allow_pickle=True)

back = cv2.warpPerspective(F, np.linalg.inv(M), (Ww, Hh), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
tf = TGT.copy()
tf = cv2.dilate(tf, np.ones((3, 3), np.uint8)) & (~notwall_t).astype(np.uint8)
a = cv2.GaussianBlur(tf.astype(np.float32), (0, 0), 1.0)
a = np.maximum(a, cv2.erode(tf, np.ones((3, 3), np.uint8))) * cv2.dilate(tf, np.ones((3, 3), np.uint8))
P2 = P * (1 - a[..., None]) + np.clip(back, 0, 255) * a[..., None]

# ---------- обрубок гофры и белый кабель у хомута: на старом «стало» на этом месте чистая стена, хомут и край трубы —
# берём оттуда (тон подгоняется мембраной по краю, как в первом проходе)
S_old = stalo_old()
dS = np.abs(cv2.GaussianBlur(B, (0, 0), 1.2) - cv2.GaussianBlur(S_old, (0, 0), 1.2)).max(2)
stub = (dS > 10) & (rects([(368, 628, 522, 706)]) > 0)
stub = cv2.dilate(cv2.morphologyEx(stub.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)), np.ones((7, 7), np.uint8))
stub &= rects([(366, 626, 524, 708)])
corr_s = membrane(cv2.GaussianBlur(P2, (0, 0), 2) - cv2.GaussianBlur(S_old, (0, 0), 2), stub, ring=3, iters=400)
a_s = cv2.GaussianBlur(stub.astype(np.float32), (0, 0), 1.2) * stub
a_s = np.maximum(a_s, cv2.erode(stub, np.ones((5, 5), np.uint8)))
P2 = P2 * (1 - a_s[..., None]) + (S_old + corr_s) * a_s[..., None]
a = np.maximum(a, a_s)
print('обрубок и кабель: %d px со старого «стало»' % stub.sum())
# тёмное пятно первой заливки над трубой (x 296…372): на старом «стало» там чистая стена
pt_ = rects([(296, 628, 374, 702)]).astype(bool) & (yy < pipe_top[None, :] - 1)
corr_t = membrane(cv2.GaussianBlur(P2, (0, 0), 2) - cv2.GaussianBlur(S_old, (0, 0), 2), pt_.astype(np.uint8), ring=3, iters=400)
a_t = cv2.GaussianBlur(pt_.astype(np.float32), (0, 0), 1.5) * pt_
a_t = np.maximum(a_t, cv2.erode(pt_.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32))
P2 = P2 * (1 - a_t[..., None]) + (S_old + corr_t) * a_t[..., None]
a = np.maximum(a, a_t)

# ---------- «мыльные» блоки: швы, пятна и тон оставить, добавить мелкую фактуру настоящей стены.
# Источник — участок стены «было» той же перевязки с похожей резкостью; переносится только мелкое зерно (< 3 мм)
R2 = np.clip(to_rect(P2), 0, 255)
SOFTR = T_soap
soap_r = (to_rect(SOFTR, True) > 0) & inside & ~nw0_r
lumR = R.mean(2).astype(np.float32)
rf = src_ok.astype(np.float32)
HFsrc = (R - cv2.GaussianBlur(R * rf[..., None], (0, 0), 3) / (cv2.GaussianBlur(rf, (0, 0), 3)[..., None] + 1e-4)) * src_ok[..., None]
gm = np.zeros((Hr, Wr), np.float32); gadd = np.zeros((Hr, Wr, 3), np.float32)
n_, lab_, st_, _ = cv2.connectedComponentsWithStats(soap_r.astype(np.uint8))
for i in range(1, n_):
    r = lab_ == i
    ys, xs = np.nonzero(r); bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    rr = r[by0:by1, bx0:bx1]
    Xc = (bx0 + bx1) / 2 + X0; Yc = Y1 - (by0 + by1) / 2
    pt = pxmm(Xc, Yc)
    goal = e_ref(Xc)
    cur = np.sqrt(np.median(bandpass(R2[by0:by1, bx0:bx1])[rr] ** 2))
    best = None
    for j in range(-4, 5):
        ty = 200 * j
        for s_ in (1, -1):
            for tx in range(-4000 + (200 * j) % 400, 4001, 400):
                Xs = s_ * Xc + tx; Ys = Yc + ty
                if not (X0 + 50 < Xs < X1 - 50 and Y0 + 50 < Ys < Y1 - 50): continue
                if np.hypot(Xs - Xc, Ys - Yc) < 250: continue
                mx, my = mapping(bx0, by0, bx1, by1, s_, tx, ty, 0, 0)
                cov = samp(rf, mx, my, True)[rr].mean()
                if cov < 0.85: continue
                ps = pxmm(Xs, Ys)
                c_ = abs(np.log(pt / ps)) + 3 * (1 - cov) + 2 * samp(blobf, mx, my, True)[rr].mean()
                if best is None or c_ < best[0]: best = (c_, s_, tx, ty, ps)
    if best is None or goal is None:
        print('зерно: нет источника для «мыла» %d' % i); continue
    c_, s_, tx, ty, ps = best
    mx, my = mapping(bx0, by0, bx1, by1, s_, tx, ty, 0, 0)
    hf = np.dstack([samp(np.ascontiguousarray(HFsrc[..., k]), mx, my) for k in range(3)])
    se = np.sqrt(max(0.0, (SIG / pt) ** 2 - (SIG / ps) ** 2))
    if se > 0.2: hf = cv2.GaussianBlur(hf, (0, 0), se)
    ehf = np.sqrt(np.median(bandpass(hf + 128)[rr] ** 2) + 1e-6)
    g = float(np.clip(np.sqrt(max(0.0, goal ** 2 - cur ** 2)) / ehf, 0, 1.3))
    fe = cv2.GaussianBlur(rr.astype(np.float32), (0, 0), 6) * rr
    gadd[by0:by1, bx0:bx1] += hf * g * fe[..., None]
    gm[by0:by1, bx0:bx1] = np.maximum(gm[by0:by1, bx0:bx1], fe)
    print('зерно «мыла» %d (X %d, Y %d): зерк %d, tx %d, ty %d; фактура была %.2f, цель %.2f, усиление %.2f' % (i, Xc, Yc, -s_ if s_ < 0 else 0, tx, ty, cur, goal, g))
gback = cv2.warpPerspective(gadd, np.linalg.inv(M), (Ww, Hh), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
gmf = cv2.warpPerspective(gm, np.linalg.inv(M), (Ww, Hh), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
P2 = P2 + gback * (~notwall)[..., None]
a = np.maximum(a, (gmf > 0.01).astype(np.float32) * np.clip(gmf * 4, 0, 1))

# ---------- балка над рукавами: столбцы балки левее (u − 150), край выровнен по наклону, тон — по строкам
bm = np.zeros((Hh, Ww), np.uint8)
for u in range(220, 372):
    e = beam_edge[u]
    us = u - 150; es = beam_edge[us]
    for v in range(0, e + 7):
        vs = v + (es - e)
        if 0 <= vs < Hh:
            P2[v, u] = P[vs, us]
            bm[v, u] = 1
# тон балки по высоте: как в соседних столбцах слева и справа от рукавов (линейно по u), по строкам
ref_l = P[:, 205:218].mean(1); ref_r = P[:, 374:387].mean(1)
for u in range(220, 372):
    e = beam_edge[u]; rows = np.arange(0, e + 4)
    us = u - 150; vs = np.clip(rows + (beam_edge[us] - e), 0, Hh - 1)
    tcol = ref_l[rows] + (ref_r[rows] - ref_l[rows]) * (u - 211) / (380 - 211)
    scol = P[vs, us - 6:us + 7].mean(1)
    gain = cv2.GaussianBlur(((tcol + 1) / (scol + 1)).astype(np.float32)[:, None, :], (1, 0), 0, sigmaY=1.5)[:, 0, :]
    P2[rows, u] = np.clip(P2[rows, u] * gain, 0, 255)
# переход балка → стена: 3 px смешивания
for u in range(220, 372):
    e = beam_edge[u]
    for j, v in enumerate(range(e + 4, e + 7)):
        t = (j + 1) / 4
        P2[v, u] = P2[v, u] * (1 - t) + (P * (1 - a[..., None]) + np.clip(back, 0, 255) * a[..., None])[v, u] * t
# края полосы балки по u — мягко
for u, t in ((220, 0.33), (221, 0.66), (370, 0.66), (371, 0.33)):
    P2[:beam_edge[u] + 7, u] = P2[:beam_edge[u] + 7, u] * t + P[:beam_edge[u] + 7, u] * (1 - t)

# ---------- тень под балкой на месте рукавов: заплатки взяты ниже и светлее. По каждой строке тон полос —
# как у стены между рукавами и по сторонам (линейно по u), с плавным выходом к v = 105
strip = (T_cond > 0).copy(); strip[110:] = False; strip[:, :220] = False; strip[:, 366:] = False
strip = cv2.dilate(strip.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
Pl = cv2.GaussianBlur(P2, (0, 0), sigmaX=2.0, sigmaY=1.5)
wallcols = ~strip & ~notwall
for v in range(0, 106):
    cols = np.nonzero(strip[v, 205:370])[0] + 205
    if len(cols) == 0: continue
    e = beam_edge[cols].max()
    if v < e + 2: continue
    wc = np.nonzero(wallcols[v, 200:375])[0] + 200
    if len(wc) < 10: continue
    t = 1.0 if v < 80 else max(0.0, (105 - v) / 25)
    for ch in range(3):
        ref = np.interp(cols, wc, Pl[v, wc, ch])
        g = (ref + 1) / (Pl[v, cols, ch] + 1)
        P2[v, cols, ch] = np.clip(P2[v, cols, ch] * (1 + (g - 1) * t), 0, 255)
a = np.maximum(a, strip.astype(np.float32) * 0)   # (зона уже входит в правку)

# ---------- тени и пятна: заменить только низкие частоты, фактуру оставить
def tone(P2, region, sigma=7, iters=500):
    # под трубой стена тёмная и попадает в dark_low: здесь «не стена» — только трубы, балка и лампа
    wall = (~((pipes > 0) | beam | lamp)).astype(np.float32)
    wl = cv2.GaussianBlur(P2 * wall[..., None], (0, 0), sigma) / (cv2.GaussianBlur(wall, (0, 0), sigma)[..., None] + 1e-4)
    r = region & (wall > 0)
    tgt = membrane(wl, r.astype(np.uint8), ring=4, iters=iters)
    fe = cv2.GaussianBlur(r.astype(np.float32), (0, 0), 3) * r
    fe = np.maximum(fe, cv2.erode(r.astype(np.uint8), np.ones((9, 9), np.uint8)))
    return P2 + (tgt - wl) * fe[..., None], fe
# тон заплаток на месте рукавов под балкой и у колена третьего рукава (источник светлее: он ниже на два ряда)
TONE2 = []
tm = np.zeros((Hh, Ww), np.float32)
for (x0, y0, x1, y1), name in TONE + TONE2:
    r = np.zeros((Hh, Ww), bool); r[y0:y1, x0:x1] = True
    P2, fe = tone(P2, r)
    tm = np.maximum(tm, fe)

edit2 = np.maximum.reduce([edit, a, bm.astype(np.float32), tm])
P2 = np.where(edit2[..., None] > 0, P2, B)
np.save(os.path.join(WORK, 'clean2.npy'), P2.astype(np.float32))
np.save(os.path.join(WORK, 'edit_clean2.npy'), edit2.astype(np.float32))
np.save(os.path.join(WORK, 'm_retouch.npy'), np.maximum.reduce([a, bm.astype(np.float32), tm]))
save(os.path.join(WORK, 'clean2.png'), P2)
vis = np.clip(R, 0, 255).copy(); vis[tg_r] = vis[tg_r] * 0.5 + np.array([0, 255, 0]) * 0.5
save(os.path.join(WORK, 'rect_targets.png'), vis)
save(os.path.join(WORK, 'rect_fill2.png'), F)
print('ok')
