# Принты спины (6 концепций × белая/чёрная футболка) и логотип на грудь. Пишет SVG 1:1 в ../print/.
# Запуск: python3 prints.py            (все)
#         python3 prints.py 01 03      (выбранные концепции)
import os, sys, math, random
import numpy as np
from shapely.geometry import Polygon, LineString, MultiLineString, box, Point
from shapely.ops import unary_union
from shapely import affinity
import kit
from kit import NAVY, ACCENT, DARK, LIGHT, WHITE

# для концепций 01, 04, 06 (первый круг): логотип не мельче 85 мм
LOGO_MIN = 85.0
# логотип на груди: ширина знака, мм (текстильная версия волн, см. kit.LOGO_VARIANTS)
CHEST_W = 70.0
# самая тонкая линия в новых принтах (02, 03), мм
MIN_LINE = 0.8
SITE = 'aquaservice.pro'   # адрес на спине 03 (так написал Миша, без www)
X_HEIGHT = 0.5459          # x-высота Inter Tight в долях кегля

OUT = os.environ.get('PRINT_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'print'))

# цветовые решения: роль краски → цвет; для чёрной футболки светлые краски печатаются по белой подложке
PALETTES = {
    'white-tee': {'p': NAVY, 's': ACCENT, 't': LIGHT},
    'black-tee': {'p': WHITE, 's': LIGHT, 't': ACCENT},
}
INK_NAMES = {NAVY: 'синий', ACCENT: 'акцентный', LIGHT: 'светлый', WHITE: 'белый', DARK: 'тёмный'}


def f(v):
    return ('%.3f' % v).rstrip('0').rstrip('.')


class Art:
    """Холст принта: элементы раскладываются по краскам (ролям)."""
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.items = []  # (роль, svg)

    def add(self, role, s):
        self.items.append((role, s))

    # примитивы, всё в мм
    def line(self, role, pts, sw, dash=None, cap='butt', join='miter'):
        d = 'M' + ' L'.join('%s,%s' % (f(x), f(y)) for x, y in pts)
        da = ' stroke-dasharray="%s"' % ' '.join(f(v) for v in dash) if dash else ''
        self.add(role, '<path d="%s" fill="none" stroke="{c}" stroke-width="%s" stroke-linecap="%s" stroke-linejoin="%s"%s/>'
                 % (d, f(sw), cap, join, da))

    def path(self, role, d, sw=None, fill=False, cap='butt', join='round', rule='nonzero'):
        if fill:
            self.add(role, '<path d="%s" fill="{c}" fill-rule="%s"/>' % (d, rule))
        else:
            self.add(role, '<path d="%s" fill="none" stroke="{c}" stroke-width="%s" stroke-linecap="%s" stroke-linejoin="%s"/>'
                     % (d, f(sw), cap, join))

    def rect(self, role, x, y, w, h, sw=None, r=0, fill=False):
        rr = ' rx="%s"' % f(r) if r else ''
        if fill:
            self.add(role, '<rect x="%s" y="%s" width="%s" height="%s"%s fill="{c}"/>' % (f(x), f(y), f(w), f(h), rr))
        else:
            self.add(role, '<rect x="%s" y="%s" width="%s" height="%s"%s fill="none" stroke="{c}" stroke-width="%s"/>'
                     % (f(x), f(y), f(w), f(h), rr, f(sw)))

    def circle(self, role, cx, cy, r, sw=None, fill=False):
        if fill:
            self.add(role, '<circle cx="%s" cy="%s" r="%s" fill="{c}"/>' % (f(cx), f(cy), f(r)))
        else:
            self.add(role, '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="{c}" stroke-width="%s"/>' % (f(cx), f(cy), f(r), f(sw)))

    def text(self, role, s, x, y, anchor='start', **kw):
        d, w = kit.text_d(s, x=x, y=y, anchor=anchor, **kw)
        self.add(role, '<path d="%s" fill="{c}"/>' % d)
        return w

    def geom(self, role, g):
        self.add(role, '<path d="%s" fill="{c}" fill-rule="evenodd"/>' % kit.geom_d(g))

    def lines_geom(self, role, g, sw, cap='butt'):
        ls = [g] if g.geom_type == 'LineString' else [x for x in getattr(g, 'geoms', []) if x.geom_type == 'LineString']
        d = ' '.join('M' + ' L'.join('%s,%s' % (f(x), f(y)) for x, y in l.coords) for l in ls if not l.is_empty)
        if d:
            self.path(role, d, sw=sw, cap=cap)

    def logo(self, role, x, y, w, variant='textile'):
        # логотип сразу в кривых: обводки исходника переведены в заливку
        self.add(role, '<path d="%s" fill="{c}" fill-rule="evenodd"/>' % kit.logo_d(x, y, w, variant))

    def svg(self, palette, title, order=None):
        roles = order or []
        for r, _ in self.items:
            if r not in roles: roles.append(r)
        body, inks = [], []
        for r in roles:
            c = palette[r]
            els = [s.replace('{c}', c) for rr, s in self.items if rr == r]
            if not els: continue
            body.append('<g id="ink-%s">\n%s\n</g>' % (c.lstrip('#'), '\n'.join(els)))
            if c not in [i[1] for i in inks]: inks.append((INK_NAMES[c], c))
        return kit.svg_doc(self.w, self.h, '\n'.join(body), title, inks), [c for _, c in inks]


# ---------------------------------------------------------------- 01 Схема
def c01_shema():
    W, H = 300, 400
    a = Art(W, H)
    MAIN, PIPE, THIN, CTRL = 1.3, 1.9, 0.6, 0.8
    DASH = (3.2, 2.2)
    mono = dict(family='mono', weight=700)
    LS = 5.8  # кегль подписей

    # уголки листа
    for (x, y, dx, dy) in [(4, 4, 1, 1), (296, 4, -1, 1), (4, 396, 1, -1), (296, 396, -1, -1)]:
        a.line('p', [(x, y + dy * 8), (x, y), (x + dx * 8, y)], 0.9)

    # --- чаша в разрезе
    xl, xr, top, wall = 60, 262, 40, 7
    inner = Polygon([(xl, top - 20), (xl, 106), (128, 106), (196, 124), (xr, 124), (xr, top - 20)])
    outer = inner.buffer(wall, join_style=2)
    shell = outer.difference(inner).intersection(box(0, top, W, H))
    # проём скиммера и проходы трубопроводов через стенку
    sk_y0, sk_y1 = top + 6, top + 15
    shell = shell.difference(box(xl - wall - 1, sk_y0, xl + 0.01, sk_y1))
    ret_ys = [72, 92]
    for ry in ret_ys:
        shell = shell.difference(box(xr - 0.01, ry - 2.8, xr + wall + 1, ry + 2.8))
    drain_x = 230
    shell = shell.difference(box(drain_x - 2.6, 120, drain_x + 2.6, 140))
    # штриховка бетона 45°
    hatch = []
    for k in range(-400, 400, 3):
        hatch.append(LineString([(k, 0), (k + 400, 400)]))
    hatch = MultiLineString(hatch).intersection(shell.buffer(-0.35))
    a.lines_geom('p', hatch, THIN)
    a.path('p', kit.geom_d(shell).replace('Z', 'Z '), sw=1.0)
    # бортик
    a.line('p', [(14, top), (xl - wall, top)], 1.0)
    a.line('p', [(xr + wall, top), (292, top)], 1.0)

    # вода
    wl = top + 8
    a.line('s', [(xl, wl), (xr, wl)], 1.0)
    vx = 238
    a.line('s', [(vx - 5.5, wl - 6), (vx + 5.5, wl - 6), (vx, wl), (vx - 5.5, wl - 6)], 0.7, join='miter')
    a.line('s', [(vx - 4, wl + 3), (vx + 4, wl + 3)], 0.7)
    a.line('s', [(vx - 2, wl + 6), (vx + 2, wl + 6)], 0.7)
    for (x0, x1, y) in [(78, 104, 64), (150, 182, 78), (96, 116, 92), (208, 236, 104), (170, 190, 112)]:
        a.line('s', [(x0, y), (x1, y)], 0.7)

    # скиммер
    skx0, skx1 = 34, xl - wall
    a.rect('p', skx0, top - 2, skx1 - skx0, 28, sw=MAIN)
    a.line('s', [(skx0 + 2, wl), (xl, wl)], 1.0)
    skc = (skx0 + skx1) / 2
    # долив: подача сверху слева с клапаном
    vy = 26
    a.line('p', [(12, vy), (skc, vy), (skc, top - 2)], PIPE)
    vxv = 25
    a.add('p', '<path d="M%s,%s L%s,%s L%s,%s L%s,%s Z" fill="{c}"/>' % (f(vxv - 5), f(vy - 4), f(vxv + 5), f(vy + 4), f(vxv + 5), f(vy - 4), f(vxv - 5), f(vy + 4)))
    a.line('p', [(vxv, vy), (vxv, vy - 7)], 1.0)
    a.rect('p', vxv - 4, vy - 14, 8, 7, sw=1.0)
    a.text('p', 'ДОЛИВ', 36, vy - 6, size=LS, **mono)

    # донный слив и линия всаса под чашей
    a.rect('p', drain_x - 8, 121.6, 16, 2.4, fill=True)
    suc_y = 150
    a.line('p', [(drain_x, 124), (drain_x, suc_y), (skc, suc_y)], PIPE)
    main_y = 206
    a.line('p', [(skc, top + 26), (skc, main_y), (skc + 10, main_y)], PIPE)
    a.circle('p', skc, suc_y, 1.9, fill=True)

    # --- технический узел на линии main_y
    rx = 284  # стояк возврата
    a.line('p', [(skc, main_y), (rx, main_y), (rx, ret_ys[0])], PIPE)
    for ry in ret_ys:
        a.line('p', [(rx, ry), (xr + 1.5, ry)], PIPE)
        a.add('p', '<path d="M%s,%s L%s,%s L%s,%s Z" fill="{c}"/>' % (f(xr + 2), f(ry - 4), f(xr - 4.5), f(ry), f(xr + 2), f(ry + 4)))
    a.circle('p', rx, ret_ys[1], 1.9, fill=True)

    # насос с префильтром
    px, pr = 76, 11
    a.rect('p', 52, main_y - 6, 11, 12, sw=MAIN)
    a.line('p', [(53.5, main_y + 4.5), (61.5, main_y - 4.5)], THIN)
    a.circle('p', px, main_y, pr, sw=MAIN)
    a.line('p', [(px - 6, main_y - 9.0), (px + pr, main_y), (px - 6, main_y + 9.0)], MAIN, join='round')
    # фильтр
    fx, fw, fh = 118, 30, 54
    a.rect('p', fx - fw / 2, main_y - fh / 2, fw, fh, sw=MAIN, r=14)
    for yy in (main_y + 8, main_y + 13, main_y + 18):
        a.line('p', [(fx - 10, yy), (fx + 10, yy)], THIN)
    a.text('p', 'ФИЛЬТРАЦИЯ', (52 + fx + fw / 2) / 2, main_y - fh / 2 - 6, anchor='middle', size=LS, **mono)
    # нагрев: теплообменник
    hx, hw, hh = 164, 32, 22
    a.rect('p', hx - hw / 2, main_y - hh / 2, hw, hh, sw=MAIN)
    zz = [(hx - hw / 2 + 3 + i * 3.25, main_y + (6 if i % 2 else -6)) for i in range(9)]
    a.line('s', zz, 1.0, join='miter')
    a.text('p', 'НАГРЕВ', hx, main_y - hh / 2 - 6, anchor='middle', size=LS, **mono)
    # датчики pH, Redox, Cl
    probes = [(198, 'pH'), (216, 'Redox'), (234, 'Cl')]
    for x, lab in probes:
        a.rect('p', x - 1.6, main_y - 19, 3.2, 17, fill=True)
        a.circle('p', x, main_y - 22, 3.4, sw=1.0)
        a.text('p', lab, x, main_y - 30, anchor='middle', size=LS, **mono)
    # химия: два дозатора с канистрами под линией
    doses = [252, 268]
    for x in doses:
        a.line('s', [(x, main_y + 1), (x, main_y + 9)], 1.2)
        a.circle('p', x, main_y + 14, 4.8, sw=1.0)
        a.line('p', [(x - 2.6, main_y + 11.2), (x + 3.2, main_y + 14), (x - 2.6, main_y + 16.8)], 0.8, join='round')
        a.line('p', [(x, main_y + 18.8), (x, main_y + 23)], 1.0)
        a.rect('p', x - 5.5, main_y + 23, 11, 18, sw=1.0, r=1.5)
        a.rect('p', x - 2.5, main_y + 21, 5, 2, fill=True)
    a.text('p', 'ХИМИЯ', sum(doses) / 2, main_y + 52, anchor='middle', size=LS, **mono)

    # --- контроллер: всё сходится в одно устройство
    cx0, cy0, cw, ch = 100, 262, 100, 36
    a.rect('p', cx0, cy0, cw, ch, sw=MAIN, r=2.5)
    a.line('p', [(cx0 + 4, cy0 + ch / 2), (cx0 + cw - 4, cy0 + ch / 2)], THIN)
    a.rect('p', cx0 + 7, cy0 + 6, 30, ch - 12, sw=1.0, r=1)
    a.rect('p', cx0 + 11, cy0 + 10, 22, 9, fill=True)
    for i in range(5):
        mx = cx0 + 42 + i * 10.5
        a.rect('p', mx, cy0 + 6, 8.5, ch - 12, sw=1.0, r=0.8)
        a.circle('p', mx + 4.25, cy0 + 10.5, 1.3, fill=True)
    # линии управления (пунктир, краска 2)
    top_c = cy0
    routes = [
        [(cx0 + 8, top_c), (cx0 + 8, 258), (15, 258), (15, vy - 10.5), (vxv - 4, vy - 10.5)],  # клапан долива
        [(cx0 + 20, top_c), (cx0 + 20, 250), (px, 250), (px, main_y + pr)],                  # насос
        [(hx, top_c), (hx, main_y + hh / 2)],                                                 # нагрев
    ]
    for pts in routes:
        a.line('s', pts, CTRL, dash=DASH)
    a.line('s', [(probes[0][0], cy0), (probes[0][0], main_y + 1)], CTRL, dash=DASH)
    a.line('s', [(cx0 + cw, cy0 + 8), (probes[1][0], cy0 + 8), (probes[1][0], main_y + 1)], CTRL, dash=DASH)
    a.line('s', [(cx0 + cw, cy0 + 15), (probes[2][0], cy0 + 15), (probes[2][0], main_y + 1)], CTRL, dash=DASH)
    a.line('s', [(cx0 + cw, cy0 + 22), (doses[0] - 9, cy0 + 22), (doses[0] - 9, main_y + 14), (doses[0] - 4.8, main_y + 14)], CTRL, dash=DASH)
    a.line('s', [(cx0 + cw, cy0 + 30), (doses[1] + 9, cy0 + 30), (doses[1] + 9, main_y + 14), (doses[1] + 4.8, main_y + 14)], CTRL, dash=DASH)
    # стрелки потока
    for (x, y, d) in [(skc + 22, main_y, 1), (140, main_y, 1), (186, main_y, 1), (rx, 160, -2), (150, suc_y, -1)]:
        if d == 1:
            pts = [(x - 3, y - 3.5), (x + 3, y), (x - 3, y + 3.5)]
        elif d == -1:
            pts = [(x + 3, y - 3.5), (x - 3, y), (x + 3, y + 3.5)]
        else:
            pts = [(x - 3.5, y + 3), (x, y - 3), (x + 3.5, y + 3)]
        a.add('s', '<path d="M%s,%s L%s,%s L%s,%s Z" fill="{c}"/>' % tuple(f(v) for p in pts for v in p))

    # --- штамп: логотип и строка
    a.line('p', [(18, 306), (282, 306)], 1.0)
    a.logo('p', 26, 313, LOGO_MIN)
    tx = 26 + LOGO_MIN + 14
    _, wl = kit.layout('в одном устройстве', weight=650, size=10)
    ts = (282 - tx) / wl * 10
    a.text('p', 'Весь бассейн', tx, 313 + LOGO_MIN * kit.LOGO_RATIO / 2 - 2.5, size=ts, weight=650)
    a.text('p', 'в одном устройстве', tx, 313 + LOGO_MIN * kit.LOGO_RATIO / 2 + ts * 0.98, size=ts, weight=650)
    return a


# ---------------------------------------------------------------- 02 Волна
def wave_line(x0, x1, y, ext=8.0, **kw):
    """Волна логотипа на [x0, x1] с продолжением по касательной за края (чтобы обрезать ровно)."""
    pts = kit.wave_points(x0, x1, y, **kw)
    (ax, ay), (bx, by) = pts[0], pts[1]
    (cx, cy), (dx, dy) = pts[-2], pts[-1]
    l0 = math.hypot(bx - ax, by - ay); l1 = math.hypot(dx - cx, dy - cy)
    pre = (ax - (bx - ax) / l0 * ext, ay - (by - ay) / l0 * ext)
    post = (dx + (dx - cx) / l1 * ext, dy + (dy - cy) / l1 * ext)
    return LineString([pre] + pts + [post])


def c02_volna():
    W = 300
    k = W / (4612.0 - 856.0)           # масштаб волны логотипа на всю ширину
    sw0 = kit.WAVE_STROKE * k          # толщина как в логотипе, ≈5,7 мм
    pitch = kit.WAVE_PITCH * k         # шаг как в логотипе, ≈9 мм
    amp = 95 * k
    widths = [sw0] * 3
    t = sw0
    while True:
        t *= 0.74
        if t < MIN_LINE: break
        widths.append(t)
    widths.append(MIN_LINE)
    y0 = amp + sw0 / 2 + 0.5
    a = Art(W, 0)
    clip = box(0, -50, W, 500)
    for i, w in enumerate(widths):
        g = wave_line(0, W, y0 + i * pitch).buffer(w / 2, cap_style=2, join_style=1, quad_segs=12).intersection(clip)
        a.geom('p' if i < 3 else 's', g)
    band_bottom = y0 + (len(widths) - 1) * pitch + amp + 1
    lw = CHEST_W   # знак того же размера, что на груди: волны главные, логотип как подпись
    gap = 14
    a.logo('p', (W - lw) / 2, band_bottom + gap, lw)
    a.h = band_bottom + gap + lw * kit.LOGO_RATIO
    return a


# ---------------------------------------------------------------- 03 Бассейнщики
# волна у адреса: по одной целой волне знака на каждую сторону (без стыков мотива, концы на средней линии),
# шаг ~100 мм на волну, близко к полосам отражения (80 мм). Линия 1 мм, размах ~3,2 мм: ниже x-высоты адреса (5,6 мм)
SITE_WAVE = dict(amp=0.8)


def site_waves(W, ry, x_in, x_out, rt):
    """Две волнистые линии по бокам адреса, зеркально относительно центра: от адреса до края слова."""
    line = LineString(kit.wave_points(x_in, x_out, ry, amp_scale=SITE_WAVE['amp'], n_rep=1, n=120))
    right = line.buffer(rt / 2, cap_style=2, join_style=1)
    left = affinity.scale(right, xfact=-1, yfact=1, origin=(W / 2, ry))
    return unary_union([left, right])


BACK03_W = 287.0   # ширина краски спины 03, мм: лист А4 (297) минус поля по 5 мм


def _c03_parts(k):
    """Геометрия спины 03 в масштабе k к исходной раскладке 300 мм. Типографика и шаги масштабируются,
    пределы печати — нет: линия волны 1 мм, полосы отражения не тоньше 0,84 мм, просветы между ними от 0,8 мм."""
    W = 300 * k
    word = 'БАССЕЙНЩИКИ'
    tr = -0.012
    _, w1 = kit.layout(word, weight=800, size=10, tracking=tr)
    size = 296 * k / w1 * 10
    cap = size * 0.7275
    parts = []
    # верхняя строка: адрес сайта между двумя волнами на всю ширину слова. Строчные, x-высота ~5,9 мм при 287 мм:
    # читается с 1,5–2 м. Начертание 520 (не 600): у «e» просвет открыт до 1 мм+, штрихи не тоньше 0,85 мм
    ts, tw, ttr = 10.3 * 1.08 * k, 520, 0.03
    tg, _ = kit.text_poly(SITE, x=0, y=0, size=ts, weight=tw, tracking=ttr)
    ty = 0.75 * k - tg.bounds[1]
    base = ty + 15 * k + cap
    g, w = kit.text_poly(word, x=W / 2, y=base, anchor='middle', weight=800, size=size, tracking=tr)
    parts.append(('p', g))
    tg = affinity.translate(tg, yoff=ty)
    tx0, _, tx1, _ = tg.bounds
    wx0, _, wx1, _ = g.bounds
    tg = affinity.translate(tg, xoff=W / 2 - (tx0 + tx1) / 2)  # центр по видимым буквам
    tx0, _, tx1, _ = tg.bounds
    parts.append(('p', tg))
    xh = ts * X_HEIGHT
    ry, rt, rg = ty - xh / 2, 1.0, 6.0 * k            # линия по середине строчных
    parts.append(('p', site_waves(W, ry, tx1 + rg, wx1 - 1.0 * k, rt)))
    # отражение в воде: зеркально, чуть сжато, нарезано волнами логотипа и тает книзу
    gap0 = 2.4 * k
    refl = affinity.scale(g, xfact=1, yfact=-0.85, origin=(0, base))
    refl = affinity.translate(refl, yoff=gap0)
    refl = refl.difference(g.buffer(1.4 * k)).intersection(box(-20, base + gap0 + 0.5 * k, W + 20, base + gap0 + cap * 0.85))
    def band(y_top, y_bot):
        top = kit.wave_points(-10 * k, W + 10 * k, y_top, amp_scale=0.32, n_rep=4)
        bot = kit.wave_points(-10 * k, W + 10 * k, y_bot, amp_scale=0.32, n_rep=4)
        return Polygon(top + bot[::-1])
    # полосы и просветы масштабируются вместе с рисунком, но не тоньше пределов печати:
    # полоса от 1,0 мм (под светло-голубым на чёрной — белая подложка с поджимом 0,1 мм, она остаётся не тоньше 0,8),
    # просвет от 1,1 мм (предел 1,0 плюс запас на наклон волны). Верхние полосы на 5 % тоньше, чтобы восьмая полоса
    # целиком помещалась в отражение, как в раскладке 300 мм
    thick = [max(t * k * 0.95, 1.0) for t in (2.9, 2.55, 2.2, 1.9, 1.62, 1.38, 1.16, 0.98, 0.84)]
    gaps = [max(v * k, 1.1) for v in (0.8, 0.9, 1.0, 1.12, 1.26, 1.42, 1.6, 1.8, 2.0)]
    y = base + gap0
    pieces = []
    for jj, (t_, gp) in enumerate(zip(thick, gaps)):
        sh = 1.1 * k * math.sin(jj * 1.9)
        piece = affinity.translate(refl, xoff=sh).intersection(band(y, y + t_))
        # открытие с круглым возвратом: острые хвостики на стыке полосы и буквы скругляются, тоньше 0,8 мм ничего нет
        piece = piece.buffer(-MIN_LINE / 2 + 0.01, join_style=2).buffer(MIN_LINE / 2 - 0.01, join_style=1, quad_segs=8)
        pieces.append(piece)
        y += t_ + gp
    r = unary_union(pieces)
    r = unary_union([p for p in getattr(r, 'geoms', [r]) if p.area > 1.2 * k * k])
    parts.append(('s', r))
    return parts, dict(thick=thick, gaps=gaps, ts=ts, xh=xh, size=size)


def c03_basseynshchiki():
    """Спина 03 под лист А4: ширина краски ровно BACK03_W, холст = границы краски (без пустых полей)."""
    k = BACK03_W / 295.05
    for _ in range(6):
        parts, info = _c03_parts(k)
        x0, y0, x1, y1 = unary_union([g for _, g in parts]).bounds
        if abs((x1 - x0) - BACK03_W) < 0.003: break
        k *= BACK03_W / (x1 - x0)
    parts = [(role, affinity.translate(g, xoff=-x0, yoff=-y0)) for role, g in parts]
    C03_INFO.update(info, k=k, parts=parts)   # геометрия по краскам: для цветоделения в tipografiya.py
    a = Art(math.ceil((x1 - x0) * 100 - 1e-6) / 100, math.ceil((y1 - y0) * 100 - 1e-6) / 100)
    for role, g in parts:
        a.geom(role, g)
    return a


C03_INFO = {}


# ---------------------------------------------------------------- 04 Каустика
def _smooth_noise(h, w, cell, rng):
    gh, gw = int(h / cell) + 3, int(w / cell) + 3
    import cv2
    g = rng.standard_normal((gh, gw)).astype(np.float32)
    return cv2.resize(g, (int(gw * cell), int(gh * cell)), interpolation=cv2.INTER_CUBIC)[:h, :w]


def _worley_edge(X, Y, cell, rng, Wmm, Hmm):
    gx, gy = int(Wmm / cell) + 5, int(Hmm / cell) + 5
    pts = (np.stack(np.mgrid[0:gy, 0:gx], -1)[..., ::-1].astype(np.float32) + rng.uniform(0.1, 0.9, (gy, gx, 2))) * cell - 2 * cell
    F1 = np.full(X.shape, 1e9, np.float32); F2 = np.full(X.shape, 1e9, np.float32)
    ci, cj = np.floor((Y + 2 * cell) / cell).astype(int), np.floor((X + 2 * cell) / cell).astype(int)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            ii = np.clip(ci + di, 0, gy - 1); jj = np.clip(cj + dj, 0, gx - 1)
            P = pts[ii, jj]
            d = np.hypot(X - P[..., 0], Y - P[..., 1])
            F2 = np.where(d < F1, F1, np.minimum(F2, d))
            F1 = np.minimum(F1, d)
    return (F2 - F1) / 2  # ≈ расстояние до границы клетки, мм


def caustic_mask(Wmm, Hmm, ppm=8, seed=11):
    """Световая сетка дна: две искривлённые сетки Вороного, яркость суммируется, порог даёт линии с узлами."""
    import cv2
    rng = np.random.default_rng(seed)
    w, h = int(Wmm * ppm), int(Hmm * ppm)
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32) / ppm
    I = np.zeros((h, w), np.float32)
    for cell, hw0, hw1, warp_lo, warp_hi in [(24.0, 0.46, 0.9, 7.0, 2.8), (34.0, 0.42, 0.7, 8.5, 3.4)]:
        X = xs + _smooth_noise(h, w, 70 * ppm, rng) * warp_lo + _smooth_noise(h, w, 16 * ppm, rng) * warp_hi
        Y = ys + _smooth_noise(h, w, 70 * ppm, rng) * warp_lo + _smooth_noise(h, w, 16 * ppm, rng) * warp_hi
        e = _worley_edge(X, Y, cell, rng, Wmm, Hmm)
        hw = hw0 + (hw1 - hw0) * np.clip(_smooth_noise(h, w, 45 * ppm, rng) * 0.55 + 0.5, 0, 1)
        I += np.exp(-(e / hw) ** 2)
    m = (I > 0.42).astype(np.uint8) * 255
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(0.65 * ppm) | 1, int(0.65 * ppm) | 1))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k)   # ничего тоньше 0,5 мм
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k)  # и просветов уже 0,5 мм
    return m


def mask_paths(m, ppm, ox=0, oy=0, eps=0.6):
    import cv2
    cnts, hier = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cnts:
        if cv2.contourArea(c) < (0.5 * ppm) ** 2: continue
        c = cv2.approxPolyDP(c, eps, True)[:, 0, :].astype(float)
        if len(c) < 3: continue
        out.append('M' + ' '.join('%s,%s' % (f(ox + (x + 0.5) / ppm), f(oy + (y + 0.5) / ppm)) for x, y in c) + 'Z')
    return ''.join(out)


def mask_geom(m, ppm, win=5):
    """Растр → гладкие полигоны (мм): контур сглажен скользящим средним, без лесенки пикселей."""
    import cv2
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    cnts, hier = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    if hier is None:
        return Polygon()
    hier = hier[0]

    def ring(c):
        c = c[:, 0, :].astype(float)
        if len(c) < 3 * win:
            return None
        k = np.ones(win) / win
        pad = lambda v: np.r_[v[-win:], v, v[:win]]
        x = np.convolve(pad(c[:, 0]), k, 'same')[win:-win]
        y = np.convolve(pad(c[:, 1]), k, 'same')[win:-win]
        return np.c_[(x + 0.5) / ppm, (y + 0.5) / ppm]

    polys = []
    for i, c in enumerate(cnts):
        if hier[i][3] != -1:
            continue
        outer = ring(c)
        if outer is None:
            continue
        holes, j = [], hier[i][2]
        while j != -1:
            h = ring(cnts[j])
            if h is not None:
                holes.append(h)
            j = hier[j][0]
        polys.append(Polygon(outer, holes).buffer(0))
    return unary_union(polys)


def min_width(g, mm=0.6, min_area=2.5):
    """Векторное «открытие»: убирает всё уже mm и мелкие обрывки."""
    from shapely.geometry import MultiPolygon
    g = g.buffer(-mm / 2, join_style=1).buffer(mm / 2, join_style=1)
    parts = [p for p in getattr(g, 'geoms', [g]) if p.area >= min_area]
    return MultiPolygon(parts).simplify(0.02)


def c04_kaustika():
    import cv2
    PW, PH, R, rim = 256, 300, 16, 2.6
    W = PW
    ppm = 10
    m = caustic_mask(PW, PH, ppm=ppm)
    g = mask_geom(m, ppm)
    # обрезаем по чаше: отступ от бортика 3 мм
    ins = rim / 2 + 3.0
    rr = R - ins
    bowl = box(ins + rr, ins + rr, PW - ins - rr, PH - ins - rr).buffer(rr, quad_segs=24)
    g = min_width(g.intersection(bowl))
    a = Art(W, 0)
    a.geom('s', g)
    a.rect('p', rim / 2, rim / 2, PW - rim, PH - rim, sw=rim, r=R - rim / 2)
    lw = LOGO_MIN
    a.logo('p', (W - lw) / 2, PH + 16, lw)
    a.h = PH + 16 + lw * kit.LOGO_RATIO
    return a


# ---------------------------------------------------------------- 05 Рабочая
def c05_rabochaya():
    W = 300
    a = Art(W, 0)
    lw = 196
    a.logo('p', (W - lw) / 2, 0, lw)
    y = lw * kit.LOGO_RATIO
    s1 = 'Монтаж · автоматизация · обслуживание бассейнов'
    _, w1 = kit.layout(s1, weight=600, size=10)
    size1 = 290 / w1 * 10
    y += 14 + size1 * 0.7275
    a.text('p', s1, W / 2, y, anchor='middle', size=size1, weight=600)
    url = 'aquaservice.pro'
    _, w2 = kit.layout(url, weight=700, size=10, tracking=-0.01)
    size2 = 196 / w2 * 10
    y += 14 + size2 * 0.56
    a.text('p', url, W / 2, y, anchor='middle', size=size2, weight=700, tracking=-0.01)
    a.h = y + size2 * 0.22
    return a


# ---------------------------------------------------------------- 06 Дорожка
def _refract(pts, amp, seed):
    """Смещение точек плавным полем: так линия на дне видна сквозь воду."""
    rng = np.random.default_rng(seed)
    comps = []
    for lam, w in [(150, 1.0), (85, 0.45), (210, 0.6)]:
        ang = rng.uniform(0, np.pi)
        comps.append((2 * np.pi / lam, np.cos(ang), np.sin(ang), rng.uniform(0, 2 * np.pi), rng.uniform(0, 2 * np.pi), w))
    out = []
    for x, y in pts:
        dx = dy = 0.0
        for kk, cx_, sy_, p1, p2, w in comps:
            t = kk * (x * cx_ + y * sy_)
            dx += w * math.sin(t + p1); dy += w * 0.55 * math.sin(t + p2)
        out.append((x + dx * amp / 2.05, y + dy * amp / 2.05))
    return out


def _dense(poly, step=1.0):
    c = list(poly.exterior.coords)
    out = []
    for (x0, y0), (x1, y1) in zip(c[:-1], c[1:]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / step))
        out += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n)]
    return out


def c06_dorozhka():
    W, H = 130, 400
    cx, sw, tw, th = W / 2, 30, 120, 30
    lw = LOGO_MIN
    top = lw * kit.LOGO_RATIO + 22
    a = Art(W, H)
    a.logo('p', cx - lw / 2, 0, lw)
    pad = 3
    T = unary_union([box(cx - sw / 2, top, cx + sw / 2, H - th), box(cx - tw / 2 + pad, H - th - pad + pad, cx + tw / 2 - pad, H - pad)])
    T = T.buffer(2.2, join_style=1).buffer(-2.2, join_style=1)  # мягкие внутренние углы, как у плиточной разметки
    g = Polygon(_refract(_dense(T, 0.8), 2.2, 9)).buffer(0)
    # вписываем обратно в артборд
    minx, miny, maxx, maxy = g.bounds
    g = affinity.translate(g, yoff=(H - 0.5) - maxy)
    a.geom('s', g)
    return a


# свои краски для отдельных концепций
OVERRIDE = {
    '06': {'white-tee': {'s': ACCENT}, 'black-tee': {'s': ACCENT}},
}

CONCEPTS = {
    '01': ('shema', 'Схема', c01_shema),
    '02': ('volna', 'Волна', c02_volna),
    '03': ('basseynshchiki', 'Бассейнщики', c03_basseynshchiki),
    '04': ('kaustika', 'Каустика', c04_kaustika),
    '05': ('rabochaya', 'Рабочая', c05_rabochaya),
    '06': ('dorozhka', 'Дорожка', c06_dorozhka),
}


def chest_logo(color, name):
    w = CHEST_W
    h = w * kit.LOGO_RATIO
    body = '<path d="%s" fill="%s" fill-rule="evenodd"/>' % (kit.logo_d(0, 0, w, 'textile'), color)
    svg = kit.svg_doc(w, h, '<g id="ink-%s">\n%s\n</g>' % (color.lstrip('#'), body), 'AQUA SERVICE — логотип на грудь', [(INK_NAMES[color], color)])
    open(os.path.join(OUT, name), 'w', encoding='utf-8').write(svg)


def build(keys=None):
    os.makedirs(OUT, exist_ok=True)
    chest_logo(NAVY, 'grud-logo-blue.svg')
    chest_logo(WHITE, 'grud-logo-white.svg')
    res = {}
    for k, (slug, name, fn) in CONCEPTS.items():
        if keys and k not in keys: continue
        art = fn()
        for var, pal in PALETTES.items():
            pal = dict(pal, **OVERRIDE.get(k, {}).get(var, {}))
            svg, inks = art.svg(pal, 'AQUA SERVICE — спина, %s %s (%s)' % (k, name, 'белая футболка' if var == 'white-tee' else 'чёрная футболка'))
            fn_out = 'back-%s-%s-%s.svg' % (k, slug, var)
            open(os.path.join(OUT, fn_out), 'w', encoding='utf-8').write(svg)
            res[fn_out] = (art.w, art.h, inks)
            print(fn_out, '%g×%g мм' % (art.w, art.h), inks)
    return res


if __name__ == '__main__':
    build(sys.argv[1:] or None)
