"""Сборка визитки v5.2 (К1 «Макро»): печатный PDF, цветопробы 1 : 1 и 2 : 1, разметка, текстуры для мокапа и замеры.

    python3 build.py            К1 (К2 и К3 сняты 26.12, лежат в ../_snyato)

Пишет:
  ../print/<концепция>.pdf                  стр. 1 — лицо (синяя), стр. 2 — оборот (бумага, под ручку)
  ../<концепция>/lico-1x.png, oborot-1x.png  1 : 1 — 10 px на мм, по резу (цветопроба ISO Coated v2 300 %)
  ../<концепция>/lico-2x.png, oborot-2x.png  2 : 1 — 20 px на мм
  ../<концепция>/razmetka.png               с вылетами: рез, поле 5 мм, линии выравнивания
  ../mokap/tex/<концепция>/dark.png, light.png   текстуры 32 px на мм для Blender
  ../zamery.json                            все замеры
"""
import json
import os
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import concepts
import lib
from lib import B, H, W, Path, Text

HERE = os.path.dirname(os.path.abspath(__file__))
V5 = os.path.dirname(HERE)
SLUG = {'k1': 'makro'}
TITLE = {'k1': 'К1 «Макро»'}
ALLOWED = [
    'Система управления бассейнами', 'от частных до коммерческих',
    'Монтируем оборудование, строим и обслуживаем бассейны', 'Aquaservice', '20 лет в деле', 'Автоматика для бассейна',
    '28,1 °C', 'pH 7,20', 'Redox 640 мВ', 'на связи',
    'Контроллер с экраном', 'Модуль связи: аварии в телефоне', 'Модули pH и Redox',
    '+7 905 017-00-01', 'aquaservice.pro',
]
FONT_UI = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'


def r3(v):
    return round(float(v), 3)


# ---------------------------------------------------------------- растровые пробы
def proof_side(cmyk, dpi, trim=True):
    im = lib.proof_rgb(cmyk).convert('RGB')
    if trim:
        k = dpi / 25.4
        im = im.crop((round(B * k), round(B * k), round((W + B) * k), round((H + B) * k)))
    return im


def ink_bbox_mm(cmyk, dpi, thr=8):
    """Рамка всего, где есть краска (> thr из 255 в любом канале), в мм от реза."""
    m = (cmyk > thr).any(axis=2)
    ys, xs = np.nonzero(m)
    if not len(xs):
        return None
    k = dpi / 25.4
    return [r3(xs.min() / k - B), r3(ys.min() / k - B), r3((xs.max() + 1) / k - B), r3((ys.max() + 1) / k - B)]


def margins(bb):
    return {'left': r3(bb[0]), 'top': r3(bb[1]), 'right': r3(W - bb[2]), 'bottom': r3(H - bb[3])}


# ---------------------------------------------------------------- поиск элементов
def T(items, s):
    for it in items:
        if isinstance(it, Text) and it.s == s:
            return it
    raise KeyError(s)


def P(items, name, k=0):
    found = [it for it in items if isinstance(it, Path) and it.name == name]
    return found[k]


def qr_item(items):
    return next(it for it in items if isinstance(it, Path) and hasattr(it, 'qr'))


def line_y(p):
    b = p.bbox()
    return (b[1] + b[3]) / 2


def al(desc, a, b, tol=0.05):
    d = float(a) - float(b)
    return {'что': desc, 'a': r3(a), 'b': r3(b), 'разница_мм': r3(d), 'ok': abs(d) <= tol}


# ---------------------------------------------------------------- выравнивания по концепциям
def align_back_common(it, head_first, head_last_or_sub):
    q = qr_item(it).bbox()
    l1 = line_y(next(x for x in it if isinstance(x, Path) and x.name in ('строка под ручку', 'строка-волна')))
    lines = [x for x in it if isinstance(x, Path) and x.name in ('строка под ручку', 'строка-волна')]
    l1 = lines[0].c[0][0][1][1] if lines[0].name == 'строка-волна' else line_y(lines[0])
    l2 = lines[-1].c[0][0][1][1] if lines[-1].name == 'строка-волна' else line_y(lines[-1])
    ph, site = T(it, '+7 905 017-00-01'), T(it, 'aquaservice.pro')
    out = [
        al('верх прописных заголовка = верх QR', T(it, head_first).cap, q[1]),
        al(f'базовая «{head_last_or_sub}» = низ QR', T(it, head_last_or_sub).base, q[3]),
        al('базовая телефона = 1-я строка под ручку', ph.base, l1),
        al('базовая сайта = 2-я строка под ручку', site.base, l2),
        al('низ краски сайта (выносные q, p) = нижнее поле 45', site.bbox()[3], 45.0, 0.02),
        al('правый край телефона = правый край QR', ph.bbox()[2], q[2]),
        al('правый край сайта = правое поле 85', site.bbox()[2], 85.0),
        al('левый край заголовка = левое поле 5', T(it, head_first).bbox()[0], 5.0),
    ]
    return out


def logo_bbox(items):
    bbs = [x.bbox() for x in items if isinstance(x, Path) and x.name.startswith('знак')]
    return [min(v[0] for v in bbs), min(v[1] for v in bbs), max(v[2] for v in bbs), max(v[3] for v in bbs)]


def align_k1(c):
    f, b = c['face']['items'], c['back']['items']
    dot = P(f, 'точка выноски', 0).bbox()
    dot_y = (dot[1] + dot[3]) / 2
    t1 = T(f, 'Контроллер')
    t2a, t2b = T(f, 'Модуль связи:'), T(f, 'аварии в телефоне')
    lead2 = P(f, 'выноска', 1)
    lgb = logo_bbox(f)
    face = [
        al('знак: левый край краски = поле 5', lgb[0], 5.0, 0.12),
        al('знак: верх краски = поле 5', lgb[1], 5.0, 0.12),
        al('середина прописных «Контроллер» = точка выноски на экране', (t1.cap + t1.base) / 2, dot_y),
        al('середина прописных «Модуль связи:» = линия выноски', (t2a.cap + t2a.base) / 2, lead2.c[0][0][1][1]),
        al('низ краски «аварии в телефоне» (выносная ф) = нижнее поле 45', t2b.bbox()[3], 45.0, 0.02),
        al('левый край подписей = левый край знака', t1.bbox()[0], lgb[0], 0.12),
    ]
    q = qr_item(b).bbox()
    lines = [x for x in b if isinstance(x, Path) and x.name == 'строка под ручку']
    l1, l2 = line_y(lines[0]), line_y(lines[-1])
    head, sub = T(b, 'Система управления бассейнами'), T(b, 'от частных до коммерческих')
    ph, site = T(b, '+7 905 017-00-01'), T(b, 'aquaservice.pro')
    w = c['back']['meta']['волна']
    back = [
        al('верх прописных заголовка = верхнее поле 5', head.cap, 5.0),
        al('левый край заголовка = левое поле 5', head.bbox()[0], 5.0),
        al('базовая подзаголовка = 13,0 (каркас критика)', sub.base, 13.0),
        al('левый край подзаголовка = левое поле 5', sub.bbox()[0], 5.0, 0.12),
        al('2-я строка = низ QR', l2, q[3]),
        al('шаг строк = 8 мм', l2 - l1, 8.0),
        al('правый край QR = правое поле 85', q[2], 85.0),
        al('средняя линия волны = 37,0', (w['гребень_y_мм'] + w['впадина_y_мм']) / 2, 37.0),
        al('гребень волны = 35,4 (2,87 под 2-й строкой)', w['гребень_y_мм'], 35.4),
        al('впадина волны = 38,6 (2,93 над прописными телефона)', w['впадина_y_мм'], 38.6),
        al('впадина под центром QR (x 77)', w['впадина_x_мм'], (q[0] + q[2]) / 2),
        al('базовая телефона = базовая сайта', ph.base, site.base),
        al('низ краски сайта (выносные q, p) = нижнее поле 45', site.bbox()[3], 45.0, 0.02),
        al('левый край телефона = левое поле 5', ph.bbox()[0], 5.0),
        al('правый край сайта = правое поле 85', site.bbox()[2], 85.0),
    ]
    return face, back


ALIGN = {'k1': align_k1}


# ---------------------------------------------------------------- проверки печати
def stem_mm(t):
    """Толщина вертикального штриха (ширина краски «I» того же кегля и насыщенности) и оценка тонких мест (×0,85)."""
    i = Text('I', t.pt, t.wght, 0, t.col, 0, 0)
    b = i.bbox()
    return b[2] - b[0]


def check_side(side, sd, cid):
    it = sd['items']
    res = {}
    # поля по аналитическим рамкам
    worst = {'left': (99, ''), 'top': (99, ''), 'right': (99, ''), 'bottom': (99, '')}
    BLEED_BG = ('волна-фон',)                         # фон под обрез: в проверку поля не входит
    for x in it:
        if isinstance(x, Path) and x.name in BLEED_BG:
            continue
        bb = x.bbox()
        nm = x.s if isinstance(x, Text) else x.name
        for k, v in margins(bb).items():
            if v < worst[k][0]:
                worst[k] = (v, nm)
    res['поля_вектор_мм'] = {k: {'мм': r3(v), 'элемент': n} for k, (v, n) in worst.items()}
    # допуск 0,12 мм — компенсация круглых форм шрифта: «С» 13 pt выступает над линией прописных на 0,11 мм,
    # а линия прописных заголовка стоит ровно на поле 5 (выравнивание по линиям шрифта, не по краю краски)
    res['поля_вектор_ok'] = all(v >= 4.88 for v, _ in worst.values())
    # то же по растру: только вектор, без подложки и рендера
    with tempfile.TemporaryDirectory() as td:
        pdf = os.path.join(td, 'v.pdf')
        import copy
        blk = []
        for x in it:                                  # белое на белой бумаге не видно: красим всё в K100
            if isinstance(x, Path) and x.name in BLEED_BG:
                continue
            y = copy.copy(x)
            y.col = 'ink'
            blk.append(y)
        lib.write_pdf(pdf, [{'raster': None, 'items': blk}], 'v')
        cm = lib.gs_cmyk(pdf, 1016, aa=False)[0]
        bb = ink_bbox_mm(cm, 1016, thr=0)
    res['поля_растр_1016dpi_мм'] = margins(bb)
    # тексты
    strings = [x.s for x in it if isinstance(x, Text)]
    res['тексты'] = strings
    joined = ' | '.join(ALLOWED)
    res['тексты_из_списка'] = all(s in joined for s in strings)
    # штрихи
    thin = []
    for x in it:
        if isinstance(x, Path):
            if not x.fill:
                thin.append((x.name, r3(x.sw), x.col))
            elif x.name in ('строка под ручку', 'волосяная линия'):
                bb = x.bbox()
                thin.append((x.name, r3(min(bb[2] - bb[0], bb[3] - bb[1])), x.col))
            elif x.name == 'QR':
                thin.append(('модуль QR', r3(x.qr['module_mm']), x.col))
    res['линии_мм'] = sorted(set(thin), key=lambda t: t[1])
    res['линии_мин_мм'] = min(t[1] for t in thin) if thin else None
    # правило: линии от 0,176 мм; однокрасочные K100 — от 0,08 мм (согласовано критиком)
    res['линии_ok'] = all(w >= 0.176 or (col == 'ink' and w >= 0.08) for _, w, col in thin)
    ph = next((x for x in it if isinstance(x, Text) and x.s.startswith('+7')), None)
    lines = [x for x in it if isinstance(x, Path) and x.name == 'строка под ручку']
    if ph is not None and lines:
        res['строки_под_ручку'] = {'длина_мм': r3(lines[0].bbox()[2] - lines[0].bbox()[0]),
                                   'шаг_мм': r3(abs(line_y(lines[-1]) - line_y(lines[0]))),
                                   'y_мм': [r3(line_y(l)) for l in lines],
                                   'толщина_мм': r3(lines[0].bbox()[3] - lines[0].bbox()[1]), 'краска': lib.PAL[lines[0].col]}
    stems = []
    for x in it:
        if isinstance(x, Text) and x.col in ('white', 'sky', 'navy', 'signal', 'ok'):
            st = stem_mm(x)
            stems.append({'текст': x.s, 'кегль': x.pt, 'насыщ': x.wght, 'цвет': x.col, 'штрих_мм': r3(st),
                          'тонкие_места_мм': r3(st * 0.85)})
    stems.sort(key=lambda s: s['штрих_мм'])
    res['белый_и_составной_текст'] = stems[:6]
    res['белый_и_составной_текст_ok'] = all(s['тонкие_места_мм'] >= 0.176 for s in stems)
    # цвета вектора
    cols = sorted(set(x.col for x in it))
    res['цвета_вектора'] = {c: lib.PAL[c] for c in cols}
    res['цвета_вектора_0_или_от_5'] = all(all(v == 0 or v >= 5 for v in lib.PAL[c]) for c in cols)
    return res


def check_raster(sd):
    r = sd.get('raster')
    if r is None:
        return {'растр': 'нет (белая бумага)'}
    pct = r.astype(np.float32) / 2.55
    tac = pct.sum(axis=2)
    out = {'растр_px': [int(r.shape[1]), int(r.shape[0])], 'растр_px_на_мм': lib.PPM,
           'растр_dpi': round(lib.PPM * 25.4), 'tac_макс_%': r3(tac.max()), 'tac_99.9_%': r3(np.percentile(tac, 99.9))}
    mask = sd.get('render_mask')
    outside = np.ones(r.shape[:2], bool) if mask is None else ~mask
    bad = ((pct > 0.2) & (pct < 5.0)) & outside[..., None]
    out['краска_0<x<5%_вне_рендера_px'] = int(bad.any(axis=2).sum())
    out['каналы_вне_рендера_мин_ненулевой_%'] = [r3(pct[..., i][outside & (pct[..., i] > 0.2)].min())
                                                if (outside & (pct[..., i] > 0.2)).any() else 0 for i in range(4)]
    if mask is not None:
        out['доля_рендера_на_стороне'] = r3(mask[round(B * lib.PPM):-round(B * lib.PPM), round(B * lib.PPM):-round(B * lib.PPM)].mean())
    return out


def trim_state(rect, edge_tol=2.0, out_tol=0.75):
    """Деталь у реза: целиком в кадре (мин. расстояние до реза), целиком за резом (мин. вынос) или режется."""
    x0, y0, x1, y1 = rect
    if x0 >= 0 and y0 >= 0 and x1 <= W and y1 <= H:
        d = min(x0, y0, W - x1, H - y1)
        return {'где': 'в кадре', 'до_реза_мм': r3(d), 'ok': d >= edge_tol}
    beyond = max(-x1, -y1, x0 - W, y0 - H)          # > 0: целиком за одним из резов
    if beyond > 0:
        return {'где': 'за резом', 'за_резом_мм': r3(beyond), 'ok': beyond >= out_tol}
    return {'где': 'РЕЖЕТСЯ', 'ok': False}


def lab_zone(cmyk, rect):
    k = lib.PPM
    z = cmyk[int((rect[1] + B) * k):int((rect[3] + B) * k), int((rect[0] + B) * k):int((rect[2] + B) * k)].reshape(-1, 4)
    med = np.median(z, axis=0)
    L, a_, b_ = lib.cmyk_lab(np.round(med).reshape(1, 4).astype(np.uint8))
    return {'рамка_мм': [r3(v) for v in rect], 'CMYK_%': [round(float(v) / 2.55, 1) for v in med], 'L*': round(float(L[0]), 1)}


def body_light(c):
    """Светлые зоны корпуса в печатном CMYK (то, что уходит в PDF), медиана по зоне; цели критика v5.2."""
    fd = c['face']
    a, r = fd['anchors'], fd['raster']
    w = a['win']
    rm = fd['render']['relief_meta']
    br, pill = a['brand'], a['pill']
    lid = rm['кромка_крышки_y_мм']
    up = [w[n] for n in ('ctrl0', 'gsm1', 'relay2', 'relay3')]
    top, bot = min(v[1] for v in up), max(v[3] for v in up)
    x0, x1 = w['ctrl0'][0] + 3, w['gsm1'][2] - 2
    zones = {
        'крышка: лицо между наклейкой и PRO Cl': ([br[2] + 2, br[1] - 1.0, min(pill[0], W) - 3, br[1] + 1.5], (7, 5, 5), (94.4, 95.4)),
        'лицо GSM (низ, без надписей)': ([w['gsm1'][0] + 1, w['gsm1'][3] - 2.6, w['gsm1'][2] - 1, w['gsm1'][3] - 0.4], (8, 5, 6), (94.0, 95.0)),
        'лицо контроллера правее кнопок': ([w['ctrl0'][2] - 5.6, w['ctrl0'][1] + 1.0, w['ctrl0'][2] - 4.2, w['ctrl0'][3] - 1.0], (8, 5, 6), (93.5, 95.0)),
        'полоса под кромкой крышки (≈1 мм)': ([x0, lid + 0.15, x1, lid + 0.85], (14, 10, 10), (88.5, 90.0)),
        'панель над модулями': ([x0, rm['панель_y0_мм'] + 0.6, x1, top - 0.8], (9.5, 6.5, 7.5), (92.5, 93.7)),
        'тень под рядом модулей': ([x0, bot + 0.2, x1, bot + 1.2], (13, 9.5, 9.5), (89.4, 91.0)),
        'панель под модулями (козырёк)': ([x0, bot + 3.0, x1, bot + 7.0], (9.5, 6.5, 7.5), (92.5, 93.7)),
        'панель у нижнего реза': ([x0, 47.5, x1, 49.8], (11, 8, 8), (91.3, 92.3)),
        'боковая полоса корпуса у петель': ([a['frame'][0] + 2.3, w['ctrl0'][1], a['frame'][0] + 5.5, w['ctrl0'][3] + 8], None, (93.5, 95.5)),
    }
    out = {}
    for n, (rect, tgt, lr) in zones.items():
        m = lab_zone(r, rect)
        m['цель_CMY'] = list(tgt) if tgt else 'как боковина буклета, L* 94,1'
        m['цель_L*'] = list(lr)
        m['ok'] = lr[0] - 0.05 <= m['L*'] <= lr[1] + 0.05
        out[n] = m
    # высота тени под рядом: по столбцам x 55…85, где L* ≤ 91,0 под низом ряда
    L, _, _ = lib.cmyk_lab(r)
    k = lib.PPM
    hs = []
    for x in np.arange(55, 85, 2.0):
        col = L[:, int((x + B) * k)]
        ys = (np.arange(col.size) + 0.5) / k - B
        sel = (ys > bot + 0.1) & (ys < bot + 5) & (col <= 91.05)
        hs.append(sel.sum() / k)
    out['тень_под_рядом_высота_мм_L*≤91'] = [round(float(min(hs)), 2), round(float(np.median(hs)), 2), round(float(max(hs)), 2)]
    # корпус целиком: доля площади одного цвета и самые светлые плоскости
    X, Y = lib.grid()
    body = (fd['alpha'] > 0.98) & (X >= a['frame'][0] + 0.3) & (X >= 0) & (X <= W) & (Y >= 0) & (Y <= H)
    px = r[body]
    keys = px[:, 0].astype(np.int64) << 24 | px[:, 1].astype(np.int64) << 16 | px[:, 2].astype(np.int64) << 8 | px[:, 3]
    vals, cnt = np.unique(keys, return_counts=True)
    top_i = cnt.argmax()
    mode = [int(vals[top_i] >> s_ & 255) for s_ in (24, 16, 8, 0)]
    Lb = L[body]
    hist, edges = np.histogram(Lb, bins=np.arange(80, 100.01, 0.5))
    out['корпус_площадь_px'] = int(body.sum())
    out['корпус_доля_одного_цвета'] = {'CMYK_%': [round(v / 2.55, 1) for v in mode], 'доля': r3(cnt[top_i] / body.sum())}
    j = hist.argmax()
    out['корпус_самое_частое_окно_L*_0,5'] = {'L*': [r3(edges[j]), r3(edges[j + 1])], 'доля': r3(hist[j] / body.sum())}
    out['корпус_L*_p50_p95_p99.5_макс'] = [round(float(np.percentile(Lb, q)), 1) for q in (50, 95, 99.5)] + [round(float(Lb.max()), 1)]
    out['светлее_L*95,5_доля'] = r3((Lb > 95.5).mean())
    st = lib.cmyk_lab(np.round(np.array([[7, 6, 6, 0]]) * 2.55).astype(np.uint8))[0]
    out['стенд_для_сравнения'] = {'CMYK_%': [7, 6, 6, 0], 'L*': round(float(st[0]), 1)}
    out['буклет_для_сравнения'] = 'крышка L* 93,4, боковина 94,1, лицо модуля 92,7 (замер критика)'
    rgb = fd['render']['_rgb']
    m = fd['alpha'] > 0.5
    pct = fd['cmyk_render'][m] * 100
    out['кривая_светов'] = f'сырое → печать по точкам {lib.KNEE_PTS}; ниже 225 без изменений'
    out['светотень_ретушь'] = rm
    out['блики_RGB_макс_после_кривой'] = int(rgb[m].max())
    out['пикселей_рендера_без_краски'] = int((pct.max(axis=1) < 0.5).sum())
    out['мин_сумма_красок_в_рендере_%'] = r3(pct.sum(axis=1).min())
    return out


def door_measure(c):
    """Дверца на печатном CMYK: фон, рамка с рёбрами, кромка свободного края, лист — по трём строкам."""
    fd = c['face']
    a, r = fd['anchors'], fd['raster']
    L, _, _ = lib.cmyk_lab(r)
    k = lib.PPM
    dx0 = max(a['parts']['door'][0], 0)
    hinge = a['frame'][0]
    rows = {}
    for y in (25.0, 32.0, 40.0):
        row = L[int((y + B) * k)]
        xs = (np.arange(row.size) + 0.5) / k - B
        sel = (xs >= dx0 + 1.0) & (xs <= hinge - 3.0)
        dl, dx = row[sel], xs[sel]
        idx = np.nonzero(dl >= 50)[0]          # кромка: непрозрачная полоса L* ≥ 50 (рамка с рёбрами ≤ 45, лист ≈ фон)
        e0, e1 = dx[idx.min()], dx[idx.max()] + 1 / k
        bg = row[(xs >= dx0 - 3) & (xs <= dx0 - 1)]
        frame = row[(xs >= dx0 + 0.1) & (xs <= e0 - 0.3)]
        sheet = row[(xs >= e1 + 0.3) & (xs <= e1 + 2.5)]
        hinge_ribs = row[(xs >= hinge - 2.0) & (xs <= hinge - 0.4)]
        rows[f'y {y:g}'] = {'фон_L*': round(float(np.median(bg)), 1),
                            'рамка_с_рёбрами_L*_медиана_макс': [round(float(np.median(frame)), 1), round(float(frame.max()), 1)],
                            'рёбра_у_петель_L*_макс': round(float(hinge_ribs.max()), 1),
                            'кромка_x_мм': [r3(e0), r3(e1)], 'кромка_ширина_мм': r3(e1 - e0),
                            'кромка_L*_медиана': round(float(np.median(dl[idx])), 1),
                            'кромка_минус_фон_L*': round(float(np.median(dl[idx]) - np.median(bg)), 1),
                            'лист_L*': round(float(np.median(sheet)), 1),
                            'лист_минус_фон_L*': round(float(np.median(sheet) - np.median(bg)), 1)}
    q = json.load(open(os.path.join(HERE, 'shots.json')))['k1']['q']
    dp = [float(v) for v in q['dp'].split(',')]
    vals = list(rows.values())
    return {'строки': rows, 'плотность_листа_%': round(dp[1] * 100), 'рёбра_плотность_%': round(dp[2] * 100),
            'кромка_параметр_de': q.get('de'),
            'кромка_ok': all(0.6 <= v['кромка_ширина_мм'] <= 0.8 + 1 / k and 55 <= v['кромка_L*_медиана'] <= 65 for v in vals),
            'рёбра_ok': all(v['рамка_с_рёбрами_L*_медиана_макс'][1] <= 45 and v['рёбра_у_петель_L*_макс'] <= 45 for v in vals),
            'лист_ok': dp[1] <= 0.25 and all(v['лист_минус_фон_L*'] <= 8 for v in vals),
            'дверца_мм': [r3(v) for v in a['parts']['door']]}


def check_render(c, cid):
    fd = c['face']
    if 'render' not in fd:
        return {'рендер': 'нет — сторона чисто типографская'}
    name = cid
    a = fd['anchors']
    area = json.load(open(os.path.join(HERE, 'r', name + '.area.json')))
    sil = area['silhouette_mm']
    shot = json.load(open(os.path.join(HERE, 'shots.json')))[name]
    cuts = {}
    for edge, v in (('слева', -sil[0]), ('сверху', -sil[1]), ('справа', sil[2] - W), ('снизу', sil[3] - H)):
        cuts[edge] = {'за_резом_мм': r3(max(v, 0)), 'до_реза_мм': r3(max(-v, 0))}
    w = a['win']
    bits = {
        'наклейка AQUASERVICE на крышке': trim_state(a['brand']),
        'плашка PRO Cl': trim_state(a['pill']),
        'экран': trim_state(a['scr']),
        'окно контроллера': trim_state(w['ctrl0']),
        'окно GSM': trim_state(w['gsm1']),
        'шов GSM / заглушка реле (x)': {'x_мм': r3(w['gsm1'][2]), 'до_правого_реза_мм': r3(W - w['gsm1'][2]), 'ok': W - w['gsm1'][2] >= 2},
        'шов между заглушками реле (x)': {'x_мм': r3(w['relay2'][2]), 'за_правым_резом_мм': r3(w['relay2'][2] - W), 'ok': w['relay2'][2] - W >= 0.745},
        'нижний ряд модулей (pH, Rx, 24V, 12V)': trim_state([min(w[k][0] for k in ('ph4', 'rx5', 'psu6', 'cl7')),
                                                            min(w[k][1] for k in ('ph4', 'rx5', 'psu6', 'cl7')),
                                                            max(w[k][2] for k in ('ph4', 'rx5', 'psu6', 'cl7')),
                                                            max(w[k][3] for k in ('ph4', 'rx5', 'psu6', 'cl7'))]),
        'защёлка дверцы': trim_state(a['latch']),
    }
    for i, sc in enumerate(a['screws']):
        bits[f'винт панели {i + 1}'] = trim_state(sc)
    return {
        'камера': shot['q'],
        'рендер_px': fd['render']['render_px'],
        'рендер_dpi_исходник_на_визитке': fd['render']['render_dpi_at_card'],
        'в_PDF_px_на_мм': lib.PPM, 'в_PDF_dpi': round(lib.PPM * 25.4), 'уменьшение_без_апскейла': True,
        'перевод_RGB_CMYK': f"{fd['render']['intent']} + BPC, ISO Coated v2 300 %",
        'щит_в_кадре_доля': area['inside'], 'щит_за_резом_доля': area['outside'],
        'щит_силуэт_мм': sil,
        'рез_по_краям': cuts,
        'детали_у_реза': bits,
        'детали_у_реза_ok': all(v['ok'] for v in bits.values()),
        'антенна': 'убрана в сцене (ant=0)',
        'реле_правее_GSM': 'лицо заглушки без надписей (rel=blank)',
        'экран_показывает': [shot['q'].get('l1'), shot['q'].get('l2')],
    }


def check_qr(img_back, ppm):
    from pyzbar import pyzbar
    g = img_back.convert('L')
    d = pyzbar.decode(g)
    return [{'данные': x.data.decode(), 'тип': x.type} for x in d]


# ---------------------------------------------------------------- разметка
def razmetka(cm_pages, dpi, c, guides):
    k = dpi / 25.4
    ims = []
    for p, side in zip(cm_pages, ('лицо', 'оборот')):
        im = proof_side(p, dpi, trim=False)
        d = ImageDraw.Draw(im, 'RGBA')
        d.rectangle([B * k, B * k, (W + B) * k, (H + B) * k], outline=(255, 0, 200, 255), width=2)
        d.rectangle([(B + 5) * k, (B + 5) * k, (W + B - 5) * k, (H + B - 5) * k], outline=(0, 200, 255, 230), width=1)
        for y, col in guides.get(side, []):
            d.line([(0, (y + B) * k), (im.size[0], (y + B) * k)], fill=col, width=1)
        ims.append(im)
    w, h = ims[0].size
    pad = 70
    sheet = Image.new('RGB', (w, h * 2 + pad * 3), (236, 238, 242))
    f = ImageFont.truetype(FONT_UI, 30)
    dd = ImageDraw.Draw(sheet)
    for i, (im, side) in enumerate(zip(ims, ('лицо', 'оборот'))):
        y0 = pad + i * (h + pad)
        dd.text((8, y0 - 44), f'{TITLE[c["id"]]}, {side}: рез (розовый), поле 5 (голубое), базовые (оранж.), точка, строки, волна, QR (зелёные)',
                fill=(40, 48, 64), font=f)
        sheet.paste(im, (0, y0))
    return sheet


def guides_for(c):
    g = {'лицо': [], 'оборот': []}
    gc = (255, 120, 0, 150)
    f, b = c['face']['items'], c['back']['items']
    for it, side in ((f, 'лицо'), (b, 'оборот')):
        for x in it:
            if isinstance(x, Text) and x.pt >= 6:
                g[side].append((x.base, gc))
    # зелёные: уровень точки на экране; строки под ручку, гребень и впадина волны, верх QR
    gg = (0, 170, 90, 170)
    g['лицо'].append((c['face']['meta']['точка_экрана_центр_мм'][1], gg))
    mb = c['back']['meta']
    for y in mb['строки_y_мм'] + [mb['волна']['гребень_y_мм'], mb['волна']['впадина_y_мм'], mb['QR_мм'][1]]:
        g['оборот'].append((y, gg))
    return g


# ---------------------------------------------------------------- главное
def build(cid):
    c = concepts.CONCEPTS[cid]()
    slug = SLUG[cid]
    out_dir = os.path.join(V5, slug)
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(os.path.join(V5, 'print'), exist_ok=True)
    pdf = os.path.join(V5, 'print', slug + '.pdf')
    lib.write_pdf(pdf, [c['face'], c['back']], f'Аквасервис, визитка v5, {TITLE[cid]}')
    z = {'концепция': TITLE[cid], 'идея': c.get('idea', ''), 'pdf': os.path.relpath(pdf, V5)}
    # пробы
    p20 = lib.gs_cmyk(pdf, 508)
    p10 = lib.gs_cmyk(pdf, 254)
    for p, s in zip(p20, ('lico', 'oborot')):
        proof_side(p, 508).save(os.path.join(out_dir, f'{s}-2x.png'))
    for p, s in zip(p10, ('lico', 'oborot')):
        proof_side(p, 254).save(os.path.join(out_dir, f'{s}-1x.png'))
    razmetka(p20, 508, c, guides_for(c)).save(os.path.join(out_dir, 'razmetka.png'))
    # текстуры для мокапа
    tdir = os.path.join(V5, 'mokap', 'tex', slug)
    os.makedirs(tdir, exist_ok=True)
    p32 = lib.gs_cmyk(pdf, 813)
    proof_side(p32[0], 813).save(os.path.join(tdir, 'dark.png'))
    proof_side(p32[1], 813).save(os.path.join(tdir, 'light.png'))
    # PDF: рамки
    import pikepdf
    with pikepdf.open(pdf) as pp:
        pg = pp.pages[0]
        z['pdf_рамки_pt'] = {k: [r3(float(v)) for v in pg.obj[k]] for k in ('/MediaBox', '/BleedBox', '/TrimBox')}
        tb = [float(v) for v in pg.obj['/TrimBox']]
        z['pdf_рез_мм'] = [r3((tb[2] - tb[0]) / lib.PT),
                           r3((tb[3] - tb[1]) / lib.PT)]
        z['pdf_страниц'] = len(pp.pages)
        z['pdf_шрифтов'] = sum(len(list((p.obj.get('/Resources') or {}).get('/Font', {}).keys())) for p in pp.pages)
    # TAC по растру Ghostscript без сглаживания (вся страница, вектор поверх растра)
    tac_pages = []
    for p in lib.gs_cmyk(pdf, 300, aa=False):
        t = p.astype(np.float32).sum(axis=2) / 2.55
        tac_pages.append(r3(t.max()))
    z['tac_макс_по_страницам_%'] = tac_pages
    # стороны
    fa, ba = ALIGN[cid](c)
    z['лицо'] = {**check_side('лицо', c['face'], cid), **check_raster(c['face']), 'выравнивания': fa,
                 'служебное': {k: (r3(v) if isinstance(v, float) else v) for k, v in (c['face'].get('meta') or {}).items()}}
    z['оборот'] = {**check_side('оборот', c['back'], cid), **check_raster(c['back']), 'выравнивания': ba,
                   'служебное': {k: (r3(v) if isinstance(v, float) else v) for k, v in (c['back'].get('meta') or {}).items()}}
    mb = c['back'].get('meta') or {}
    if 'headline_gap' in mb:
        z['оборот']['просвет_заголовок_мм'] = r3(mb['headline_gap'])
        z['оборот']['просвет_до_подзаголовка_мм'] = r3(mb['sub_gap'])
        z['оборот']['просвет_отношение'] = r3(mb['sub_gap'] / mb['headline_gap'])
    # QR
    q = qr_item(c['back']['items'])
    qb = q.bbox()
    z['qr'] = {**q.qr, 'размер_мм': r3(qb[2] - qb[0]), 'рамка_мм': [r3(v) for v in qb],
               'тихая_зона_до_реза_мм': r3(min(qb[1], W - qb[2])),
               'читается_20px_мм': check_qr(proof_side(p20[1], 508), 20),
               'читается_10px_мм': check_qr(proof_side(p10[1], 254), 10)}
    others = [x.bbox() for x in c['back']['items'] if x is not q]
    gaps = []
    for bb in others:
        dx = max(qb[0] - bb[2], bb[0] - qb[2], 0)
        dy = max(qb[1] - bb[3], bb[1] - qb[3], 0)
        gaps.append(max(dx, dy))
    z['qr']['свободно_вокруг_мм'] = r3(min(gaps))
    z['qr']['свободно_вокруг_модулей'] = r3(min(gaps) / q.qr['module_mm'])
    z['рендер'] = check_render(c, cid)
    z['корпус_светлые_зоны'] = body_light(c)
    z['дверца'] = door_measure(c)
    z['точка_на_экране'] = c['face']['meta']
    z['оборот_сетка'] = c['back']['meta']
    z['файлы'] = sorted(os.path.relpath(os.path.join(out_dir, f), V5) for f in os.listdir(out_dir))
    return z


if __name__ == '__main__':
    ids = sys.argv[1:] or ['k1']
    zp = os.path.join(V5, 'zamery.json')
    allz = {'_примечание': 'v5.2. К2 «Показания» и К3 «Волна» сняты 26.12 по решению критика; их замеры в _snyato/zamery.json. '
                           'Корпус: кривая светов KNEE_PTS + светотень по маскам (корпус_светлые_зоны → светотень_ретушь)'}
    for cid in ids:
        allz[SLUG[cid]] = build(cid)
        zz = allz[SLUG[cid]]
        bad = [a['что'] for s in ('лицо', 'оборот') for a in zz[s]['выравнивания'] if not a['ok']]
        print(cid, 'линии', zz['лицо']['линии_ok'], zz['оборот']['линии_ok'], 'у реза', zz['рендер']['детали_у_реза_ok'],
              'дверца', zz['дверца']['кромка_ok'], zz['дверца']['рёбра_ok'], zz['дверца']['лист_ok'],
              'корпус', [v['ok'] for k, v in zz['корпус_светлые_зоны'].items() if isinstance(v, dict) and 'ok' in v])
        print(cid, 'поля', zz['лицо']['поля_вектор_ok'], zz['оборот']['поля_вектор_ok'],
              'тексты', zz['лицо']['тексты_из_списка'], zz['оборот']['тексты_из_списка'],
              'QR', zz['qr']['читается_10px_мм'], 'TAC', zz['tac_макс_по_страницам_%'], 'не сошлось:', bad)
    json.dump(allz, open(zp, 'w'), ensure_ascii=False, indent=1)
