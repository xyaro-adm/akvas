# Полная сборка: принты (SVG) → наложение на фото → листы макетов (JPEG 90, ≤3000 px).
# Запуск: TEE_DIR=/папка/с/фото python3 build.py   (фото: w-front-2, w-back-1, b-front-2, b-back-2 .png)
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
    '02': dict(top=6, text='Волна из логотипа на всю ширину спины через лопатки. Три линии с толщиной как в логотипе, ниже они истончаются, под волной логотип.'),
    '03': dict(top=7, text='Слово, которым компания называет себя сама. Под ним отражение в воде, нарезанное волной из логотипа; сверху мелко AQUA SERVICE · Липецк.'),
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


def main():
    os.makedirs(WORK, exist_ok=True); os.makedirs(MAKET_DIR, exist_ok=True)
    res = prints.build()
    full = {}   # (concept, view) -> float image
    chest = {'w-front': os.path.join(PRINT_DIR, 'grud-logo-blue.svg'), 'b-front': os.path.join(PRINT_DIR, 'grud-logo-white.svg')}
    fronts = {}
    for key in ('w-front', 'b-front'):
        fronts[key], _ = mockup.mock(key, [('chest', chest[key])])
    backs = {}
    for k, (slug, name, _) in prints.CONCEPTS.items():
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
    for k, (slug, name, _) in prints.CONCEPTS.items():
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
<p class="meta muted">Спина: принт %s, верх на %s см ниже шва воротника · Белая футболка:%s · Чёрная футболка:%s · Грудь: логотип 8,5 см</p>
<div class="grid">%s</div>
<div class="foot"><span>AQUA SERVICE · фирменные футболки · варианты спины</span><span>Макет: принт в натуральную величину на футболке M (ширина 52 см)</span></div>
</div></body></html>''' % (BASE_CSS, PW, PW, k, html.escape(name), html.escape(META[k]['text']), size, META[k]['top'], ink_html(wv[2]), ink_html(bv[2]), ''.join(cells))
        hp = os.path.join(WORK, 'sheet-%s.html' % k)
        open(hp, 'w', encoding='utf-8').write(doc)
        jobs.append(dict(html=hp, out=os.path.join(MAKET_DIR, '%s-%s.jpg' % (k, slug)), w=2400, h=3000))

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
<p class="sub muted">На груди у всех логотип 8,5 см. Принт спины до 30 × 40 см, показан в натуральную величину на футболке M.</p>
%s
</div></body></html>''' % (BASE_CSS, OW, ''.join(rows))
    hp = os.path.join(WORK, 'obzor.html'); open(hp, 'w', encoding='utf-8').write(doc)
    jobs.append(dict(html=hp, out=os.path.join(MAKET_DIR, 'obzor.jpg'), w=3000, h=1460))

    # ---- перед крупно + врезка логотипа в увеличении
    FW, ZW = 990, 380
    cells = []
    for key, label, logo_txt in (('w-front', 'Белая футболка', 'синий #102A83'), ('b-front', 'Чёрная футболка', 'белый')):
        p = os.path.join(WORK, 'front-%s.jpg' % key)
        ph_h = save_panel(fronts[key], p, FW)
        ph = mockup.photo(key)
        rgba, lx, ly = mockup.place_chest(ph, chest[key])
        cxl, cyl = lx + rgba.shape[1] / 2, ly + rgba.shape[0] / 2
        half = int(7 * ph['ppc'])
        kz = 2.4
        z, _ = mockup.mock(key, [('chest', chest[key])], k=kz, crop=(int(cxl - half), int(cyl - half), int(cxl + half), int(cyl + half)))
        zp = os.path.join(WORK, 'zoom-%s.jpg' % key)
        zz = cv2.resize(mockup.to_u8(z), (ZW, ZW), interpolation=cv2.INTER_AREA)
        cv2.imwrite(zp, zz[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 95])
        # где врезка на кадре: квадрат 14×14 см вокруг логотипа
        fx = (cxl - half - CROP[0]) / (CROP[2] - CROP[0]) * FW
        fy = (cyl - half - CROP[1]) / (CROP[3] - CROP[1]) * ph_h
        fs = 2 * half / (CROP[2] - CROP[0]) * FW
        cells.append('''<div class="pair"><div class="ph"><img src="file://%s" width="%d" height="%d"><i class="box" style="left:%dpx;top:%dpx;width:%dpx;height:%dpx"></i></div>
<div class="side"><h2>%s</h2><img class="zoom" src="file://%s" width="%d" height="%d"><p>Логотип: %s</p></div></div>''' % (p, FW, ph_h, fx, fy, fs, fs, label, zp, ZW, ZW, logo_txt))
    doc = '''<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>%s
.sheet { width: 3000px; height: 1420px; padding: 60px 72px; }
h1 { font-size: 60px; font-weight: 650; letter-spacing: -.03em; }
.sub { margin-top: 14px; font-size: 27px; }
.wrap { margin-top: 40px; display: flex; justify-content: space-between; }
.pair { display: flex; gap: 28px; align-items: flex-start; }
.ph { position: relative; }
.ph img { border-radius: 14px; }
.box { position: absolute; border: 3px solid #2F64E0; border-radius: 8px; }
.side { width: %dpx; padding-top: 140px; }
.side h2 { font-size: 34px; font-weight: 600; margin-bottom: 18px; }
.zoom { border-radius: 12px; outline: 3px solid #2F64E0; outline-offset: -3px; }
.side p { margin-top: 14px; font-size: 25px; color: #4F5A68; line-height: 1.4; }
</style></head><body><div class="sheet">
<h1>Перед: логотип на левой груди</h1>
<p class="sub muted">Ширина 8,5 см. Центр на середине левой половины груди (12,5 см от середины), около 19 см вниз от плечевого шва. Справа увеличенный фрагмент.</p>
<div class="wrap">%s</div>
</div></body></html>''' % (BASE_CSS, ZW, ''.join(cells))
    hp = os.path.join(WORK, 'pered.html'); open(hp, 'w', encoding='utf-8').write(doc)
    jobs.append(dict(html=hp, out=os.path.join(MAKET_DIR, 'pered.jpg'), w=3000, h=1420))

    jp = os.path.join(WORK, 'jobs.json'); json.dump(jobs, open(jp, 'w'))
    subprocess.run(['node', os.path.join(HERE, 'shoot.js'), jp], check=True, cwd=HERE)


def fmt_cm(mm):
    v = round(mm / 10, 1)
    return ('%g' % v).replace('.', ',')


if __name__ == '__main__':
    main()
