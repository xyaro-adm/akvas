"""Три концепции визитки v5. Каждая функция возвращает две стороны: лицо (тёмная) и оборот (бумага, под ручку).

Координаты в мм от левого верхнего угла реза. Поле 5 мм: линии 5 / 85 по горизонтали и 5 / 45 по вертикали.
Все текстовые блоки ставятся на линии шрифта (верх прописных, верх строчных, базовая), а не на край рамки.
"""
import json
import os

import numpy as np
from PIL import Image

import lib
from lib import (B, CAP, H, PT, W, XH, Path, Text, blur, circle, logo, mix, navy_bg, place_render, polyline, qr,
                 rect)

HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(HERE, 'r')

L, T, RR, BB = 5.0, 5.0, 85.0, 45.0      # линии поля

IDEA = {
    'k1': 'Визитка открывает щит: дверца распахнута, внутри экран и модули, как на левом стенде, только вдвое ближе.',
    'k2': 'Визитка показывает бассейн так, как его видит владелец в телефоне: температура, pH и Redox крупно, «на связи».',
    'k3': 'Волна из знака входит в щит и выходит ровными линиями: система держит воду в норме. '
          'На обороте та же волна успокаивается в строки под ручку.',
}


def mm(pt):
    return pt / PT


def cap_h(pt):
    return CAP * pt / PT


def x_h(pt):
    return XH * pt / PT


def desc(s, pt, wght, track=0.0):
    """Свес строки под базовой (выносные у, р, ф, q): нижнюю строку ставим так, чтобы краска не заходила за поле."""
    t = Text(s, pt, wght, track, 'ink', 0, 0)
    return max(t.bbox()[3], 0.0)


def anchors(name):
    a = json.load(open(os.path.join(R, name + '.json')))
    sx = a['size'][0] / (W + 2 * B)
    sy = a['size'][1] / (H + 2 * B)
    cv = lambda v, i: v / (sx if i % 2 == 0 else sy) - B
    out = {}
    for k, v in a.items():
        if k in ('size', 'depth'):
            continue
        if isinstance(v, list) and len(v) in (2, 4) and all(isinstance(q, (int, float)) for q in v):
            out[k] = [cv(q, i) for i, q in enumerate(v)]
        elif isinstance(v, dict):
            out[k] = {n: [cv(q, i) for i, q in enumerate(r)] for n, r in v.items()}
        elif isinstance(v, list) and v and all(isinstance(r, list) and len(r) == 4 for r in v):
            out[k] = [[cv(q, i) for i, q in enumerate(r)] for r in v]
    return out


def shadow_under(img, A, specs, col=(100, 90, 0, 80)):
    """Тени предмета на синем: размытая альфа со сдвигом. specs: [(sigma_mm, dx, dy, alpha)]."""
    import cv2
    c = np.array(col, np.float32) / 100
    for s, dx, dy, a in specs:
        m = blur(A, s)
        M = np.float32([[1, 0, dx * lib.PPM], [0, 1, dy * lib.PPM]])
        m = cv2.warpAffine(m, M, (lib.NX, lib.NY), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        img = mix(img, np.broadcast_to(c, img.shape), m * a)
    return img


def finish(img, A=None, C=None):
    img = lib.dither(img)
    if A is not None:
        img = mix(img, C, A)
    return np.clip(img * 255 + 0.5, 0, 255).astype(np.uint8)


def callout(dot, path_pts, col='signal', r=0.55, sw=0.2, ring=0.22):
    """Выноска как на левом стенде: оранжевая точка с белым кольцом и линия 0,2 мм."""
    items = [Path(polyline(path_pts), col, fill=False, sw=sw, join=1, cap=0, name='выноска')]
    items.append(Path(circle(dot[0], dot[1], r + ring), 'white', name='кольцо точки'))
    items.append(Path(circle(dot[0], dot[1], r), col, name='точка выноски'))
    return items


# ======================================================================== К1 «Макро»
def lcd_green(png, win):
    """Зелёное поле ЖКИ по пикселям рендера внутри окна контроллера (как render_cover_post.py буклета), мм от реза."""
    im = np.asarray(Image.open(png).convert('RGBA')).astype(int)
    k = im.shape[1] / (W + 2 * B)
    x0, y0, x1, y1 = [int(round((v + B) * k)) for v in win]
    reg = im[max(0, y0):y1, max(0, x0):x1]
    r, g, b, al = reg[..., 0], reg[..., 1], reg[..., 2], reg[..., 3]
    m = (g > 150) & (g - b > 70) & (g - r > 10) & (al > 200)
    ys, xs = np.nonzero(m)
    return [(xs.min() + max(0, x0)) / k - B, (ys.min() + max(0, y0)) / k - B,
            (xs.max() + 1 + max(0, x0)) / k - B, (ys.max() + 1 + max(0, y0)) / k - B]


def lcd_text_x(png, g):
    """Левый и правый край тёмных точек текста ЖКИ внутри зелёного поля, мм."""
    im = np.asarray(Image.open(png).convert('RGBA')).astype(int)
    k = im.shape[1] / (W + 2 * B)
    x0, y0, x1, y1 = [int(round((v + B) * k)) for v in g]
    reg = im[y0:y1, x0:x1]
    dark = (reg[..., 1] < 140) & (reg[..., 3] > 200)
    ys, xs = np.nonzero(dark)
    return [(xs.min() + x0) / k - B, (xs.max() + 1 + x0) / k - B]


def ring_on_green(dot, r_out, g):
    """Доля круга точки с кольцом (радиус r_out), лежащая на зелёном поле g."""
    n = 401
    xs = np.linspace(dot[0] - r_out, dot[0] + r_out, n)
    X, Y = np.meshgrid(xs, np.linspace(dot[1] - r_out, dot[1] + r_out, n))
    disc = (X - dot[0]) ** 2 + (Y - dot[1]) ** 2 <= r_out ** 2
    on = disc & (X >= g[0]) & (X <= g[2]) & (Y >= g[1]) & (Y <= g[3])
    return on.sum() / disc.sum()


def wave_edge(axis, amp, period, trough_x, x0=-B - 2, x1=W + B + 2):
    """Край синей волны оборота: профиль нижней волны знака, растянутый до периода period, размах ±amp мм,
    впадина (нижняя точка) на x = trough_x. Возвращает точки края и замеры."""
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
    # период знака не замкнут (концы на разной высоте, разный наклон): на стыке периодов был излом.
    # Снимаем перекос концов и оставляем 6 гармоник — форма волны знака сохраняется, стык гладкий.
    prof = prof - (prof[-1] - prof[0]) * (u - 0.5)
    F = np.fft.rfft(prof[:-1])
    F[7:] = 0
    prof = np.append(np.fft.irfft(F, len(prof) - 1), 0)
    prof[-1] = prof[0]
    lo, hi = prof.min(), prof.max()
    prof = (prof - (lo + hi) / 2) / ((hi - lo) / 2)          # −1 … +1, вниз — плюс
    u_t = u[prof.argmax()]                                  # впадина = нижняя точка (y вниз)
    phase = trough_x - u_t * period
    xs = np.arange(x0, x1 + 0.05, 0.05)
    yy = axis + amp * np.interp(((xs - phase) / period) % 1.0, u, prof)
    crest_x = phase + u[prof.argmin()] * period
    return list(zip(xs.tolist(), yy.tolist())), {'ось_мм': axis, 'размах_мм': amp, 'период_мм': period,
                                                 'впадина_x_мм': trough_x, 'гребень_x_мм': round(float(crest_x % period), 3),
                                                 'размах_к_периоду': round(amp / period, 4)}


def smooth(x, e0, e1):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def lid_edge_y(png, xs=(55, 85)):
    """Нижняя кромка крышки по пикселям рендера: медиана по столбцам первой строки ниже наклейки, где яркость падает на 3."""
    im = np.asarray(Image.open(png).convert('RGBA')).astype(int)
    k = im.shape[1] / (W + 2 * B)
    ys = []
    for x in np.arange(xs[0], xs[1], 1.0):
        col = im[:, int((x + B) * k), 1]
        y0 = int((17.5 + B) * k)
        ref = np.median(col[int((15 + B) * k):int((17 + B) * k)])
        idx = np.nonzero(col[y0:int((21.5 + B) * k)] < ref - 3)[0]
        if len(idx):
            ys.append((y0 + idx[0]) / k - B)
    return float(np.median(ys))


# v5.2: светотень корпуса (критик: корпус пересветлён в плоский лист). В three.js нет AO, а козырёк под окнами модулей
# смотрит вверх на ключевой свет и выходит самым светлым местом щита. Ретушь по маскам из привязок модели, множитель к сырому RGB:
RELIEF = {'полоса под крышкой': 0.94, 'обод проёма': 0.98, 'панель': 0.970, 'тень под рядом': 0.92, 'козырёк': 0.962,
          'низ у реза': 0.955, 'лица модулей': 1.0, 'тень_мм': (1.4, 3.0), 'полоса_мм': 1.0, 'спад_y_мм': (44.0, 49.5)}


def relief_k1(a, png):
    w = a['win']
    lid = lid_edge_y(png)
    up = [w[n] for n in ('ctrl0', 'gsm1', 'relay2', 'relay3')]
    cxs = [(r[0] + r[2]) / 2 for r in up]
    row_x0, row_x1 = min(r[0] for r in up), max(r[2] for r in up)
    panel_x0 = a['frame'][0] + 6.1           # шов утопленной панели (x 48,6 при петле 42,6: по профилю рендера)
    open_x0 = a['frame'][0] + 1.9            # левый край проёма у петель
    panel_y0 = lid + 3.5                     # верх утопленной панели: под ободом проёма
    R = RELIEF

    def f(X, Y):
        top = np.interp(X, cxs, [r[1] for r in up])
        bot = np.interp(X, cxs, [r[3] for r in up])
        m = np.ones_like(X)
        in_open = smooth(X, open_x0 - 0.15, open_x0 + 0.15)
        in_panel = smooth(X, panel_x0 - 0.15, panel_x0 + 0.15) * smooth(Y, panel_y0 - 0.15, panel_y0 + 0.15)
        # полоса под кромкой крышки ≈ 1 мм, дальше обод проёма
        strip = smooth(Y, lid - 0.1, lid + 0.1) * (1 - smooth(Y, lid + R['полоса_мм'] - 0.1, lid + R['полоса_мм'] + 0.5))
        rim = smooth(Y, lid + R['полоса_мм'] - 0.1, lid + R['полоса_мм'] + 0.5) * (1 - smooth(Y, panel_y0 - 0.15, panel_y0 + 0.15))
        m = m * (1 - in_open * strip * (1 - R['полоса под крышкой'])) * (1 - in_open * rim * (1 - R['обод проёма']))
        # панель: над рядом, слева от ряда, под рядом — тень, козырёк, спад к нижнему резу
        d = Y - bot
        t0, t1 = R['тень_мм']
        below = R['козырёк'] - (R['козырёк'] - R['тень под рядом']) * (1 - smooth(d, t0, t1))
        below = below - (R['козырёк'] - R['низ у реза']) * smooth(Y, *R['спад_y_мм'])
        in_row = smooth(X, row_x0 - 0.05, row_x0 + 0.05) * (1 - smooth(X, row_x1 - 0.05, row_x1 + 0.05)) * \
            smooth(Y, top - 0.05, top + 0.05) * (1 - smooth(Y, bot - 0.05, bot + 0.05))
        pan = np.where(Y < bot, R['панель'], below)
        pan = pan * (1 - in_row) + R['лица модулей'] * in_row
        m = m * (1 - in_panel + in_panel * pan)
        return m

    return f, {'кромка_крышки_y_мм': round(lid, 3), 'панель_x0_мм': round(panel_x0, 3), 'панель_y0_мм': round(panel_y0, 3),
               'низ_ряда_y_мм': [round(r[3], 3) for r in up], 'множители': R}


def k1(render='k1'):
    """v5.2. Лицо: открытый щит крупным планом, как на левом стенде, но вдвое ближе. Дверца развёрнута к зрителю
    (рамка с рёбрами и светлая кромка), щит уходит за правый и нижний рез, нижний ряд модулей целиком за резом,
    антенны нет, реле правее GSM — с лицом заглушки. Оборот по структуре стенда: белый верх под ручку, синяя волна внизу."""
    a = anchors(render)
    png = os.path.join(R, render + '.png')
    # ---------- лицо
    img = navy_bg(glow=(70, -6, 70, 46, 0.55))
    rel, rel_meta = relief_k1(a, png)
    A, Cm, rinfo = place_render(png, use_knee=True, relief=rel)
    rinfo['relief_meta'] = rel_meta
    img = shadow_under(img, A, [(3.0, 1.2, 2.0, 0.55), (0.8, 0.3, 0.5, 0.35)])
    face_r = finish(img, A, Cm)
    items = logo(L, T, 12.0, 'white')
    g = lcd_green(png, a['win']['ctrl0'])
    gsm = a['win']['gsm1']
    r_dot, ring = 0.55, 0.22
    lcd_dot = (g[0] + 0.2, (g[1] + g[3]) / 2)    # центр на 0,2 мм правее края зелёного: 2/3 кольца на поле, первый столбец экрана пуст (строки с отступом)
    gsm_dot = (gsm[0] + 0.42 * (gsm[2] - gsm[0]), gsm[1] + 0.52 * (gsm[3] - gsm[1]))   # между надписью GSM и светодиодами
    pt, lead = 7.0, 1.18
    b1 = lcd_dot[1] + cap_h(pt) / 2                          # середина прописных 1-й строки = уровень точки на экране
    l1 = [Text('Контроллер', pt, 600, -0.01, 'white', L, b1, anchor='ink-left'),
          Text('с экраном', pt, 600, -0.01, 'white', L, b1 + mm(pt) * lead, anchor='ink-left')]
    b2_last = BB - desc('аварии в телефоне', pt, 600, -0.01)
    l2 = [Text('Модуль связи:', pt, 600, -0.01, 'white', L, b2_last - mm(pt) * lead, anchor='ink-left'),
          Text('аварии в телефоне', pt, 600, -0.01, 'white', L, b2_last, anchor='ink-left')]
    items += l1 + l2
    gap = 1.6
    x1 = l1[0].bbox()[2] + gap
    items += callout(lcd_dot, [(x1, lcd_dot[1]), lcd_dot], r=r_dot, ring=ring)
    y2 = l2[0].base - cap_h(pt) / 2
    x2 = l2[0].bbox()[2] + gap
    items += callout(gsm_dot, [(x2, y2), (gsm_dot[0], y2), gsm_dot], r=r_dot, ring=ring)
    tx = lcd_text_x(png, g)
    face_meta = {'экран_зелёное_поле_мм': [round(v, 3) for v in g],
                 'экран_текст_x_мм': [round(v, 3) for v in tx],
                 'зазор_кольцо_текст_мм': round(tx[0] - (lcd_dot[0] + r_dot + ring), 3),
                 'зазор_конец_строки_край_зелёного_мм': round(g[2] - tx[1], 3),
                 'точка_экрана_центр_мм': [round(v, 3) for v in lcd_dot],
                 'точка_экрана_от_края_зелёного_мм': round(lcd_dot[0] - g[0], 3),
                 'точка_экрана_доля_круга_на_зелёном': round(float(ring_on_green(lcd_dot, r_dot + ring, g)), 3),
                 'точка_GSM_центр_мм': [round(v, 3) for v in gsm_dot],
                 'выноска_1_длина_мм': round(lcd_dot[0] - x1, 3)}
    face = {'raster': face_r, 'items': items, 'render_mask': (A > 0.004), 'render': rinfo, 'anchors': a,
            'alpha': A, 'cmyk_render': Cm, 'meta': face_meta}

    # ---------- оборот: белый верх под ручку, синяя волна внизу (каркас критика, 10-oborot-predlozhenie-volna-shema)
    it = []
    hp = 13.0
    head = Text('Система управления бассейнами', hp, 600, -0.01, 'navy', L, T + cap_h(hp), anchor='ink-left')
    sp = 8.0
    sub = Text('от частных до коммерческих', sp, 400, 0, 'ink60', L, 13.0, anchor='ink-left')
    it += [head, sub]
    # контакты: общая базовая так, чтобы выносные q, p сайта стояли на нижнем поле 45 (базовая 44,35, а не 45, как у критика)
    site_pt, ph_pt = 9.0, 11.0
    base = BB - desc('aquaservice.pro', site_pt, 500)
    ph = Text('+7 905 017-00-01', ph_pt, 600, -0.01, 'white', L, base, anchor='ink-left')
    site = Text('aquaservice.pro', site_pt, 500, 0, 'white', RR, base, anchor='ink-right')
    # сетка v5.1 (критик: не трогать): 2-я строка на 9 мм выше прописных телефона, шаг 8, QR по низу 2-й строки
    y2 = ph.cap - 9.0
    yl = (y2 - 8.0, y2)
    qs, qx, qy = 16.0, RR - 16.0, y2 - 16.0
    # v5.2: волна по пропорциям стенда (критик): период 29,5, размах ±1,6, средняя линия 37,0, впадина под центром QR
    amp, axis, period = 1.6, 37.0, 29.5
    q = qr(qx, qy, qs, 'navy')
    it.append(q)
    lx0, lx1 = L + 2.0, 63.0
    for y in yl:
        it.append(Path(circle(L + r_dot, y, r_dot), 'signal', name='точка выноски'))   # та же точка, что у выносок лица
        it.append(Path(rect(lx0, y - 0.05, lx1, y + 0.05), 'ink', name='строка под ручку'))  # K100 0,1 мм: одна краска, без растра
    edge, wmeta = wave_edge(axis, amp, period, qx + qs / 2)
    cont = [[('M', (-B - 2, H + B + 2))] + [('L', p) for p in edge] + [('L', (W + B + 2, H + B + 2)), ('Z',)]]
    it.insert(0, Path(cont, 'navy', name='волна-фон'))
    it += [ph, site]
    ys_in = [y for x, y in edge if 0 <= x <= W]
    wmeta.update({'гребень_y_мм': round(min(ys_in), 3), 'впадина_y_мм': round(max(ys_in), 3),
                  'от_2й_строки_до_гребня_мм': round(min(ys_in) - yl[1], 3),
                  'стыки': 'период замкнут, 6 гармоник, без изломов',
                  'от_впадины_до_верха_прописных_телефона_мм': round(ph.cap - max(ys_in), 3),
                  'от_низа_QR_до_волны_под_QR_мм': round(min(y for x, y in edge if qx <= x <= qx + qs) - (qy + qs), 3),
                  'от_низа_QR_до_впадины_под_центром_QR_мм': round(max(y for x, y in edge if qx <= x <= qx + qs) - (qy + qs), 3)})
    back_meta = {'заголовок_верх_прописных_мм': round(head.cap, 3), 'заголовок_базовая_мм': round(head.base, 3),
                 'заголовок_ширина_мм': round(head.bbox()[2] - head.bbox()[0], 3),
                 'подзаголовок_базовая_мм': round(sub.base, 3),
                 'просвет_заголовок_подзаголовок_мм': round((sub.base - x_h(sp)) - head.base, 3),
                 'межстрочный_просвет_13pt_при_интерлиньяже_1_2_мм': round(mm(hp) * 1.2 - cap_h(hp), 3),
                 'строки_y_мм': list(yl), 'строки_x_мм': [lx0, lx1], 'строки_толщина_мм': 0.1,
                 'над_1й_строкой_свободно_мм': round(yl[0] - sub.base - desc('от частных до коммерческих', sp, 400), 3),
                 'QR_мм': [qx, qy, qx + qs, qy + qs], 'контакты_базовая_мм': round(base, 3), 'волна': wmeta}
    back = {'raster': None, 'items': it, 'meta': back_meta}
    return {'id': 'k1', 'idea': IDEA['k1'], 'title': '«Макро»', 'face': face, 'back': back}


CONCEPTS = {'k1': k1}


# ======================================================================== К2 «Показания»
def reading_rows(x0, x1, rows, col_lab, col_val, hair_col, sw=0.2):
    """Строки показаний как в карточке сайта: подпись слева, значение справа на одной базовой, волосяная линия между."""
    it = []
    for lab, val, unit, base, vpt in rows:
        it.append(Text(lab, 7.0, 500, 0.01, col_lab, x0, base, anchor='ink-left'))
        if unit:
            u = Text(unit, vpt * 0.5, 400, 0, col_val, x1, base, anchor='ink-right')
            v = Text(val, vpt, 300, -0.02, col_val, u.bbox()[0] - 0.9, base, anchor='ink-right')
            it += [v, u]
        else:
            it.append(Text(val, vpt, 300, -0.02, col_val, x1, base, anchor='ink-right'))
    return it


def k2():
    """Визитка — экран бассейна: те же показания, что владелец видит в телефоне, крупно и тонко, как в карточке сайта."""
    # ---------- лицо
    img = navy_bg(glow=(78, -8, 64, 44, 0.6))
    face_r = finish(img)
    it = logo(L, T, 12.0, 'white')
    # статус: зелёная точка и «на связи», верх строчных на верхнем поле
    sp = 7.0
    st = Text('на связи', sp, 500, 0.01, 'white', RR, T + x_h(sp), anchor='ink-right')
    xs0 = st.bbox()[0]
    it += [st, Path(circle(xs0 - 1.7, T + x_h(sp) / 2, x_h(sp) / 2), 'ok', name='точка «на связи»')]
    # волосяная линия под шапкой: от верха знака вниз на 12 + 3,5 мм
    # главное: 28,1 °C, базовая на нижнем поле
    hp = 72.0
    probe = Text('28,1', hp, 300, -0.03, 'white', L, 0, anchor='ink-left')
    cdesc = probe.bbox()[3]                                # свес запятой под базовой
    base = BB - cdesc
    big = Text('28,1', hp, 300, -0.03, 'white', L, base, anchor='ink-left')
    ctop = base - cap_h(hp)
    deg = Text('°C', 18.0, 300, -0.01, 'white', big.bbox()[2] + 1.4, ctop + cap_h(18.0), anchor='ink-left')
    it += [big, deg]
    # правая колонка: pH и Redox; верх прописных первой строки = верх «28,1», вторая базовая = нижнее поле
    vpt = 18.0
    x0c = 60.0
    r1 = ctop + cap_h(vpt)
    yh = (T + 12.0 + ctop) / 2
    it.append(Path(rect(L, yh - 0.1, RR, yh + 0.1), 'sky', name='волосяная линия'))
    rows = [('pH', '7,20', None, r1, vpt), ('Redox', '640', 'мВ', base, vpt)]
    it += reading_rows(x0c, RR, rows, 'sky', 'white', 'sky')
    ym = (r1 + (base - cap_h(vpt))) / 2
    it.append(Path(rect(x0c, ym - 0.1, RR, ym + 0.1), 'sky', name='волосяная линия'))
    face = {'raster': face_r, 'items': it, 'meta': {'big_cap_top': ctop, 'row1_cap_top': r1 - cap_h(vpt), 'big_base': base,
                                                    'comma_desc': cdesc, 'hair_y': yh}}

    # ---------- оборот: тот же каркас, лёгкое начертание как у показаний
    b = []
    hp2 = 17.0
    h1 = Text('Система управления', hp2, 300, -0.03, 'navy', L, T + cap_h(hp2), anchor='ink-left')
    h2 = Text('бассейнами', hp2, 300, -0.03, 'navy', L, h1.base + mm(hp2) * 0.94, anchor='ink-left')
    vis_head = (h2.base - h1.base) - x_h(hp2)
    qs = 16.0
    s1 = Text('от частных до коммерческих', 8.0, 400, 0, 'ink60', L, T + qs, anchor='ink-left')
    b += [h1, h2, s1, qr(RR - qs, T, qs, 'navy')]
    yl2 = BB - desc('aquaservice.pro', 8.0, 400)
    yl1 = yl2 - 8.0
    lx1 = Text('+7 905 017-00-01', 13.0, 300, -0.01, 'navy', RR, yl1, anchor='ink-right').bbox()[0] - 5.0
    for y in (yl1, yl2):
        b.append(Path(rect(L, y - 0.1, lx1, y + 0.1), 'line', name='строка под ручку'))
    ph = Text('+7 905 017-00-01', 13.0, 300, -0.01, 'navy', RR, yl1, anchor='ink-right')
    site = Text('aquaservice.pro', 8.0, 400, 0, 'ink60', RR, yl2, anchor='ink-right')
    b += [ph, site]
    back = {'raster': None, 'items': b, 'meta': {'headline_gap': vis_head, 'sub_gap': (s1.base - x_h(8.0)) - h2.base}}
    return {'id': 'k2', 'idea': IDEA['k2'], 'title': '«Показания»', 'face': face, 'back': back}


CONCEPTS['k2'] = k2


# ======================================================================== К3 «Волна»
def waves_band(x0, x1, yc, period, phase=0.0, n=3, amp_fn=None):
    """Три волны знака (пропорции штриха и шага как в знаке), центр пачки на yc. Возвращает (полилинии, толщина)."""
    _, swk, stepk = lib.wave_period()
    sw, step = swk * period, stepk * period
    polys = [lib.wave_polyline(x0, x1, yc + (i - (n - 1) / 2) * step, period, phase, amp_fn) for i in range(n)]
    return polys, sw


def calm(xa, xb):
    """Множитель размаха: 1 до xa, плавно в 0 к xb."""
    def f(x):
        t = min(max((x - xa) / (xb - xa), 0.0), 1.0)
        return 1 - t * t * (3 - 2 * t)
    return f


def k3(render='k3'):
    """Волна знака входит слева и у щита успокаивается в ровные линии: так система держит воду в норме.
    На обороте та же волна успокаивается в строки под ручку."""
    a = anchors(render)
    scr = a['scr']
    img = navy_bg(glow=(60, -6, 60, 42, 0.5))
    P = 9.0
    yc = (scr[1] + scr[3]) / 2
    xa, xb = 4.0, a['frame'][0] - 2.5                     # волна успокаивается к левому краю щита
    polys, sw = waves_band(-B - 2, W + B + 2, yc, P, phase=-B - 1.0, amp_fn=calm(xa, xb))
    m = lib.raster_strokes(polys, sw)
    img = mix(img, np.broadcast_to(np.array(lib.PAL['sky_r'], np.float32) / 100, img.shape), m)
    A, Cm, rinfo = place_render(os.path.join(R, render + '.png'))
    img = shadow_under(img, A, [(3.0, 1.0, 1.8, 0.5), (0.8, 0.3, 0.5, 0.3)])
    face_r = finish(img, A, Cm)
    it = logo(RR - 12.0 * lib.LOGO_K, T, 12.0, 'white')     # знак справа сверху, над ровными линиями
    tp, ld = 7.5, 1.12
    lines = ['Система', 'управления', 'бассейнами']
    for i, ln in enumerate(lines):
        it.append(Text(ln, tp, 600, -0.01, 'white', RR, BB - mm(tp) * ld * (len(lines) - 1 - i), anchor='ink-right'))
    face = {'raster': face_r, 'items': it, 'render_mask': (A > 0.004), 'render': rinfo, 'anchors': a,
            'graphic_mask': m > 0.004, 'wave': {'period': P, 'stroke': sw, 'center': yc, 'calm_from': xa, 'calm_to': xb}}

    # ---------- оборот
    b = []
    hp, qs = 13.0, 14.0
    lines = ['Монтируем оборудование,', 'строим и обслуживаем', 'бассейны']
    b1 = T + cap_h(hp)
    step = (T + qs - b1) / 2                              # последняя базовая = низ QR
    hl = [Text(ln, hp, 600, -0.025, 'navy', L, b1 + i * step, anchor='ink-left') for i, ln in enumerate(lines)]
    b += hl + [qr(RR - qs, T, qs, 'navy')]
    # строки под ручку начинаются волной знака, которая успокаивается в прямую
    yl2 = BB - desc('aquaservice.pro', 8.0, 500)
    yl1 = yl2 - 8.0
    lx1 = Text('+7 905 017-00-01', 11.0, 500, -0.01, 'navy', RR, yl1, anchor='ink-right').bbox()[0] - 5.0
    Pb = 6.0
    x0w = L + 0.11                                         # круглый конец штриха 0,22 мм не выходит за поле
    for y in (yl1, yl2):
        pl = lib.wave_polyline(x0w, lx1, y, Pb, phase=x0w, amp_fn=calm(x0w + 4.5, x0w + 13.0))
        pl = [p for p in pl if x0w <= p[0] <= lx1 - 0.11]
        b.append(Path(polyline(pl), 'navy', fill=False, sw=0.22, join=1, cap=1, name='строка-волна'))
    ph = Text('+7 905 017-00-01', 11.0, 500, -0.01, 'navy', RR, yl1, anchor='ink-right')
    site = Text('aquaservice.pro', 8.0, 500, 0, 'ink60', RR, yl2, anchor='ink-right')
    b += [ph, site]
    back = {'raster': None, 'items': b, 'meta': {'line_step_em': step / mm(hp)}}
    return {'id': 'k3', 'idea': IDEA['k3'], 'title': '«Волна»', 'face': face, 'back': back}


# К2 и К3 сняты 26.12 (критик): функции оставлены для истории, в сборку не входят
