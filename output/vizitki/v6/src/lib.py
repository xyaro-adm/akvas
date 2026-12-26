"""Визитки v6: общий движок вёрстки и печати (копия v5/src/lib.py: вылет 2 мм, растр 32 px/мм = 812,8 dpi).

Всё в миллиметрах, начало координат — левый верхний угол реза, ось y вниз. Страница PDF = рез + вылеты 3 мм.

* Текст: Inter Tight (файлы сайта), шейпинг HarfBuzz (кернинг), контуры глифов прямо в PDF — текст сразу в кривых.
  Линии шрифта считаются по метрикам: верх прописных = базовая − 1490/2048 кегля, верх строчных = базовая − 1118/2048.
* Вектор (текст, знак, QR, линии, точки) — плашки CMYK, заданные явно; ничего не идёт через профиль.
* Растр (фон, свечение, рендер блока, тени, волны) — CMYK 8 бит, 13 px/мм (330,2 dpi), Flate, без прозрачности.
* Цветопроба и все проверки — по самому печатному PDF: Ghostscript → CMYK-растр → ISO Coated v2 300 % → sRGB.
"""
import json
import math
import os
import re
import subprocess
import zlib

import numpy as np
import pikepdf
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from PIL import Image, ImageCms

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
ICC = os.path.join(REPO, 'output', 'kalendar-2027', 'otec', 'src', 'tools', 'ISOcoated_v2_300_eci.icc')
FONTS = os.path.join(REPO, 'site', 'src', 'assets', 'fonts')
LOGO_SVG = os.path.join(REPO, 'site', 'src', 'assets', 'img', 'logo-white.svg')   # белая версия знака сайта; геометрия совпадает с context/media/logo-aquaservice.svg (сверено растром)

W, H, B = 90.0, 50.0, 2.0          # рез и вылет, мм (v6: вылет 2 мм)
PT = 72 / 25.4                     # pt в мм
PPM = 32                           # растр: px на мм (v6: 812,8 dpi; рендер блока не мельче)
NX, NY = round((W + 2 * B) * PPM), round((H + 2 * B) * PPM)
SAFE = 5.0

UPEM = 2048
CAP, XH, ASC, DESC = 1490 / UPEM, 1118 / UPEM, 1984 / UPEM, -494 / UPEM

# ---------------------------------------------------------------- палитра (CMYK, %)
PAL = {
    'white': (0, 0, 0, 0),
    'navy': (100, 90, 0, 10),          # фирменный синий, решение 25.12
    'ink': (0, 0, 0, 100),             # мелкий тёмный текст на бумаге: только K
    'ink60': (0, 0, 0, 65),            # подписи на бумаге
    'line': (0, 0, 0, 35),             # строки под ручку
    'hair': (0, 0, 0, 20),             # волосяные разделители на бумаге
    'signal': (0, 75, 95, 0),          # оранжевый сигнал (точки и выноски, как на стенде)
    'ok': (85, 0, 70, 0),              # зелёная точка «на связи»
    'sky': (35, 15, 0, 0),             # светло-голубой текст на синем (подписи, как --on-deep-2 сайта)
    'wave': (72, 50, 0, 36),           # волны на синем (как на обложке буклета Б2)
    'sky_r': (35, 15, 0, 6),           # голубые волны в растре на синем: K не ниже 5 %, чтобы на краях не было K 1–4 %
}


def mm2pt_x(x):
    return (x + B) * PT


def mm2pt_y(y):
    return (H + B - y) * PT


# ---------------------------------------------------------------- шрифт
class Font:
    """Inter Tight из четырёх файлов сайта; выбор файла по unicode-range, как в CSS (последний подходящий)."""

    FILES = [
        ('latin-ext', 'inter-tight-latin-ext-wght-normal.woff2'),
        ('latin', 'inter-tight-latin-wght-normal.woff2'),
        ('cyr', 'inter-tight-cyrillic-wght-normal.woff2'),
        ('l', 'inter-tight-l-wght-normal.woff2'),
    ]

    def __init__(self):
        self.face, self.cmap, self.font = {}, {}, {}
        for key, fn in self.FILES:
            t = TTFont(os.path.join(FONTS, fn))
            t.flavor = None
            import io
            buf = io.BytesIO()
            t.save(buf)
            data = buf.getvalue()
            self.face[key] = hb.Face(data)
            self.cmap[key] = set(t.getBestCmap())
        self._glyph = {}

    @staticmethod
    def _in_range(key, cp):
        if key == 'l':
            return cp == 0x6C
        if key == 'cyr':
            return cp == 0x301 or 0x400 <= cp <= 0x45F or 0x490 <= cp <= 0x491 or 0x4B0 <= cp <= 0x4B1 or cp == 0x2116
        if key == 'latin':
            return cp <= 0xFF or cp in (0x131, 0x152, 0x153, 0x2BB, 0x2BC, 0x2C6, 0x2DA, 0x2DC, 0x304, 0x308, 0x329,
                                         0x20AC, 0x2122, 0x2191, 0x2193, 0x2212, 0x2215, 0xFEFF, 0xFFFD) or 0x2000 <= cp <= 0x206F
        return 0x100 <= cp <= 0x2BA or 0x1E00 <= cp <= 0x1EFF

    def pick(self, ch):
        cp = ord(ch)
        for key in ('l', 'cyr', 'latin', 'latin-ext'):
            if self._in_range(key, cp) and cp in self.cmap[key]:
                return key
        raise ValueError(f'нет глифа {ch!r}')

    def hbfont(self, key, wght):
        k = (key, wght)
        if k not in self.font:
            f = hb.Font(self.face[key])
            f.set_variations({'wght': wght})
            self.font[k] = f
        return self.font[k]

    def outline(self, key, wght, gid):
        """Контуры глифа в единицах шрифта (y вверх): список контуров, каждый — список сегментов."""
        k = (key, wght, gid)
        if k in self._glyph:
            return self._glyph[k]

        class Pen:
            def __init__(s):
                s.c, s.cur, s.p = [], None, None

            def moveTo(s, p):
                s.cur = [('M', p)]
                s.c.append(s.cur)
                s.p = p

            def lineTo(s, p):
                s.cur.append(('L', p))
                s.p = p

            def curveTo(s, a, b, p):
                s.cur.append(('C', a, b, p))
                s.p = p

            def qCurveTo(s, *pts):
                # квадратичные сегменты TrueType (возможны неявные точки) → кубические
                pts = list(pts)
                start = s.p
                if len(pts) == 1:
                    s.lineTo(pts[0])
                    return
                ctrl = pts[:-1]
                end = pts[-1]
                segs = []
                for i, c in enumerate(ctrl):
                    if i < len(ctrl) - 1:
                        e = ((c[0] + ctrl[i + 1][0]) / 2, (c[1] + ctrl[i + 1][1]) / 2)
                    else:
                        e = end
                    segs.append((c, e))
                for c, e in segs:
                    a = (start[0] + 2 / 3 * (c[0] - start[0]), start[1] + 2 / 3 * (c[1] - start[1]))
                    b = (e[0] + 2 / 3 * (c[0] - e[0]), e[1] + 2 / 3 * (c[1] - e[1]))
                    s.cur.append(('C', a, b, e))
                    start = e
                s.p = end

            def closePath(s):
                s.cur.append(('Z',))

            def endPath(s):
                pass

        pen = Pen()
        self.hbfont(key, wght).draw_glyph_with_pen(gid, pen)
        self._glyph[k] = pen.c
        return pen.c

    def shape(self, text, wght, track=0.0):
        """Глифы строки: [(key, gid, x, y)] в единицах шрифта и полная ширина (с трекингом после каждого знака)."""
        runs, cur = [], None
        for ch in text:
            k = self.pick(ch)
            if cur and cur[0] == k:
                cur[1] += ch
            else:
                cur = [k, ch]
                runs.append(cur)
        out, x = [], 0.0
        for k, s in runs:
            buf = hb.Buffer()
            buf.add_str(s)
            buf.guess_segment_properties()
            f = self.hbfont(k, wght)
            hb.shape(f, buf, {'kern': True, 'liga': True, 'calt': True})
            for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
                out.append((k, info.codepoint, x + pos.x_offset, pos.y_offset))
                x += pos.x_advance + track * UPEM
        return out, x


FONT = None


def font():
    global FONT
    if FONT is None:
        FONT = Font()
    return FONT


# ---------------------------------------------------------------- геометрия
def bez_bounds(p0, a, b, p1):
    """Точная рамка кубической кривой."""
    xs, ys = [p0[0], p1[0]], [p0[1], p1[1]]
    for i, arr in ((0, xs), (1, ys)):
        A = -p0[i] + 3 * a[i] - 3 * b[i] + p1[i]
        Bq = 2 * (p0[i] - 2 * a[i] + b[i])
        C = -p0[i] + a[i]
        roots = []
        if abs(A) < 1e-12:
            if abs(Bq) > 1e-12:
                roots = [-C / Bq]
        else:
            d = Bq * Bq - 4 * A * C
            if d >= 0:
                sd = math.sqrt(d)
                roots = [(-Bq + sd) / (2 * A), (-Bq - sd) / (2 * A)]
        for t in roots:
            if 0 < t < 1:
                mt = 1 - t
                arr.append(mt ** 3 * p0[i] + 3 * mt * mt * t * a[i] + 3 * mt * t * t * b[i] + t ** 3 * p1[i])
    return min(xs), min(ys), max(xs), max(ys)


def contours_bbox(contours):
    x0 = y0 = 1e9
    x1 = y1 = -1e9
    for c in contours:
        p = None
        for s in c:
            if s[0] == 'M' or s[0] == 'L':
                q = s[1]
                x0, y0, x1, y1 = min(x0, q[0]), min(y0, q[1]), max(x1, q[0]), max(y1, q[1])
                p = q
            elif s[0] == 'C':
                bx = bez_bounds(p, s[1], s[2], s[3])
                x0, y0, x1, y1 = min(x0, bx[0]), min(y0, bx[1]), max(x1, bx[2]), max(y1, bx[3])
                p = s[3]
    return [x0, y0, x1, y1]


def contours_pdf(contours):
    """Контуры в мм (y вниз) → операторы пути PDF."""
    o = []
    for c in contours:
        for s in c:
            if s[0] == 'M':
                o.append(f'{mm2pt_x(s[1][0]):.3f} {mm2pt_y(s[1][1]):.3f} m')
            elif s[0] == 'L':
                o.append(f'{mm2pt_x(s[1][0]):.3f} {mm2pt_y(s[1][1]):.3f} l')
            elif s[0] == 'C':
                o.append(' '.join(f'{mm2pt_x(q[0]):.3f} {mm2pt_y(q[1]):.3f}' for q in s[1:]) + ' c')
            elif s[0] == 'Z':
                o.append('h')
    return '\n'.join(o)


# ---------------------------------------------------------------- элементы вектора
class Text:
    """Одна строка текста. Положение: x — левый край по начальной точке (или по краске, если ink_left),
    y — базовая линия. Для выравнивания по краю используется ink-рамка."""

    def __init__(self, s, pt, wght=500, track=0.0, col='white', x=0.0, base=0.0, name=None, anchor='left'):
        self.s, self.pt, self.wght, self.track, self.col = s, pt, wght, track, col
        self.name = name or s
        f = font()
        self.glyphs, self.adv_u = f.shape(s, wght, track)
        self.k = pt / PT / UPEM            # мм на единицу шрифта
        self.adv = self.adv_u * self.k - track * pt / PT   # ширина без трекинга после последнего знака
        self.base = base
        self._raw = None
        raw_bbox = contours_bbox(self._contours(0, 0)) if s.strip() else [0, 0, 0, 0]
        self.ink_dx0, self.ink_dx1 = raw_bbox[0], raw_bbox[2]     # краска относительно начальной точки
        if anchor == 'left':
            self.x = x
        elif anchor == 'ink-left':
            self.x = x - self.ink_dx0
        elif anchor == 'ink-right':
            self.x = x - self.ink_dx1
        elif anchor == 'right':
            self.x = x - self.adv
        elif anchor == 'center':
            self.x = x - (self.ink_dx0 + self.ink_dx1) / 2

    def _contours(self, x, base):
        f = font()
        out = []
        for key, gid, gx, gy in self.glyphs:
            for c in f.outline(key, self.wght, gid):
                cc = []
                for s in c:
                    if s[0] == 'Z':
                        cc.append(s)
                        continue
                    pts = [(x + (gx + p[0]) * self.k, base - (gy + p[1]) * self.k) for p in s[1:]]
                    cc.append((s[0], *pts))
                out.append(cc)
        return out

    def contours(self):
        return self._contours(self.x, self.base)

    @property
    def cap(self):
        return self.base - CAP * self.pt / PT

    @property
    def xh(self):
        return self.base - XH * self.pt / PT

    def bbox(self):
        return contours_bbox(self.contours())

    def pdf(self):
        return f'q {cmyk_op(self.col)}\n{contours_pdf(self.contours())}\nf Q'

    def info(self):
        b = self.bbox()
        return {'text': self.s, 'pt': self.pt, 'wght': self.wght, 'track_em': self.track, 'col': self.col,
                'x': round(self.x, 3), 'base': round(self.base, 3), 'cap_top': round(self.cap, 3),
                'x_top': round(self.xh, 3), 'ink': [round(v, 3) for v in b]}


def cmyk_op(name, stroke=False):
    c = PAL[name]
    return ' '.join(f'{v / 100:.4f}' for v in c) + (' K' if stroke else ' k')


class Path:
    """Произвольный путь: контуры в мм; заливка (fill) или обводка (stroke, ширина sw мм)."""

    def __init__(self, contours, col, fill=True, sw=0.0, evenodd=False, cap=0, join=0, name='path'):
        self.c, self.col, self.fill, self.sw, self.evenodd, self.capst, self.join, self.name = contours, col, fill, sw, evenodd, cap, join, name

    def bbox(self):
        b = contours_bbox(self.c)
        if not self.fill:
            h = self.sw / 2
            b = [b[0] - h, b[1] - h, b[2] + h, b[3] + h]
        return b

    def pdf(self):
        if self.fill:
            return f'q {cmyk_op(self.col)}\n{contours_pdf(self.c)}\n{"f*" if self.evenodd else "f"} Q'
        return (f'q {cmyk_op(self.col, True)} {self.sw * PT:.4f} w {self.capst} J {self.join} j 10 M\n'
                f'{contours_pdf(self.c)}\nS Q')

    def info(self):
        return {'name': self.name, 'col': self.col, 'stroke_mm': self.sw if not self.fill else None,
                'ink': [round(v, 3) for v in self.bbox()]}


def rect(x0, y0, x1, y1):
    return [[('M', (x0, y0)), ('L', (x1, y0)), ('L', (x1, y1)), ('L', (x0, y1)), ('Z',)]]


def circle(cx, cy, r):
    k = 0.5522847498 * r
    return [[('M', (cx + r, cy)), ('C', (cx + r, cy + k), (cx + k, cy + r), (cx, cy + r)),
             ('C', (cx - k, cy + r), (cx - r, cy + k), (cx - r, cy)),
             ('C', (cx - r, cy - k), (cx - k, cy - r), (cx, cy - r)),
             ('C', (cx + k, cy - r), (cx + r, cy - k), (cx + r, cy)), ('Z',)]]


def polyline(pts):
    return [[('M', pts[0])] + [('L', p) for p in pts[1:]]]


# ---------------------------------------------------------------- знак
def _svg_path(d):
    toks = re.findall(r'[MLCZmlcz]|-?\d+(?:\.\d+)?', d)
    out, cur, cmd, i, nums = [], None, None, 0, []
    while i < len(toks):
        t = toks[i]
        if t in 'MLCZ':
            cmd = t
            i += 1
            if t == 'Z':
                cur.append(('Z',))
            continue
        n = {'M': 2, 'L': 2, 'C': 6}[cmd]
        v = [float(x) for x in toks[i:i + n]]
        i += n
        if cmd == 'M':
            cur = [('M', (v[0], v[1]))]
            out.append(cur)
            cmd = 'L'
        elif cmd == 'L':
            cur.append(('L', (v[0], v[1])))
        else:
            cur.append(('C', (v[0], v[1]), (v[2], v[3]), (v[4], v[5])))
    return out


def logo_parts():
    s = open(LOGO_SVG, encoding='utf8').read()
    parts = []
    for m in re.finditer(r'<path ([^>]*?)/>', s):
        a = m.group(1)
        d = re.search(r' d="([^"]+)"', a)
        if not d:
            continue
        fill = re.search(r'fill="([^"]+)"', a)
        st = re.search(r'stroke="([^"]+)"', a)
        sw = re.search(r'stroke-width="([^"]+)"', a)
        fill = fill and fill.group(1) != 'none'
        st = st and st.group(1) != 'none'
        if not fill and not st:
            continue
        parts.append({'c': _svg_path(d.group(1)), 'fill': bool(fill), 'sw': float(sw.group(1)) if sw else 0})
    return parts


LOGO_VB = (200, 250, 5101, 4801)     # рамка знака вместе с толщиной рамки
LOGO_K = LOGO_VB[2] / LOGO_VB[3]


def logo(x, y, h, col, name='знак'):
    """Знак AQUA SERVICE: левый верхний угол краски (x, y), высота по краске h мм. Пути из SVG сайта, без изменений."""
    k = h / LOGO_VB[3]
    out = []
    for p in logo_parts():
        cc = [[(s[0], *[(x + (q[0] - LOGO_VB[0]) * k, y + (q[1] - LOGO_VB[1]) * k) for q in s[1:]]) if s[0] != 'Z' else s
               for s in c] for c in p['c']]
        if p['fill']:
            out.append(Path(cc, col, True, evenodd=True, name=name))
        else:
            join = 0 if p['sw'] == 200 else 1
            out.append(Path(cc, col, False, sw=p['sw'] * k, join=join, cap=0, name=name + (' рамка' if p['sw'] == 200 else ' волна')))
    return out


def logo_waves_raw():
    """Три волны знака в единицах SVG (для фирменной графики «Волна»)."""
    return [p['c'][0] for p in logo_parts() if not p['fill'] and p['sw'] == 71]


# ---------------------------------------------------------------- QR
def qr(x, y, size, col='navy', url='https://aquaservice.pro'):
    import segno
    q = segno.make(url, error='m', micro=False, boost_error=False)
    m = [[bool(c) for c in r] for r in q.matrix]
    n = len(m)
    u = size / n
    c = []
    for j, row in enumerate(m):
        i = 0
        while i < n:
            if row[i]:
                i1 = i
                while i1 < n and row[i1]:
                    i1 += 1
                c += rect(x + i * u, y + j * u, x + i1 * u, y + (j + 1) * u)
                i = i1
            else:
                i += 1
    p = Path(c, col, True, name='QR')
    p.qr = {'version': q.version, 'error': q.error, 'modules': n, 'module_mm': round(u, 4)}
    return p


# ---------------------------------------------------------------- растр
def grid():
    xs = (np.arange(NX) + 0.5) / PPM - B
    ys = (np.arange(NY) + 0.5) / PPM - B
    return np.meshgrid(xs, ys)


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * t * (t * (t * 6 - 15) + 10)


def mix(a, b, t):
    t = np.asarray(t, np.float32)
    if t.ndim == 2:
        t = t[..., None]
    return a * (1 - t) + b * t


def blur(m, sigma_mm):
    import cv2
    s = sigma_mm * PPM
    k = int(s * 4) * 2 + 1
    return cv2.GaussianBlur(m.astype(np.float32), (k, k), s, borderType=cv2.BORDER_REFLECT)


def navy_bg(glow=(84, -10, 62, 42, 0.62), top=(100, 86, 0, 8), bot=(100, 90, 0, 42), glow_c=(80, 48, 0, 6)):
    """Тёмно-синяя панель сайта (--navy): сверху вниз темнее, лазурное свечение из угла. Проценты красок."""
    X, Y = grid()
    t = (Y + B) / (H + 2 * B)
    t = smooth(t) * 0.35 + t * 0.65
    img = mix(np.broadcast_to(np.array(top, np.float32) / 100, (NY, NX, 4)),
              np.broadcast_to(np.array(bot, np.float32) / 100, (NY, NX, 4)), t)
    cx, cy, rx, ry, a = glow
    d = np.hypot((X - cx) / rx, (Y - cy) / ry)
    g = np.exp(-d * d * 2.2) * a
    img = mix(img, np.broadcast_to(np.array(glow_c, np.float32) / 100, img.shape), g)
    return img.astype(np.float32)


INTENTS = {'perceptual': ImageCms.Intent.PERCEPTUAL, 'relative': ImageCms.Intent.RELATIVE_COLORIMETRIC}
RENDER_INTENT = 'relative'     # v5.1: relative colorimetric + BPC ближе к стенду по светлым плоскостям корпуса (замеры в zamery.json)
# v5.2: тоновая кривая светов рендера по точкам (сырое → печать), до 225 без изменений. В v5.1 было «238 → 245 линейно»:
# все плоскости 243–247 слиплись в одно плато (критик). Теперь 225…243 растянуты на 225…240, выше 243 — блики, к 241.
KNEE_PTS = [(225, 225), (243, 240), (255, 241)]
KNEE, KNEE_TOP = KNEE_PTS[0][0], KNEE_PTS[-1][1]


def rgb2cmyk_transform(intent=None):
    return ImageCms.buildTransform(ImageCms.createProfile('sRGB'), ImageCms.getOpenProfile(ICC), 'RGB', 'CMYK',
                                   renderingIntent=INTENTS[intent or RENDER_INTENT], flags=ImageCms.Flags.BLACKPOINTCOMPENSATION)


def cmyk_lab(cmyk_u8):
    """CMYK uint8 (…, 4) → L*, a*, b* по ISO Coated v2 300 % (относительный колориметрический, белая точка бумаги)."""
    arr = np.ascontiguousarray(cmyk_u8.reshape(-1, 1, 4).astype(np.uint8))
    im = Image.fromarray(arr, 'CMYK')
    t = ImageCms.buildTransform(ImageCms.getOpenProfile(ICC), ImageCms.createProfile('LAB'), 'CMYK', 'LAB',
                                renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)
    lab = np.asarray(ImageCms.applyTransform(im, t)).astype(np.float32).reshape(cmyk_u8.shape[:-1] + (3,))
    L = lab[..., 0] / 255 * 100
    a = lab[..., 1] - 128
    b = lab[..., 2] - 128
    return L, a, b


def cmyk2rgb_transform():
    return ImageCms.buildTransform(ImageCms.getOpenProfile(ICC), ImageCms.createProfile('sRGB'), 'CMYK', 'RGB',
                                   renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)


def knee(rgb):
    """Плечо светов по KNEE_PTS (кусочно-линейно, по каналу); ниже первой точки без изменений, «в бумагу» нет."""
    f = np.asarray(rgb, np.float32)
    xp, fp = zip(*KNEE_PTS)
    hi = f > xp[0]
    f[hi] = np.interp(f[hi], xp, fp)
    return np.clip(np.round(f), 0, 255).astype(np.uint8)


def place_render(png, frame_mm=(-B, -B, W + B, H + B), use_knee=False, intent=None, relief=None):
    """Кадр рендера (окно камеры = вылеты 96 × 56 мм) → альфа и CMYK на сетке подложки.
    Рендер больше сетки в целое число раз: уменьшаем по премультиплицированным каналам (LANCZOS), без увеличения."""
    im = Image.open(png).convert('RGBA')
    arr = np.asarray(im).astype(np.float32) / 255
    pm = arr.copy()
    pm[:, :, :3] *= pm[:, :, 3:4]
    w, h = im.size
    if w < NX or h < NY:
        raise SystemExit(f'рендер {w}×{h} меньше сетки {NX}×{NY}: апскейл запрещён')
    ch = [np.asarray(Image.fromarray(pm[:, :, i]).resize((NX, NY), Image.LANCZOS)) for i in range(4)]
    out = np.clip(np.dstack(ch), 0, 1)
    A = out[:, :, 3]
    A[A <= 0.004] = 0                # пыль от LANCZOS по краю кадра: меньше 1/250 — не рендер
    rgb = np.where(A[..., None] > 1e-4, out[:, :, :3] / np.maximum(A[..., None], 1e-4), 0)
    rgb255 = rgb * 255
    if relief is not None:                 # v5.2: светотень по маскам из привязок модели (ретушь), до кривой светов
        X, Y = grid()
        rgb255 = rgb255 * relief(X, Y)[..., None]
    rgb_u8 = knee(rgb255) if use_knee else np.clip(rgb255 + 0.5, 0, 255).astype(np.uint8)
    rgb8 = Image.fromarray(rgb_u8, 'RGB')
    cm = np.asarray(ImageCms.applyTransform(rgb8, rgb2cmyk_transform(intent))).astype(np.float32) / 255
    info = {'render_px': [w, h], 'render_dpi_at_card': round(w / (W + 2 * B) * 25.4),
            'intent': intent or RENDER_INTENT, 'knee': KNEE_PTS if use_knee else None, 'relief': relief is not None}
    info['_rgb'] = rgb_u8          # для сравнения переводов в CMYK (в замеры не пишется)
    return A.astype(np.float32), cm, info


def dither(img, seed=7):
    rng = np.random.default_rng(seed)
    return img + (rng.random(img.shape, np.float32) - 0.5) / 255


# ---------------------------------------------------------------- PDF
def write_pdf(path, sides, title):
    """sides: [{'raster': CMYK uint8 (NY, NX, 4) или None, 'items': [Text|Path, ...]}] → PDF, стр. на сторону."""
    pdf = pikepdf.new()
    w, h = (W + 2 * B) * PT, (H + 2 * B) * PT
    for i, sd in enumerate(sides):
        ops, res = [], pikepdf.Dictionary()
        if sd.get('raster') is not None:
            r = sd['raster']
            assert r.shape == (NY, NX, 4) and r.dtype == np.uint8
            st = pikepdf.Stream(pdf, zlib.compress(r.tobytes(), 9))
            st.Type, st.Subtype = pikepdf.Name.XObject, pikepdf.Name.Image
            st.Width, st.Height = NX, NY
            st.ColorSpace, st.BitsPerComponent = pikepdf.Name.DeviceCMYK, 8
            st.Filter = pikepdf.Name.FlateDecode
            st.Interpolate = False
            res.XObject = pikepdf.Dictionary(Im0=st)
            ops.append(f'q {w:.4f} 0 0 {h:.4f} 0 0 cm /Im0 Do Q')
        for it in sd['items']:
            ops.append(it.pdf())
        page = pikepdf.Dictionary(
            Type=pikepdf.Name.Page,
            MediaBox=[0, 0, round(w, 4), round(h, 4)],
            BleedBox=[0, 0, round(w, 4), round(h, 4)],
            CropBox=[0, 0, round(w, 4), round(h, 4)],
            TrimBox=[round(B * PT, 4), round(B * PT, 4), round((W + B) * PT, 4), round((H + B) * PT, 4)],
            Resources=res,
            Contents=pdf.make_stream('\n'.join(ops).encode()),
        )
        pdf.pages.append(pikepdf.Page(page))
    pdf.docinfo['/Title'] = title
    pdf.docinfo['/Creator'] = 'Aquaservice vizitki v6 (lib.py)'
    pdf.save(path)


def gs_cmyk(pdf, dpi, page=None, aa=True):
    """Растр страниц PDF в CMYK (Ghostscript tiff32nc) → список массивов uint8 (h, w, 4)."""
    import tempfile
    d = tempfile.mkdtemp()
    out = os.path.join(d, 'p%02d.tif')
    cmd = ['gs', '-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=tiff32nc', f'-r{dpi}', '-dUseBleedBox',
           '-dOverrideICC', f'-sOutputFile={out}']
    if aa:
        cmd += ['-dTextAlphaBits=4', '-dGraphicsAlphaBits=4']
    if page:
        cmd += [f'-dFirstPage={page}', f'-dLastPage={page}']
    subprocess.run(cmd + [pdf], check=True)
    res = []
    for fn in sorted(os.listdir(d)):
        im = Image.open(os.path.join(d, fn))
        res.append(np.asarray(im).copy())
        os.remove(os.path.join(d, fn))
    os.rmdir(d)
    return res


def proof_rgb(cmyk):
    im = Image.fromarray(cmyk, 'CMYK')
    return ImageCms.applyTransform(im, cmyk2rgb_transform())


def proof_hex(c):
    im = Image.new('CMYK', (1, 1), tuple(round(v * 2.55) for v in c))
    return '#%02X%02X%02X' % ImageCms.applyTransform(im, cmyk2rgb_transform()).getpixel((0, 0))


# ---------------------------------------------------------------- волна знака как фирменная графика
def wave_period():
    """Один период волны знака (два первых сегмента нижней волны), нормированный: x 0…1, y — в долях периода,
    середина размаха на 0. Возвращает два кубических сегмента и толщину штриха/шаг волн в долях периода."""
    c = logo_waves_raw()[2]                       # нижняя волна
    s1, s2 = c[1], c[2]
    x0 = c[0][1][0]
    p0 = c[0][1]
    per = s2[3][0] - x0
    ymid = (p0[1] + s2[3][1]) / 2
    n = lambda q: ((q[0] - x0) / per, (q[1] - ymid) / per)
    return [(n(p0), n(s1[1]), n(s1[2]), n(s1[3])), (n(s1[3]), n(s2[1]), n(s2[2]), n(s2[3]))], 71 / per, 113.5 / per


def wave_polyline(x0, x1, y, period, phase=0.0, amp_fn=None, steps=48):
    """Волна знака от x0 до x1 (мм) на уровне y, период period мм; amp_fn(x) — множитель размаха (затухание)."""
    segs, _, _ = wave_period()
    pts = []
    k = math.floor((x0 - phase) / period) - 1
    while True:
        base = phase + k * period
        if base > x1 + period:
            break
        for (p0, a, b, p1) in segs:
            for i in range(steps):
                t = i / steps
                mt = 1 - t
                px = mt ** 3 * p0[0] + 3 * mt * mt * t * a[0] + 3 * mt * t * t * b[0] + t ** 3 * p1[0]
                py = mt ** 3 * p0[1] + 3 * mt * mt * t * a[1] + 3 * mt * t * t * b[1] + t ** 3 * p1[1]
                X = base + px * period
                Y = py * period
                if amp_fn:
                    Y *= amp_fn(X)
                pts.append((X, y + Y))
        k += 1
    return [p for p in pts if x0 - 1 <= p[0] <= x1 + 1]


def raster_strokes(polys, sw_mm, ss=4):
    """Маска штрихов (доля покрытия пикселя) на сетке подложки: полилинии в мм, толщина sw_mm."""
    import cv2
    m = np.zeros((NY * ss, NX * ss), np.uint8)
    sh = 4
    for pl in polys:
        arr = np.array([[(x + B) * PPM * ss * (1 << sh), (y + B) * PPM * ss * (1 << sh)] for x, y in pl], np.int64).astype(np.int32)
        cv2.polylines(m, [arr], False, 255, thickness=max(1, int(round(sw_mm * PPM * ss))), lineType=cv2.LINE_AA, shift=sh)
    return cv2.resize(m.astype(np.float32) / 255, (NX, NY), interpolation=cv2.INTER_AREA)
