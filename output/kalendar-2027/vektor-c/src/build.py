"""Сборка шапок вектора C в SVG (301×214 мм, текст в кривых).

  python3 build.py            все концепции → svg/*.svg
  python3 build.py refr ...   только выбранные
"""
import sys, math, random, json, os
from shapely.geometry import box, Polygon, MultiPolygon, Point, LineString
from shapely.ops import unary_union
from shapely import affinity
from lib import *

NAVY = '#102A83'


# ---------------------------------------------------------------- подпись
def signature(color, x0=12.0, base=196.0, logo_h=15.0, right=289.0, sub=None, year=False, ycol=None):
    """Подпись автора: логотип слева, телефон и сайт справа по одной базовой линии."""
    sub = sub or color
    out = [logo(x0, base - logo_h, logo_h, color)]
    if year:
        # год — крупно у правого края, контакты левее, низ строк на одной линии
        ty, wy = text(year if isinstance(year, str) else 'it800', YEAR, 10.4, right, base, ycol or color, anchor='end', track=-0.01)
        out.append(ty)
        right = right - wy - 8.0
    t1, w1 = text('inter_semi', PHONE, 2.75, right, base - 5.2, color, anchor='end')
    t2, w2 = text('inter_med', SITE, 2.75, right, base, sub, anchor='end')
    out += [t1, t2]
    return ''.join(out)


# ---------------------------------------------------------------- 1. Преломление
def warp(geom, fn, seg=0.4):
    """Плавная деформация контура: уплотняем точки и двигаем каждую функцией fn(x, y) → (x', y')."""
    import shapely, numpy as np
    g = shapely.segmentize(geom, seg)
    return shapely.transform(g, lambda a: np.array([fn(x, y) for x, y in a]))


def refr(variant=1):
    paper, aqua = '#F3F0E9', '#49C4D3'
    cap, base = 78.0, 156.0
    digits, wd = glyph_polys('inter900', YEAR, cap, -0.045, x=150.5, y=base, anchor='middle')
    top = base - cap
    yw = top + cap * 0.50                      # линия воды
    above = digits.intersection(box(-10, -10, 320, yw))
    below = digits.intersection(box(-10, yw, 320, 260))
    # под водой: чуть сжаты к поверхности, сдвинуты вбок и плавно колышутся
    def f(x, y):
        d = y - yw
        yy = yw + d * 0.84
        xx = x + 8.5 + math.sin(d * 0.30 + x * 0.022) * (0.25 + d * 0.022) + math.sin(d * 0.12 + 0.8) * 1.3
        return xx, yy
    under = warp(below, f)
    # центрируем всю пару (надводная часть + подводная) по ширине листа
    bx0, _, bx1, _ = unary_union([above, under]).bounds
    dx = 150.5 - (bx0 + bx1) / 2
    above, under = affinity.translate(above, dx), affinity.translate(under, dx)
    body = [
        f'<rect x="0" y="0" width="{W}" height="{yw:.3f}" fill="{paper}"/>',
        f'<rect x="0" y="{yw:.3f}" width="{W}" height="{H - yw:.3f}" fill="{NAVY}"/>',
        f'<path fill="{NAVY}" d="{poly_d(above)}"/>',
        f'<path fill="{aqua}" d="{poly_d(under)}"/>',
        signature('#FFFFFF', sub='#BFE9EF'),
    ]
    return doc(''.join(body))


# ---------------------------------------------------------------- 3. Круги (оп-арт)
def circ(cx, cy, r):
    return f'M{cx + r:.3f} {cy:.3f}A{r:.3f} {r:.3f} 0 1 0 {cx - r:.3f} {cy:.3f}A{r:.3f} {r:.3f} 0 1 0 {cx + r:.3f} {cy:.3f}Z'


def rings(cx, cy, r0, step, n, duty0, duty1, grow=0.0):
    """Кольца от капли: шаг слегка растёт, толщина кольца убывает от центра к краю."""
    d = []
    r = r0
    for i in range(n):
        t = i / max(1, n - 1)
        duty = duty0 + (duty1 - duty0) * t ** 0.8
        st = step * (1 + grow * t)
        w = st * duty
        d.append(circ(cx, cy, r + w))
        d.append(circ(cx, cy, r))
        r += st
    return ''.join(d)


def ellrings(cx, cy, r0, step, n, duty0, duty1, grow, sy):
    """Те же кольца в перспективе: окружности сжаты по вертикали в эллипсы."""
    d = []
    r = r0
    for i in range(n):
        t = i / max(1, n - 1)
        duty = duty0 + (duty1 - duty0) * t ** 0.8
        st = step * (1 + grow * t)
        w = st * duty
        for rr in (r + w, r):
            d.append(f'M{cx + rr:.3f} {cy:.3f}A{rr:.3f} {rr * sy:.3f} 0 1 0 {cx - rr:.3f} {cy:.3f}'
                     f'A{rr:.3f} {rr * sy:.3f} 0 1 0 {cx + rr:.3f} {cy:.3f}Z')
        r += st
    return ''.join(d)


def opart():
    # две капли на ночной глади: кольца двух центров складываются «исключающим или» — муар
    ink = '#F3F0E9'
    sy = 0.40
    d = ellrings(108, 98, 1.6, 4.1, 27, 0.6, 0.08, 1.35, sy) + ellrings(196, 108, 1.6, 4.1, 20, 0.6, 0.10, 1.15, sy)
    body = [f'<rect width="{W}" height="{H}" fill="{NAVY}"/>',
            f'<path fill="{ink}" fill-rule="evenodd" d="{d}"/>',
            signature('#FFFFFF', year=True)]
    return doc(''.join(body))


# ---------------------------------------------------------------- 4. Глубина (бумажные слои)
def depth():
    """Год, вырезанный в стопке бумаги: каждый следующий лист глубже и темнее, как вода к дну."""
    paper = '#F5F2EB'
    cols = ['#BFE9EC', '#6FCAD6', '#2EA3C2', '#1D66AA', NAVY]
    cap, base, step = 80.0, 140.0, 2.7
    dg, _ = glyph_polys('inter900', YEAR, cap, -0.035, x=148.5, y=base, anchor='middle')
    defs = ('<filter id="sh" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">'
            '<feDropShadow dx="0.6" dy="1.1" stdDeviation="1.0" flood-color="#04103a" flood-opacity="0.55"/></filter>')
    big = box(-5, -5, W + 5, H + 5)
    body = [f'<rect width="{W}" height="{H}" fill="{NAVY}"/>']
    for k in range(len(cols), -1, -1):           # от дна к поверхности
        hole = dg.buffer(-k * step, join_style=1) if k else dg
        hole = affinity.translate(hole, k * 0.35, k * 0.55)   # каждый слой чуть смещён: свет сверху слева
        col = paper if k == 0 else cols[k - 1]
        body.append(f'<path fill="{col}" fill-rule="evenodd" filter="url(#sh)" d="{poly_d(big.difference(hole))}"/>')
    body.append(signature(NAVY))
    return doc(''.join(body), defs=defs)


# ---------------------------------------------------------------- 8. Тень на дне (каустика)
def swimmer_poly(length, cx, cy, rot, wob=0.0, src='floater'):
    """Силуэт (сгенерирован Recraft, обведён в assets/<src>.json) нужной длины и поворота."""
    d = json.load(open(os.path.join(SRC, f'assets/{src}.json')))
    p = Polygon(d['pts']).buffer(0)
    x0, y0, x1, y1 = p.bounds
    s = length / (y1 - y0)
    p = affinity.translate(p, -(x0 + x1) / 2, -(y0 + y1) / 2)
    p = affinity.scale(p, s, s, origin=(0, 0))
    p = affinity.rotate(p, rot, origin=(0, 0))
    p = affinity.translate(p, cx, cy)
    if wob:
        p = warp(p, lambda x, y: (x + wob * math.sin(y * 0.21 + 1.0) + wob * 0.5 * math.sin(x * 0.13),
                                  y + wob * math.sin(x * 0.19 + 0.3)), seg=0.5)
    return p


def caustic(variant=1):
    import json as _j
    cz = _j.load(open(os.path.join(SRC, 'assets/caustic.json')))
    base, mid, hi, shade = '#27A6BD', '#5FC8D6', '#D6F6F5', '#12718E'
    sw = swimmer_poly(128, 168, 92, -58, wob=1.1)
    sd = poly_d(sw)
    defs = (f'<clipPath id="lit"><path clip-rule="evenodd" d="M-5 -5H{W + 5}V{H + 5}H-5Z{sd}"/></clipPath>')
    body = [f'<rect width="{W}" height="{H}" fill="{base}"/>',
            f'<g clip-path="url(#lit)"><path fill="{mid}" fill-rule="evenodd" d="{cz["mid"]}"/>'
            f'<path fill="{hi}" fill-rule="evenodd" d="{cz["hi"]}"/></g>',
            f'<path fill="{shade}" d="{sd}"/>',
            signature(NAVY, year=True)]
    return doc(''.join(body), defs=defs)


# ---------------------------------------------------------------- 7. Чертёж
def blueprint():
    """Чертёж бассейна: план и разрез в проекционной связи. Всё — белые линии, цветная только вода."""
    bg, aqua, aqua2 = '#0F2779', '#33B6C8', '#5FCCDA'
    L = lambda w, o=1.0: f'fill="none" stroke="#FFFFFF" stroke-width="{w}" stroke-opacity="{o}" stroke-linecap="round" stroke-linejoin="round"'
    out = [f'<rect width="{W}" height="{H}" fill="{bg}"/>']
    g = [f'M{x} 0V{H}' for x in range(2, 300, 5)] + [f'M0 {y}H{W}' for y in range(2, 214, 5)]
    out.append(f'<path {L(0.07, 0.10)} d="{"".join(g)}"/>')
    out.append(f'<rect x="22" y="7" width="272" height="194" {L(0.45, 0.9)}/>')
    main, sec, hair = L(0.38, 0.95), L(0.2, 0.75), L(0.12, 0.5)
    dashdot = f'{hair} stroke-dasharray="6 1.2 0.6 1.2"'
    dashed = f'{hair} stroke-dasharray="1.6 1.2"'

    # ---- план
    x0, x1, y0, y1 = 40.0, 276.0, 27.0, 87.0
    t = 2.6
    cy = (y0 + y1) / 2
    s1, s2 = x0 + 0.52 * (x1 - x0), x0 + 0.66 * (x1 - x0)   # перелом дна
    # вода плана: цветная заливка, по ней световая рябь линиями
    out.append(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="{aqua}"/>')
    cz = json.load(open(os.path.join(SRC, 'assets/caustic.json')))
    out.append(f'<clipPath id="pl"><rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}"/></clipPath>')
    out.append(f'<g clip-path="url(#pl)"><path fill="{aqua2}" fill-rule="evenodd" d="{cz["hi"]}" transform="translate(38 -30) scale(0.8)"/></g>')
    out.append(f'<rect x="{x0 - t - 3.2}" y="{y0 - t - 3.2}" width="{x1 - x0 + 2 * t + 6.4}" height="{y1 - y0 + 2 * t + 6.4}" rx="1.2" {sec}/>')
    out.append(f'<rect x="{x0 - t}" y="{y0 - t}" width="{x1 - x0 + 2 * t}" height="{y1 - y0 + 2 * t}" {main}/>')
    out.append(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" {main}/>')
    for r in (8.0, 14.0, 20.0):
        out.append(f'<path {sec if r < 20 else main} d="M{x0} {cy - r}A{r} {r} 0 0 1 {x0} {cy + r}"/>')
    out.append(f'<path {dashed} d="M{s1} {y0}V{y1}M{s2} {y0}V{y1}"/>')
    for x in (x0 + 0.25 * (x1 - x0), x0 + 0.75 * (x1 - x0)):
        out.append(f'<rect x="{x - 4}" y="{y0 - t - 3.0}" width="8" height="{t + 3.0}" {sec}/><path {hair} d="M{x - 2.4} {y0 - t - 1.6}H{x + 2.4}"/>')
    for k in range(6):
        x = x0 + 30 + k * (x1 - x0 - 60) / 5
        out.append(f'<circle cx="{x:.1f}" cy="{y1 - 1.3}" r="0.95" {sec}/>')
    dx = x0 + 0.85 * (x1 - x0)
    for yy in (cy - 7, cy + 7):
        out.append(f'<rect x="{dx - 1.8}" y="{yy - 1.8}" width="3.6" height="3.6" {sec}/><path {hair} d="M{dx - 1.8} {yy}H{dx + 1.8}M{dx} {yy - 1.8}V{yy + 1.8}"/>')
    for x in (x0 + 0.4 * (x1 - x0), x0 + 0.62 * (x1 - x0)):
        out.append(f'<path {sec} d="M{x - 3} {y0}A3 1.6 0 0 0 {x + 3} {y0}"/>')
    out.append(f'<path {dashdot} d="M{x0 - 12} {cy}H{x1 + 12}M{(x0 + x1) / 2} {y0 - 12}V{y1 + 12}"/>')
    # пловец на плане — единственная живая точка
    swp = swimmer_poly(13, x0 + 0.33 * (x1 - x0), cy + 9, 90, src='swimmer')
    out.append(f'<path fill="#FFFFFF" d="{poly_d(swp)}"/>')

    # ---- разрез
    g0, wv = 113.0, 116.0
    fs, fd = 128.0, 146.0
    proj = ''.join(f'M{x:.1f} {y1 + t + 4}V{g0 - 2}' for x in (x0, x0 + 20, s1, s2, x1))
    out.append(f'<path {L(0.1, 0.28)} stroke-dasharray="0.8 1.4" d="{proj}"/>')
    inner_pts = [(x0, wv + 4.3), (x0 + 6.7, wv + 4.3), (x0 + 6.7, wv + 8.6), (x0 + 13.4, wv + 8.6), (x0 + 13.4, fs), (s1, fs), (s2, fd), (x1, fd)]
    water = Polygon([(x0, wv)] + inner_pts + [(x1, wv)])
    out.append(f'<path fill="{aqua}" d="{poly_d(water)}"/>')
    out.append(f'<path {main} d="M24 {g0}H{x0 - t - 3.2}M{x1 + t + 3.2} {g0}H292"/>')
    earth = ''.join(f'M{x:.1f} {g0 + 0.6}l-2.2 2.2' for x in [26 + i * 2.6 for i in range(int((x0 - t - 6 - 26) / 2.6))])
    earth += ''.join(f'M{x:.1f} {g0 + 0.6}l-2.2 2.2' for x in [x1 + t + 6 + i * 2.6 for i in range(int((290 - x1 - t - 6) / 2.6))])
    out.append(f'<path {hair} d="{earth}"/>')
    prof = f'M{x0} {g0}V{wv + 4.3}H{x0 + 6.7}V{wv + 8.6}H{x0 + 13.4}V{fs}H{s1}L{s2} {fd}H{x1}V{g0}'
    out.append(f'<path {main} d="{prof}"/>')
    out.append(f'<path {main} d="M{x0 - t} {g0}V{fs + t}H{s1 + 1.0}L{s2 + 1.0} {fd + t}H{x1 + t}V{g0}"/>')
    out.append(f'<path {sec} d="M{x0 - t - 3.2} {g0}V{g0 - 1.4}H{x0 + 1.2}V{g0}M{x1 + t + 3.2} {g0}V{g0 - 1.4}H{x1 - 1.2}V{g0}"/>')
    wall = Polygon([(x0 - t, g0), (x0, g0)] + inner_pts + [(x1, g0), (x1 + t, g0), (x1 + t, fd + t), (s2 + 1.0, fd + t), (s1 + 1.0, fs + t), (x0 - t, fs + t)])
    inner = Polygon([(x0, g0 - 5)] + inner_pts + [(x1, g0 - 5)])
    conc = wall.difference(inner)
    hatch = []
    for k in range(-80, 360):
        xx = 20 + k * 1.1
        ln = LineString([(xx, 160), (xx + 60, 100)]).intersection(conc)
        if not ln.is_empty:
            for seg in getattr(ln, 'geoms', [ln]):
                c = list(seg.coords)
                if len(c) >= 2:
                    hatch.append(f'M{c[0][0]:.2f} {c[0][1]:.2f}L{c[-1][0]:.2f} {c[-1][1]:.2f}')
    out.append(f'<path {L(0.09, 0.45)} d="{"".join(hatch)}"/>')
    out.append(f'<path {sec} d="M{x0 + 0.3} {wv}H{x1 - 0.3}"/>')
    tx = x0 + 0.9 * (x1 - x0)
    out.append(f'<path {sec} d="M{tx - 1.8} {wv - 3.0}H{tx + 1.8}L{tx} {wv - 0.2}Z"/><path {hair} d="M{tx - 3.2} {wv - 3.0}H{tx + 3.2}"/>')
    out.append(f'<path {dashdot} d="M{(x0 + x1) / 2} {g0 - 8}V{fd + 10}"/>')

    # ---- штамп: подпись автора
    tb = (186.0, 173.0, 294.0, 201.0)
    out.append(f'<path {L(0.45, 0.9)} d="M{tb[0]} {tb[3]}V{tb[1]}H{tb[2]}"/>')
    out.append(f'<path {sec} d="M{tb[0] + 30} {tb[1]}V{tb[3]}M{tb[0] + 30} {tb[1] + 15}H{tb[2]}M{tb[0] + 70} {tb[1] + 15}V{tb[3]}"/>')
    out.append(logo(tb[0] + 6.0, tb[1] + 4.6, 18.8, '#FFFFFF'))
    t1, _ = text('mono300', YEAR, 8.2, tb[0] + 34, tb[1] + 11.6, '#FFFFFF', track=0.04)
    t2, _ = text('mono400', PHONE, 2.4, tb[0] + 34, tb[1] + 23.2, '#FFFFFF')
    t3, _ = text('mono400', SITE, 2.4, tb[0] + 74, tb[1] + 23.2, '#FFFFFF')
    out += [t1, t2, t3]
    return doc(''.join(out))


# ---------------------------------------------------------------- 2. Сверху (поп-арт 60-х)
def topview():
    deck, deck2, cop = '#EBE0CC', '#E3D6BE', '#FAF7F0'
    water, shade, lane = '#3DB8C7', '#2A9AB0', '#2F9DB6'
    px0, py0, px1, py1 = 104.0, 30.0, 318.0, 140.0          # чаша уходит за правый край
    c = 3.4                                                  # бортик
    out = [f'<rect width="{W}" height="{H}" fill="{deck}"/>']
    # плиты настила: тонкие швы
    seams = ''.join(f'M0 {y}H{W}' for y in range(8, 214, 24)) + ''.join(f'M{x} 0V{H}' for x in range(-8, 302, 48))
    out.append(f'<path fill="none" stroke="{deck2}" stroke-width="0.35" d="{seams}"/>')
    out.append(f'<rect x="{px0 - c}" y="{py0 - c}" width="{px1 - px0 + 2 * c}" height="{py1 - py0 + 2 * c}" fill="{cop}"/>')
    out.append(f'<rect x="{px0}" y="{py0}" width="{px1 - px0}" height="{py1 - py0}" fill="{water}"/>')
    # дорожка на дне
    ly = (py0 + py1) / 2
    out.append(f'<path fill="{lane}" d="M{px0 + 14} {ly - 1.6}H{W + 5}V{ly + 1.6}H{px0 + 14}Z M{px0 + 14} {ly - 7}H{px0 + 17.2}V{ly + 7}H{px0 + 14}Z"/>')
    # тень от бортика: солнце слева сверху
    sw = 9.0
    out.append(f'<path fill="{shade}" d="M{px0} {py0}H{W + 5}V{py0 + sw * 0.55}H{px0 + sw}L{px0 + sw} {py1}L{px0} {py1}Z" opacity="0.9"/>')
    # трамплин и его тень
    bx, by = 252.0, py1 + c
    out.append(f'<path fill="{shade}" d="M{bx + 2.2} {py1}h5.2l3.2 -30h-5.2Z"/>')
    out.append(f'<rect x="{bx - 1}" y="{py1 + c - 0.2}" width="7.6" height="9" fill="{cop}"/>')
    out.append(f'<path fill="#FFFFFF" d="M{bx} {by}h5.6v-32h-5.6Z"/>')
    out.append(f'<path fill="#D9CDB6" d="M{bx + 5.6} {by + 9}h1.6l0 -9h-1.6Z"/>')
    # лесенка
    for xx in (112.0, 118.0):
        out.append(f'<path fill="none" stroke="#FFFFFF" stroke-width="0.9" stroke-linecap="round" d="M{xx} {py0 - c - 2.4}v{c + 2.4 + 4.5}"/>')
    # пловец и кильватер
    sw_p = swimmer_poly(10.5, 160, 92.5, 90, src='swimmer')
    hx, hy = 154.6, 92.4
    wake = f'M{hx + 2} {hy}L{hx + 72} {hy - 10.5}M{hx + 2} {hy + 0.6}L{hx + 72} {hy + 11.5}'
    out.append(f'<path fill="none" stroke="#E9FAFB" stroke-width="0.55" stroke-linecap="round" d="{wake}" opacity="0.95"/>')
    out.append(f'<path fill="none" stroke="#E9FAFB" stroke-width="0.35" stroke-linecap="round" d="M{hx + 12} {hy - 1.2}L{hx + 46} {hy - 5.5}M{hx + 12} {hy + 1.8}L{hx + 46} {hy + 6.5}" opacity="0.7"/>')
    out.append(f'<path fill="#0E2A6E" d="{poly_d(sw_p)}"/>')
    out.append(f'<circle cx="{hx}" cy="{hy}" r="1.15" fill="#E4563C"/>')
    out.append(signature(NAVY))
    return doc(''.join(out))


# ---------------------------------------------------------------- 5. Вышка (ретро-плакат)
def tower():
    cream, coral, turq, turq2 = '#F2E8D5', '#F09F86', '#2FB2C4', '#86D6DE'
    pal = [cream, NAVY, '#0B1B57', coral, turq, turq2]
    ov = {(33, 254, 253): turq, (131, 250, 250): turq2, (254, 172, 152): coral, (243, 233, 214): cream}
    out = [f'<rect width="{W}" height="{H}" fill="{cream}"/>',
           place('gen/g5-retro2.svg', 0, 0, W, H, pal, ov, ax=0.25, ay=0.5)]
    # у генерации между солнцем и вышкой осталась щель цвета неба: закрашиваем
    sun = affinity.scale(Point(95.1, 68.0).buffer(1, 128), 54.4, 51.9)
    gap = Polygon([(81.5, 36), (87.3, 36), (87.0, 45), (86.5, 60), (85.9, 80), (85.3, 100), (84.8, 115), (84.6, 122), (80.2, 122)])
    out.append(f'<path fill="{coral}" d="{poly_d(sun.intersection(gap))}"/>')
    # год в небе, как на туристических плакатах 60-х
    ty, wy = text('abril', YEAR, 27.0, 286.0, 66.0, NAVY, anchor='end', track=0.01)
    out.append(ty)
    out.append(signature(NAVY))
    return doc(''.join(out))


# ---------------------------------------------------------------- 6. Гравюра (линогравюра)
def lino():
    paper = '#F3EFE6'
    pal = [paper, NAVY]
    # оттиск целиком, с рваным краем, на поле листа; под ним подпись, как карандашом под эстампом
    out = [f'<rect width="{W}" height="{H}" fill="{paper}"/>',
           place('gen/g1-linocut.svg', 14, 17, 273, 159, pal, fit='contain', clip=False)]
    ty, wy = text('iserif_it', YEAR, 7.2, 289.0, 196.0, NAVY, anchor='end')
    out.append(ty)
    out.append(signature(NAVY, right=289.0 - wy - 8.0))
    return doc(''.join(out))


# ---------------------------------------------------------------- 9. Ночной бассейн
def night():
    sky, dark, glow, foam, warm = '#0B1D5E', '#040B2E', '#3CCFD8', '#E6F8F7', '#F2C46E'
    pal = [sky, dark, glow, foam, warm, '#8BE7EC']
    ov = {(10, 26, 85): sky, (0, 0, 2): dark, (1, 0, 19): dark, (254, 235, 45): warm, (246, 210, 122): warm,
          (86, 73, 63): '#C98A45', (53, 208, 216): glow, (139, 252, 253): '#8BE7EC', (233, 247, 247): foam}
    drop = list(range(97, 122)) + [133, 134]
    xo = {'url(#Gradient1)': '#D9954A', 'url(#Gradient2)': dark}
    out = [f'<rect width="{W}" height="{H}" fill="{sky}"/>',
           place('gen/g6-night.svg', 0, 0, W, H, pal, ov, fit='cover', drop=drop, extra_ov=xo)]
    out.append(signature('#FFFFFF'))
    return doc(''.join(out))


# ---------------------------------------------------------------- 10. Дорожки
def lanes():
    import json as _j
    water, lane_line = '#2EAFC4', '#1F7FA6'
    red, white, blue = '#E4483B', '#F6F3EC', NAVY
    out = [f'<rect width="{W}" height="{H}" fill="{water}"/>']
    cz = _j.load(open(os.path.join(SRC, 'assets/caustic.json')))
    out.append(f'<path fill="#4FC2D3" fill-rule="evenodd" d="{cz["mid"]}" opacity="0.55"/>')
    wall_x = 24.0
    lw = 34.0                                    # ширина дорожки
    ys = [8 + lw * k for k in range(7)]          # линии разделителей
    # стенка бассейна слева
    out.append(f'<rect x="0" y="0" width="{wall_x}" height="{H}" fill="#F3EFE6"/>')
    out.append(f'<rect x="{wall_x}" y="0" width="1.4" height="{H}" fill="#D6D0C4"/>')
    # разметка на дне посередине дорожек
    for k in range(len(ys) - 1):
        yc = (ys[k] + ys[k + 1]) / 2
        out.append(f'<path fill="{lane_line}" d="M{wall_x + 10} {yc - 1.5}H{W + 5}V{yc + 1.5}H{wall_x + 10}Z M{wall_x + 10} {yc - 6}h3v12h-3Z"/>')
    # разделители: поплавки, у стенки красные, дальше синий/белый
    fl, gap = 3.3, 0.35
    for y in ys:
        x = wall_x + 2.0
        i = 0
        while x < W + 4:
            col = red if x < wall_x + 46 else (blue if (i // 4) % 2 == 0 else white)
            out.append(f'<rect x="{x:.2f}" y="{y - 2.1:.2f}" width="{fl:.2f}" height="4.2" rx="1.1" fill="{col}"/>')
            out.append(f'<rect x="{x + 0.5:.2f}" y="{y - 1.5:.2f}" width="{fl - 1.0:.2f}" height="0.9" rx="0.45" fill="#FFFFFF" opacity="0.28"/>')
            x += fl + gap
            i += 1
    # пловец в третьей дорожке, у разворота
    yc = (ys[2] + ys[3]) / 2
    sp = swimmer_poly(17, 92, yc, 90, src='swimmer')
    hx = 83.2
    out.append(f'<path fill="none" stroke="#E6F8F8" stroke-width="0.5" stroke-linecap="round" d="M{hx + 3} {yc - 0.2}L{hx + 96} {yc - 9}M{hx + 3} {yc + 0.4}L{hx + 96} {yc + 9.4}" opacity="0.9"/>')
    out.append(f'<path fill="#0B2160" d="{poly_d(sp)}"/>')
    out.append(f'<circle cx="{hx}" cy="{yc}" r="1.7" fill="{red}"/>')
    out.append(signature('#FFFFFF'))
    return doc(''.join(out))


# ---------------------------------------------------------------- 11. Нырок
def dive():
    deep, foam, surf, rimL, rimR, mid = NAVY, '#FFFFFF', '#C3EEF1', '#3EC1D3', '#2F62C8', '#1F6FB0'
    pal = [deep, foam, surf, rimL, rimR, mid]
    ov = {(254, 254, 254): foam, (191, 240, 242): surf, (16, 42, 131): deep, (31, 111, 176): mid,
          (62, 193, 211): rimL, (7, 95, 254): rimR, (119, 131, 192): mid, (153, 163, 203): surf}
    xo = {'url(#Gradient1)': rimL, 'url(#Gradient2)': '#86D3E4'}
    out = [f'<rect width="{W}" height="{H}" fill="{deep}"/>',
           place('gen/g9-dive.svg', -50, 0, W + 50, H, pal, ov, fit='cover', ax=0.5, ay=0.0, extra_ov=xo)]
    # у генерации не было головы: дорисовываем голову между руками
    # картинка увеличена и сдвинута влево, чтобы люверс не попал в ноги ныряльщика;
    # голова нарисована в координатах исходной раскладки (масштаб 214/1331, сдвиг -14.15) и пересчитана
    s0, o0, s1, o1 = 214 / 1331, -14.15, (W + 50) / 2048, -50.0
    out.append(f'<g transform="translate({o1} 0) scale({s1 / s0:.5f}) translate({-o0} 0)"><path fill="{deep}" d="M146.7 133.6 C146.5 138.6 147.2 143.4 148.8 146.3 C150.0 148.4 152.7 148.4 153.9 146.3 '
               f'C155.5 143.4 156.2 138.6 156.0 133.6 Z"/>'
               f'<path fill="none" stroke="{rimL}" stroke-width="0.45" stroke-linecap="round" d="M147.5 137.5 C147.7 141.0 148.2 143.6 149.2 145.4"/></g>')
    out.append(signature('#FFFFFF', year=True))
    return doc(''.join(out))


CONCEPTS = {
    'refr': ('c-refr.svg', refr),
    'dive': ('c-dive.svg', dive),
    'lanes': ('c-lanes.svg', lanes),
    'tower': ('c-tower.svg', tower),
    'lino': ('c-lino.svg', lino),
    'night': ('c-night.svg', night),
    'top': ('c-top.svg', topview),
    'blue': ('c-blue.svg', blueprint),
    'caus': ('c-caus.svg', caustic),
    'depth': ('c-depth.svg', depth),
    'op': ('c-op.svg', opart),
}

if __name__ == '__main__':
    names = sys.argv[1:] or list(CONCEPTS)
    for n in names:
        fn, f = CONCEPTS[n]
        print(save(fn, f()))
