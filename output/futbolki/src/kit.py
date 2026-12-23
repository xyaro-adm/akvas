# Общие инструменты принтов: текст в кривые (Inter Tight, JetBrains Mono), логотип из SVG, волна из логотипа.
# Все размеры в миллиметрах, ось Y вниз (как в SVG).
import io, re, math, functools, os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.basePen import BasePen
import uharfbuzz as hb
from shapely.geometry import Polygon
from shapely.ops import unary_union

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))  # /home/user/akvas
FONT_DIR = os.environ.get('FONT_DIR', os.path.join(ROOT, 'site', 'src', 'assets', 'fonts'))
LOGO_SVG = os.environ.get('LOGO_SVG', os.path.join(ROOT, 'output', 'logo', 'aquaservice_logo_blue.svg'))
MONO_DIR = os.environ.get('MONO_DIR', '/usr/share/fonts/truetype/jetbrains-mono')

# Подмножества Inter Tight как в site.css: отдельный файл для «l», кириллица, латиница, расширенная латиница
INTER_FILES = ['inter-tight-l-wght-normal.woff2', 'inter-tight-cyrillic-wght-normal.woff2',
               'inter-tight-latin-wght-normal.woff2', 'inter-tight-latin-ext-wght-normal.woff2']
MONO_FILES = {400: 'JetBrainsMono-Regular.ttf', 500: 'JetBrainsMono-Medium.ttf', 600: 'JetBrainsMono-SemiBold.ttf',
              700: 'JetBrainsMono-Bold.ttf', 800: 'JetBrainsMono-ExtraBold.ttf'}

# Фирменные цвета
NAVY, ACCENT, DARK, LIGHT, WHITE = '#102A83', '#2F64E0', '#081A4F', '#A9C2E0', '#FFFFFF'


@functools.lru_cache(maxsize=None)
def _font(family, fname, weight):
    if family == 'inter':
        f = TTFont(os.path.join(FONT_DIR, fname))
        f = instantiateVariableFont(f, {'wght': weight})
        f.flavor = None
    elif family == 'mono':
        f = TTFont(os.path.join(MONO_DIR, MONO_FILES[weight]))
    else:  # family = 'путь1|путь2|…' — любые файлы шрифтов (woff2/ttf), fname — один из них
        f = TTFont(fname)
        if 'fvar' in f:
            f = instantiateVariableFont(f, {'wght': weight})
        f.flavor = None
    buf = io.BytesIO(); f.save(buf); data = buf.getvalue()
    tt = TTFont(io.BytesIO(data))
    return tt, data, set(tt.getBestCmap().keys())


def _runs(text, family, weight):
    files = INTER_FILES if family == 'inter' else (['mono'] if family == 'mono' else family.split('|'))
    runs = []
    for ch in text:
        key = None
        for fn in files:
            if ch in ' ' or ord(ch) in _font(family, fn, weight)[2]:
                key = fn; break
        if key is None:
            raise ValueError('нет глифа %r' % ch)
        if ch == ' ' and runs:
            key = runs[-1][0]
        if runs and runs[-1][0] == key:
            runs[-1][1] += ch
        else:
            runs.append([key, ch])
    return runs


def layout(text, family='inter', weight=600, size=10.0, tracking=0.0):
    """Глифы с позициями (мм). size — кегль (em) в мм, tracking — доля em между буквами."""
    out, pen_x = [], 0.0
    for fn, run in _runs(text, family, weight):
        tt, data, _ = _font(family, fn, weight)
        upem = tt['head'].unitsPerEm
        s = size / upem
        face = hb.Face(data); font = hb.Font(face)
        buf = hb.Buffer(); buf.add_str(run); buf.guess_segment_properties()
        hb.shape(font, buf, {'kern': True, 'liga': False, 'calt': False})
        order = tt.getGlyphOrder(); gs = tt.getGlyphSet()
        for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
            out.append((gs, order[info.codepoint], pen_x + pos.x_offset * s, -pos.y_offset * s, s))
            pen_x += pos.x_advance * s + tracking * size
    width = pen_x - (tracking * size if out else 0)
    return out, width


def text_d(text, x=0.0, y=0.0, anchor='start', **kw):
    """SVG-путь текста в кривых. y — базовая линия. Возвращает (d, ширина)."""
    glyphs, w = layout(text, **kw)
    dx = {'start': 0, 'middle': -w / 2, 'end': -w}[anchor]
    parts = []
    for gs, name, gx, gy, s in glyphs:
        pen = SVGPathPen(gs, ntos=lambda v: ('%.3f' % v).rstrip('0').rstrip('.'))
        gs[name].draw(TransformPen(pen, (s, 0, 0, -s, x + dx + gx, y + gy)))
        parts.append(pen.getCommands())
    return ' '.join(p for p in parts if p), w


class _FlatPen(BasePen):
    def __init__(self, gs, tf, step=0.15):
        super().__init__(gs); self.tf = tf; self.contours = []; self.cur = None; self.step = step
    def _pt(self, p):
        a, b, c, d, e, f = self.tf; return (a * p[0] + c * p[1] + e, b * p[0] + d * p[1] + f)
    def _moveTo(self, p): self.cur = [self._pt(p)]
    def _lineTo(self, p): self.cur.append(self._pt(p))
    def _curveToOne(self, p1, p2, p3):
        p0 = self._getCurrentPoint(); P = [self._pt(q) for q in (p0, p1, p2, p3)]
        n = max(4, int(sum(math.dist(P[i], P[i + 1]) for i in range(3)) / self.step))
        for i in range(1, n + 1):
            t = i / n; u = 1 - t
            self.cur.append(tuple(u**3 * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t**3 * P[3][k] for k in (0, 1)))
    def _qCurveToOne(self, p1, p2):
        p0 = self._getCurrentPoint(); P = [self._pt(q) for q in (p0, p1, p2)]
        n = max(4, int((math.dist(P[0], P[1]) + math.dist(P[1], P[2])) / self.step))
        for i in range(1, n + 1):
            t = i / n; u = 1 - t
            self.cur.append(tuple(u * u * P[0][k] + 2 * u * t * P[1][k] + t * t * P[2][k] for k in (0, 1)))
    def _closePath(self):
        if self.cur and len(self.cur) > 2: self.contours.append(self.cur)
        self.cur = None
    _endPath = _closePath


def text_poly(text, x=0.0, y=0.0, anchor='start', step=0.12, **kw):
    """Текст как shapely-геометрия (правило nonzero: внешние контуры минус внутренние)."""
    glyphs, w = layout(text, **kw)
    dx = {'start': 0, 'middle': -w / 2, 'end': -w}[anchor]
    polys = []
    for gs, name, gx, gy, s in glyphs:
        pen = _FlatPen(gs, (s, 0, 0, -s, x + dx + gx, y + gy), step)
        gs[name].draw(pen)
        outer, holes = [], []
        areas = [sum(c[i][0] * c[i - 1][1] - c[i - 1][0] * c[i][1] for i in range(len(c))) for c in pen.contours]
        # направление внешних контуров берём по самому большому контуру глифа: в TrueType-шрифтах
        # внешние идут по часовой, в шрифтах из CFF — наоборот
        ref = max(areas, key=abs) if areas else -1
        for c, area2 in zip(pen.contours, areas):
            p = Polygon(c).buffer(0)
            (outer if (area2 < 0) == (ref < 0) else holes).append(p)
        g = unary_union(outer).difference(unary_union(holes)) if holes else unary_union(outer)
        polys.append(g)
    return unary_union(polys), w


def geom_d(g, nd=3):
    """shapely (Multi)Polygon → SVG d (evenodd)."""
    fmt = lambda v: ('%.*f' % (nd, v)).rstrip('0').rstrip('.')
    polys = [g] if g.geom_type == 'Polygon' else list(getattr(g, 'geoms', []))
    out = []
    for p in polys:
        if p.is_empty or p.geom_type != 'Polygon': continue
        for ring in [p.exterior] + list(p.interiors):
            cs = list(ring.coords)[:-1]
            out.append('M' + ' '.join('%s,%s' % (fmt(a), fmt(b)) for a, b in cs) + 'Z')
    return ''.join(out)


# ---------- логотип ----------
@functools.lru_cache(maxsize=None)
def _logo_paths():
    s = open(LOGO_SVG, encoding='utf-8').read()
    paths = re.findall(r'<path\b[^>]*/>', s)
    return [re.sub(r'\s+id="[^"]*"', '', p) for p in paths]

LOGO_BOX = (200.0, 250.0, 5101.0, 4801.0)  # viewBox логотипа: x, y, ширина, высота (= внешний край рамки)
LOGO_RATIO = LOGO_BOX[3] / LOGO_BOX[2]


def logo_g(x, y, width, color):
    """Логотип как есть (пути исходного SVG), только перекраска. x, y — левый верхний угол, ширина в мм."""
    k = width / LOGO_BOX[2]
    body = '\n'.join(p.replace('rgb(16,42,131)', color) for p in _logo_paths())
    return ('<g fill-rule="evenodd" stroke-linejoin="round" transform="translate(%.3f %.3f) scale(%.6f) translate(%.1f %.1f)">\n%s\n</g>'
            % (x, y, k, -LOGO_BOX[0], -LOGO_BOX[1], body))



# ---------- логотип в кривых (для печати) ----------
# Обводки исходного SVG (рамка 200, волны 71 ед.) переводятся в заливки; буквы берутся как есть.
# «textile» — версия для печати на ткани: те же три волны, толщина 62 вместо 71 ед. (0,85 мм при 70 мм),
# крайние волны отодвинуты от средней на 48 ед. Так просвет между волнами при ширине знака 70 мм не меньше 1,0 мм
# и на крутых участках (в оригинале 0,3–0,54 мм — при шелкографии такие просветы зарастают). Буквы и рамка
# без изменений: в S и E слова SERVICE просвет 0,83 мм при 70 мм, это рисунок знака, его не трогаем.
LOGO_VARIANTS = {'original': (71.0, 0.0), 'textile': (62.0, 48.0)}


@functools.lru_cache(maxsize=None)
def logo_geom(variant='textile', step=1.0):
    """Логотип как shapely-геометрия в единицах исходного viewBox (только заливки)."""
    from fontTools.svgLib.path import parse_path
    from shapely.geometry import LineString
    sw, dl = LOGO_VARIANTS[variant]
    fills, waves = [], []
    for p in _logo_paths():
        d = re.search(r'\sd="([^"]+)"', p).group(1)
        pen = _FlatPen(None, (1, 0, 0, 1, 0, 0), step)
        parse_path(d, pen)
        if 'stroke="none"' in p:                       # буквы: заливка evenodd
            g = Polygon()
            for c in pen.contours:
                g = g.symmetric_difference(Polygon(c).buffer(0))
            fills.append(g)
        elif 'stroke-width="200"' in p:                # рамка: обводка 200 с острыми углами
            ring = Polygon(pen.contours[0])
            fills.append(ring.buffer(100, join_style=2, mitre_limit=10).difference(ring.buffer(-100, join_style=2, mitre_limit=10)))
        else:                                          # волны: обводка с плоскими концами, скруглённые стыки
            waves.append(pen.contours[0])
    ymid = sorted(c[0][1] for c in waves)[1]
    for c in waves:
        dy = 0.0 if c[0][1] == ymid else (dl if c[0][1] > ymid else -dl)
        line = LineString([(x, y + dy) for x, y in c])
        fills.append(line.buffer(sw / 2, cap_style=2, join_style=1, quad_segs=16))
    return unary_union(fills).simplify(0.25)


def logo_d(x, y, width, variant='textile'):
    """SVG d логотипа в мм (заливка evenodd), левый верхний угол x, y."""
    from shapely import affinity
    k = width / LOGO_BOX[2]
    g = affinity.affine_transform(logo_geom(variant), (k, 0, 0, k, x - LOGO_BOX[0] * k, y - LOGO_BOX[1] * k))
    return geom_d(g, nd=4)


# ---------- волна из логотипа ----------
# средняя из трёх волн логотипа: цепочка кубических кривых
WAVE_D = ('M 856.0,3474.0 C 1079.0,3385.0 1246.2,3386.1 1360.5,3473.5 C 1495.1,3576.4 1659.5,3579.4 1846.0,3479.5 '
          'C 2027.5,3382.3 2186.6,3396.8 2350.5,3489.5 C 2512.9,3581.4 2704.2,3577.9 2886.5,3490.5 '
          'C 3067.7,3403.6 3246.5,3410.1 3454.5,3497.0 C 3633.1,3571.6 3825.4,3569.2 4004.0,3493.0 '
          'C 4217.1,3402.1 4413.0,3383.0 4612.0,3476.0')
WAVE_STROKE = 71.0   # толщина волны в логотипе
WAVE_PITCH = 113.5   # шаг между волнами в логотипе


def wave_segments():
    nums = [float(v) for v in re.findall(r'-?\d+\.?\d*', WAVE_D)]
    pts = list(zip(nums[0::2], nums[1::2]))
    p0 = pts[0]; segs = []
    for i in range(1, len(pts), 3):
        segs.append((p0, pts[i], pts[i + 1], pts[i + 2])); p0 = pts[i + 2]
    return segs


def wave_d(x0, x1, y_mid, amp_scale=1.0, n_rep=1):
    """Волна логотипа, растянутая на [x0, x1]; y_mid — средняя линия; amp_scale — масштаб амплитуды
    относительно пропорционального; n_rep — сколько раз повторить мотив по ширине."""
    segs = wave_segments()
    sx0, sx1 = segs[0][0][0], segs[-1][3][0]
    ymid0 = (segs[0][0][1] + segs[-1][3][1]) / 2
    span = (x1 - x0) / n_rep
    k = span / (sx1 - sx0)
    out = []
    for r in range(n_rep):
        for j, (a, b, c, d) in enumerate(segs):
            P = [(x0 + r * span + (p[0] - sx0) * k, y_mid + (p[1] - ymid0) * k * amp_scale) for p in (a, b, c, d)]
            if r == 0 and j == 0: out.append('M%.3f,%.3f' % P[0])
            out.append('C%.3f,%.3f %.3f,%.3f %.3f,%.3f' % (P[1] + P[2] + P[3]))
    return ' '.join(out), k


def wave_points(x0, x1, y_mid, amp_scale=1.0, n_rep=1, n=60):
    """Та же волна точками (для shapely)."""
    segs = wave_segments()
    sx0, sx1 = segs[0][0][0], segs[-1][3][0]
    ymid0 = (segs[0][0][1] + segs[-1][3][1]) / 2
    span = (x1 - x0) / n_rep; k = span / (sx1 - sx0)
    pts = []
    for r in range(n_rep):
        for (a, b, c, d) in segs:
            for i in range(n):
                t = i / n; u = 1 - t
                X = u**3 * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t**3 * d[0]
                Y = u**3 * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t**3 * d[1]
                pts.append((x0 + r * span + (X - sx0) * k, y_mid + (Y - ymid0) * k * amp_scale))
    d = segs[-1][3]
    pts.append((x0 + n_rep * span, y_mid + (d[1] - ymid0) * k * amp_scale))
    return pts


def svg_doc(w, h, body, title, inks):
    """Документ принта: натуральный размер в мм, слои сгруппированы по краскам."""
    ink_list = ', '.join('%s %s' % (n, c) for n, c in inks)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<svg xmlns="http://www.w3.org/2000/svg" width="{w}mm" height="{h}mm" viewBox="0 0 {w} {h}">\n'
            '<title>{t}</title>\n<desc>Размер 1:1: {w}×{h} мм. Краски: {inks}. Текст в кривых.</desc>\n{b}\n</svg>\n'
            ).format(w=fmtn(w), h=fmtn(h), t=title, inks=ink_list, b=body)


def fmtn(v):
    return ('%.2f' % v).rstrip('0').rstrip('.')
