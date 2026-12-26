"""Визитки Аквасервиса v6: три концепции. python3 build.py [k1 k2 k3]

Пишет ../print/<slug>.pdf (стр. 1 лицо, стр. 2 оборот, CMYK, вылеты 2 мм), ../<slug>/lico-1x|2x.png, oborot-1x|2x.png,
produkt-4x.png, razmetka-lico.png, razmetka-oborot.png и ../zamery.json.
Движок — lib.py (копия v5: текст в кривых через HarfBuzz, вектор плашками CMYK, растр CMYK 24 px/мм).
"""
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageCms, ImageDraw

import lib
from lib import B, H, W, PPM, NX, NY, Path, Text, rect, circle, logo, qr

HERE = os.path.dirname(os.path.abspath(__file__))
V6 = os.path.dirname(HERE)
OUT = '/home/user/akvas/output'
R_KA = OUT + '/buklet/src/render/box-cover-a.png'          # обложка буклета «krupno ka»
R_KA_TEN = OUT + '/buklet/src/render/box-cover-a-ten.png'
R_STAND = OUT + '/bannery-vystavka/v4/src/assets/box-hero2.png'   # левый стенд, анфас
R_ANFAS = HERE + '/r/k3-anfas.png'                          # К3: строго анфас (ry=0, rx=0, d=400, fov 2,93, exp 0,6; render_cover.cjs --test, 5000×3000)
PANEL = (14, 10, 10, 3)                                     # К3: поле панели под плитой ряда, не светлее C12 M8 Y8 K3 (замечание критика)
L, R, T, BOT = 5.0, 85.0, 5.0, 45.0
PT = 72 / 25.4


def mm(pt):
    return pt / PT


def cap_h(pt):
    return lib.CAP * mm(pt)


def desc_of(s, pt, wght):
    t = Text(s, pt, wght, 0, 'navy', 0, 0)
    return t.bbox()[3]


# ---------------------------------------------------------------- растр
def load_render(png):
    im = np.asarray(Image.open(png).convert('RGBA')).astype(np.float32) / 255
    pm = im.copy()
    pm[..., :3] *= pm[..., 3:4]
    return pm


def place(png, s, xo, yo):
    """Рендер (px) на сетку печати: s px рендера на мм, (xo, yo) — где на визитке (мм от реза) левый верхний угол кадра.
    Уменьшение INTER_AREA по премультиплицированным каналам, апскейла нет (s >= PPM)."""
    assert s >= PPM, f'апскейл запрещён: {s} px/мм < {PPM}'
    pm = load_render(png)
    h, w = pm.shape[:2]
    f = PPM / s
    small = cv2.resize(pm, (max(1, round(w * f)), max(1, round(h * f))), interpolation=cv2.INTER_AREA)
    fx, fy = small.shape[1] / w, small.shape[0] / h
    M = np.float32([[1, 0, (xo + B) * PPM], [0, 1, (yo + B) * PPM]])
    out = cv2.warpAffine(small, M, (NX, NY), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    A = np.clip(out[..., 3], 0, 1)
    A[A < 0.004] = 0
    rgb = np.where(A[..., None] > 1e-4, out[..., :3] / np.maximum(A[..., None], 1e-4), 0) * 255
    rgb_u8 = lib.knee(rgb)
    cm = np.asarray(ImageCms.applyTransform(Image.fromarray(rgb_u8, 'RGB'), lib.rgb2cmyk_transform())).astype(np.float32) / 255
    info = {'файл': os.path.relpath(png, OUT), 'px': [w, h], 'px_на_мм': round(s, 2), 'dpi_в_печати': round(s * 25.4),
            'кадр_мм': [round(xo, 2), round(yo, 2), round(xo + w / s, 2), round(yo + h / s, 2)]}
    return A, cm, info


def alpha_edges(png, s, xo, yo):
    """Где альфа касается края кадра и виден ли этот край на визитке (с вылетом)."""
    a = np.asarray(Image.open(png))[..., 3]
    h, w = a.shape
    fr = [xo, yo, xo + w / s, yo + h / s]
    res = {}
    for side, touch, pos, inside in [
        ('лево', a[:, 0].max() > 2, fr[0], -B < fr[0] < W + B),
        ('верх', a[0, :].max() > 2, fr[1], -B < fr[1] < H + B),
        ('право', a[:, -1].max() > 2, fr[2], -B < fr[2] < W + B),
        ('низ', a[-1, :].max() > 2, fr[3], -B < fr[3] < H + B)]:
        res[side] = {'альфа_касается': bool(touch), 'край_кадра_мм': round(pos, 2), 'край_виден_на_листе': bool(inside),
                     'ok': not (touch and inside)}
    return res


def shadow(img, A, col, specs):
    c = np.array(col, np.float32) / 100
    for sg, dx, dy, a in specs:
        m = lib.blur(A, sg)
        M = np.float32([[1, 0, dx * PPM], [0, 1, dy * PPM]])
        m = cv2.warpAffine(m, M, (NX, NY), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        img = lib.mix(img, np.broadcast_to(c, img.shape), m * a)
    return img


def white():
    return np.zeros((NY, NX, 4), np.float32)


def flat(c):
    return np.broadcast_to(np.array(c, np.float32) / 100, (NY, NX, 4)).copy()


def finish(img, A=None, C=None):
    paper = img.sum(axis=2) <= 0                     # чистая бумага остаётся без краски (без шума дизеринга)
    img = lib.dither(img)
    img[paper] = 0
    if A is not None:
        img = lib.mix(img, C, A)
    out = np.clip(img * 255 + 0.5, 0, 255).astype(np.uint8)
    return out


def mask_below(edge, ss=4):
    """Маска «ниже кривой» (вода), сглаженная: edge — точки (x, y) в мм."""
    m = np.zeros((NY * ss, NX * ss), np.uint8)
    pts = [((x + B) * PPM * ss, (y + B) * PPM * ss) for x, y in edge]
    poly = np.array(pts + [(NX * ss + 10, NY * ss + 10), (-10, NY * ss + 10)], np.int32)
    cv2.fillPoly(m, [poly], 255, lineType=cv2.LINE_AA)
    return cv2.resize(m.astype(np.float32) / 255, (NX, NY), interpolation=cv2.INTER_AREA)


def wave_edge(axis, amp, period, trough_x, x0=-B - 2, x1=W + B + 2):
    """Профиль волны знака (как в v5 и на стенде), размах ±amp, впадина на trough_x."""
    segs, _, _ = lib.wave_period()
    u = np.linspace(0, 1, 2001)
    pts = []
    for (p0, c1, c2, p1) in segs:
        for t in np.linspace(0, 1, 400, endpoint=False):
            mt = 1 - t
            pts.append((mt ** 3 * p0[0] + 3 * mt * mt * t * c1[0] + 3 * mt * t * t * c2[0] + t ** 3 * p1[0],
                        mt ** 3 * p0[1] + 3 * mt * mt * t * c1[1] + 3 * mt * t * t * c2[1] + t ** 3 * p1[1]))
    pts = np.array(sorted(pts))
    prof = np.interp(u, pts[:, 0], pts[:, 1])
    prof = prof - (prof[-1] - prof[0]) * (u - 0.5)
    F = np.fft.rfft(prof[:-1])
    F[7:] = 0
    prof = np.append(np.fft.irfft(F, len(prof) - 1), 0)
    prof[-1] = prof[0]
    lo, hi = prof.min(), prof.max()
    prof = (prof - (lo + hi) / 2) / ((hi - lo) / 2)
    phase = trough_x - u[prof.argmax()] * period
    xs = np.arange(x0, x1 + 0.05, 0.05)
    yy = axis + amp * np.interp(((xs - phase) / period) % 1.0, u, prof)
    return list(zip(xs.tolist(), yy.tolist()))


# ---------------------------------------------------------------- текстовые блоки
def overshoot(s, pt, wght, track=-0.01):
    """На сколько круглые буквы строки выходят выше верха прописных (мм): заголовок ставим так, чтобы краска была на 5,0."""
    t = Text(s, pt, wght, track, 'navy', 0, 10.0)
    return round(max(0.0, t.cap - t.bbox()[1]), 3)


def lines(strs, pt, wght, col, x, cap_top, lead, track=-0.01, anchor='ink-left'):
    """Строки с верхом прописных первой на cap_top, шаг базовых lead (мм)."""
    out = []
    base = cap_top + cap_h(pt)
    for i, s in enumerate(strs):
        out.append(Text(s, pt, wght, track, col, x, base + i * lead, anchor=anchor))
    return out


def lines_bottom(strs, pt, wght, col, x, ink_bottom, lead, track=0.0, anchor='ink-left'):
    """Строки так, чтобы низ краски последней строки стоял на ink_bottom."""
    d = desc_of(strs[-1], pt, wght)
    base_last = ink_bottom - d
    out = []
    n = len(strs)
    for i, s in enumerate(strs):
        out.append(Text(s, pt, wght, track, col, x, base_last - (n - 1 - i) * lead, anchor=anchor))
    return out


def block_meta(head, sub):
    """Просветы: межстрочный заголовка (базовая → верх прописных след. строки) и заголовок → подзаголовок."""
    gap_h = head[1].cap - head[0].base if len(head) > 1 else None
    gap_s = sub[0].cap - head[-1].base
    return {'заголовок_pt': head[0].pt, 'заголовок_шаг_базовых_мм': round(head[1].base - head[0].base, 3) if len(head) > 1 else None,
            'межстрочный_просвет_заголовка_мм': round(gap_h, 3) if gap_h else None,
            'просвет_заголовок_подзаголовок_мм': round(gap_s, 3),
            'отношение': round(gap_s / gap_h, 2) if gap_h else None,
            'подзаголовок_pt': sub[0].pt,
            'ширина_заголовка_мм': round(max(t.bbox()[2] for t in head) - min(t.bbox()[0] for t in head), 2)}


def name_lines(x0, x1, ys, col='line', sw=0.2):
    return [Path(rect(x0, y - sw / 2, x1, y + sw / 2), col, name='строка под ручку') for y in ys]


def contacts_qr(x, qx, qs, top_line, col='navy', pts=(9.0, 11.5, 8.5)):
    """Блок «строка-заголовок / телефон / сайт» слева и QR справа: верх прописных первой строки = верх QR,
    базовая сайта = низ QR; низ краски сайта (q, p) на нижнем поле 45."""
    p1, p2, p3 = pts
    site_base = BOT - desc_of('aquaservice.pro', p3, 500)
    q_bot = site_base
    q_top = q_bot - qs
    t1 = Text(top_line, p1, 700, -0.01, col, x, q_top + cap_h(p1), anchor='ink-left')
    site = Text('aquaservice.pro', p3, 500, 0, col, x, site_base, anchor='ink-left')
    ph = Text('+7 905 017-00-01', p2, 650, -0.01, col, x, site.cap - 2.4, anchor='ink-left')
    q = qr(qx, q_top, qs, col)
    return [t1, ph, site, q], {'QR_мм': [round(qx, 3), round(q_top, 3), round(qx + qs, 3), round(q_bot, 3)],
                               'верх_прописных_1й_строки': round(t1.cap, 3), 'базовая_сайта': round(site.base, 3),
                               'телефон_pt': p2, 'сайт_pt': p3, 'строка_pt': p1, 'модуль_QR_мм': q.qr['module_mm']}


# ======================================================================== К1 «Обложка»
def k1():
    # ---------- лицо: тёмно-синее со светом, открытый щит крупно уходит за правый и нижний рез
    img = lib.navy_bg(glow=(80, -6, 60, 46, 0.70))
    s, xo, yo = 40.0, 50.0 - 544 / 40.0, 2.0          # левый край дверцы на x 50, верх антенны на y 3
    A, C, info = place(R_KA, s, xo, yo)
    tA, _, _ = place(R_KA_TEN, s, xo, yo)
    img = lib.mix(img, flat((100, 90, 0, 62)), tA * 0.5)          # тень на стене, как на обложке
    img = shadow(img, A, (100, 90, 0, 70), [(2.5, 0.6, 1.0, 0.35)])
    raster = finish(img, A, C)
    it = []
    LG = 12.2                                         # знак не мельче 12,2 мм: тонкие волны знака 71/4801 высоты = 0,180 мм (минимум линии 0,176)
    lg = logo(L, T, LG, 'white')
    it += lg
    hp = 12.0
    head = lines(['Система управления', 'бассейнами'], hp, 700, 'white', L, 0, mm(hp) * 1.04)
    sp = 7.5
    sub = lines_bottom(['Монтируем оборудование,', 'строим и обслуживаем', 'бассейны'], sp, 500, 'sky', L, BOT, mm(sp) * 1.32)
    gap = (head[1].cap - head[0].base) * 1.9
    dy = sub[0].cap - gap - head[-1].base
    for t in head:
        t.base += dy
    it += head + sub
    face = {'raster': raster, 'items': it, 'meta': {'текст': block_meta(head, sub), 'продукт': info,
            'альфа': alpha_edges(R_KA, s, xo, yo), 'логотип_мм': [L, T, round(L + LG * lib.LOGO_K, 3), T + LG]},
            'product_box': [61, 26, 83, 37]}
    # ---------- оборот: белый, строгая сетка
    it = []
    lh = 16.0
    lw = lh * lib.LOGO_K
    it += logo(R - lw, T, lh, 'navy')
    ys = [13.0, 21.0]
    it += name_lines(L, 50.0, ys)
    c, cm = contacts_qr(L, R - 16.0, 16.0, '20 лет в деле')
    it += c
    back = {'raster': None, 'items': it, 'meta': {'строки_под_ручку_y': ys, 'зона_под_ручку_мм': [L, T, 50.0, 21.0],
            'логотип_мм': [round(R - lw, 3), T, R, T + lh], 'контакты': cm},
            'align': [('верх лого = верх зоны', T), ('низ лого = 2-я строка', 21.0), ('верх QR = верх прописных «20 лет»', cm['QR_мм'][1]),
                      ('низ QR = базовая сайта', cm['QR_мм'][3])]}
    face['align'] = [('верх знака', T), ('низ подзаголовка (краска)', BOT), ('верх прописных заголовка', head[0].cap),
                     ('базовая заголовка', head[-1].base), ('верх прописных подзаголовка', sub[0].cap)]
    return {'slug': 'k1-oblozhka', 'title': 'К1 «Обложка»',
            'idea': 'Лицо — как обложка буклета, которую отец назвал идеальной: тёмно-синий со светом из угла, открытый щит крупно уходит за обрез; оборот белый и строгий, место под имя.',
            'face': face, 'back': back}


# ======================================================================== К2 «Стенд»
def k2():
    # ---------- лицо: белый верх с заголовком, волна стенда, под волной синяя «вода» и щит анфас
    edge2 = wave_edge(23.5, 1.6, 29.5, 70.0)
    m2 = mask_below(edge2)
    img = white()
    X, Y = lib.grid()
    t = np.clip((Y - 22) / 30, 0, 1)
    water = lib.mix(flat((100, 86, 0, 6)), flat((100, 90, 0, 38)), t)
    g = np.exp(-(((X - 72) / 30) ** 2 + ((Y - 30) / 14) ** 2) * 1.6) * 0.55
    water = lib.mix(water, flat((85, 55, 0, 4)), g)
    img = lib.mix(img, water, m2)
    s = 48.0
    xo, yo = 56.0 - 515 / s, 26.6 - 557 / s          # левый край щита на x 56, верх крышки на y 26,6 (под впадиной волны 25,1)
    A, C, info = place(R_STAND, s, xo, yo)
    img = lib.mix(img, shadow(img.copy(), A, (100, 90, 0, 72), [(2.2, 0.5, 0.9, 0.45)]), m2)   # тень щита только на воде (на белом над волной не синит)
    raster = finish(img, A, C)
    it = []
    hp = 11.0
    lh = 12.2                                         # знак 12,2 мм = верх прописных 1-й строки … базовая 3-й
    lead = (lh - cap_h(hp)) / 2
    T2 = T + overshoot('Система', hp, 700)             # краска «С» на 5,0; верх прописных и верх знака на T2
    head = lines(['Система', 'управления', 'бассейнами'], hp, 700, 'navy', 0, T2, lead)
    lw = lh * lib.LOGO_K
    it += logo(L, T2, lh, 'navy')
    hx = L + lw + 3.5
    for tx in head:
        tx.x += hx - tx.bbox()[0]
    sp = 7.5
    sub = lines_bottom(['Монтируем оборудование,', 'строим и обслуживаем', 'бассейны'], sp, 500, 'white', L, BOT, mm(sp) * 1.32)
    it += head + sub
    face = {'raster': raster, 'items': it, 'meta': {'текст': block_meta(head, sub), 'продукт': info,
            'альфа': alpha_edges(R_STAND, s, xo, yo), 'волна': {'ось_мм': 23.5, 'размах_мм': 1.6, 'период_мм': 29.5},
            'логотип_мм': [L, T2, round(L + lw, 3), round(T2 + lh, 3)]},
            'product_box': [62, 38, 86, 50]}
    face['align'] = [('верх знака = верх прописных заголовка', T2), ('низ знака = базовая 3-й строки', head[-1].base),
                     ('низ подзаголовка (краска)', BOT)]
    # ---------- оборот: волна стенда приходит справа и успокаивается в прямую — на ней пишут имя
    it = []
    yl, xf = 21.0, 46.0                               # строка под ручку: прямая часть волны y 21, x 5…46
    prof = wave_edge(0.0, 1.0, 29.5, 72.0, x0=L, x1=W + B + 1)
    pts = []
    for x, p in prof:
        r = float(np.clip((x - xf) / 20.0, 0, 1))
        r = r * r * (3 - 2 * r)
        pts.append((x, yl + 1.6 * r * p))
    it.append(Path([[('M', pts[0])] + [('L', q) for q in pts[1:]]], 'navy', fill=False, sw=0.35, cap=0, join=1, name='волна-строка'))
    it += name_lines(L, xf, [13.0])
    c, cm = contacts_qr(L, R - 16.0, 16.0, '20 лет в деле')
    it += c
    back = {'raster': None, 'items': it, 'meta': {'строки_под_ручку_y': [13.0, yl], 'зона_под_ручку_мм': [L, T, xf, yl],
            'волна_строка': {'прямая_x_мм': [L, xf], 'y_мм': yl, 'нарастание_мм': [xf, xf + 20], 'размах_мм': 1.6, 'период_мм': 29.5,
                             'толщина_мм': 0.35, 'нижняя_точка_мм': round(max(p[1] for p in pts), 3)},
            'от_волны_до_QR_мм': round(cm['QR_мм'][1] - max(p[1] for p in pts if p[0] >= cm['QR_мм'][0]), 3), 'контакты': cm},
            'align': [('верх зоны', T), ('строка-волна', yl), ('верх QR = верх прописных «20 лет»', cm['QR_мм'][1]), ('низ QR = базовая сайта', cm['QR_мм'][3])]}
    return {'slug': 'k2-stend', 'title': 'К2 «Стенд»',
            'idea': 'Язык левого стенда: белый верх с заголовком, его волна, под волной синяя вода и в ней открытый щит анфас; на обороте та же волна приходит справа и успокаивается в прямую, на которой пишут имя.',
            'face': face, 'back': back}


# ======================================================================== К3 «Заголовок»
def k3():
    # ---------- лицо: синяя шапка, крупный заголовок, знак по его линиям; внизу полоса-деталь: плита ряда модулей щита строго анфас
    # Кадр анфас (ry=0, rx=0, d=400, fov 2,93, exp 0,6). Плита ряда (экран, кнопки, GSM, модули К) — целиком внутри полосы,
    # от неё до реза и до шапки по 3,5 мм; вокруг — ровное поле панели в CMYK. Защёлки, боковины корпуса, борта проёма
    # и нижнего ряда (pH, Rx, 24V, 12V) в кадре нет: всё, что вне плиты, закрыто полем.
    band_top, gap = 27.5, 3.5
    PL = (898, 1548, 4100, 2300, 30)                 # плита ряда в px кадра: x0, y0, x1, y1, радиус скругления
    s = (PL[3] - PL[1]) / (H - band_top - 2 * gap)   # высота плиты = полоса минус два зазора
    xo = W / 2 - (PL[0] + PL[2]) / 2 / s              # по центру ширины визитки
    yo = band_top + gap - PL[1] / s
    A, C, info = place(R_ANFAS, s, xo, yo)
    X, Y = lib.grid()
    px0, py0, px1, py1 = xo + PL[0] / s, yo + PL[1] / s, xo + PL[2] / s, yo + PL[3] / s
    r = PL[4] / s
    qx = np.abs(X - (px0 + px1) / 2) - ((px1 - px0) / 2 - r)
    qy = np.abs(Y - (py0 + py1) / 2) - ((py1 - py0) / 2 - r)
    sd = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    M = np.clip(0.5 - sd * PPM, 0, 1).astype(np.float32)   # маска плиты, сглаживание 1 px
    A = A * M
    top = (Y < band_top).astype(np.float32)
    field = flat(PANEL)
    field = lib.mix(field, flat((100, 90, 0, 40)), np.clip(1 - (Y - band_top) / 1.6, 0, 1) ** 2 * 0.22)   # тень от синей шапки, 1,6 мм
    field = shadow(field, M, (60, 50, 45, 40), [(0.35, 0, 0.25, 0.22), (1.2, 0, 0.6, 0.12)])           # плита стоит над панелью
    img = lib.mix(field, lib.navy_bg(glow=(78, -8, 55, 30, 0.6)), top)
    raster = finish(img, A, C)
    it = []
    hp = 18.0
    T3 = T + overshoot('Система управления', hp, 700, -0.02)
    LG = 12.2                                         # знак: верх прописных 1-й строки … базовая 2-й (шаг базовых 12,2 − прописные)
    head = lines(['Система управления', 'бассейнами'], hp, 700, 'white', L, T3, LG - cap_h(hp), track=-0.02)
    lw = LG * lib.LOGO_K
    it += logo(R - lw, T3, LG, 'white')
    sp = 7.5
    gap = (head[1].cap - head[0].base) * 1.6
    sub = lines(['Монтируем оборудование, строим и обслуживаем бассейны'], sp, 500, 'sky', L, head[-1].base + gap, mm(sp), track=0.0)
    it += head + sub
    face = {'raster': raster, 'items': it, 'meta': {'текст': block_meta(head, sub), 'продукт': info,
            'альфа': {'плита_внутри_кадра': {'ok': bool(0 <= PL[0] and PL[2] <= 5000 and 0 <= PL[1] and PL[3] <= 3000),
                                             'прим': 'видна только плита по маске; кадр вне маски закрыт полем'}},
            'полоса_верх_мм': band_top,
            'плита_ряда_мм': [round(px0, 2), round(py0, 2), round(px1, 2), round(py1, 2)],
            'от_плиты_до_реза_мм': {'лево': round(px0, 2), 'право': round(W - px1, 2), 'низ': round(H - py1, 2),
                                   'до_шапки': round(py0 - band_top, 2)},
            'поле_панели_CMYK': PANEL,
            'от_низа_подзаголовка_до_полосы_мм': round(band_top - sub[0].bbox()[3], 3),
            'логотип_мм': [round(R - lw, 3), round(T3, 3), R, round(T3 + LG, 3)]}, 'product_box': [11.5, 29.25, 49.5, 48.25]}
    face['align'] = [('верх прописных = верх знака', T3), ('базовая 2-й строки = низ знака', head[-1].base), ('верх прописных подзаголовка', sub[0].cap), ('верх полосы', band_top)]
    # ---------- оборот: синяя полоса со знаком слева, справа белое поле: строки под ручку, контакты, QR
    sx = 27.0
    img = white()
    X, Y = lib.grid()
    strip = (X < sx).astype(np.float32)
    navy = lib.navy_bg(glow=(10, -8, 40, 40, 0.5))
    img = lib.mix(img, navy, strip)
    rb = finish(img)
    it = []
    lh = 16.0
    lw = lh * lib.LOGO_K
    lx = (sx - lw) / 2
    it += logo(lx, (H - lh) / 2, lh, 'white')
    x0 = sx + 5.0
    ys = [13.0, 21.0]
    it += name_lines(x0, R, ys)
    c, cm = contacts_qr(x0, R - 16.0, 16.0, '20 лет в деле')
    it += c
    back = {'raster': rb, 'items': it, 'meta': {'полоса_мм': [-B, -B, sx, H + B], 'логотип_мм': [round(lx, 3), round((H - lh) / 2, 3), round(lx + lw, 3), round((H + lh) / 2, 3)],
            'поле_лого_по_x_мм': round(lx, 3), 'строки_под_ручку_y': ys, 'зона_под_ручку_мм': [x0, T, R, 21.0], 'контакты': cm},
            'align': [('верх зоны', T), ('2-я строка', 21.0), ('верх QR = верх прописных', cm['QR_мм'][1]), ('низ QR = базовая сайта', cm['QR_мм'][3])]}
    return {'slug': 'k3-zagolovok', 'title': 'К3 «Заголовок»',
            'idea': 'Типографика: заголовок 18 pt на синей шапке, под ней полоса-деталь: ряд модулей строго анфас, целиком; оборот с синей полосой и знаком.',
            'face': face, 'back': back}


# ======================================================================== сборка и проверки
def tac(cmyk):
    s = cmyk.astype(np.int32).sum(axis=2) / 2.55
    return round(float(s.max()), 1), round(float(np.percentile(s, 99.9)), 1)


def text_checks(items):
    out = []
    for it in items:
        if isinstance(it, Text):
            b = it.bbox()
            out.append({'текст': it.s, 'pt': it.pt, 'вес': it.wght, 'цвет': it.col, 'x': round(b[0], 3), 'верх_прописных': round(it.cap, 3),
                        'базовая': round(it.base, 3), 'краска': [round(v, 3) for v in b],
                        'в_поле_5мм': b[0] >= L - 0.01 and b[2] <= R + 0.01 and b[1] >= T - 0.01 and b[3] <= BOT + 0.01})
    return out


def item_safe(items):
    bad = []
    for it in items:
        b = it.bbox()
        if isinstance(it, Text) or (isinstance(it, Path) and (it.name.startswith('знак') or it.name == 'QR')):
            if not (b[0] >= L - 0.01 and b[2] <= R + 0.01 and b[1] >= T - 0.01 and b[3] <= BOT + 0.01):
                bad.append({'что': getattr(it, 's', it.name), 'краска': [round(v, 3) for v in b]})
    return bad


def proof(cmyk_page, dpi):
    im = lib.proof_rgb(cmyk_page).convert('RGB')
    k = dpi / 25.4
    return im.crop((round(B * k), round(B * k), round((W + B) * k), round((H + B) * k)))


def razmetka(im2x, side, k=20):
    """2 : 1 с линиями: рез, поле 5 мм, линии выравнивания."""
    im = im2x.copy().convert('RGB')
    d = ImageDraw.Draw(im)
    for v in (L, R):
        d.line([(v * k, 0), (v * k, H * k)], fill=(255, 0, 200), width=1)
    for v in (T, BOT):
        d.line([(0, v * k), (W * k, v * k)], fill=(255, 0, 200), width=1)
    for name, y in side.get('align', []):
        d.line([(0, y * k), (W * k, y * k)], fill=(0, 200, 255), width=1)
    return im


def build(c):
    slug = c['slug']
    od = os.path.join(V6, slug)
    os.makedirs(od, exist_ok=True)
    os.makedirs(os.path.join(V6, 'print'), exist_ok=True)
    pdf = os.path.join(V6, 'print', slug + '.pdf')
    sides = [c['face'], c['back']]
    lib.write_pdf(pdf, [{'raster': s['raster'], 'items': s['items']} for s in sides], f'Аквасервис, визитка v6, {c["title"]}')
    p1 = lib.gs_cmyk(pdf, 254)
    p2 = lib.gs_cmyk(pdf, 508)
    meta = {'название': c['title'], 'идея': c['idea'], 'pdf': os.path.relpath(pdf, V6)}
    for i, nm in enumerate(['lico', 'oborot']):
        s = sides[i]
        proof(p1[i], 254).save(os.path.join(od, f'{nm}-1x.png'))
        im2 = proof(p2[i], 508)
        im2.save(os.path.join(od, f'{nm}-2x.png'))
        razmetka(im2, s).save(os.path.join(od, f'razmetka-{nm}.png'))
        mx, p999 = tac(p1[i])
        m = dict(s['meta'])
        m['TAC_макс_%'] = mx
        m['TAC_p99.9_%'] = p999
        m['текст'] = m.get('текст')
        m['строки_текста'] = text_checks(s['items'])
        m['вне_поля_5мм'] = item_safe(s['items'])
        m['мельче_6.5pt'] = [t.s for t in s['items'] if isinstance(t, Text) and t.pt < 6.5]
        m['линии_мм'] = sorted({round(p.sw, 3) for p in s['items'] if isinstance(p, Path) and not p.fill} |
                                {0.2 for p in s['items'] if isinstance(p, Path) and p.name == 'строка под ручку'})
        meta['лицо' if i == 0 else 'оборот'] = m
    # кроп продукта 4 : 1
    pb = c['face']['product_box']
    p4 = lib.gs_cmyk(pdf, 1016, page=1)[0]
    k = 1016 / 25.4
    im4 = lib.proof_rgb(p4).convert('RGB').crop((round((pb[0] + B) * k), round((pb[1] + B) * k), round((pb[2] + B) * k), round((pb[3] + B) * k)))
    im4.save(os.path.join(od, 'produkt-4x.png'))
    meta['кроп_продукта_4x_мм'] = pb
    # синий: проверка плашки
    return meta


def main():
    which = sys.argv[1:] or ['k1', 'k2', 'k3']
    fn = {'k1': k1, 'k2': k2, 'k3': k3}
    zp = os.path.join(V6, 'zamery.json')
    Z = json.load(open(zp)) if os.path.exists(zp) else {}
    for w in which:
        c = fn[w]()
        Z[w] = build(c)
        print('ok', w, c['slug'])
    json.dump(Z, open(zp, 'w'), ensure_ascii=False, indent=1, default=lambda o: float(o) if isinstance(o, (np.floating,)) else bool(o) if isinstance(o, np.bool_) else str(o))


if __name__ == '__main__':
    main()
