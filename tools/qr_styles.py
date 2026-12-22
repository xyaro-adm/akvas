#!/usr/bin/env python3
"""Фирменные QR-коды Аквасервиса для визиток: шесть стилей, только векторные пути.

Запуск:  python3 tools/qr_styles.py            — собрать все варианты
         python3 tools/qr_styles.py --check    — собрать и проверить считывание
Результат: output/qr/variants/qr-0N-*.svg (по умолчанию 25x25 мм, белое поле 4 модуля).

Код один на все стили: https://aquaservice.pro, уровень коррекции H (версия 3, 29x29 модулей;
у уровня Q та же версия, так что запас по ошибкам достаётся бесплатно).
Глаза-искатели и выравнивающий узор рисуются отдельными фигурами, остальные модули — по стилю.
Проверка (--check): растр через cairosvg (совпадает с Chromium), декодеры zxing-cpp и OpenCV
(классический QRCodeDetector, при неудаче — QRCodeDetectorAruco); нужны pip-пакеты
cairosvg, zxing-cpp, opencv-python-headless.
"""
import math
import re
from pathlib import Path

import segno
from segno import consts as C

URL = 'https://aquaservice.pro'
NAVY = '#102A83'      # фирменный тёмно-синий
WATER = '#2F64E0'     # акцентный светлый синий сайта (--water-600)
BORDER = 4            # тихая зона, модулей
SIZE_MM = 25          # размер SVG вместе с тихой зоной

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'output' / 'qr' / 'variants'
LOGO_SVG = ROOT / 'output' / 'logo' / 'aquaservice_logo_blue.svg'

# ---------------------------------------------------------------- матрица

FINDER = {C.TYPE_FINDER_PATTERN_DARK, C.TYPE_FINDER_PATTERN_LIGHT}
ALIGN = {C.TYPE_ALIGNMENT_PATTERN_DARK, C.TYPE_ALIGNMENT_PATTERN_LIGHT}
DATA = {C.TYPE_DATA_DARK, C.TYPE_DATA_LIGHT}


class Code:
    def __init__(self, mask=None):
        self.qr = segno.make_qr(URL, error='h', boost_error=False, mask=mask)
        assert self.qr.version == 3 and self.qr.error == 'H'
        self.types = [list(r) for r in self.qr.matrix_iter(border=0, verbose=True)]
        self.n = len(self.types)
        self.m = [[bool(v) for v in r] for r in self.qr.matrix]
        self.cleared = set()           # клетки под плашкой логотипа
        self.size = self.n + 2 * BORDER
        n = self.n
        self.finders = [(0, 0), (n - 7, 0), (0, n - 7)]
        al = [(x, y) for y in range(n) for x in range(n) if self.types[y][x] in ALIGN]
        self.align = (min(x for x, _ in al), min(y for _, y in al)) if al else None

    def dark(self, x, y):
        if not (0 <= x < self.n and 0 <= y < self.n) or (x, y) in self.cleared:
            return False
        return self.m[y][x]

    def data_cells(self, skip_align=True):
        """Тёмные клетки, которые рисуются стилем (без глаз и, по желанию, без выравнивающего узора)."""
        for y in range(self.n):
            for x in range(self.n):
                if not self.dark(x, y):
                    continue
                t = self.types[y][x]
                if t in FINDER or (skip_align and t in ALIGN):
                    continue
                yield x, y

    # раскладка битов по модулям: какие кодовые слова задевает плашка
    def codeword_positions(self):
        n, pos, x, up = self.n, [], self.n - 1, True
        while x > 0:
            if x == 6:
                x -= 1
            for y in (range(n - 1, -1, -1) if up else range(n)):
                for xx in (x, x - 1):
                    if self.types[y][xx] in DATA:
                        pos.append((xx, y))
            up = not up
            x -= 2
        return pos

    def plate_damage(self, cells):
        """Сколько кодовых слов в каждом из двух блоков (V3-H: 2 x (13+22)) задевает набор клеток.
        worst — задето хоть одним битом, flips — реально меняется хоть один бит (тёмный модуль стёрт)."""
        pos = self.codeword_positions()
        worst, flips = [0, 0], [0, 0]
        for k in range(70):
            bits = pos[8 * k:8 * k + 8]
            hit = [b for b in bits if b in cells]
            if hit:
                worst[k % 2] += 1
                if any(self.m[y][x] for x, y in hit):
                    flips[k % 2] += 1
        return worst, flips


# ---------------------------------------------------------------- геометрия

def f(v):
    s = f'{v:.3f}'.rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def circle(cx, cy, r):
    """Круг по часовой стрелке (для объединения по nonzero)."""
    return (f'M{f(cx - r)} {f(cy)}A{f(r)} {f(r)} 0 1 1 {f(cx + r)} {f(cy)}'
            f'A{f(r)} {f(r)} 0 1 1 {f(cx - r)} {f(cy)}Z')


def rrect(x, y, w, h, radii):
    """Прямоугольник со своим радиусом на каждом углу (tl, tr, br, bl), по часовой."""
    tl, tr, br, bl = radii
    p = [f'M{f(x + tl)} {f(y)}H{f(x + w - tr)}']
    if tr:
        p.append(f'A{f(tr)} {f(tr)} 0 0 1 {f(x + w)} {f(y + tr)}')
    p.append(f'V{f(y + h - br)}')
    if br:
        p.append(f'A{f(br)} {f(br)} 0 0 1 {f(x + w - br)} {f(y + h)}')
    p.append(f'H{f(x + bl)}')
    if bl:
        p.append(f'A{f(bl)} {f(bl)} 0 0 1 {f(x)} {f(y + h - bl)}')
    p.append(f'V{f(y + tl)}')
    if tl:
        p.append(f'A{f(tl)} {f(tl)} 0 0 1 {f(x + tl)} {f(y)}')
    return ''.join(p) + 'Z'


def fillet(px, py, ex, ey, r):
    """Внутреннее скругление в угол (px,py) светлой клетки: квадрат r x r минус четверть круга.
    ex, ey — единичные шаги от угла внутрь клетки по x и по y."""
    a = (px + r * ex, py)
    b = (px, py + r * ey)
    if ex * ey < 0:            # держим обход по часовой
        a, b = b, a
    return (f'M{f(px)} {f(py)}L{f(a[0])} {f(a[1])}'
            f'A{f(r)} {f(r)} 0 0 0 {f(b[0])} {f(b[1])}Z')


def drop(cx, cy, R, L, ang=-45.0):
    """Капля: круг радиуса R с центром (cx,cy) и острым концом на расстоянии L в направлении ang
    (градусы, экранные координаты: -45 = вверх-вправо). Касательные от кончика к кругу."""
    a = math.radians(ang)
    ux, uy = math.cos(a), math.sin(a)
    tx, ty = cx + L * ux, cy + L * uy
    th = math.acos(R / L)
    p1 = (cx + R * math.cos(a - th), cy + R * math.sin(a - th))
    p2 = (cx + R * math.cos(a + th), cy + R * math.sin(a + th))
    # p1 -> кончик -> p2 -> длинная дуга обратно к p1: по часовой
    return (f'M{f(p1[0])} {f(p1[1])}L{f(tx)} {f(ty)}L{f(p2[0])} {f(p2[1])}'
            f'A{f(R)} {f(R)} 0 1 1 {f(p1[0])} {f(p1[1])}Z')


def leaf(x, y, s, r, sharp='tr'):
    """Квадрат s x s с радиусом r на трёх углах и острым углом sharp (лист/капля)."""
    order = ['tl', 'tr', 'br', 'bl']
    return rrect(x, y, s, s, [0 if c == sharp else r for c in order])


# ---------------------------------------------------------------- глаза и выравнивание

def pupil(x, y, size, spec):
    """Зрачок глаза (size=3) или центр выравнивающего узора (size=1)."""
    kind, *v = spec
    cx, cy = x + size / 2, y + size / 2
    if kind == 'round':
        return rrect(x, y, size, size, [v[0]] * 4)
    if kind == 'circle':
        return circle(cx, cy, v[0])
    if kind == 'drop':                       # ('drop', R, L, смещение круга вниз-влево)
        return drop(cx - v[2], cy + v[2], v[0], v[1])
    if kind == 'leaf':                       # ('leaf', r, острый угол)
        return leaf(x, y, size, v[0], v[1])
    raise ValueError(spec)


def eye(x, y, ring, pup, outer='tl'):
    """Глаз 7x7: кольцо (внешний контур 7x7 + вырез 5x5) и зрачок 3x3; всё в одном пути, заливка evenodd.
    ring: ('round', r_внешний, r_выреза) или ('leaf', r, острый_угол) — острый угол tl/tr/br/bl или 'out'
    (наружу кода). У листа вырез концентричен внешнему контуру, толщина кольца везде 1 модуль."""
    if ring[0] == 'round':
        _, ro, ri = ring
        s = rrect(x, y, 7, 7, [ro] * 4) + rrect(x + 1, y + 1, 5, 5, [ri] * 4)
    else:
        _, r, sharp = ring
        sh = outer if sharp == 'out' else sharp
        s = leaf(x, y, 7, r, sh) + leaf(x + 1, y + 1, 5, max(r - 1, 0), sh)
    return s + pupil(x + 2, y + 2, 3, pup)


def align_mark(x, y, r, pup, sharp=None):
    """Выравнивающий узор 5x5: кольцо с радиусом r (у листа один угол острый) и центр 1x1."""
    o = [0 if (sharp and c == sharp) else r for c in ('tl', 'tr', 'br', 'bl')]
    i = [0 if (sharp and c == sharp) else max(r - 1, 0) for c in ('tl', 'tr', 'br', 'bl')]
    return rrect(x, y, 5, 5, o) + rrect(x + 1, y + 1, 3, 3, i) + pupil(x + 2, y + 2, 1, pup)


# ---------------------------------------------------------------- стили модулей

def mod_dots(code, d=0.9):
    r = d / 2
    return ''.join(circle(x + BORDER + .5, y + BORDER + .5, r) for x, y in code.data_cells())


DROP = dict(R=0.42, L=0.80, off=0.08)   # круг Ø0.84 клетки смещён вниз-влево, кончик (угол ~63°) у правого верхнего угла клетки


def mod_drops(code, R=DROP['R'], L=DROP['L'], off=DROP['off']):
    return ''.join(drop(x + BORDER + .5 - off, y + BORDER + .5 + off, R, L)
                   for x, y in code.data_cells())


def mod_liquid(code, r=0.5, rf=0.5, skip_align=False):
    """Жидкий стиль: выпуклые углы скругляются, если оба соседа по сторонам пустые;
    в вогнутые углы (два тёмных соседа по сторонам у светлой клетки) ставится скругление rf."""
    B = BORDER
    out = []
    drawn = set(code.data_cells(skip_align=skip_align))

    def D(x, y):
        return (x, y) in drawn

    for x, y in drawn:
        up, dn, lf, rt = D(x, y - 1), D(x, y + 1), D(x - 1, y), D(x + 1, y)
        out.append(rrect(x + B, y + B, 1, 1, [
            0 if (up or lf) else r, 0 if (up or rt) else r,
            0 if (dn or rt) else r, 0 if (dn or lf) else r]))
    for y in range(-1, code.n + 1):
        for x in range(-1, code.n + 1):
            if D(x, y):
                continue
            up, dn, lf, rt = D(x, y - 1), D(x, y + 1), D(x - 1, y), D(x + 1, y)
            X, Y = x + B, y + B
            # только внутренний угол буквы «Г» (диагональный сосед тоже тёмный);
            # клетки, касающиеся лишь углами, не склеиваем — иначе на стыке появляется «крестик»
            if up and lf and D(x - 1, y - 1):
                out.append(fillet(X, Y, 1, 1, rf))
            if up and rt and D(x + 1, y - 1):
                out.append(fillet(X + 1, Y, -1, 1, rf))
            if dn and rt and D(x + 1, y + 1):
                out.append(fillet(X + 1, Y + 1, -1, -1, rf))
            if dn and lf and D(x - 1, y + 1):
                out.append(fillet(X, Y + 1, 1, -1, rf))
    return ''.join(out)


def mod_waves(code, h=0.84):
    """Горизонтальные серии тёмных модулей -> капсулы со скруглёнными концами."""
    B, pad, r = BORDER, (1 - h) / 2, h / 2
    cells = set(code.data_cells())
    out = []
    for y in range(code.n):
        x = 0
        while x < code.n:
            if (x, y) in cells:
                s = x
                while (x, y) in cells:
                    x += 1
                out.append(rrect(s + B + pad, y + B + pad, x - s - 2 * pad, h, [r] * 4))
            else:
                x += 1
    return ''.join(out)


# ---------------------------------------------------------------- логотип в центре

def logo_paths():
    """AQUA + три волны из фирменного SVG (без рамки и мелкой подписи SERVICE)."""
    s = LOGO_SVG.read_text(encoding='utf-8')
    paths = re.findall(r'<path[^>]*/>', s)
    waves = [p for p in paths if 'stroke-width="71"' in p]
    letters = [p for p in paths if 'fill="rgb(16,42,131)"' in p and 'M 1665,2835' in p]
    assert len(waves) == 3 and len(letters) == 1, 'не нашёл буквы/волны в логотипе'
    d_letters = re.search(r' d="([^"]+)"', letters[0]).group(1)
    d_waves = [re.search(r' d="([^"]+)"', p).group(1) for p in waves]
    bbox = (684, 888, 4615, 3731)        # буквы 684..4590 x 888..3060, волны до 4615 x 3731 с толщиной
    return d_letters, d_waves, bbox


def logo_group(px, py, pw, ph, color, pad=0.75):
    d_letters, d_waves, (x0, y0, x1, y1) = logo_paths()
    bw, bh = x1 - x0, y1 - y0
    k = min((pw - 2 * pad) / bw, (ph - 2 * pad) / bh)
    tx = px + (pw - bw * k) / 2 - x0 * k
    ty = py + (ph - bh * k) / 2 - y0 * k
    w = ''.join(f'<path fill="none" stroke="{color}" stroke-width="71" stroke-linejoin="round" d="{d}"/>'
                for d in d_waves)
    return (f'<g transform="translate({f(tx)} {f(ty)}) scale({k:.6f})">'
            f'<path fill="{color}" d="{d_letters}"/>{w}</g>')


# ---------------------------------------------------------------- сборка SVG

def svg(code, title, body, defs=''):
    s = code.size
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{SIZE_MM}mm" height="{SIZE_MM}mm" '
            f'viewBox="0 0 {s} {s}">'
            f'<title>QR: {URL} — {title}</title>{defs}'
            f'<path fill="#FFFFFF" d="M0 0H{s}V{s}H0Z"/>{body}</svg>\n')


def eyes(code, fn):
    return ''.join(fn(x + BORDER, y + BORDER) for x, y in code.finders)


def outer_corner(code, x, y):
    """Какой угол глаза смотрит наружу кода: tl / tr / bl."""
    return {(0, 0): 'tl', (code.n - 7, 0): 'tr', (0, code.n - 7): 'bl'}[(x - BORDER, y - BORDER)]


# Параметры стилей. Радиусы колец глаз подобраны так, чтобы код читали и zxing-cpp, и OpenCV:
# OpenCV ищет углы кода по внешним углам глаз и сбивается, если кольцо скруглено больше чем на
# ~0.75–1 модуля (zxing-cpp читает и круглые глаза). Поэтому «характер» глаза задаёт зрачок
# (круг, капля), а кольцо скруглено умеренно.
DROP_PUPIL = ('leaf', 1.5, 'tr')   # зрачок-капля: круг с острым углом вверх-вправо на весь квадрат 3x3 (капля «круг+кончик» хуже читалась под углом ~45°)
P = {
    'tochki': dict(d=0.9, ring=('round', 0.75, 0.375), pupil=('circle', 1.5),
                   align=(1.0, ('circle', 0.5))),
    'kapli': dict(ring=('leaf', 0.75, 'tr'), pupil=DROP_PUPIL,
                  align=(0.75, ('drop', DROP['R'], DROP['L'], DROP['off']), 'tr')),
    'zhidkiy': dict(r=0.5, rf=0.5, ring=('round', 0.75, 0.375), pupil=('round', 0.9), align=None),
    'volny': dict(h=0.84, ring=('round', 0.75, 0.375), pupil=('round', 0.75),
                  align=(0.75, ('circle', 0.42))),
    'logo': dict(plate=(11, 9), pad=0.75),
}


def special(code, p):
    s = eyes(code, lambda x, y: eye(x, y, p['ring'], p['pupil'], outer_corner(code, x, y)))
    if p.get('align') and code.align:
        ax, ay = code.align[0] + BORDER, code.align[1] + BORDER
        s += align_mark(ax, ay, *p['align'])
    return s


def compose(code, title, mods, special, fill=NAVY, defs='', extra=''):
    return svg(code, title, f'<path fill="{fill}" d="{mods}"/>'
               f'<path fill="{NAVY}" fill-rule="evenodd" d="{special}"/>{extra}', defs)


def v_tochki(c, p=P['tochki']):
    return compose(c, 'точки', mod_dots(c, p['d']), special(c, p))


def v_kapli(c, p=P['kapli'], **kw):
    return compose(c, kw.pop('title', 'капли'), mod_drops(c), special(c, p), **kw)


def v_zhidkiy(c, p=P['zhidkiy']):
    return compose(c, 'жидкий', mod_liquid(c, p['r'], p['rf']), special(c, p))


def v_volny(c, p=P['volny']):
    return compose(c, 'волны', mod_waves(c, p['h']), special(c, p))


def logo_code(p=P['logo']):
    """Код под логотип: плашка по сетке в центре, маска с наименьшим уроном под плашкой."""
    pw, ph = p['plate']
    n = Code().n
    px0, py0 = (n - pw) // 2, (n - ph) // 2
    plate = {(x, y) for x in range(px0, px0 + pw) for y in range(py0, py0 + ph)}
    best = None
    for mask in range(8):
        worst, flips = Code(mask=mask).plate_damage(plate)
        key = (max(flips), sum(flips), mask)
        if best is None or key < best[0]:
            best = (key, mask, worst, flips)
    _, mask, worst, flips = best
    c = Code(mask=mask)
    c.cleared = plate
    info = (f'плашка {pw}x{ph} = {pw * ph} из {n * n} модулей ({pw * ph / n / n:.1%}), маска {mask}, '
            f'задетые кодовые слова по блокам {worst}, из них с ошибкой {flips} (предел 11 на блок)')
    return c, (px0, py0, pw, ph), info


MODS = {
    'tochki': lambda c, p: mod_dots(c, p['d']),
    'kapli': lambda c, p: mod_drops(c),
    'zhidkiy': lambda c, p: mod_liquid(c, p['r'], p['rf']),
    'volny': lambda c, p: mod_waves(c, p['h']),
}


def v_logo(p=P['logo'], style='tochki'):
    c, (px0, py0, pw, ph), info = logo_code(p)
    base = P[style]
    logo = logo_group(px0 + BORDER, py0 + BORDER, pw, ph, NAVY, p['pad'])
    s = compose(c, 'с логотипом', MODS[style](c, base), special(c, base), extra=logo)
    return s, info


def v_glubina(c):
    """Капли с градиентом: глубокий тёмно-синий внизу слева -> светлая вода вверху справа."""
    s, B = c.size, BORDER
    defs = (f'<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" '
            f'x1="{B}" y1="{s - B}" x2="{s - B}" y2="{B}">'
            f'<stop offset="0" stop-color="{NAVY}"/><stop offset="1" stop-color="{WATER}"/>'
            f'</linearGradient></defs>')
    return v_kapli(c, title='глубина', fill='url(#g)', defs=defs)


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    c = Code()
    logo_svg, info = v_logo()
    out = {
        'qr-01-tochki.svg': v_tochki(c),
        'qr-02-kapli.svg': v_kapli(c),
        'qr-03-zhidkiy.svg': v_zhidkiy(c),
        'qr-04-volny.svg': v_volny(c),
        'qr-05-logo.svg': logo_svg,
        'qr-06-glubina.svg': v_glubina(c),
    }
    print('логотип:', info)
    for name, text in out.items():
        (OUT / name).write_text(text, encoding='utf-8')
        print(name, len(text), 'байт')
    return sorted(OUT / name for name in out)


# ---------------------------------------------------------------- проверка считывания

def check(files):
    import cairosvg
    import cv2
    import numpy as np
    import zxingcpp

    det, aru = cv2.QRCodeDetector(), cv2.QRCodeDetectorAruco()

    def raster(f, px):
        png = cairosvg.svg2png(url=str(f), output_width=px, output_height=px, background_color='white')
        return cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_COLOR)

    def rotate(img, deg):
        h, w = img.shape[:2]
        M = cv2.getRotationMatrix2D((w / 2, h / 2), deg, 1.0)
        c, s = abs(M[0, 0]), abs(M[0, 1])
        W, H = int(h * s + w * c), int(h * c + w * s)
        M[0, 2] += W / 2 - w / 2
        M[1, 2] += H / 2 - h / 2
        return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=(255, 255, 255))

    def zx(img):
        r = zxingcpp.read_barcodes(img, formats=zxingcpp.BarcodeFormat.QRCode)
        return 'OK' if [x.text for x in r] == [URL] else 'НЕТ'

    def ocv(img):
        if det.detectAndDecode(img)[0] == URL:
            return 'OK'
        return 'OK*' if aru.detectAndDecode(img)[0] == URL else 'НЕТ'

    tests = {
        '600': lambda f: raster(f, 600),
        '200': lambda f: raster(f, 200),
        '120': lambda f: raster(f, 120),
        '200+blur1': lambda f: cv2.GaussianBlur(raster(f, 200), (0, 0), 1.0),
        '200+rot10': lambda f: rotate(raster(f, 200), 10),
    }
    print(f'\n{"вариант":20s}' + ''.join(f'{k:>18s}' for k in tests) + '   (zxing / OpenCV; OK* = OpenCV Aruco)')
    bad = 0
    for f in files:
        row = []
        for fn in tests.values():
            img = fn(f)
            z, o = zx(img), ocv(img)
            bad += z != 'OK'
            row.append(f'{z} / {o}')
        print(f'{f.stem:20s}' + ''.join(f'{r:>18s}' for r in row))
    print('zxing-cpp: всё прочитано' if not bad else f'zxing-cpp: {bad} провалов')
    return bad


if __name__ == '__main__':
    import sys
    files = build()
    if '--check' in sys.argv:
        sys.exit(1 if check(files) else 0)
