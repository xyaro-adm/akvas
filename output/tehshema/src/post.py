# Постобработка кадров техсхемы (Pillow).
#   python3 post.py print <кадр.png> <точки.json> <папка>
#       обрезка по альфе, холст 4838×3062 как во второй версии, центр щита на прежнем месте (лупа на стенде),
#       поля не меньше 3 % стороны: shema-print.png (прозрачный фон), shema-web.webp (2000 px на белом),
#       shchit-bbox.json — где на shema-print.png щит и синяя панель
#   python3 post.py site <кадр.png> <точки.json> <папка>
#       кадр 16:9 для главной: фон как у карточки (#F4F6FC), shema-site-2000/1000.webp и uzly.json
#   python3 post.py mobile <кадр.png> <точки.json> <папка>
#       мобильный кадр 1200×1000: shema-site-m.webp и uzly-m.json, проверка, что точки 26 px не слипаются при 320–1023 px
#   python3 post.py edges <картинка> ...
#       поля до края кадра по непрозрачному (или не фоновому) содержимому
import json, sys, math
from PIL import Image, ImageChops

mode = sys.argv[1]
NAMES = ['Контроллер в щите', 'Фильтрация', 'Нагрев', 'Долив', 'Химия воды', 'Аттракцион', 'Кнопка у бортика', 'Техпомещение и дренаж', 'Сауна и другое']
BG = (0xF4, 0xF6, 0xFC)
# печать: холст и центр щита второй версии, по ним собрана лупа на стенде
CANVAS = (4838, 3062)
PIN = (3837.0, 1330.0)
MIN_FIELD = 0.03


def on_bg(im, rgb):
    out = Image.new('RGBA', im.size, rgb + (255,))
    out.alpha_composite(im)
    return out.convert('RGB')


def content_box(im, bg=None):
    """рамка содержимого: по альфе (RGBA) или по отличию от фона (RGB)"""
    if im.mode == 'RGBA':
        return im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    diff = ImageChops.difference(im.convert('RGB'), Image.new('RGB', im.size, bg or (255, 255, 255))).convert('L')
    return diff.point(lambda v: 255 if v > 10 else 0).getbbox()


def fields(size, box):
    W, H = size
    x0, y0, x1, y1 = box
    return {'слева': x0 / W, 'справа': (W - x1) / W, 'сверху': y0 / H, 'снизу': (H - y1) / H}


def fmt_fields(f):
    return ', '.join(f'{k} {v * 100:.1f} %' for k, v in f.items()) + ('' if min(f.values()) >= MIN_FIELD else '  ← МЕНЬШЕ 3 %')


def nodes(A, W, H, keys):
    return [{'n': i + 1, 't': t, 'x': round(A[k][0] / W * 100, 1), 'y': round(A[k][1] / H * 100, 1)} for i, (t, k) in enumerate(zip(NAMES, keys))]


def img_w(vw):
    """ширина картинки схемы на главной при ширине окна vw (поля .container: до 767 нет, 768–1023 по 32, 1024–1279 по 48, от 1280 по 64, не шире 1312)"""
    if vw <= 767:
        return vw
    if vw <= 1023:
        return vw - 64
    if vw <= 1279:
        return vw - 96
    return min(vw - 128, 1312)


def gaps(N, vw, aspect, dot):
    """наименьшее расстояние между центрами точек (px) при ширине окна vw; нужно не меньше размера точки + 4"""
    width = img_w(vw)
    h = width / aspect
    best = (1e9, None)
    for i in range(len(N)):
        for j in range(i + 1, len(N)):
            d = math.hypot((N[i]['x'] - N[j]['x']) * width / 100, (N[i]['y'] - N[j]['y']) * h / 100)
            if d < best[0]:
                best = (d, (N[i]['n'], N[j]['n']))
    edge = min(min(n['x'] * width / 100, (100 - n['x']) * width / 100, n['y'] * h / 100, (100 - n['y']) * h / 100) for n in N)
    ok = best[0] >= dot + 4 and edge >= dot / 2
    return f'окно {vw}px, картинка {width}px: мин. {best[0]:.1f} px ({best[1][0]}–{best[1][1]}), точка {dot} px, нужно от {dot + 4}, до края {edge:.0f} px' + ('' if ok else '  ← СЛИПАЮТСЯ')


def whole(A, W, H, prefixes):
    """габариты предметов (углы из сцены) целиком в кадре с полем 3 %"""
    out = []
    for p in prefixes:
        pts = [A[f'{p}{i}'] for i in range(8) if f'{p}{i}' in A]
        if not pts:
            continue
        xs, ys = [q[0] for q in pts], [q[1] for q in pts]
        f = {'слева': min(xs) / W, 'справа': 1 - max(xs) / W, 'сверху': min(ys) / H, 'снизу': 1 - max(ys) / H}
        out.append(f'{p}: ' + fmt_fields(f))
    return out


def fade_left_mobile(im):
    """левый край мобильного кадра: растворение на 140 px кадра 1200 по smoothstep. Сверху, где лестница чаши
    (x 15–97, y 95–258 в кадре 1200), начало растворения сдвинуто вправо на 100–125 px, чтобы лестница ушла целиком;
    от y 350 (скиммер с точкой 4) растворение ровно на 0–140 px"""
    import numpy as np
    W, H = im.size
    k = W / 1200
    x = np.arange(W, dtype=np.float32)[None, :] / k
    y = np.arange(H, dtype=np.float32)[:, None] / k
    xs = np.clip((350 - y) * 100 / 90, 0, 125)
    t = np.clip((x - xs) / 140, 0, 1)
    a = (t * t * (3 - 2 * t) * 255).astype(np.uint8)
    im.putalpha(ImageChops.multiply(im.getchannel('A'), Image.fromarray(a, 'L')))
    return im


def fade_edges(im, touch, band=0.06):
    """край, которого касается срезанный бассейн, плавно уходит в прозрачность (smoothstep на полосе 6 %)"""
    W, H = im.size
    ss = lambda t: int(255 * t * t * (3 - 2 * t))
    def ramp(n, lo, hi):
        b = int(n * band)
        v = [255] * n
        for i in range(b):
            if lo: v[i] = min(v[i], ss(i / b))
            if hi: v[n - 1 - i] = min(v[n - 1 - i], ss(i / b))
        return v
    rx = Image.new('L', (W, 1)); rx.putdata(ramp(W, 'слева' in touch, 'справа' in touch))
    ry = Image.new('L', (1, H)); ry.putdata(ramp(H, 'сверху' in touch, 'снизу' in touch))
    m = ImageChops.multiply(rx.resize((W, H), Image.NEAREST), ry.resize((W, H), Image.NEAREST))
    im.putalpha(ImageChops.multiply(im.getchannel('A'), m))
    return im


if mode == 'print':
    src, anchors_path, out = sys.argv[2:5]
    im = Image.open(src).convert('RGBA')
    A = json.load(open(anchors_path))
    x0, y0, x1, y1 = content_box(im)
    cont = im.crop((x0, y0, x1, y1))
    # центр щита в координатах содержимого
    sx = [A[f'shC{i}'][0] - x0 for i in range(8)]
    sy = [A[f'shC{i}'][1] - y0 for i in range(8)]
    scx, scy = (min(sx) + max(sx)) / 2, (min(sy) + max(sy)) / 2
    W, H = CANVAS
    k = 1.0
    for _ in range(3):
        cw, ch = cont.width * k, cont.height * k
        ml, mt = PIN[0] - scx * k, PIN[1] - scy * k
        mr, mb = W - ml - cw, H - mt - ch
        need = []
        # если поле меньше 3 %, уменьшаем содержимое ровно настолько, чтобы его хватило (центр щита держим)
        if mr < MIN_FIELD * W: need.append((W * (1 - MIN_FIELD) - PIN[0]) / (cont.width - scx))
        if ml < MIN_FIELD * W: need.append((PIN[0] - MIN_FIELD * W) / scx)
        if mb < MIN_FIELD * H: need.append((H * (1 - MIN_FIELD) - PIN[1]) / (cont.height - scy))
        if mt < MIN_FIELD * H: need.append((PIN[1] - MIN_FIELD * H) / scy)
        if not need:
            break
        k = min(need) * 0.999
    if k < 1.0:
        cont = cont.resize((round(cont.width * k), round(cont.height * k)), Image.LANCZOS)
        print(f'печать: содержимое уменьшено на {(1 - k) * 100:.2f} % ради полей')
    ox, oy = round(PIN[0] - scx * k), round(PIN[1] - scy * k)
    pr = Image.new('RGBA', CANVAS, (0, 0, 0, 0))
    pr.paste(cont, (ox, oy))
    pr.save(f'{out}/shema-print.png', optimize=True)
    web = on_bg(pr, (255, 255, 255))
    web = web.resize((2000, round(pr.height * 2000 / pr.width)), Image.LANCZOS)
    web.save(f'{out}/shema-web.webp', 'WEBP', quality=88, method=6)

    def box(prefix, n):
        xs = [(A[f'{prefix}{i}'][0] - x0) * k + ox for i in range(n)]
        ys = [(A[f'{prefix}{i}'][1] - y0) * k + oy for i in range(n)]
        bx, by = math.floor(min(xs)), math.floor(min(ys))
        return {'x': bx, 'y': by, 'w': math.ceil(max(xs)) - bx, 'h': math.ceil(max(ys)) - by}
    sh, pl = box('shC', 8), box('plC', 4)
    json.dump({
        'file': 'shema-print.png', 'image': {'w': pr.width, 'h': pr.height},
        'shchit': sh, 'shchit_centr': {'x': sh['x'] + sh['w'] // 2, 'y': sh['y'] + sh['h'] // 2},
        'panel': pl,
        'note': 'Пиксели shema-print.png, отсчёт от левого верхнего угла. shchit — корпус щита с дверцей и антенной, panel — синяя панель за щитом. Для shema-web.webp умножить на ' + f'{2000 / pr.width:.5f}',
    }, open(f'{out}/shchit-bbox.json', 'w'), ensure_ascii=False, indent=1)
    print('печать', pr.size, '· веб', web.size, '· щит', sh, '· панель', pl)
    print('   поля печати:', fmt_fields(fields(pr.size, content_box(pr))))
    print('   поля веба:  ', fmt_fields(fields(web.size, content_box(web, (255, 255, 255)))))

elif mode == 'site':
    src, anchors_path, out = sys.argv[2:5]
    im = Image.open(src).convert('RGBA')
    A = json.load(open(anchors_path))
    W, H = A['_size']
    img = on_bg(im, BG)
    for w in (2000, 1000):
        img.resize((w, round(w * im.height / im.width)), Image.LANCZOS).save(f'{out}/shema-site-{w}.webp', 'WEBP', quality=88, method=6)
    N = nodes(A, W, H, [f'n{i}' for i in range(1, 10)])
    json.dump(N, open(f'{out}/uzly.json', 'w'), ensure_ascii=False, indent=1)
    print('сайт', img.size, '· узлов', len(N))
    print('   поля:', fmt_fields(fields(im.size, content_box(im))))
    for w in (1024, 1141, 1280, 1312, 1440):   # картинка 16:9 ставится от 1024 px, точка 34 px
        print('  ', gaps(N, w, 16 / 9, 34))

elif mode == 'mobile':
    src, anchors_path, out = sys.argv[2:5]
    im = Image.open(src).convert('RGBA')
    A = json.load(open(anchors_path))
    W, H = A['_size']
    f = fields(im.size, content_box(im))
    touch = [k for k, v in f.items() if v < 0.005]
    print('мобильный: срезано краем кадра (бассейн) —', ', '.join(touch) or 'ничего')
    for line in whole(A, W, H, ('saC', 'pitC', 'rmC')):
        print('   целиком в кадре', line)
    if touch == ['слева']:
        im = fade_left_mobile(im)
    elif touch:
        im = fade_edges(im, touch)
    img = on_bg(im, BG).resize((1200, 1000), Image.LANCZOS)
    img.save(f'{out}/shema-site-m.webp', 'WEBP', quality=88, method=6)
    N = nodes(A, W, H, ['n1m', 'n2', 'n3', 'n4', 'n5', 'n6m', 'n7', 'n8', 'n9'])
    json.dump(N, open(f'{out}/uzly-m.json', 'w'), ensure_ascii=False, indent=1)
    print('мобильный', img.size, '· узлов', len(N))
    for w in (320, 360, 375, 414, 767, 768, 1023):   # мобильный кадр до 1023 px, точка 26 px
        print('  ', gaps(N, w, 1.2, 26))

elif mode == 'edges':
    for path in sys.argv[2:]:
        im = Image.open(path)
        bg = (255, 255, 255) if 'web' in path or 'nomera' in path else BG
        im = im.convert('RGBA') if im.mode in ('RGBA', 'LA', 'P') else im.convert('RGB')
        print(path.split('/')[-1], im.size, fmt_fields(fields(im.size, content_box(im, bg))))
