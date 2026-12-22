# Сборка: принты (prikol.py) → наложение на фото футболок (mockup.py из ../../futbolki/src) → листы JPEG 90.
# Запуск: FONTSOURCE_DIR=.../@fontsource TEE_DIR=/папка/с/фото python3 make_sheets.py [01 05 ...]
#   фото: w-front-2, w-back-1, b-front-2, b-back-2 .png (те же, что для фирменных футболок)
import os, sys, json, subprocess, tempfile, html
import numpy as np
import cv2
import cairosvg
import prikol                                   # добавляет ../../futbolki/src в sys.path
import mockup
import build as base                            # общий стиль листов и кадрирование из фирменных футболок

HERE = os.path.dirname(os.path.abspath(__file__))
BASE_SRC = os.path.abspath(os.path.join(HERE, '..', '..', 'futbolki', 'src'))
MAKET_DIR = os.path.abspath(os.path.join(HERE, '..', 'maket'))
WORK = os.environ.get('WORK_DIR', os.path.join(tempfile.gettempdir(), 'futbolki-prikol-build'))

TEXT = {
    '01': 'Идея бати. Жирный гротеск во всю грудь, белым по чёрному, без картинок: у Balenciaga бренд держится на одном слове, у нас на бассейне.',
    '02': 'Хлорка вместо Celine. То же плотное слово-логотип из прямых букв, чёрным по белому. C, L и INE на месте, глаз сначала видит бренд, потом чувствует запах бассейна.',
    '03': 'Фильтр вместо Vuitton. Шахматный узор как у монограммы, но из своих значков: капля, волны, кран, спасательный круг. Букв LV и их цветочков нет, бренд узнаётся по ритму и золоту на чёрном.',
    '04': 'Скиммер в красной плашке. Белый косой гротеск в красном прямоугольнике узнаётся с другого конца улицы. Буквы — это просто ткань, краска одна.',
    '05': 'Кавычки Off-White. Спереди скромное "POOL", на спине диагональные полосы, "FOR SWIMMING" и c/o AQUA SERVICE на месте подписи дизайнера.',
    '06': 'Термы вместо Hermès, то есть подогрев. Оранжевый, засечный шрифт, PARIS внизу. Вместо кареты свой значок: пар над водой. Маленьким на груди, как носят тихую роскошь.',
    '07': 'Valve — кран. Римские капители красным, как у Valentino, а под ними GARAVANNI: от ванны.',
    '08': 'Dosing — дозирование химии, ровно то, чем занят контроллер в бассейне. Широкий гротеск во всю грудь, амперсанд на месте.',
}
TEE = {'white': 'белая', 'black': 'чёрная'}
FOCUS = {'03': ((131.0, 120.0), 27.0)}   # врезка: куда смотреть (мм от угла принта) и ширина участка, см; у LOUIS FILTRON — на надпись
TEE_BG = {'white': '#F1F1EF', 'black': '#1A1A1C'}


def mock(key, layers_spec, crop=None, k=1.0):
    """layers_spec: [(svg, ('center', верх_см) | ('chest', от_середины_см, ниже_шва_см))] → (float sRGB, слои).
    crop=(x0, y0, x1, y1) в координатах фото и увеличение k — для врезки «крупно на ткани» (вектор перерисовывается)."""
    ph = mockup.photo(key)
    layers = []
    for svg, pl in layers_spec:
        if pl[0] == 'center':
            layers.append(mockup.place_back(ph, svg, pl[1]))
        else:
            layers.append(mockup.place_chest(ph, svg, pl[1], pl[2]))
    rgb, mask = ph['rgb'], ph['mask'].astype(np.float32)
    used = layers
    if crop:
        x0, y0, x1, y1 = crop
        size = (int(round((x1 - x0) * k)), int(round((y1 - y0) * k)))
        rgb = cv2.resize(rgb[y0:y1, x0:x1], size, interpolation=cv2.INTER_CUBIC)
        mask = cv2.resize(mask[y0:y1, x0:x1], size, interpolation=cv2.INTER_LINEAR)
        used = []
        for (rgba, lx, ly), (svg, _) in zip(layers, layers_spec):
            wmm, _ = mockup.svg_size_mm(svg)
            used.append((mockup.render_svg(svg, wmm / 10 * ph['ppc'] * k), (lx - x0) * k, (ly - y0) * k))
    mask = cv2.erode((mask > 0.5).astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32)
    mask = cv2.GaussianBlur(mask, (0, 0), 0.8)
    return mockup.composite(rgb, mask, ph['tee'], used, k=k, dstd=ph['dstd']), layers


def detail_crop(key, spec, out_w, max_h, focus=None, width_cm=None):
    """Участок ткани для врезки «крупно»: весь принт с полями (или полоса width_cm вокруг точки focus, мм от угла
    принта). Возвращает (crop в координатах фото, высота врезки px)."""
    ph = mockup.photo(key)
    svg, pl = spec
    rgba, lx, ly = (mockup.place_back(ph, svg, pl[1]) if pl[0] == 'center' else mockup.place_chest(ph, svg, pl[1], pl[2]))
    h, w = rgba.shape[:2]
    c = ph['ppc']
    if focus:
        s = w / mockup.svg_size_mm(svg)[0]
        cx, cy = lx + focus[0] * s, ly + focus[1] * s
        cw = width_cm * c
        ch = cw * max_h / out_w
    else:
        cx, cy = lx + w / 2, ly + h / 2
        cw = w + 2 * max(2.0 * c, 0.08 * w)
        ch = h + 2 * max(3.0 * c, 0.12 * w)
        out_h = out_w * ch / cw
        if out_h > max_h:                   # высокий принт: расширяем участок, а не режем
            cw = ch * out_w / max_h
        ch = cw * min(max(out_h, 380), max_h) / out_w
    out_h = int(round(out_w * ch / cw))
    H, W = ph['rgb'].shape[:2]
    x0 = int(round(min(max(cx - cw / 2, 0), W - cw))); y0 = int(round(min(max(cy - ch / 2, 0), H - ch)))
    return (x0, y0, x0 + int(round(cw)), y0 + int(round(ch))), out_h


def detail(key, spec, out_w, max_h, focus=None, width_cm=None):
    crop, out_h = detail_crop(key, spec, out_w, max_h, focus, width_cm)
    img, _ = mock(key, [spec], crop=crop, k=out_w / (crop[2] - crop[0]))
    return cv2.resize(mockup.to_u8(img), (out_w, out_h), interpolation=cv2.INTER_AREA)


def art_png(svg, box_w, box_h, path):
    """Плоский принт, вписанный в рамку (px)."""
    w, h = mockup.svg_size_mm(svg)
    k = min(box_w / w, box_h / h)
    cairosvg.svg2png(url=svg, output_width=int(w * k), write_to=path)
    return int(w * k), int(round(h * k))


def place_text(view, pl):
    side = 'перед' if view == 'front' else 'спина'
    if pl[0] == 'center':
        edge = 'горловины' if view == 'front' else 'шва воротника'
        return '%s, верх принта на %s см ниже %s' % ('по центру груди' if view == 'front' else 'по центру спины', base.fmt_cm(pl[1] * 10), edge)
    return 'левая грудь, центр на %s см от середины и %s см ниже плечевого шва' % (base.fmt_cm(pl[1] * 10), base.fmt_cm(pl[2] * 10))


def ink_html(inks):
    return ''.join('<span class="sw" style="background:%s"></span>%s' % (c, prikol.NAMES[c]) for c in inks)


CSS = '''
.sheet { width: 2400px; padding: 80px 96px; }
h1 { font-size: 84px; font-weight: 700; letter-spacing: -.03em; line-height: 1; }
h1 .n { color: #9AA3AE; margin-right: .35em; font-weight: 600; }
h1 .br { color: #4F5A68; font-weight: 500; margin-left: .3em; }
.lead { margin-top: 28px; font-size: 36px; line-height: 1.38; max-width: 2050px; }
.row { margin-top: 48px; display: flex; gap: 40px; align-items: flex-start; }
figure img { border-radius: 14px; }
figcaption { margin-top: 12px; font-size: 26px; font-weight: 500; color: #4F5A68; }
.art { border-radius: 14px; display: flex; align-items: center; justify-content: center; }
.spec { margin-top: 28px; font-size: 27px; line-height: 1.5; }
.spec b { font-weight: 600; }
.foot { margin-top: 40px; font-size: 22px; color: #97A3AD; display: flex; justify-content: space-between; }
'''


def main(keys=None):
    os.makedirs(WORK, exist_ok=True); os.makedirs(MAKET_DIR, exist_ok=True)
    res = prikol.build(keys)
    jobs, main_views = [], {}
    for k, (slug, pun, brand, tee, places, _) in prikol.DESIGNS.items():
        if keys and k not in keys:
            continue
        t = 'w' if tee == 'white' else 'b'
        figs, arts, specs = [], [], []
        views = list(places)
        PW = 1300 if len(views) == 1 else 1084
        for view in views:
            svg, w, h, inks = res[(k, view)]
            img, _ = mock('%s-%s' % (t, view), [(svg, places[view])])
            cv2.imwrite(os.path.join(WORK, 'full-%s-%s.png' % (k, view)), mockup.to_u8(img)[..., ::-1])
            p = os.path.join(WORK, 'panel-%s-%s.jpg' % (k, view))
            ph = base.save_panel(img, p, PW)
            main_views.setdefault(k, (img, view))
            if view == 'back':
                main_views[k] = (img, view)       # у Off-White главное на спине
            figs.append('<figure><img src="file://%s" width="%d" height="%d"><figcaption>%s футболка · %s</figcaption></figure>'
                        % (p, PW, ph, TEE[tee].capitalize(), 'перед' if view == 'front' else 'спина'))
            specs.append('<p><b>%s.</b> %s × %s см, %s.<br>Краска: %s</p>' % ('Перед' if view == 'front' else 'Спина', base.fmt_cm(w), base.fmt_cm(h),
                                                                   place_text(view, places[view]), ink_html(inks)))
            arts.append((svg, w, h))
        # колонка или полоса с плоским принтом
        if len(views) == 1:
            AW = 2400 - 2 * 96 - PW - 40
            svg, w, h = arts[0]
            ap = os.path.join(WORK, 'art-%s.png' % k)
            aw, ah = art_png(svg, AW - 100, 480, ap)
            card = ah + 100
            DH = max(420, ph - card - 40 - 230)
            dp = os.path.join(WORK, 'detail-%s.jpg' % k)
            view = views[0]
            det = detail('%s-%s' % (t, view), (svg, places[view]), AW, DH, *FOCUS.get(k, (None, None)))
            DH = det.shape[0]
            cv2.imwrite(dp, det[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 95])
            side = ('<div><div class="art" style="width:%dpx;height:%dpx;background:%s"><img src="file://%s" width="%d" height="%d"></div>'
                    '<figure style="margin-top:40px"><img src="file://%s" width="%d" height="%d"><figcaption>Крупно на ткани</figcaption></figure>'
                    '<div class="spec">%s</div></div>'
                    % (AW, card, TEE_BG[tee], ap, aw, ah, dp, AW, DH, ''.join(specs)))
            body = '<div class="row">%s%s</div>' % (figs[0], side)
        else:
            cells = []
            for i, (svg, w, h) in enumerate(arts):
                ap = os.path.join(WORK, 'art-%s-%d.png' % (k, i))
                aw, ah = art_png(svg, PW - 120, 560, ap)
                cells.append('<div><div class="art" style="width:%dpx;height:%dpx;background:%s"><img src="file://%s" width="%d" height="%d"></div>'
                             '<div class="spec">%s</div></div>' % (PW, 640, TEE_BG[tee], ap, aw, ah, specs[i]))
            body = '<div class="row">%s</div><div class="row">%s</div>' % (''.join(figs), ''.join(cells))
        doc = ('<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>' + base.BASE_CSS + CSS + '</style></head><body>') + ('<div class="sheet" id="s"><h1><span class="n">%s</span>%s<span class="br">← %s</span></h1><p class="lead">%s</p>%s'
               '<div class="foot"><span>Футболки-пародии для бати · не на продажу</span><span>Макет: принт в натуральную величину на футболке M (ширина груди 52 см)</span></div>'
               '</div></body></html>') % (k, html.escape(pun), html.escape(brand), html.escape(TEXT[k]), body)
        hp = os.path.join(WORK, 'sheet-%s.html' % k)
        open(hp, 'w', encoding='utf-8').write(doc)
        jobs.append(dict(html=hp, out=os.path.join(MAKET_DIR, '%s-%s.jpg' % (k, slug)), w=2400, h=3000, fit='#s'))
    if not keys:
        jobs.append(overview(main_views))
    jp = os.path.join(WORK, 'jobs.json'); json.dump(jobs, open(jp, 'w'))
    subprocess.run(['node', os.path.join(HERE, 'shoot.js'), jp], check=True, cwd=BASE_SRC)


def overview(main_views):
    OW = 690
    cells = []
    for k, (slug, pun, brand, tee, places, _) in prikol.DESIGNS.items():
        img, view = main_views[k]
        p = os.path.join(WORK, 'ov-%s.jpg' % k)
        ph = base.save_panel(img, p, OW)
        pl = places[view]
        where = ('спина' if view == 'back' else ('левая грудь' if pl[0] == 'chest' else 'грудь по центру'))
        cells.append('<figure><img src="file://%s" width="%d" height="%d"><figcaption><span class="pun">%s</span> <span class="br">← %s</span>'
                     '<span class="m">%s · %s футболка · %s</span></figcaption></figure>' % (p, OW, ph, html.escape(pun), html.escape(brand), k, TEE[tee], where))
    css = '''
.sheet { width: 3000px; padding: 64px 72px 56px; }
h1 { font-size: 64px; font-weight: 700; letter-spacing: -.03em; }
.sub { margin-top: 14px; font-size: 28px; }
.grid { margin-top: 44px; display: grid; grid-template-columns: repeat(4, %dpx); justify-content: space-between; row-gap: 40px; }
figure img { border-radius: 12px; }
figcaption { margin-top: 14px; }
.pun { font-size: 40px; font-weight: 700; letter-spacing: -.02em; }
.br { font-size: 32px; font-weight: 500; color: #4F5A68; }
.m { display: block; margin-top: 6px; font-size: 24px; color: #7A8591; }
''' % OW
    doc = ('<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>' + base.BASE_CSS + css + '</style></head><body>') + ('<div class="sheet" id="s"><h1>Бассейновый люкс: 8 футболок для бати</h1>'
           '<p class="sub muted">Каламбур ← бренд. Узнаваемость только через шрифт, цвет и раскладку, настоящие логотипы не использованы. Принт в натуральную величину на футболке M.</p>'
           '<div class="grid">%s</div></div></body></html>') % ''.join(cells)
    hp = os.path.join(WORK, 'obzor.html'); open(hp, 'w', encoding='utf-8').write(doc)
    return dict(html=hp, out=os.path.join(MAKET_DIR, 'obzor.jpg'), w=3000, h=3000, fit='#s')


if __name__ == '__main__':
    main(sys.argv[1:] or None)
