# Пакет для типографии: футболки «Бассейнщики» (03), белая и чёрная.
# Берёт готовые принты из ../print (сначала: python3 prints.py 03), пишет ../tipografiya и архив рядом.
# Запуск: TEE_DIR=/папка/с/фото python3 tipografiya.py
import os, re, io, math, shutil, subprocess, zipfile, html, tempfile
import cv2
import cairosvg
from PIL import Image
import kit, mockup, build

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


# ---------------------------------------------------------------- ТЗ (A4, 2 страницы)
TZ_CSS = '''
@page { size: 210mm 297mm; margin: 0; }
html, body { background: #FFFFFF; }
.page { width: 210mm; height: 297mm; padding: 12mm 13mm 0; position: relative; overflow: hidden; break-after: page; }
.page:last-child { break-after: auto; }
h1 { font-size: 18pt; font-weight: 760; letter-spacing: -.01em; line-height: 1.1; }
h2 { font-size: 11pt; font-weight: 720; color: #102A83; margin: 5mm 0 1.8mm; }
p, li, td, th { font-size: 8.8pt; line-height: 1.38; }
.lead { font-size: 9.6pt; color: #4F5A68; margin-top: 2mm; max-width: 172mm; }
.grid { display: grid; grid-template-columns: 72mm 72mm; justify-content: center; gap: 2.5mm 6mm; margin-top: 4.5mm; }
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
.foot { position: absolute; bottom: 7mm; left: 13mm; right: 13mm; font-size: 7.5pt; color: #8A94A3; display: flex; justify-content: space-between; }
'''


def tz_html(rend, sizes):
    (cw, ch), (bw, bh) = sizes['grud'], sizes['spina']
    cells = ''.join('<div><img src="file://%s"><div class="cap">%s</div></div>' % (rend[n], c) for n, c in (
        ('belaya-pered', 'Белая, перед'), ('belaya-spina', 'Белая, спина'), ('chernaya-pered', 'Чёрная, перед'), ('chernaya-spina', 'Чёрная, спина')))
    color_rows = ''.join(
        '<tr><td><span class="sw" style="background:%s"></span></td><td><b>%s</b></td><td>%s</td><td class="mono">%s</td><td class="mono">%s</td><td>%s</td></tr>'
        % (hx, n, where, hx, cmyk, pms) for n, hx, where, cmyk, pms in COLORS)
    foot = '<div class="foot"><span>AQUA SERVICE · aquaservice.pro</span><span>ТЗ на печать футболок «Бассейнщики» · %s · стр. %%d из 2</span></div>' % DATE
    p1 = '''<div class="page">
<h1>Футболки «Бассейнщики»: ТЗ на печать</h1>
<p class="lead">Две футболки AQUA SERVICE, белая и чёрная. На груди логотип, на спине слово «БАССЕЙНЩИКИ» с отражением и адрес сайта. Все файлы лежат в папках рядом с этим ТЗ, что где — в README.txt.</p>
<div class="grid">%s</div>
<h2>Что печатаем</h2>
<table>
<tr><th style="width:24mm"></th><th>Белая футболка</th><th>Чёрная футболка</th></tr>
<tr><td><b>Грудь</b></td><td>Логотип %s × %s мм, 1 краска: тёмно-синий</td><td>Логотип %s × %s мм, 1 краска: белый</td></tr>
<tr><td><b>Спина</b></td><td>Принт %s × %s мм, 2 краски: тёмно-синий + ярко-синий</td><td>Принт %s × %s мм, 2 краски: белый + светло-голубой</td></tr>
<tr><td><b>Белая подложка</b></td><td>Не нужна</td><td>В шелкографии нужна под светло-голубой (отдельный трафарет). В DTF белый слой печатается сам.</td></tr>
<tr><td><b>Файлы</b></td><td>папка <span class="mono">belaya-futbolka</span></td><td>папка <span class="mono">chernaya-futbolka</span></td></tr>
</table>
%s</div>''' % (cells, mm(cw), mm(ch), mm(cw), mm(ch), mm(bw), mm(bh), mm(bw), mm(bh), foot % 1)
    p2 = '''<div class="page">
<h2 style="margin-top:0">Где печатать (размер M), мм</h2>
<div class="flats">%s%s</div>
<p class="note">Схема футболки примерная, размеры принтов и отступы точные. Место одно и то же на белой и чёрной футболке.</p>
<ul style="margin-top:2mm">
<li><b>Грудь.</b> Логотип %s × %s мм на левой стороне груди того, кто носит (на разложенной футболке лицом к вам — справа). Центр логотипа в %d мм от средней линии. Верх логотипа на %d мм ниже нижней точки шва горловины.</li>
<li><b>Спина.</b> Принт %s × %s мм по центру, верх на %d мм ниже шва горловины сзади.</li>
<li><b>S и XL.</b> Печатать тем же размером. Нагрудный логотип ставить по середине левой половины груди, отступы сверху те же. Уменьшать принты не нужно: тонкие полосы отражения уже 0,8 мм. Спину на XL можно увеличить до 110 %%.</li>
</ul>
<h2>Цвета</h2>
<table>
<tr><th style="width:6mm"></th><th>Цвет</th><th>Где</th><th>HEX</th><th>CMYK</th><th>Pantone Coated</th></tr>
%s
</table>
<p class="note">CMYK (ISO Coated v2) и Pantone даны примерно, сверить по веерам. Главный ориентир — HEX и пробный оттиск. Сами футболки (белая и чёрная) не печатаются.</p>
<h2>Как печатать</h2>
<ul>
<li><b>Рекомендуем DTF.</b> Держит тонкие полосы отражения (0,8 мм) и мелкий адрес, белая подложка на чёрной футболке печатается сама, цена не зависит от числа красок. Для DTF есть PNG 300 dpi с прозрачным фоном.</li>
<li><b>Шелкография тоже подходит</b>, на большом тираже она выгоднее. Белая: 1 трафарет на груди и 2 на спине. Чёрная: белый на груди, на спине белая подложка + белый + светло-голубой. Сетка должна держать линию 0,8 мм и просвет 0,7 мм.</li>
<li><b>Перед тиражом — пробный оттиск</b> на белой и чёрной футболке: сверить цвет, место и тонкие полосы.</li>
</ul>
<h2>Про файлы</h2>
<ul>
<li>Масштаб 1:1, ничего не масштабировать. PDF, SVG и EPS векторные, текст в кривых, обводок нет, шрифты не нужны.</li>
<li>Каждая краска — свой цвет заливки, в SVG ещё и своя группа <span class="mono">ink-RRGGBB</span>.</li>
<li>В файлах для чёрной футболки белый — это краска, а не фон. Не удалять.</li>
<li>Самые тонкие места — полосы отражения под словом: от 0,8 мм, просветы от 0,7 мм. Не утончать и не «чистить».</li>
<li>Папка <span class="mono">logotip</span> — фирменный логотип в оригинальном виде, для справки. На футболки идут только файлы из папок футболок: на груди нагрудная версия логотипа, у неё волны разведены шире под ткань.</li>
</ul>
%s</div>''' % (flat('front'), flat('back'), mm(cw), mm(ch), CHEST_FROM_CENTER, CHEST_BELOW_NECK, mm(bw), mm(bh), BACK_BELOW_COLLAR, color_rows, foot % 2)
    return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>' + build.BASE_CSS + TZ_CSS + '</style></head><body>' + p1 + p2 + '</body></html>'


def readme(sizes, logo_wh):
    (cw, ch), (bw, bh) = sizes['grud'], sizes['spina']
    lines = [
        'Футболки AQUA SERVICE «Бассейнщики» — файлы для печати',
        'Версия от %s' % DATE,
        '',
        'TZ-futbolki-basseynshchiki.pdf — техзадание: рендеры, где и какого размера печатать, цвета, способ печати.',
        '',
    ]
    for folder, title in (('belaya-futbolka', 'белая футболка'), ('chernaya-futbolka', 'чёрная футболка')):
        lines.append('%s/ — %s' % (folder, title))
        for f, name, src, desc in PRINTS:
            if f != folder: continue
            w, h = mockup.svg_size_mm(os.path.join(PRINT_DIR, src))
            lines.append('  %s.*  %s, %s × %s мм' % (base_name(name, w, h), desc, mm(w), mm(h)))
        lines.append('')
    lines += [
        'У каждого принта четыре файла:',
        '  .pdf  вектор, страница = размер принта 1:1',
        '  .svg  вектор, 1:1 в мм, каждая краска в своей группе ink-RRGGBB',
        '  .eps  вектор, 1:1, сделан из того же SVG',
        '  .png  300 dpi, 1:1, прозрачный фон (для DTF)',
        'Текст переведён в кривые, обводок нет, шрифты не нужны.',
        'В файлах для чёрной футболки белый — это краска, а не фон.',
        '',
        'logotip/ — фирменный логотип AQUA SERVICE целиком, как в исходнике (%s × %s мм, вектор, масштабируется без потерь)' % (mm(logo_wh[0]), mm(logo_wh[1])),
        '  logo-aquaservice-siniy.svg / .pdf / .eps  тёмно-синий #102A83, для светлого фона',
        '  logo-aquaservice-beliy.svg / .pdf / .eps  белый, для тёмного фона',
        '  Это справочные файлы, на футболки они не идут. На груди печатается нагрудная версия логотипа',
        '  (файлы *-grud-logo-*): волны чуть тоньше и разведены шире, чтобы просветы между ними не забились краской.',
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
    for d in ('belaya-futbolka', 'chernaya-futbolka', 'logotip', 'render'):
        os.makedirs(os.path.join(OUT, d))
    sizes = {}
    for folder, name, src, _ in PRINTS:
        sp = os.path.join(PRINT_DIR, src)
        w, h = mockup.svg_size_mm(sp)
        sizes['grud' if 'grud' in name else 'spina'] = (w, h)
        export(sp, os.path.join(OUT, folder, base_name(name, w, h)))
    logo_wh = logo_files(os.path.join(OUT, 'logotip'))
    rend = renders(os.path.join(OUT, 'render'))
    hp = os.path.join(WORK, 'tz.html')
    open(hp, 'w', encoding='utf-8').write(tz_html(rend, sizes))
    subprocess.run(['node', os.path.join(HERE, 'pdf.js'), hp, os.path.join(OUT, 'TZ-futbolki-basseynshchiki.pdf')], check=True, cwd=HERE)
    open(os.path.join(OUT, 'README.txt'), 'w', encoding='utf-8-sig', newline='').write(readme(sizes, logo_wh))
    if os.path.exists(ZIP): os.remove(ZIP)
    with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED) as z:
        for root, _, files in os.walk(OUT):
            for f in sorted(files):
                p = os.path.join(root, f)
                z.write(p, os.path.join(ZIP_NAME, os.path.relpath(p, OUT)))
    print(OUT); print(ZIP)


if __name__ == '__main__':
    main()
