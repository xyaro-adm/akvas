"""Общие детали шапок вектора C: формат, логотип, текст в кривых, сборка SVG.

Файл шапки 301×214 мм (рез 297×210 + вылеты по 2 мм), координаты в мм.
Безопасно: 4 мм от краёв файла; низ 10 мм над резом уходит под пружину (y > 202);
люверс Ø6 мм в точке (150.5, 12).
"""
import json, os, subprocess, hashlib, re

SRC = os.path.dirname(os.path.abspath(__file__))
W, H, B = 301, 214, 2
EYE = (150.5, 12.0, 3.0)
SAFE_BOTTOM = 202.0

PHONE = '+7 905 017-00-01'
SITE = 'aquaservice.pro'
YEAR = '2027'

F = {
    'inter_med': 'fonts/inter-tight-500.woff',
    'inter_semi': 'fonts/inter-tight-600.woff',
    'it800': 'fonts/inter-tight-800.woff',
    'inter900': 'fonts/inter-900.woff',
    'mono300': 'fonts/plex-mono-300.woff',
    'abril': 'fonts/abril-fatface.woff',
    'iserif_it': 'fonts/instrument-serif-italic.woff',
    'mono400': 'fonts/plex-mono-400.woff',
}

_cache_dir = os.path.join(SRC, '.cache')
os.makedirs(_cache_dir, exist_ok=True)


def glyphs(font, text, cap, track=0.0):
    """Контуры текста (через tools/glyphs.js), кэшируются. cap — высота цифры «0» в мм."""
    key = hashlib.md5(f'{font}|{text}|{cap}|{track}'.encode()).hexdigest()[:16]
    fn = os.path.join(_cache_dir, key + '.json')
    if not os.path.exists(fn):
        out = subprocess.check_output(['node', os.path.join(SRC, 'tools/glyphs.js'), os.path.join(SRC, F.get(font, font)), text, str(cap), str(track)])
        open(fn, 'wb').write(out)
    return json.load(open(fn))


def text(font, s, cap, x, y, fill, anchor='start', track=0.0, extra=''):
    """Строка в кривых. (x, y) — базовая линия; anchor start|middle|end. Возвращает (svg, ширина)."""
    g = glyphs(font, s, cap, track)
    # реальная ширина по чернилам: от левого края первого знака до правого края последнего
    xs = [gl['bbox']['x1'] for gl in g['glyphs'] if gl['bbox']['x2'] > gl['bbox']['x1']]
    xe = [gl['bbox']['x2'] for gl in g['glyphs'] if gl['bbox']['x2'] > gl['bbox']['x1']]
    x0, x1 = min(xs), max(xe)
    w = x1 - x0
    dx = {'start': x - x0, 'middle': x - x0 - w / 2, 'end': x - x1}[anchor]
    d = ' '.join(gl['d'] for gl in g['glyphs'])
    return f'<path fill="{fill}" transform="translate({dx:.3f} {y:.3f})" d="{d}" {extra}/>', w


LOGO = json.load(open(os.path.join(SRC, 'assets/logo.json')))


def logo(x, y, h, color):
    """Логотип по левому верхнему углу (x, y), высота h мм. Цвет любой: контуры на currentColor."""
    s = h / LOGO['h']
    return (f'<g color="{color}" transform="translate({x:.3f} {y:.3f}) scale({s:.6f}) '
            f'translate({-LOGO["x"]} {-LOGO["y"]})">{LOGO["body"]}</g>')


def logo_w(h):
    return h * LOGO['w'] / LOGO['h']


def doc(body, bg=None, defs=''):
    bgr = f'<rect x="0" y="0" width="{W}" height="{H}" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
            f'width="{W}mm" height="{H}mm" viewBox="0 0 {W} {H}"><defs>{defs}</defs>{bgr}{body}</svg>')


def poly_d(geom, prec=3):
    """shapely (Multi)Polygon → d с правилом evenodd."""
    from shapely.geometry import Polygon, MultiPolygon, GeometryCollection
    out = []
    def ring(c):
        pts = list(c.coords)
        if len(pts) < 3:
            return ''
        return 'M' + ' L'.join(f'{x:.{prec}f} {y:.{prec}f}' for x, y in pts[:-1]) + 'Z'
    def one(p):
        out.append(ring(p.exterior))
        for i in p.interiors:
            out.append(ring(i))
    if geom.is_empty:
        return ''
    if isinstance(geom, Polygon):
        one(geom)
    elif isinstance(geom, (MultiPolygon, GeometryCollection)):
        for g in geom.geoms:
            if isinstance(g, Polygon):
                one(g)
            elif isinstance(g, MultiPolygon):
                for p in g.geoms:
                    one(p)
    return ''.join(out)


def glyph_polys(font, s, cap, track=0.0, x=0.0, y=0.0, anchor='start'):
    """Текст как shapely-геометрия (одна MultiPolygon), с позиционированием как у text()."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    from shapely import affinity
    g = glyphs(font, s, cap, track)
    polys = []
    for gl in g['glyphs']:
        rings = [Polygon(r).buffer(0) for r in gl['rings']]
        # внешние и внутренние контуры: evenodd через симметрическую разность
        acc = None
        for r in rings:
            acc = r if acc is None else acc.symmetric_difference(r)
        if acc is not None:
            polys.append(acc)
    geom = unary_union(polys)
    x0, _, x1, _ = geom.bounds
    w = x1 - x0
    dx = {'start': x - x0, 'middle': x - x0 - w / 2, 'end': x - x1}[anchor]
    return affinity.translate(geom, dx, y), w


def gen_svg_inner(path):
    """Содержимое сгенерированного SVG без обёртки и метаданных + его viewBox."""
    s = open(os.path.join(SRC, path), encoding='utf-8').read()
    s = re.sub(r'<metadata>.*?</metadata>', '', s, flags=re.S)
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', s).group(1).split()]
    inner = re.sub(r'^.*?<svg[^>]*>', '', s, count=1, flags=re.S)
    inner = re.sub(r'</svg>\s*$', '', inner)
    return inner, vb


def save(name, svg):
    p = os.path.join(SRC, 'svg', name)
    open(p, 'w', encoding='utf-8').write(svg)
    return p


def _hex(c):
    c = c.lstrip('#')
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def recolor(svg, palette, overrides=None):
    """Каждую заливку rgb(...)/#hex заменяем ближайшим цветом палитры (печать в несколько красок).
    overrides: {(r,g,b): '#hex'} — точные замены до подбора ближайшего."""
    pal = [(_hex(p), p) for p in palette]
    ov = {k: v for k, v in (overrides or {}).items()}
    def near(rgb):
        if rgb in ov:
            return ov[rgb]
        return min(pal, key=lambda p: sum((a - b) ** 2 for a, b in zip(p[0], rgb)))[1]
    def rep_rgb(m):
        return f'{m.group(1)}="{near(tuple(int(v) for v in m.group(2).split(",")))}"'
    svg = re.sub(r'(fill|stroke)="rgb\(([0-9, ]+)\)"', rep_rgb, svg)
    svg = re.sub(r'(fill|stroke)="(#[0-9a-fA-F]{6})"', lambda m: f'{m.group(1)}="{near(_hex(m.group(2)))}"', svg)
    return svg


def drop_elements(inner, idx):
    """Убрать из SVG фигуры с указанными порядковыми номерами (битые куски генерации)."""
    k = [-1]
    def rep(m):
        k[0] += 1
        return '' if k[0] in idx else m.group(0)
    return re.sub(r'<(?:path|rect|circle|ellipse|polygon)\b[^>]*/>', rep, inner)


def place(path, x, y, w, h, palette=None, overrides=None, fit='cover', ax=0.5, ay=0.5, clip=True, cid='gc', drop=None, extra_ov=None):
    """Вставка сгенерированного SVG в прямоугольник (x, y, w, h): cover/contain, точка привязки ax/ay."""
    inner, vb = gen_svg_inner(path)
    if drop:
        inner = drop_elements(inner, set(drop))
    if extra_ov:
        for a, b in extra_ov.items():
            inner = inner.replace(a, b)
    if palette:
        inner = recolor(inner, palette, overrides)
    vx, vy, vw, vh = vb
    s = max(w / vw, h / vh) if fit == 'cover' else min(w / vw, h / vh)
    ox = x + (w - vw * s) * ax - vx * s
    oy = y + (h - vh * s) * ay - vy * s
    g = f'<g transform="translate({ox:.3f} {oy:.3f}) scale({s:.6f})">{inner}</g>'
    if clip:
        g = f'<clipPath id="{cid}"><rect x="{x}" y="{y}" width="{w}" height="{h}"/></clipPath><g clip-path="url(#{cid})">{g}</g>'
    return g
