# Полная сборка: принты (SVG) → наложение на фото → листы макетов (JPEG 90, ≤3000 px).
# Запуск: TEE_DIR=/папка/с/фото python3 build.py          все 6 концепций, лист obzor.jpg
#         TEE_DIR=/папка/с/фото python3 build.py 02 03    выбранные концепции, лист obzor-2.jpg
#         (фото: w-front-2, w-back-1, b-front-2, b-back-2 .png)
import os, sys, json, subprocess, tempfile, html
import numpy as np
import cv2
import prints, mockup, kit

HERE = os.path.dirname(os.path.abspath(__file__))
PRINT_DIR = os.path.abspath(prints.OUT)
MAKET_DIR = os.path.abspath(os.path.join(HERE, '..', 'maket'))
WORK = os.environ.get('WORK_DIR', os.path.join(tempfile.gettempdir(), 'futbolki-build'))

# где стоит принт: верхний край, см ниже шва воротника по центру спины
META = {
    '01': dict(top=7, text='Инженерная схема бассейна: фильтрация, нагрев, химия и долив сходятся пунктиром в один контроллер. Внизу логотип и «Весь бассейн в одном устройстве».'),
    '02': dict(top=8, text='Волна из логотипа на всю ширину спины через лопатки. Три линии с толщиной как в логотипе, ниже они истончаются, под волной логотип того же размера, что на груди.'),
    '03': dict(top=8, text='Слово, которым компания называет себя сама. Под ним отражение в воде, нарезанное волной из логотипа. Сверху адрес сайта aquaservice.pro между двумя волнами из логотипа.'),
    '04': dict(top=7, text='Световая сетка, как на дне бассейна в солнечный день, в контуре чаши. Под ней логотип.'),
    '05': dict(top=5, text='Для монтажников на объекте: крупный логотип под воротником, услуги и адрес сайта. Одна краска, читается издалека.'),
    '06': dict(top=4, text='Минимализм: разметка дна бассейна, полоса с Т-окончанием вниз по спине, чуть колышется, как сквозь воду. Логотип у воротника.'),
}
CROP = (58, 250, 1758, 2070)   # общая рамка кадра футболки на всех фото
FONT_CSS = '''
@font-face { font-family: 'Inter Tight'; font-weight: 100 900; src: url(file://{d}/inter-tight-cyrillic-wght-normal.woff2) format('woff2'); unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116; }
@font-face { font-family: 'Inter Tight'; font-weight: 100 900; src: url(file://{d}/inter-tight-latin-wght-normal.woff2) format('woff2'); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Inter Tight'; font-weight: 100 900; src: url(file://{d}/inter-tight-l-wght-normal.woff2) format('woff2'); unicode-range: U+006C; }
'''.replace('{d}', kit.FONT_DIR)
BASE_CSS = FONT_CSS + '''
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #F4F5F7; color: #0C1424; font-family: 'Inter Tight', sans-serif; -webkit-font-smoothing: antialiased; }
.sheet { position: relative; overflow: hidden; }
img { display: block; }
.k { color: #102A83; }
.muted { color: #4F5A68; }
.sw { display: inline-block; width: .9em; height: .9em; border-radius: 50%; vertical-align: -.1em; margin: 0 .25em 0 .5em; box-shadow: inset 0 0 0 1.5px rgba(12,20,36,.25); }
.tag { font-weight: 600; letter-spacing: .01em; }
'''


def save_panel(img_f, path, w):
    x0, y0, x1, y1 = CROP
    crop = mockup.to_u8(img_f[y0:y1, x0:x1])
    h = int(round(w * (y1 - y0) / (x1 - x0)))
    out = cv2.resize(crop, (w, h), interpolation=cv2.INTER_AREA)
    cv2.imwrite(path, out[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 95])
    return h


def ink_html(inks):
    names = {kit.NAVY: 'синий', kit.ACCENT: 'акцентный', kit.LIGHT: 'светлый', kit.WHITE: 'белый'}
    return ''.join('<span class="sw" style="background:%s"></span>%s' % (c, names[c]) for c in inks)


def main(keys=None):
    os.makedirs(WORK, exist_ok=True); os.makedirs(MAKET_DIR, exist_ok=True)
    res = prints.build(keys)
    concepts = {k: v for k, v in prints.CONCEPTS.items() if not keys or k in keys}
    chest_cm = fmt_cm(prints.CHEST_W)
    full = {}   # (concept, view) -> float image
    chest = {'w-front': os.path.join(PRINT_DIR, 'grud-logo-blue.svg'), 'b-front': os.path.join(PRINT_DIR, 'grud-logo-white.svg')}
    fronts = {}
    for key in ('w-front', 'b-front'):
        fronts[key], _ = mockup.mock(key, [('chest', chest[key])])
    backs = {}
    for k, (slug, name, _) in concepts.items():
        for key, var in (('w-back', 'white-tee'), ('b-back', 'black-tee')):
            svg = os.path.join(PRINT_DIR, 'back-%s-%s-%s.svg' % (k, slug, var))
            backs[(k, key)], _ = mockup.mock(key, [('back', svg, META[k]['top'])])
            print('mockup', k, key)
    # полноразмерные копии для проверки
    for key, img in fronts.items():
        cv2.imwrite(os.path.join(WORK, 'full-%s.png' % key), mockup.to_u8(img)[..., ::-1])
    for (k, key), img in backs.items():
        cv2.imwrite(os.path.join(WORK, 'full-%s-%s.png' % (k, key)), mockup.to_u8(img)[..., ::-1])

    jobs = []
    # ---- листы по концепциям: 2400×3000
    PW = 1084
    for k, (slug, name, _) in concepts.items():
        cells = []
        for key, label, img in [('w-front', 'Белая · перед', fronts['w-front']), ('w-back', 'Белая · спина', backs[(k, 'w-back')]),
                                ('b-front', 'Чёрная · перед', fronts['b-front']), ('b-back', 'Чёрная · спина', backs[(k, 'b-back')])]:
            p = os.path.join(WORK, 'panel-%s-%s.jpg' % (k, key))
            ph = save_panel(img, p, PW)
            cells.append('<figure><img src="file://%s" width="%d" height="%d"><figcaption>%s</figcaption></figure>' % (p, PW, ph, label))
        wv = res['back-%s-%s-white-tee.svg' % (k, slug)]; bv = res['back-%s-%s-black-tee.svg' % (k, slug)]
        size = '%s × %s см' % (fmt_cm(wv[0]), fmt_cm(wv[1]))
        doc = '''<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>%s
.sheet { width: 2400px; height: 3000px; padding: 84px 96px; }
h1 { font-size: 76px; font-weight: 650; letter-spacing: -.03em; line-height: 1; }
h1 .n { color: #2F64E0; margin-right: .3em; }
.lead { margin-top: 26px; font-size: 34px; line-height: 1.35; max-width: 1900px; }
.meta { margin-top: 22px; font-size: 27px; line-height: 1.5; }
.grid { margin-top: 44px; display: grid; grid-template-columns: %dpx %dpx; gap: 30px 40px; }
figure img { border-radius: 14px; }
figcaption { margin-top: 12px; font-size: 26px; font-weight: 500; color: #4F5A68; }
.foot { position: absolute; left: 96px; right: 96px; bottom: 44px; font-size: 22px; color: #97A3AD; display: flex; justify-content: space-between; }
</style></head><body><div class="sheet">
<h1><span class="n">%s</span>%s</h1>
<p class="lead">%s</p>
<p class="meta muted">Спина: принт %s, верх на %s см ниже шва воротника · Белая футболка:%s · Чёрная футболка:%s · Грудь: логотип %s см</p>
<div class="grid">%s</div>
<div class="foot"><span>AQUA SERVICE · фирменные футболки · варианты спины</span><span>Макет: принт в натуральную величину на футболке M (ширина 52 см)</span></div>
</div></body></html>''' % (BASE_CSS, PW, PW, k, html.escape(name), html.escape(META[k]['text']), size, META[k]['top'], ink_html(wv[2]), ink_html(bv[2]), chest_cm, ''.join(cells))
        hp = os.path.join(WORK, 'sheet-%s.html' % k)
        open(hp, 'w', encoding='utf-8').write(doc)
        jobs.append(dict(html=hp, out=os.path.join(MAKET_DIR, '%s-%s.jpg' % (k, slug)), w=2400, h=3000))

    if keys:
        jobs.append(selection_sheet(concepts, fronts, backs, res, chest_cm))
    else:
        jobs.append(overview_sheet(backs, chest_cm))
    jobs.append(front_sheet(fronts, chest, chest_cm))
    jp = os.path.join(WORK, 'jobs.json'); json.dump(jobs, open(jp, 'w'))
    subprocess.run(['node', os.path.join(HERE, 'shoot.js'), jp], check=True, cwd=HERE)


def overview_sheet(backs, chest_cm):
    # ---- обзор: 6 спин × 2 цвета, 3000 px
    OW = 452
    rows = []
    for key, title in (('w-back', 'Белая футболка'), ('b-back', 'Чёрная футболка')):
        cells = []
        for k, (slug, name, _) in prints.CONCEPTS.items():
            p = os.path.join(WORK, 'ov-%s-%s.jpg' % (k, key))
            ph = save_panel(backs[(k, key)], p, OW)
            cells.append('<figure><img src="file://%s" width="%d" height="%d"><figcaption><b>%s</b> %s</figcaption></figure>' % (p, OW, ph, k, html.escape(name)))
        rows.append('<h2>%s</h2><div class="row">%s</div>' % (title, ''.join(cells)))
    doc = '''<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>%s
.sheet { width: 3000px; height: 1460px; padding: 64px 72px; }
h1 { font-size: 60px; font-weight: 650; letter-spacing: -.03em; }
.sub { margin-top: 14px; font-size: 27px; }
h2 { margin: 40px 0 16px; font-size: 30px; font-weight: 600; }
.row { display: grid; grid-template-columns: repeat(6, %dpx); justify-content: space-between; }
figure img { border-radius: 10px; }
figcaption { margin-top: 10px; font-size: 25px; font-weight: 500; }
figcaption b { color: #2F64E0; font-weight: 650; margin-right: .3em; }
</style></head><body><div class="sheet">
<h1>Футболки AQUA SERVICE: шесть вариантов спины</h1>
<p class="sub muted">На груди у всех логотип %s см. Принт спины до 30 × 40 см, показан в натуральную величину на футболке M.</p>
%s
</div></body></html>''' % (BASE_CSS, OW, chest_cm, ''.join(rows))
    hp = os.path.join(WORK, 'obzor.html'); open(hp, 'w', encoding='utf-8').write(doc)
    return dict(html=hp, out=os.path.join(MAKET_DIR, 'obzor.jpg'), w=3000, h=1460)


def front_sheet(fronts, chest, chest_cm):
    # ---- перед крупно + врезка логотипа в увеличении + сравнение волн логотипа
    FW, ZW = 990, 380
    cells = []
    for key, label, logo_txt in (('w-front', 'Белая футболка', 'синий #102A83'), ('b-front', 'Чёрная футболка', 'белый')):
        p = os.path.join(WORK, 'front-%s.jpg' % key)
        ph_h = save_panel(fronts[key], p, FW)
        ph = mockup.photo(key)
        rgba, lx, ly = mockup.place_chest(ph, chest[key])
        cxl, cyl = lx + rgba.shape[1] / 2, ly + rgba.shape[0] / 2
        half = int(6 * ph['ppc'])
        kz = 2.8
        z, _ = mockup.mock(key, [('chest', chest[key])], k=kz, crop=(int(cxl - half), int(cyl - half), int(cxl + half), int(cyl + half)))
        zp = os.path.join(WORK, 'zoom-%s.jpg' % key)
        zz = cv2.resize(mockup.to_u8(z), (ZW, ZW), interpolation=cv2.INTER_AREA)
        cv2.imwrite(zp, zz[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 95])
        # где врезка на кадре: квадрат 12×12 см вокруг логотипа
        fx = (cxl - half - CROP[0]) / (CROP[2] - CROP[0]) * FW
        fy = (cyl - half - CROP[1]) / (CROP[3] - CROP[1]) * ph_h
        fs = 2 * half / (CROP[2] - CROP[0]) * FW
        cells.append('<div class="pair"><div class="ph"><img src="file://%s" width="%d" height="%d"><i class="box" style="left:%dpx;top:%dpx;width:%dpx;height:%dpx"></i></div>'
                     '<div class="side"><h2>%s</h2><img class="zoom" src="file://%s" width="%d" height="%d"><p>Логотип: %s<br>Врезка: 12 × 12 см</p></div></div>'
                     % (p, FW, ph_h, fx, fy, fs, fs, label, zp, ZW, ZW, logo_txt))
    cards = []
    for var, title, note in (('original', 'Оригинал', 'Исходный SVG без изменений.'),
                             ('textile', 'Нагрудная версия', 'Те же три волны: чуть тоньше (%g вместо 71 ед.), крайние отодвинуты от средней на %g ед. Буквы и рамка не тронуты.' % kit.LOGO_VARIANTS['textile'])):
        imgs, st = logo_compare(var)
        cards.append('<div class="card"><h3>%s</h3><div class="cmp"><img src="file://%s" width="300" height="%d">'
                     '<div class="crops"><p class="cap">Волны в увеличении, как в файле</p><img src="file://%s" width="%d" height="%d">'
                     '<p class="cap">Если краска растечётся на 0,15 мм с каждой стороны</p><img src="file://%s" width="%d" height="%d"></div></div>'
                     '<p class="num">При ширине %s см: просвет между волнами <b>%s–%s мм</b> (обычно %s), волна %s мм.</p><p class="note">%s</p></div>'
                     % (title, imgs[0][0], imgs[0][2], imgs[1][0], imgs[1][1], imgs[1][2], imgs[2][0], imgs[2][1], imgs[2][2],
                        chest_cm, fmt_mm(st['min']), fmt_mm(st['max']), fmt_mm(st['med']), fmt_mm(st['stroke']), note))
    css = '''
.sheet { width: 3000px; height: 2240px; padding: 60px 72px; }
h1 { font-size: 60px; font-weight: 650; letter-spacing: -.03em; }
.sub { margin-top: 14px; font-size: 27px; line-height: 1.4; }
.wrap { margin-top: 36px; display: flex; justify-content: space-between; }
.pair { display: flex; gap: 28px; align-items: flex-start; }
.ph { position: relative; }
.ph img { border-radius: 14px; }
.box { position: absolute; border: 3px solid #2F64E0; border-radius: 8px; }
.side { width: %dpx; padding-top: 140px; }
.side h2 { font-size: 34px; font-weight: 600; margin-bottom: 18px; }
.zoom { border-radius: 12px; outline: 3px solid #2F64E0; outline-offset: -3px; }
.side p { margin-top: 14px; font-size: 25px; color: #4F5A68; line-height: 1.4; }
h2.sec { margin-top: 44px; font-size: 40px; font-weight: 650; letter-spacing: -.02em; }
.cards { margin-top: 22px; display: flex; gap: 40px; }
.card { flex: 1; background: #fff; border-radius: 16px; padding: 30px 34px; }
.card h3 { font-size: 32px; font-weight: 650; margin-bottom: 18px; }
.cmp { display: flex; gap: 34px; align-items: flex-start; }
.crops img { display: block; border: 1px solid #E3E6EA; border-radius: 6px; }
.cap { font-size: 21px; color: #4F5A68; margin: 0 0 8px; }
.crops img + .cap { margin-top: 16px; }
.num { margin-top: 20px; font-size: 26px; }
.num b { font-weight: 650; }
.note { margin-top: 6px; font-size: 23px; color: #4F5A68; line-height: 1.4; }
''' % ZW
    doc = ('<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>' + BASE_CSS + css + '</style></head><body>') + ('<div class="sheet">'
           '<h1>Перед: логотип на левой груди</h1>'
           '<p class="sub muted">Ширина знака %s см. Центр на середине левой половины груди (12,5 см от середины), верх на 3 см ниже нижней точки горловины. Справа увеличенный фрагмент.</p>'
           '<div class="wrap">%s</div>'
           '<h2 class="sec">Волны в нагрудном логотипе</h2>'
           '<p class="sub muted">При шелкографии просвет уже ~1 мм зарастает: краска растекается, особенно поверх белой подложки. В оригинальном знаке шириной 7 см волны почти сливаются, поэтому на груди они тоньше и разведены до просвета от 1 мм.</p>'
           '<div class="cards">%s</div></div></body></html>') % (chest_cm, ''.join(cells), ''.join(cards))
    hp = os.path.join(WORK, 'pered.html'); open(hp, 'w', encoding='utf-8').write(doc)
    return dict(html=hp, out=os.path.join(MAKET_DIR, 'pered.jpg'), w=3000, h=2240)


def logo_compare(variant, ppm=40, spread_mm=0.15):
    """Картинки для сравнения волн: логотип целиком, волны как в файле, волны с растеканием краски. И замеры просвета."""
    import cairosvg
    w = prints.CHEST_W; h = w * kit.LOGO_RATIO
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %g %g"><rect width="999" height="999" fill="#fff"/>'
           '<path d="%s" fill="#000" fill-rule="evenodd"/></svg>') % (w * ppm, h * ppm, w, h, kit.logo_d(0, 0, w, variant))
    a = cv2.imdecode(np.frombuffer(cairosvg.svg2png(bytestring=svg.encode()), np.uint8), cv2.IMREAD_GRAYSCALE)
    ink = (a < 128).astype(np.uint8)
    k = w / kit.LOGO_BOX[2]
    ux = lambda u: int(round((u - kit.LOGO_BOX[0]) * k * ppm))
    uy = lambda u: int(round((u - kit.LOGO_BOX[1]) * k * ppm))
    band = ink[uy(3180):uy(3790), ux(800):ux(4680)]
    # замер: в каждом столбце три волны, просвет = диаметр наибольшего круга между соседними
    dt = cv2.distanceTransform((1 - band).astype(np.uint8), cv2.DIST_L2, 5)
    gaps = []
    for x in range(0, band.shape[1], 3):
        idx = np.where(band[:, x])[0]
        if len(idx) == 0: continue
        runs = np.split(idx, np.where(np.diff(idx) > 1)[0] + 1)
        if len(runs) != 3: continue
        gaps += [2 * dt[r0[-1] + 1:r1[0], x].max() / ppm for r0, r1 in zip(runs, runs[1:])]
    gaps = np.array(gaps)
    st = dict(min=gaps.min(), max=gaps.max(), med=float(np.median(gaps)), stroke=kit.LOGO_VARIANTS[variant][0] * k)
    navy = np.array([0x83, 0x2A, 0x10], np.uint8)  # BGR
    def colorize(m):
        o = np.full(m.shape + (3,), 255, np.uint8); o[m > 0] = navy; return o
    out = []
    whole = cv2.resize(colorize(ink), (300, int(300 * h / w)), interpolation=cv2.INTER_AREA)
    p0 = os.path.join(WORK, 'cmp-%s-logo.png' % variant); cv2.imwrite(p0, whole); out.append((p0, 300, whole.shape[0]))
    crop = ink[uy(3190):uy(3780), ux(820):ux(2780)]
    r = int(round(spread_mm * ppm))
    spread = cv2.dilate(crop, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
    for nm, m in (('file', crop), ('spread', spread)):
        CW = 860; ch = int(CW * m.shape[0] / m.shape[1])
        im = cv2.resize(colorize(m), (CW, ch), interpolation=cv2.INTER_AREA)
        pp = os.path.join(WORK, 'cmp-%s-%s.png' % (variant, nm)); cv2.imwrite(pp, im); out.append((pp, CW, ch))
    return out, st


def selection_sheet(concepts, fronts, backs, res, chest_cm):
    # ---- выбранные концепции: строка на концепцию, белая и чёрная, перед и спина
    CW = 690
    rows = []
    for k, (slug, name, _) in concepts.items():
        cells = []
        for key, label, img in [('w-front', 'Белая · перед', fronts['w-front']), ('w-back', 'Белая · спина', backs[(k, 'w-back')]),
                                ('b-front', 'Чёрная · перед', fronts['b-front']), ('b-back', 'Чёрная · спина', backs[(k, 'b-back')])]:
            p = os.path.join(WORK, 'sel-%s-%s.jpg' % (k, key))
            ph = save_panel(img, p, CW)
            cells.append('<figure><img src="file://%s" width="%d" height="%d"><figcaption>%s</figcaption></figure>' % (p, CW, ph, label))
        wv = res['back-%s-%s-white-tee.svg' % (k, slug)]
        rows.append('<h2><span class="n">%s</span>%s <span class="meta">спина %s × %s см, верх на %s см ниже шва воротника</span></h2><div class="row">%s</div>'
                    % (k, html.escape(name), fmt_cm(wv[0]), fmt_cm(wv[1]), META[k]['top'], ''.join(cells)))
    css = '''
.sheet { width: 3000px; height: 2000px; padding: 64px 72px; }
h1 { font-size: 60px; font-weight: 650; letter-spacing: -.03em; }
.sub { margin-top: 14px; font-size: 27px; }
h2 { margin: 44px 0 18px; font-size: 40px; font-weight: 650; letter-spacing: -.02em; }
h2 .n { color: #2F64E0; margin-right: .3em; }
h2 .meta { font-size: 26px; font-weight: 500; color: #4F5A68; letter-spacing: 0; margin-left: .6em; }
.row { display: grid; grid-template-columns: repeat(4, %dpx); justify-content: space-between; }
figure img { border-radius: 12px; }
figcaption { margin-top: 10px; font-size: 24px; font-weight: 500; color: #4F5A68; }
''' % CW
    doc = ('<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>' + BASE_CSS + css + '</style></head><body>') + ('<div class="sheet">'
           '<h1>Футболки AQUA SERVICE: выбранные варианты</h1>'
           '<p class="sub muted">На груди логотип %s см. Спина показана в натуральную величину на футболке M (ширина 52 см).</p>%s</div></body></html>'
           ) % (chest_cm, ''.join(rows))
    hp = os.path.join(WORK, 'obzor-2.html'); open(hp, 'w', encoding='utf-8').write(doc)
    return dict(html=hp, out=os.path.join(MAKET_DIR, 'obzor-2.jpg'), w=3000, h=2000)


def fmt_cm(mm):
    v = round(mm / 10, 1)
    return ('%g' % v).replace('.', ',')


def fmt_mm(mm):
    return ('%.2f' % mm).replace('.', ',')


if __name__ == '__main__':
    main(sys.argv[1:] or None)
