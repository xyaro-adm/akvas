# Пакет для типографии: футболки «Бассейнщики» (03), белая и чёрная: исходники 1:1, цветоделение для шелкографии,
# лист А4 для сублимации (белая) и DTF, ТЗ, рендеры.
# Берёт готовые принты из ../print (сначала: python3 prints.py 03), пишет ../tipografiya и архив рядом.
# Запуск: TEE_DIR=/папка/с/фото python3 tipografiya.py
import os, re, io, math, shutil, subprocess, zipfile, html, tempfile
import cv2
import cairosvg
from PIL import Image
import kit, mockup, build
from shapely import affinity
from shapely.geometry import Point, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
PRINT_DIR = build.PRINT_DIR
OUT = os.path.abspath(os.path.join(HERE, '..', 'tipografiya'))
ZIP_NAME = 'futbolki-basseynshchiki-tipografiya'
ZIP = os.path.abspath(os.path.join(HERE, '..', ZIP_NAME + '.zip'))
WORK = os.path.join(os.environ.get('WORK_DIR', os.path.join(tempfile.gettempdir(), 'futbolki-build')), 'tipografiya')
DPI = 300
DATE = '23.12.2026'

# Место на футболке M, мм
CHEST_FROM_CENTER = 125     # центр логотипа от средней линии
CHEST_BELOW_NECK = 30       # верх логотипа ниже нижней точки шва горловины спереди
BACK_BELOW_COLLAR = build.META['03']['top'] * 10   # верх принта ниже шва горловины сзади

# CMYK: sRGB → ISO Coated v2 (ECI, FOGRA39), относительный колориметрический + компенсация чёрной точки.
# Pantone: ближайший Pantone Coated по CIEDE2000 (sRGB-значения из открытой таблицы pantone-table).
COLORS = [
    ('Тёмно-синий (фирменный)', kit.NAVY, 'белая: всё, кроме отражения', '100 / 91 / 1 / 5', '287 C'),
    ('Ярко-синий', kit.ACCENT, 'белая: отражение под словом', '82 / 67 / 0 / 0', '2726 C'),
    ('Белый', kit.WHITE, 'чёрная: всё, кроме отражения', '—', 'белая кроющая краска'),
    ('Светло-голубой', kit.LIGHT, 'чёрная: отражение под словом', '38 / 17 / 4 / 0', '658 C'),
]

# (папка, имя без размера, исходный принт, описание)
PRINTS = [
    ('belaya-futbolka', 'belaya-grud-logo', 'grud-logo-blue.svg', 'логотип на грудь, 1 краска: тёмно-синий #102A83'),
    ('belaya-futbolka', 'belaya-spina', 'back-03-basseynshchiki-white-tee.svg', 'принт на спину, 2 краски: тёмно-синий #102A83 + ярко-синий #2F64E0'),
    ('chernaya-futbolka', 'chernaya-grud-logo', 'grud-logo-white.svg', 'логотип на грудь, 1 краска: белый'),
    ('chernaya-futbolka', 'chernaya-spina', 'back-03-basseynshchiki-black-tee.svg', 'принт на спину, 2 краски: белый + светло-голубой #A9C2E0'),
]


def mm(v):
    return ('%.1f' % v).rstrip('0').rstrip('.').replace('.', ',')


def export(svg_path, base, png=True):
    """SVG как есть + PDF и EPS из него (вектор, 1:1) + PNG 300 dpi с прозрачным фоном."""
    shutil.copyfile(svg_path, base + '.svg')
    cairosvg.svg2pdf(url=svg_path, write_to=base + '.pdf')
    cairosvg.svg2eps(url=svg_path, write_to=base + '.eps')
    eps_page_bbox(base + '.eps', *mockup.svg_size_mm(svg_path))
    if png:
        w, h = mockup.svg_size_mm(svg_path)
        wp, hp = round(w / 25.4 * DPI), round(h / 25.4 * DPI)
        im = Image.open(io.BytesIO(cairosvg.svg2png(url=svg_path, output_width=wp, output_height=hp))).convert('RGBA')
        im.save(base + '.png', dpi=(DPI, DPI), optimize=True)


def eps_page_bbox(path, w_mm, h_mm):
    """cairo пишет в EPS рамку по краске; ставим рамку на всю страницу, как в PDF/SVG/PNG.
    Рисунок в EPS уже в координатах страницы (переворот «1 0 0 -1 0 H cm»), его не трогаем."""
    s = open(path, 'rb').read().decode('latin-1')
    H = float(re.search(r'\n1 0 0 -1 0 ([\d.]+) cm', s).group(1))
    w, h = w_mm * 72 / 25.4, h_mm * 72 / 25.4
    y0 = H - h
    ib = '0 %d %d %d' % (math.floor(y0), math.ceil(w - 1e-6), math.ceil(H - 1e-6))
    s = re.sub(r'%%BoundingBox: [^\n]*', '%%%%BoundingBox: %s\n%%%%HiResBoundingBox: 0 %.3f %.3f %.3f' % (ib, y0, w, H), s, count=1)
    s = re.sub(r'%%PageBoundingBox: [^\n]*', '%%%%PageBoundingBox: %s' % ib, s, count=1)
    open(path, 'wb').write(s.encode('latin-1'))


# ---------------------------------------------------------------- лист А4 (DTF и сублимация)
A4 = (297.0, 210.0)       # альбомный
A4_MARGIN = 5.0           # поле со всех сторон
A4_GAP = 10.0             # между спиной и грудью: место на разрез
BACK_SVG = {'belaya': 'back-03-basseynshchiki-white-tee.svg', 'chernaya': 'back-03-basseynshchiki-black-tee.svg'}
CHEST_SVG = {'belaya': 'grud-logo-blue.svg', 'chernaya': 'grud-logo-white.svg'}


def svg_inner(name, tag):
    """Содержимое принта без обёртки <svg>; id групп с префиксом, чтобы не повторялись на общем листе."""
    s = open(os.path.join(PRINT_DIR, name), encoding='utf-8').read()
    return re.search(r'</desc>\n(.*)</svg>', s, re.S).group(1).replace('id="ink-', 'id="%s-ink-' % tag)


def a4_layout(tee):
    """Где на листе А4 стоят спина и грудь: спина сверху на всю ширину поля, логотип под ней по центру."""
    bw, bh = mockup.svg_size_mm(os.path.join(PRINT_DIR, BACK_SVG[tee]))
    cw, ch = mockup.svg_size_mm(os.path.join(PRINT_DIR, CHEST_SVG[tee]))
    assert bw <= A4[0] - 2 * A4_MARGIN + 1e-6, 'спина шире листа А4 с полями'
    assert A4_MARGIN + bh + A4_GAP + ch <= A4[1] - A4_MARGIN, 'спина и грудь не помещаются на А4'
    return [(BACK_SVG[tee], 'spina', (A4[0] - bw) / 2, A4_MARGIN),
            (CHEST_SVG[tee], 'grud', (A4[0] - cw) / 2, A4_MARGIN + bh + A4_GAP)]


def a4_sheet(tee, base, white_bg=False):
    """Лист А4 альбомный: PDF (вектор) и PNG 300 dpi. DTF: прозрачный фон. Сублимация: белый фон, RGB без
    прозрачности. Файл прямой, не зеркальный: зеркалит типография."""
    items = ''.join('<g id="%s" transform="translate(%s,%s)">%s</g>\n' % (tag, kit.fmtn(x), kit.fmtn(y), svg_inner(n, tag))
                    for n, tag, x, y in a4_layout(tee))
    bg = '<rect width="%g" height="%g" fill="#FFFFFF"/>\n' % A4 if white_bg else ''
    svg = ('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="%gmm" height="%gmm" viewBox="0 0 %g %g">\n%s%s</svg>\n'
           % (A4[0], A4[1], A4[0], A4[1], bg, items))
    tmp = os.path.join(WORK, os.path.basename(base) + '.svg')
    open(tmp, 'w', encoding='utf-8').write(svg)
    cairosvg.svg2pdf(url=tmp, write_to=base + '.pdf')
    wp, hp = round(A4[0] / 25.4 * DPI), round(A4[1] / 25.4 * DPI)
    im = Image.open(io.BytesIO(cairosvg.svg2png(url=tmp, output_width=wp, output_height=hp))).convert('RGBA')
    if white_bg:
        flat_im = Image.new('RGB', im.size, (255, 255, 255)); flat_im.paste(im, mask=im.split()[3]); im = flat_im
    im.save(base + '.png', dpi=(DPI, DPI), optimize=True)


# ---------------------------------------------------------------- шелкография: цветоделение
# Каждый трафарет — отдельный файл: чёрным, 1:1, на листе А4 альбомном, принт по центру листа, вокруг метки
# совмещения (одинаковые у всех трафаретов одной стороны), внизу подпись. Метки и подпись на ткань не печатаются.
CHOKE = 0.1               # поджим белой подложки под светло-голубым, мм с каждой стороны
SEP_INK = '#000000'
PMS = {kit.NAVY: 'Pantone 287 C', kit.ACCENT: 'Pantone 2726 C', kit.LIGHT: 'Pantone 658 C', kit.WHITE: 'белая кроющая'}


def reg_mark(cx, cy):
    """Метка совмещения: круг 5 мм и крест 10 мм, линии 0,2 мм (заливкой, без обводок)."""
    ring = Point(cx, cy).buffer(2.6, quad_segs=32).difference(Point(cx, cy).buffer(2.4, quad_segs=32))
    return unary_union([ring, box(cx - 5, cy - 0.1, cx + 5, cy + 0.1), box(cx - 0.1, cy - 5, cx + 0.1, cy + 5)])


def ink_paths(svg_name, color):
    s = open(os.path.join(PRINT_DIR, svg_name), encoding='utf-8').read()
    g = re.search(r'<g id="ink-%s">\n(.*?)\n</g>' % color.lstrip('#'), s, re.S).group(1)
    return g.replace('fill="%s"' % color, 'fill="%s"' % SEP_INK)


def underbase_d():
    """Белая подложка спины 03 под светло-голубым отражением: отражение, поджатое на CHOKE, и без кусочков
    тоньше 0,8 мм (на них подложка не печатается, краска ляжет без неё)."""
    build.prints.c03_basseynshchiki()
    refl = unary_union([g for role, g in build.prints.C03_INFO['parts'] if role == 's'])
    ub = refl.buffer(-CHOKE, join_style=2, mitre_limit=5)
    r = build.prints.MIN_LINE / 2 - 0.01
    ub = ub.buffer(-r, join_style=2).buffer(r, join_style=1, quad_segs=8).intersection(ub)
    ub = unary_union([p for p in getattr(ub, 'geoms', [ub]) if p.area > 0.5])
    return '<path d="%s" fill="%s" fill-rule="evenodd"/>' % (kit.geom_d(ub), SEP_INK), ub


def separation(base, art, art_w, art_h, label):
    """Файл трафарета: SVG и PDF, лист А4 альбомный, принт 1:1 по центру, метки совмещения, подпись в кривых."""
    x0, y0 = (A4[0] - art_w) / 2, (A4[1] - art_h) / 2
    marks = unary_union([reg_mark(x, y) for x in (x0 + 8, x0 + art_w - 8) for y in (y0 - 10, y0 + art_h + 10)])
    txt = []
    for i, line in enumerate(label):
        g, _ = kit.text_poly(line, x=x0, y=y0 + art_h + 22 + i * 5.2, size=3.4, weight=600 if i == 0 else 450)
        txt.append(g)
    slug = unary_union([marks] + txt)
    svg = ('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="%gmm" height="%gmm" viewBox="0 0 %g %g">\n'
           '<title>%s</title>\n<desc>Трафарет для шелкографии, 1:1. Принт %s × %s мм, лист А4 альбомный. %s</desc>\n'
           '<g id="trafaret" transform="translate(%s,%s)">\n%s\n</g>\n'
           '<g id="metki-i-podpis">\n<path d="%s" fill="%s" fill-rule="evenodd"/>\n</g>\n</svg>\n'
           % (A4[0], A4[1], A4[0], A4[1], html.escape(label[0]), mm(art_w), mm(art_h), html.escape(label[1]),
              kit.fmtn(x0), kit.fmtn(y0), art, kit.geom_d(slug), SEP_INK))
    open(base + '.svg', 'w', encoding='utf-8').write(svg)
    cairosvg.svg2pdf(url=base + '.svg', write_to=base + '.pdf')


# (футболка, сторона, номер, всего, файл-хвост, краска, что печатает, откуда)
def plates():
    navy, acc, wh, lt = kit.NAVY, kit.ACCENT, kit.WHITE, kit.LIGHT
    return [
        ('belaya', 'grud', 1, 1, 'temno-siniy-287C', navy, 'логотип', ('ink', CHEST_SVG['belaya'], navy)),
        ('belaya', 'spina', 1, 2, 'temno-siniy-287C', navy, 'слово, адрес, волны', ('ink', BACK_SVG['belaya'], navy)),
        ('belaya', 'spina', 2, 2, 'yarko-siniy-2726C', acc, 'отражение', ('ink', BACK_SVG['belaya'], acc)),
        ('chernaya', 'grud', 1, 1, 'belyy', wh, 'логотип', ('ink', CHEST_SVG['chernaya'], wh)),
        ('chernaya', 'spina', 1, 3, 'podlozhka-belaya', wh, 'белая подложка под отражение, поджим %s мм' % mm(CHOKE), ('underbase',)),
        ('chernaya', 'spina', 2, 3, 'svetlo-goluboy-658C', lt, 'отражение', ('ink', BACK_SVG['chernaya'], lt)),
        ('chernaya', 'spina', 3, 3, 'belyy', wh, 'слово, адрес, волны', ('ink', BACK_SVG['chernaya'], wh)),
    ]


def separations(d):
    out = []
    for tee, side, n, total, tail, color, what, src in plates():
        svg_name = (CHEST_SVG if side == 'grud' else BACK_SVG)[tee]
        w, h = mockup.svg_size_mm(os.path.join(PRINT_DIR, svg_name))
        art = ink_paths(src[1], src[2]) if src[0] == 'ink' else underbase_d()[0]
        ink = 'белая подложка (белая кроющая)' if src[0] == 'underbase' else ('белая кроющая' if color == kit.WHITE else '%s %s' % (PMS[color], color))
        label = ['БАССЕЙНЩИКИ · %s футболка · %s · трафарет %d из %d: %s' % ('белая' if tee == 'belaya' else 'чёрная',
                                                                             'грудь' if side == 'grud' else 'спина', n, total, what),
                 'Краска: %s · 1:1, принт %s × %s мм · метки совмещения и подпись на ткань не печатать' % (ink, mm(w), mm(h))]
        name = '%s-%s-trafaret-%d-%s' % (tee, side, n, tail)
        sub_d = os.path.join(d, '%s-futbolka' % tee); os.makedirs(sub_d, exist_ok=True)
        separation(os.path.join(sub_d, name), art, w, h, label)
        out.append((tee, side, n, total, name, color, what, src[0]))
    return out


def logo_files(d):
    w, h = kit.LOGO_BOX[2] / 100, kit.LOGO_BOX[3] / 100   # натуральный размер исходника, мм
    for color, slug, word in ((kit.NAVY, 'siniy', 'синий'), (kit.WHITE, 'beliy', 'белый')):
        body = '<g id="ink-%s">\n<path d="%s" fill="%s" fill-rule="evenodd"/>\n</g>' % (color.lstrip('#'), kit.logo_d(0, 0, w, 'original'), color)
        svg = kit.svg_doc(w, h, body, 'AQUA SERVICE — логотип, оригинал (%s)' % word, [(word, color)])
        tmp = os.path.join(WORK, 'logo-%s.svg' % slug)
        open(tmp, 'w', encoding='utf-8').write(svg)
        export(tmp, os.path.join(d, 'logo-aquaservice-%s' % slug), png=False)
    return w, h


def renders(d):
    p = lambda n: os.path.join(PRINT_DIR, n)
    views = [
        ('belaya-pered', 'w-front', [('chest', p('grud-logo-blue.svg'))]),
        ('belaya-spina', 'w-back', [('back', p('back-03-basseynshchiki-white-tee.svg'), BACK_BELOW_COLLAR / 10)]),
        ('chernaya-pered', 'b-front', [('chest', p('grud-logo-white.svg'))]),
        ('chernaya-spina', 'b-back', [('back', p('back-03-basseynshchiki-black-tee.svg'), BACK_BELOW_COLLAR / 10)]),
    ]
    x0, y0, x1, y1 = build.CROP
    out = {}
    for name, key, layers in views:
        img, _ = mockup.mock(key, layers)
        rgb = mockup.to_u8(img[y0:y1, x0:x1])[..., ::-1]
        cv2.imwrite(os.path.join(d, 'render-%s.jpg' % name), rgb, [cv2.IMWRITE_JPEG_QUALITY, 90])
        small = os.path.join(WORK, 'tz-%s.jpg' % name)   # облегчённая копия для PDF
        cv2.imwrite(small, cv2.resize(rgb, (900, round(900 * (y1 - y0) / (x1 - x0))), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 86])
        out[name] = small
    return out


# ---------------------------------------------------------------- схема размещения (футболка M, мм)
def print_body(svg_name):
    s = open(os.path.join(PRINT_DIR, svg_name), encoding='utf-8').read()
    return re.search(r'</desc>\n(.*)</svg>', s, re.S).group(1)


def flat(view):
    front = view == 'front'
    # контур: верх по краю выреза; шов горловины на 16 мм ниже
    edge, seam = (79, 95) if front else (6, 20)
    body = ('M-95,0 C-95,{e1} -52,{e} 0,{e} C52,{e} 95,{e1} 95,0 L222,44 L402,198 L322,298 L262,240 L262,700 '
            'L-262,700 L-262,240 L-322,298 L-402,198 L-222,44 Z').format(e=edge, e1=edge * 0.62)
    seam_d = 'M-95,0 C-95,{s1} -54,{s} 0,{s} C54,{s} 95,{s1} 95,0'.format(s=seam, s1=seam * 0.62)
    dim = '#102A83'
    el = ['<path d="%s" fill="#FFFFFF" stroke="#8C96A5" stroke-width="2.4" stroke-linejoin="round"/>' % body,
          '<path d="%s" fill="none" stroke="#8C96A5" stroke-width="1.6"/>' % seam_d,
          '<line x1="0" y1="-24" x2="0" y2="722" stroke="#B4BCC7" stroke-width="1.4" stroke-dasharray="10 7"/>']

    def t(x, y, s, anchor='middle', size=23, weight=600, color=dim):
        el.append('<text x="%g" y="%g" font-size="%g" font-weight="%d" fill="%s" text-anchor="%s">%s</text>' % (x, y, size, weight, color, anchor, html.escape(s)))

    def hdim(x1, x2, y, label, ly=None):
        el.append('<path d="M%g,%g H%g M%g,%g v16 M%g,%g v16" stroke="%s" stroke-width="1.8" fill="none"/>' % (x1, y, x2, x1, y - 8, x2, y - 8, dim))
        t((x1 + x2) / 2, ly if ly is not None else y - 8, label)

    def vdim(x, y1, y2, label, side=1):
        el.append('<path d="M%g,%g V%g M%g,%g h16 M%g,%g h16" stroke="%s" stroke-width="1.8" fill="none"/>' % (x, y1, y2, x - 8, y1, x - 8, y2, dim))
        t(x + side * 10, (y1 + y2) / 2 + 8, label, anchor='start' if side > 0 else 'end')

    def ext(x1, y1, x2, y2):
        el.append('<line x1="%g" y1="%g" x2="%g" y2="%g" stroke="%s" stroke-width="1.1" stroke-dasharray="5 4"/>' % (x1, y1, x2, y2, dim))

    if front:
        lw, lh = build.prints.CHEST_W, build.prints.CHEST_W * kit.LOGO_RATIO
        lx, ly = CHEST_FROM_CENTER - lw / 2, seam + CHEST_BELOW_NECK
        el.append('<g transform="translate(%g,%g)">%s</g>' % (lx, ly, print_body('grud-logo-blue.svg')))
        ext(0, seam, lx + lw + 40, seam)                        # уровень шва горловины
        vdim(lx + lw + 30, seam, ly, '%d' % CHEST_BELOW_NECK)
        ext(CHEST_FROM_CENTER, ly + lh, CHEST_FROM_CENTER, ly + lh + 52)
        hdim(0, CHEST_FROM_CENTER, ly + lh + 44, '%d' % CHEST_FROM_CENTER)
        t(CHEST_FROM_CENTER, ly + lh + 92, '%s × %s' % (mm(lw), mm(lh)), weight=700, color='#0C1424')
        t(0, 760, 'Перед', size=27, weight=700, color='#0C1424')
    else:
        pw, ph = mockup.svg_size_mm(os.path.join(PRINT_DIR, 'back-03-basseynshchiki-white-tee.svg'))
        px, py = -pw / 2, seam + BACK_BELOW_COLLAR
        el.append('<g transform="translate(%g,%g)">%s</g>' % (px, py, print_body('back-03-basseynshchiki-white-tee.svg')))
        vdim(0, seam, py, '%d' % BACK_BELOW_COLLAR)
        hdim(px, px + pw, py + ph + 36, '%d' % round(pw), ly=py + ph + 70)
        vdim(px + pw + 26, py, py + ph, mm(ph))
        t(0, 760, 'Спина', size=27, weight=700, color='#0C1424')
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-415 -30 830 806" class="flat">%s</svg>' % '\n'.join(el))


# ---------------------------------------------------------------- ТЗ (A4, 4 страницы)
TZ_CSS = '''
@page { size: 210mm 297mm; margin: 0; }
html, body { background: #FFFFFF; }
.page { width: 210mm; height: 297mm; padding: 12mm 13mm 0; position: relative; overflow: hidden; break-after: page; }
.page:last-child { break-after: auto; }
h1 { font-size: 18pt; font-weight: 760; letter-spacing: -.01em; line-height: 1.1; }
h2 { font-size: 11pt; font-weight: 720; color: #102A83; margin: 5mm 0 1.8mm; }
p, li, td, th { font-size: 8.8pt; line-height: 1.38; }
.lead { font-size: 9.6pt; color: #4F5A68; margin-top: 2mm; max-width: 172mm; }
.grid { display: grid; grid-template-columns: 66mm 66mm; justify-content: center; gap: 2.5mm 6mm; margin-top: 4.5mm; }
.grid img { width: 100%; border-radius: 1.4mm; }
.cap { font-size: 8pt; color: #4F5A68; margin-top: .8mm; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; vertical-align: top; padding: 1.5mm 2mm 1.5mm 0; border-bottom: .25mm solid #DDE1E7; }
th { font-weight: 650; color: #4F5A68; font-size: 7.8pt; }
td b { font-weight: 650; }
.sw { display: inline-block; width: 4mm; height: 4mm; border-radius: 50%; vertical-align: -1mm; box-shadow: inset 0 0 0 .3mm rgba(12,20,36,.3); }
ul { padding-left: 4.2mm; }
li { margin-bottom: 1mm; }
.flats { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; background: #F4F5F7; border-radius: 2mm; padding: 3mm 3mm 1mm; }
.flat { width: 100%; display: block; font-family: 'Inter Tight', sans-serif; }
.note { font-size: 7.8pt; color: #4F5A68; margin-top: 1.5mm; }
.mono { font-variant-numeric: tabular-nums; white-space: nowrap; }
h1.sec { font-size: 16pt; color: #102A83; }
.small { font-size: 7.6pt; }
table.plates td { padding-top: 1.2mm; padding-bottom: 1.2mm; }
.foot { position: absolute; bottom: 7mm; left: 13mm; right: 13mm; font-size: 7.5pt; color: #8A94A3; display: flex; justify-content: space-between; }
'''


def tz_html(rend, sizes, plates_out):
    (cw, ch), (bw, bh) = sizes['grud'], sizes['spina']
    cells = ''.join('<div><img src="file://%s"><div class="cap">%s</div></div>' % (rend[n], c) for n, c in (
        ('belaya-pered', 'Белая, перед'), ('belaya-spina', 'Белая, спина'), ('chernaya-pered', 'Чёрная, перед'), ('chernaya-spina', 'Чёрная, спина')))
    color_rows = ''.join(
        '<tr><td><span class="sw" style="background:%s"></span></td><td><b>%s</b></td><td>%s</td><td class="mono">%s</td><td class="mono">%s</td><td>%s</td></tr>'
        % (hx, n, where, hx, cmyk, pms) for n, hx, where, cmyk, pms in COLORS)
    pms_short = {kit.NAVY: '287 C', kit.ACCENT: '2726 C', kit.LIGHT: '658 C', kit.WHITE: '—'}   # белая — кроющая, без Pantone
    names = {kit.NAVY: 'тёмно-синий', kit.ACCENT: 'ярко-синий', kit.LIGHT: 'светло-голубой', kit.WHITE: 'белый'}
    rows, prev = [], None
    for tee, side, n, total, name, color, what, kind in plates_out:
        head = '%s, %s' % ('Белая' if tee == 'belaya' else 'Чёрная', 'грудь' if side == 'grud' else 'спина')
        ink = 'белая подложка' if kind == 'underbase' else names[color]
        rows.append('<tr><td>%s</td><td class="mono">%d из %d</td><td><span class="sw" style="background:%s"></span> <b>%s</b></td>'
                    '<td>%s</td><td>%s</td><td class="mono small">…-trafaret-%s</td></tr>'
                    % ('<b>%s</b>' % head if head != prev else '', n, total, color, ink, pms_short[color], what, name.split('-trafaret-')[1]))
        prev = head
    pages = []
    foot = ('<div class="foot"><span>AQUA SERVICE · aquaservice.pro</span><span>ТЗ на печать футболок «Бассейнщики» · %s · '
            'стр. {n} из {total}</span></div>' % DATE)
    pages.append("""<div class="page">
<h1>Футболки «Бассейнщики»: ТЗ на печать</h1>
<p class="lead">Две футболки AQUA SERVICE, белая и чёрная. На груди логотип, на спине слово «БАССЕЙНЩИКИ» с отражением и адрес сайта. Дизайн один для всех способов печати. Что в какой папке, написано в README.txt.</p>
<div class="grid">%s</div>
<h2>Что печатаем</h2>
<table>
<tr><th style="width:22mm"></th><th>Белая футболка</th><th>Чёрная футболка</th></tr>
<tr><td><b>Грудь</b></td><td>Логотип %s × %s мм, 1 краска: тёмно-синий</td><td>Логотип %s × %s мм, 1 краска: белый</td></tr>
<tr><td><b>Спина</b></td><td>Принт %s × %s мм, 2 краски: тёмно-синий + ярко-синий</td><td>Принт %s × %s мм, 2 краски: белый + светло-голубой</td></tr>
<tr><td><b>Лист А4</b></td><td colspan="2">Спина шириной %s мм помещается на лист А4 альбомный (297 мм) с полями по %s мм. Логотип груди встаёт на тот же лист.</td></tr>
</table>
<h2>Способ печати</h2>
<table>
<tr><th style="width:38mm">Способ</th><th>Ткань</th><th>Футболки</th><th>Файлы</th><th style="width:10mm">Стр.</th></tr>
<tr><td><b>Шелкография</b></td><td>хлопок</td><td>белая и чёрная</td><td>папка <span class="mono">shelkografiya</span></td><td>3</td></tr>
<tr><td><b>Сублимация</b></td><td>синтетика (полиэстер)</td><td>только белая</td><td>папка <span class="mono">sublimaciya</span></td><td>4</td></tr>
<tr><td><b>DTF</b>, запасной вариант</td><td>любая</td><td>белая и чёрная</td><td>папка <span class="mono">dtf</span></td><td>4</td></tr>
</table>
{foot}</div>""" % (cells, mm(cw), mm(ch), mm(cw), mm(ch), mm(bw), mm(bh), mm(bw), mm(bh), mm(bw), mm(A4_MARGIN)))
    pages.append("""<div class="page">
<h2 style="margin-top:0">Где печатать (размер M), мм</h2>
<div class="flats">%s%s</div>
<p class="note">Схема футболки примерная, размеры принтов и отступы точные. Место одно и то же на белой и чёрной футболке и при любом способе печати.</p>
<ul style="margin-top:2mm">
<li><b>Грудь.</b> Логотип %s × %s мм на левой стороне груди того, кто носит (на разложенной футболке лицом к вам — справа). Центр логотипа в %d мм от средней линии. Верх логотипа на %d мм ниже нижней точки шва горловины.</li>
<li><b>Спина.</b> Принт %s × %s мм по центру, верх на %d мм ниже шва горловины сзади.</li>
<li><b>S и XL.</b> Печатать тем же размером: спина рассчитана на лист А4. Нагрудный логотип ставить по середине левой половины груди, отступы сверху те же.</li>
</ul>
<h2>Цвета</h2>
<table>
<tr><th style="width:6mm"></th><th>Цвет</th><th>Где</th><th>HEX</th><th>CMYK</th><th>Pantone Coated</th></tr>
%s
</table>
<p class="note">CMYK (ISO Coated v2) и Pantone даны примерно, сверить по веерам. Главный ориентир — HEX и пробный оттиск. Сами футболки (белая и чёрная) не печатаются.</p>
{foot}</div>""" % (flat('front'), flat('back'), mm(cw), mm(ch), CHEST_FROM_CENTER, CHEST_BELOW_NECK, mm(bw), mm(bh), BACK_BELOW_COLLAR, color_rows))
    pages.append("""<div class="page">
<h1 class="sec">Шелкография</h1>
<p class="lead">Хлопок, белая и чёрная футболка. Цветоделение готово: папка <span class="mono">shelkografiya</span>, на каждый трафарет отдельный файл PDF и SVG.</p>
<h2>Трафареты</h2>
<table class="plates">
<tr><th style="width:25mm">Футболка</th><th style="width:12mm">№</th><th style="width:31mm">Краска</th><th style="width:19mm">Pantone</th><th>Что печатает</th><th style="width:52mm">Файл</th></tr>
%s
</table>
<p class="note">Всего трафаретов: белая футболка — 3 (грудь 1, спина 2), чёрная — 4 (грудь 1, спина 3). Белый и подложка — плотная белая кроющая краска.</p>
<h2>Файлы трафаретов</h2>
<ul>
<li>Каждый файл — одна краска, чёрным цветом, масштаб 1:1, лист А4 альбомный, принт по центру листа.</li>
<li>Вокруг принта четыре метки совмещения (крест в круге). У всех трафаретов одной стороны они стоят одинаково. Под принтом подпись: футболка, сторона, номер трафарета, краска.</li>
<li>Метки и подпись на ткань не печатать.</li>
</ul>
<h2>Белая подложка (чёрная футболка, спина)</h2>
<ul>
<li>Подложка только под светло-голубым отражением. Она поджата на %s мм с каждой стороны, чтобы не выглядывать из-под голубого. Кусочки уже 0,8 мм в подложку не вошли: там голубой ляжет без неё.</li>
<li>Порядок: подложка, просушка, светло-голубой, белый.</li>
<li>Подложка и белый — одна краска и не пересекаются. Если удобнее, совместите их на одном трафарете: сначала он, просушка, потом светло-голубой. Тогда на спине 2 трафарета.</li>
<li>На белой футболке краски не соприкасаются, порядок любой.</li>
</ul>
<h2>Линии и просветы</h2>
<ul>
<li><b>Минимальная линия 0,8 мм, минимальный просвет 1,0 мм. Если ваша сетка держит меньше, скажите.</b></li>
<li>Исключение — буквы SERVICE в логотипе на груди: в S и E просвет 0,83 мм. Это рисунок фирменного знака, его не меняем.</li>
<li>Самые тонкие места на спине — полосы отражения (от 1,0 мм) и просветы между ними (от 1,1 мм). Не утончать и не «чистить».</li>
</ul>
<h2>Перед тиражом</h2>
<p>Пробный оттиск на белой и чёрной футболке: сверить цвет по Pantone, место и тонкие полосы отражения.</p>
{foot}</div>""" % (''.join(rows), mm(CHOKE)))
    pages.append("""<div class="page">
<h1 class="sec">Сублимация</h1>
<p class="lead">Только синтетика (полиэстер) и только белая футболка. На чёрную сублимация не ляжет: белого цвета у неё нет. Поэтому файл только для белой.</p>
<ul style="margin-top:3mm">
<li><b>Файл:</b> <span class="mono">sublimaciya/belaya-sublimaciya-list-a4-297x210mm.png</span> — лист А4 альбомный, 300 dpi, RGB, белый фон, без прозрачности. Тот же лист в PDF (вектор).</li>
<li>На листе спина %s × %s мм и под ней логотип груди %s × %s мм, оба 1:1. Поля %s мм, между принтами %s мм на разрез.</li>
<li><b>Файл прямой, зеркалит типография.</b></li>
<li>Цвета в sRGB. Под профиль своего принтера и бумаги переводите сами.</li>
<li>Тёмно-синий #102A83 в сублимации может выйти чуть светлее. Нужен пробный оттиск.</li>
</ul>
<h1 class="sec" style="margin-top:9mm">DTF — запасной вариант</h1>
<ul style="margin-top:3mm">
<li>Листы А4 альбомные, по одному на футболку: <span class="mono">dtf/belaya-dtf-list-a4-297x210mm</span> и <span class="mono">dtf/chernaya-dtf-list-a4-297x210mm</span>. PNG 300 dpi с прозрачным фоном и PDF.</li>
<li>Раскладка та же: спина сверху, логотип груди под ней. Файл прямой.</li>
<li>На чёрной футболке белый слой под цветом DTF печатает сам.</li>
</ul>
<h1 class="sec" style="margin-top:9mm">Про файлы</h1>
<ul style="margin-top:3mm">
<li>Исходники принтов 1:1 для своей раскладки: папки <span class="mono">belaya-futbolka</span> и <span class="mono">chernaya-futbolka</span> (SVG, PDF, EPS и PNG 300 dpi с прозрачным фоном).</li>
<li>Всё векторное, текст в кривых, обводок нет, шрифты не нужны. В SVG каждая краска в своей группе <span class="mono">ink-RRGGBB</span>.</li>
<li>В файлах для чёрной футболки белый — это краска, а не фон. Не удалять.</li>
<li>Папка <span class="mono">logotip</span> — фирменный логотип в оригинальном виде, для справки. На футболки идут файлы из папок футболок: на груди нагрудная версия логотипа, у неё волны разведены шире под ткань.</li>
<li>Папка <span class="mono">render</span> — как это выглядит на футболке.</li>
</ul>
{foot}</div>""" % (mm(bw), mm(bh), mm(cw), mm(ch), mm(A4_MARGIN), mm(A4_GAP)))
    body = ''.join(pg.replace('{foot}', foot.format(n=k + 1, total=len(pages))) for k, pg in enumerate(pages))
    return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>' + build.BASE_CSS + TZ_CSS + '</style></head><body>' + body + '</body></html>'


def readme(sizes, logo_wh, plates_out):
    (cw, ch), (bw, bh) = sizes['grud'], sizes['spina']
    lines = [
        'Футболки AQUA SERVICE «Бассейнщики» — файлы для печати',
        'Версия от %s' % DATE,
        '',
        'TZ-futbolki-basseynshchiki.pdf — техзадание: рендеры, где и какого размера печатать, цвета,',
        '  разделы «Шелкография», «Сублимация», «DTF».',
        '',
        'Размеры: грудь %s × %s мм, спина %s × %s мм (влезает на лист А4 альбомный с полями по %s мм).' % (mm(cw), mm(ch), mm(bw), mm(bh), mm(A4_MARGIN)),
        'Минимальная линия 0,8 мм, минимальный просвет 1,0 мм (кроме букв SERVICE в логотипе: 0,83 мм).',
        '',
        'shelkografiya/ — шелкография (хлопок): цветоделение, один файл на трафарет, .pdf и .svg.',
        '  Чёрным цветом, 1:1, лист А4 альбомный, принт по центру, метки совмещения, подпись с краской.',
        '  Метки и подпись на ткань не печатать.',
    ]
    for tee in ('belaya', 'chernaya'):
        lines.append('  %s-futbolka/' % tee)
        for t, side, n, total, name, color, what, kind in plates_out:
            if t != tee: continue
            ink = 'белая подложка' if kind == 'underbase' else ('белая' if color == kit.WHITE else '%s %s' % (PMS[color], color))
            lines.append('    %s  — %s, %d из %d: %s, %s' % (name, 'грудь' if side == 'grud' else 'спина', n, total, ink, what))
    lines += [
        '  Белая футболка: 3 трафарета, чёрная: 4. Подложку и белый на чёрной можно совместить в один трафарет.',
        '',
        'sublimaciya/ — сублимация (синтетика), только белая футболка: на чёрную сублимация не ложится.',
        '  belaya-sublimaciya-list-a4-297x210mm.png  лист А4, 300 dpi, RGB, белый фон, без прозрачности',
        '  belaya-sublimaciya-list-a4-297x210mm.pdf  тот же лист, вектор',
        '  Файл прямой, зеркалит типография. Тёмно-синий может выйти светлее: нужен пробный оттиск.',
        '',
        'dtf/ — DTF, запасной вариант: листы А4 альбомные, PNG 300 dpi с прозрачным фоном и PDF.',
        '  belaya-dtf-list-a4-297x210mm.*  и  chernaya-dtf-list-a4-297x210mm.*',
        '  На листе спина сверху, логотип груди под ней, поля %s мм, между ними %s мм на разрез. Файл прямой.' % (mm(A4_MARGIN), mm(A4_GAP)),
        '',
    ]
    for folder, title in (('belaya-futbolka', 'белая футболка'), ('chernaya-futbolka', 'чёрная футболка')):
        lines.append('%s/ — исходники принтов 1:1, %s' % (folder, title))
        for f, name, src, desc in PRINTS:
            if f != folder: continue
            w, h = mockup.svg_size_mm(os.path.join(PRINT_DIR, src))
            lines.append('  %s.*  %s, %s × %s мм' % (base_name(name, w, h), desc, mm(w), mm(h)))
        lines.append('')
    lines += [
        'У каждого исходника четыре файла:',
        '  .pdf  вектор, страница = размер принта 1:1',
        '  .svg  вектор, 1:1 в мм, каждая краска в своей группе ink-RRGGBB',
        '  .eps  вектор, 1:1, сделан из того же SVG',
        '  .png  300 dpi, 1:1, прозрачный фон',
        'Текст переведён в кривые, обводок нет, шрифты не нужны.',
        'В файлах для чёрной футболки белый — это краска, а не фон.',
        '',
        'logotip/ — фирменный логотип AQUA SERVICE целиком, как в исходнике (%s × %s мм, вектор, масштабируется без потерь)' % (mm(logo_wh[0]), mm(logo_wh[1])),
        '  logo-aquaservice-siniy.svg / .pdf / .eps  тёмно-синий #102A83, для светлого фона',
        '  logo-aquaservice-beliy.svg / .pdf / .eps  белый, для тёмного фона',
        '  Это справочные файлы, на футболки они не идут. На груди печатается нагрудная версия логотипа',
        '  (файлы *-grud-*): волны чуть тоньше и разведены шире, чтобы просветы между ними не забились краской.',
        '  Буквы и рамка как в оригинале. Мельче 70 мм нагрудный логотип не печатать.',
        '',
        'render/ — как это выглядит на футболке: белая и чёрная, перед и спина.',
        '',
        'Место на футболке M: логотип на левой груди, центр в %d мм от средней линии, верх на %d мм ниже шва горловины;' % (CHEST_FROM_CENTER, CHEST_BELOW_NECK),
        'спина по центру, верх на %d мм ниже шва горловины сзади. Подробно в ТЗ. Перед тиражом — пробный оттиск.' % BACK_BELOW_COLLAR,
    ]
    return '\r\n'.join(lines) + '\r\n'


def base_name(name, w, h):
    return '%s-%dx%dmm' % (name, round(w), round(h))


def main():
    os.makedirs(WORK, exist_ok=True)
    if os.path.isdir(OUT): shutil.rmtree(OUT)
    for d in ('belaya-futbolka', 'chernaya-futbolka', 'shelkografiya', 'sublimaciya', 'dtf', 'logotip', 'render'):
        os.makedirs(os.path.join(OUT, d))
    sizes = {}
    for folder, name, src, _ in PRINTS:
        sp = os.path.join(PRINT_DIR, src)
        w, h = mockup.svg_size_mm(sp)
        sizes['grud' if 'grud' in name else 'spina'] = (w, h)
        export(sp, os.path.join(OUT, folder, base_name(name, w, h)))
    plates_out = separations(os.path.join(OUT, 'shelkografiya'))
    a4_sheet('belaya', os.path.join(OUT, 'sublimaciya', 'belaya-sublimaciya-list-a4-297x210mm'), white_bg=True)
    for tee in ('belaya', 'chernaya'):
        a4_sheet(tee, os.path.join(OUT, 'dtf', '%s-dtf-list-a4-297x210mm' % tee))
    logo_wh = logo_files(os.path.join(OUT, 'logotip'))
    rend = renders(os.path.join(OUT, 'render'))
    hp = os.path.join(WORK, 'tz.html')
    open(hp, 'w', encoding='utf-8').write(tz_html(rend, sizes, plates_out))
    subprocess.run(['node', os.path.join(HERE, 'pdf.js'), hp, os.path.join(OUT, 'TZ-futbolki-basseynshchiki.pdf')], check=True, cwd=HERE)
    open(os.path.join(OUT, 'README.txt'), 'w', encoding='utf-8-sig', newline='').write(readme(sizes, logo_wh, plates_out))
    if os.path.exists(ZIP): os.remove(ZIP)
    with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED) as z:
        for root, _, files in os.walk(OUT):
            for f in sorted(files):
                p = os.path.join(root, f)
                z.write(p, os.path.join(ZIP_NAME, os.path.relpath(p, OUT)))
    print(OUT); print(ZIP)


if __name__ == '__main__':
    main()
