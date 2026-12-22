# Футболки-пародии на люкс-бренды с бассейновым каламбуром (лично для отца, не мерч).
# Подлинные логотипы брендов не копируются: узнаваемость только через свободный шрифт, раскладку и цвет.
# Пишет SVG 1:1 (мм, текст в кривых, краски в группах ink-RRGGBB) в ../print/.
# Запуск: FONTSOURCE_DIR=.../node_modules/@fontsource python3 prikol.py [01 05 ...]
import os, sys, math
from xml.sax.saxutils import escape
import numpy as np
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon
from shapely.ops import unary_union
from shapely import affinity

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'futbolki', 'src'))
import kit                                   # текст в кривые, логотип, волна (общий генератор)

FS = os.environ.get('FONTSOURCE_DIR', os.path.join(HERE, 'node_modules', '@fontsource'))
OUT = os.environ.get('PRINT_DIR', os.path.join(HERE, '..', 'print'))
MIN_LINE, MIN_GAP = 0.8, 0.7                 # мм: тоньше линий и уже просветов не бывает


def fam(name, weight, style='normal'):
    """Семейство из пакета @fontsource: latin, latin-ext, cyrillic (что есть)."""
    files = []
    for sub in ('latin', 'latin-ext', 'cyrillic'):
        p = os.path.join(FS, name, 'files', '%s-%s-%s-%s.woff2' % (name, sub, weight, style))
        if os.path.exists(p):
            files.append(p)
    if not files:
        raise FileNotFoundError('нет шрифта %s %s %s в %s (npm install в src)' % (name, weight, style, FS))
    return '|'.join(files)


def word(text, family, width=None, size=None, tracking=0.0, weight=400):
    """Надпись в кривых: видимая левая граница x=0, базовая линия y=0. Возвращает (геометрия, кегль)."""
    if size is None:
        g0, _ = kit.text_poly(text, family=family, weight=weight, size=10, tracking=tracking)
        x0, _, x1, _ = g0.bounds
        size = 10 * width / (x1 - x0)
    g, _ = kit.text_poly(text, family=family, weight=weight, size=size, tracking=tracking)
    return affinity.translate(g, -g.bounds[0], 0), size


def place(g, cx=None, x=None, top=None, base=None):
    """Сдвиг: по центру cx или от левого края x; по верху top или по базовой линии base."""
    x0, y0, x1, y1 = g.bounds
    dx = (cx - (x0 + x1) / 2) if cx is not None else (x - x0 if x is not None else 0)
    dy = (top - y0) if top is not None else (base if base is not None else 0)
    return affinity.translate(g, dx, dy)


def clean(g, mm=MIN_LINE, min_area=2.0):
    """Убирает всё тоньше mm и мелкие обрывки (векторное «открытие»)."""
    g = g.buffer(-mm / 2 + 0.01, join_style=2).buffer(mm / 2 - 0.01, join_style=2)
    parts = [p for p in getattr(g, 'geoms', [g]) if p.area >= min_area]
    return unary_union(parts)


def printable(g, close=0.37, open_=0.42):
    """Предкомпенсация под печать: заливаем острые просветы уже ~0,7 мм (их всё равно затянет краской)
    и скругляем/убираем всё тоньше ~0,8 мм. На глаз не видно: радиусы меньше полумиллиметра."""
    g = g.buffer(close, join_style=1, quad_segs=6).buffer(-close - open_, join_style=1, quad_segs=6)
    return g.buffer(open_, join_style=1, quad_segs=6).simplify(0.02)


def thicken(g, need=0.84, step=0.03, max_d=0.4, piece=0.25):
    """Мелкий текст антиквой: равномерно утолщаем ровно настолько, чтобы печатная обработка (printable)
    ничего не съела. Признак «съела»: после открытия пропадает кусок больше piece мм² (а не просто скругляется угол)."""
    d = 0.0
    while d <= max_d:
        h = g.buffer(d, join_style=1) if d else g
        lost = h.difference(h.buffer(-need / 2, join_style=1).buffer(need / 2, join_style=1))
        if max([q.area for q in getattr(lost, 'geoms', [lost])] or [0]) < piece:
            return h, d
        d += step
    return g.buffer(max_d, join_style=1), max_d


def stroke(pts, w, cap=1):
    return LineString(pts).buffer(w / 2, cap_style=cap, join_style=1, quad_segs=12)


class Print:
    """Принт: краски → геометрия. Начало координат в левом верхнем углу, всё в мм."""
    def __init__(self):
        self.layers = {}   # цвет → [геометрия]

    def add(self, color, g):
        self.layers.setdefault(color, []).append(g)

    def svg(self, title, names, pad=0.0):
        geoms = {c: printable(unary_union(gs)) for c, gs in self.layers.items()}
        b = unary_union(list(geoms.values())).bounds
        dx, dy = pad - b[0], pad - b[1]
        w, h = b[2] - b[0] + 2 * pad, b[3] - b[1] + 2 * pad
        body = []
        for c, g in geoms.items():
            g = affinity.translate(g, dx, dy)
            body.append('<g id="ink-%s">\n<path d="%s" fill="%s" fill-rule="evenodd"/>\n</g>' % (c.lstrip('#').upper(), kit.geom_d(g), c))
        inks = [(names[c], c) for c in geoms]
        return kit.svg_doc(w, h, '\n'.join(body), escape(title), inks), (w, h, list(geoms))


# ---------------------------------------------------------------- 01 POOLENCIAGA ← Balenciaga
def d01():
    p = Print()
    g, _ = word('POOLENCIAGA', fam('archivo-black', 400), width=280, tracking=-0.02)
    p.add(WHITE, g)
    return {'front': p}


# ---------------------------------------------------------------- 02 CHLORINE ← Celine
def d02():
    p = Print()
    g, _ = word('CHLORINE', fam('jost', 700), width=240, tracking=-0.005)
    p.add(BLACK, g)
    return {'front': p}


# ---------------------------------------------------------------- 03 LOUIS FILTRON ← Louis Vuitton
def _sector(r, a0, a1, n=24):
    pts = [(0, 0)] + [(r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    return Polygon(pts)


def _icons():
    """Свои значки для «монограммы» (капля, волны, кран, спасательный круг), центр в (0, 0), мм.
    Ни букв LV, ни их цветов-кватрефойлов: только узнаваемый ритм шахматной сетки."""
    drop = unary_union([Point(0, 2.7).buffer(5.3, quad_segs=32), Point(0, -8.8).buffer(0.05)]).convex_hull
    wave = unary_union([stroke([(x, y + dy) for x, y in kit.wave_points(-8.6, 8.6, 0)], 1.45, cap=2) for dy in (-3.3, 0, 3.3)])
    valve = unary_union([Polygon([(-8.6, -1.8), (-8.6, 7.4), (0, 2.8)]), Polygon([(8.6, -1.8), (8.6, 7.4), (0, 2.8)]),
                         Point(0, 2.8).buffer(1.7), box(-0.8, -6.0, 0.8, 2.8), box(-4.8, -7.6, 4.8, -5.9)])
    R, r, w = 8.6, 4.4, 1.1
    ring = Point(0, 0).buffer(R, quad_segs=48).difference(Point(0, 0).buffer(r, quad_segs=48))
    outline = ring.difference(Point(0, 0).buffer(R - w, quad_segs=48).difference(Point(0, 0).buffer(r + w, quad_segs=48)))
    bands = ring.intersection(unary_union([_sector(R + 1, a - 19, a + 19) for a in (45, 135, 225, 315)]))
    buoy = unary_union([outline, bands])
    return [drop, wave, valve, buoy]


def d03():
    p = Print()
    PW, PH = 280.0, 340.0                    # поле узора; печатается только то, что влезло целиком
    drop, wave, valve, buoy = [affinity.scale(g, 1.2, 1.2, origin=(0, 0)) for g in _icons()]
    px, py, m = 35.0, 30.0, 1.5
    band_c, band_h, rule = 120.0, 34.0, 1.0  # лента с надписью поперёк узора
    bt, bb = band_c - band_h / 2, band_c + band_h / 2
    keep = box(m, m, PW - m, PH - m).difference(box(-1, bt - 4.0, PW + 1, bb + 4.0))
    cells = []
    for j in range(0, int(PH / py) + 1):
        for i in range(-1, int(PW / px) + 1):
            x = i * px + (px / 2 if j % 2 else 0) + px / 2
            y = j * py + py / 2
            ic = ([drop, wave] if j % 2 == 0 else [valve, buoy])[i % 2]
            c = affinity.translate(ic, x, y)
            if keep.contains(c):
                cells.append(c)
    pat = unary_union(cells)
    x0, y0, x1, y1 = pat.bounds
    rules = unary_union([box(x0, bt - rule, x1, bt), box(x0, bb, x1, bb + rule)])
    g, _ = word('LOUIS FILTRON', fam('jost', 500), width=(x1 - x0) - 40, tracking=0.16)
    cap = g.bounds[3] - g.bounds[1]
    g = place(g, cx=(x0 + x1) / 2, top=band_c - cap / 2)
    p.add(GOLD, unary_union([pat, rules, g]))
    return {'front': p}


# ---------------------------------------------------------------- 04 SKIMMER ← Supreme
def d04():
    p = Print()
    BW, BH = 232.0, 68.0
    g, _ = word('SKIMMER', fam('jost', 800, 'italic'), width=BW * 0.82, tracking=-0.01)
    x0, y0, x1, y1 = g.bounds
    g = affinity.translate(g, (BW - (x1 - x0)) / 2 - x0, BH / 2 - (y0 + y1) / 2 + 0.8)
    p.add(RED, box(0, 0, BW, BH).difference(g))       # надпись вывороткой: цвет ткани
    return {'front': p}


# ---------------------------------------------------------------- 05 "POOL" ← Off-White
def _stripes(S, t):
    """Квадрат диагональных полос Off-White: полоса и просвет одной ширины."""
    lines = unary_union([box(-400, k * 2 * t, 400, k * 2 * t + t) for k in range(-20, 21)])
    st = affinity.translate(affinity.rotate(lines, 45, origin=(0, 0)), S / 2, S / 2)
    return clean(st.intersection(box(0, 0, S, S)), min_area=6.0)


def d05():
    f = Print()
    g, _ = word('"POOL"', fam('arimo', 700), width=110, tracking=0.0)
    f.add(WHITE, g)
    b = Print()
    S = 240.0
    st = _stripes(S, 15.0)
    b.add(WHITE, st)
    g, size = word('"FOR SWIMMING"', fam('arimo', 700), width=S)
    g = place(g, x=0, top=S + 12)
    b.add(WHITE, g)
    c, _ = word('c/o AQUA SERVICE', fam('arimo', 700), size=size * 0.36)
    c = place(c, x=S - (c.bounds[2] - c.bounds[0]), top=g.bounds[3] + 6)
    b.add(WHITE, c)
    return {'front': f, 'back': b}


# ---------------------------------------------------------------- 06 THERMÈS ← Hermès
def d06():
    p = Print()
    W = 110.0
    g, size = word('THERMÈS', fam('zilla-slab', 600), width=W, tracking=0.03)
    s, _ = word('PARIS', fam('zilla-slab', 700), size=size * 0.4, tracking=0.5)
    s, dpar = thicken(s)
    # свой значок вместо экипажа: пар над подогретой водой
    lw = 1.25
    steam = []
    for x0 in (-6.0, 0.0, 6.0):
        ys = np.linspace(-20, -7.5, 40)
        steam.append(stroke([(x0 + 1.6 * math.sin((y + 20) / 12.5 * 2 * math.pi), y) for y in ys], lw, cap=1))
    waves = [stroke([(x, y + dy) for x, y in kit.wave_points(-14, 14, 0)], lw, cap=2) for dy in (-2.9, 0.0)]
    icon = place(unary_union(steam + waves), cx=W / 2, top=0)
    g = place(g, x=0, top=icon.bounds[3] + 6)
    s = place(s, cx=W / 2, top=g.bounds[3] + 4)
    p.add(ORANGE, unary_union([icon, g, s]))
    return {'front': p}


# ---------------------------------------------------------------- 07 VALVENTINO ← Valentino
def d07():
    p = Print()
    W = 230.0
    g, size = word('VALVENTINO', fam('cinzel', 500), width=W, tracking=0.05)
    s, _ = word('GARAVANNI', fam('cinzel', 600), size=14.0, tracking=0.42)
    # волосные линии антиквы на ткани пропадут: утолщаем до печатного минимума (проверено глазами при 0,8 мм),
    # контраст шрифта остаётся
    g = g.buffer(0.12, join_style=1)
    s = place(s.buffer(0.18, join_style=1), cx=W / 2, top=g.bounds[3] + 8)
    p.add(VRED, unary_union([g, s]))
    return {'front': p}


# ---------------------------------------------------------------- 08 DOSING & GABBANA ← Dolce & Gabbana
def d08():
    p = Print()
    g, _ = word('DOSING & GABBANA', fam('jost', 600), width=290, tracking=0.03)
    p.add(BLACK, g)
    return {'front': p}


WHITE, BLACK = '#FFFFFF', '#000000'
GOLD, RED, ORANGE, VRED = '#C9A66B', '#E2231A', '#F37021', '#D0102B'
NAMES = {WHITE: 'белый', BLACK: 'чёрный', GOLD: 'золотисто-бежевый', RED: 'красный', ORANGE: 'оранжевый', VRED: 'красный «валентино»'}

# номер: (имя файла, каламбур, бренд, футболка, {вид: место}, функция)
# место: ('center', верх принта в см ниже горловины/шва воротника по центру) или ('chest', центр от середины, см; центр ниже плечевого шва, см)
DESIGNS = {
    '01': ('poolenciaga', 'POOLENCIAGA', 'Balenciaga', 'black', {'front': ('center', 8)}, d01),
    '02': ('chlorine', 'CHLORINE', 'Celine', 'white', {'front': ('center', 8)}, d02),
    '03': ('louis-filtron', 'LOUIS FILTRON', 'Louis Vuitton', 'black', {'front': ('center', 5)}, d03),
    '04': ('skimmer', 'SKIMMER', 'Supreme', 'white', {'front': ('center', 9)}, d04),
    '05': ('pool', '"POOL"', 'Off-White', 'black', {'front': ('center', 9), 'back': ('center', 7)}, d05),
    '06': ('thermes', 'THERMÈS', 'Hermès', 'white', {'front': ('chest', 10.5, 17.5)}, d06),
    '07': ('valventino', 'VALVENTINO', 'Valentino', 'black', {'front': ('center', 9)}, d07),
    '08': ('dosing-gabbana', 'DOSING & GABBANA', 'Dolce & Gabbana', 'white', {'front': ('center', 8)}, d08),
}


def build(keys=None):
    os.makedirs(OUT, exist_ok=True)
    res = {}
    for k, (slug, pun, brand, tee, tops, fn) in DESIGNS.items():
        if keys and k not in keys:
            continue
        parts = fn()
        for view, pr in parts.items():
            fname = '%s-%s-%s.svg' % (k, slug, 'front' if view == 'front' else 'back')
            svg, (w, h, inks) = pr.svg('%s ← %s: %s, %s футболка' % (pun, brand, 'перед' if view == 'front' else 'спина',
                                                                   'белая' if tee == 'white' else 'чёрная'), NAMES)
            open(os.path.join(OUT, fname), 'w', encoding='utf-8').write(svg)
            res[(k, view)] = (os.path.join(OUT, fname), w, h, inks)
            print(fname, '%.1f×%.1f мм' % (w, h), inks)
    return res


if __name__ == '__main__':
    build(sys.argv[1:] or None)
