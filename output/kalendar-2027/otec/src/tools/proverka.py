# Самопроверка шапок 3 «Пловец» и 4 «Вода»: разметка расстояний, кропы 100 %, цветопроба, ретушь до/после.
#   python3 -I proverka.py <3|4> <папка proverka-*>
# Входы в папке (их делает `node render.js proverka <v>`):
#   shapka-300dpi.png, shapka-300dpi-bez-teksta.png, ramki-teksta.json — шапка 1:1, 300 dpi, с текстом и без;
#   proba-*/ — то же для проб раскладки (только «Пловец»); do/shapka-300dpi.png — шапка «до» цветовой поправки.
# Координаты — мм файла шапки 301×214 (рез 2–299 × 2–212). Кадр в шапке: 4096 px по ширине = 301 мм (z = 1).
import sys, os, json
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageCms

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOTO = os.path.join(SRC, 'foto')
ICC = os.path.join(SRC, 'tools', 'ISOcoated_v2_300_eci.icc')
PX = 300 / 25.4                    # px на мм в файле 300 dpi
S = 301 / 4096                     # мм файла на пиксель кадра
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FONTB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f = lambda n, b=False: ImageFont.truetype(FONTB if b else FONT, n)

# Контур ребёнка с брызгами у правой (по кадру) кисти, px кадра plovec-upscale-4k.png, обведён с запасом 3–6 px
# по кропам в 100 %: кисть слева → верх руки → плечо → волосы → правое плечо → рука → брызги → низ тела → низ руки.
PLOVEC = [(205, 1318), (314, 1258), (586, 1388), (957, 1325), (1386, 1246), (1444, 1200), (1460, 1090), (1420, 906),
          (1405, 817), (1478, 762), (1522, 722), (1633, 700), (1856, 710), (2022, 733), (2105, 780), (2105, 805),
          (2070, 917), (2040, 994), (2189, 990), (2300, 935), (2567, 848), (2700, 815), (2750, 775), (2900, 700),
          (3033, 615), (3233, 608), (3433, 622), (3478, 713), (3478, 767), (3450, 875), (3367, 945), (3233, 1018),
          (3167, 1012), (2993, 932), (2873, 898), (2740, 905), (2607, 945), (2433, 1065), (2300, 1158), (2241, 1265),
          (2194, 1382), (2165, 1453), (2124, 1550), (1888, 1633), (1747, 1680), (1688, 1722), (1653, 1716),
          (1594, 1668), (1547, 1562), (1506, 1452), (1171, 1483), (814, 1511), (571, 1583), (443, 1608), (379, 1532),
          (226, 1396)]
# Форсунка на стенке бассейна справа внизу (раскладка v2): эллипс по профилю цвета через центр, с тёмной обводкой
# и тенью снизу — x 247,9–257,2, y 129,6–140,6 мм файла. (центр x, центр y, полуось x, полуось y), мм файла
FORSUNKA = (252.55, 135.1, 4.65, 5.5)
CFG = {
    '3': dict(key='plovec', top=0.0, poly=PLOVEC, noz=FORSUNKA, crops={
        'lico': (100, 46, 160, 95), 'levaya-kist': (2, 86, 50, 124), 'pravaya-kist-i-bryzgi': (180, 40, 262, 80)}),
    '4': dict(key='voda', top=-(2925 * S - 214) / 2, poly=None, crops={
        'dalnyaya-ryab': (120, 4, 200, 50), 'blizhnyaya-ryab': (120, 150, 200, 200)}),
}
NAMES = {'logo': 'logo', '2027': '2027', 'tag': 'tehnika-pod-kontrolem'}

def load(p): return np.asarray(Image.open(p).convert('RGB'))

def glyph_masks(d):
    A = load(os.path.join(d, 'shapka-300dpi.png')).astype(np.int16)
    B = load(os.path.join(d, 'shapka-300dpi-bez-teksta.png')).astype(np.int16)
    diff = np.abs(A - B).max(axis=2) > 30
    out = []
    for i, bx in enumerate(json.load(open(os.path.join(d, 'ramki-teksta.json')))):
        m = np.zeros(diff.shape, bool)
        x0, y0, x1, y1 = [int(v * PX) for v in (bx['x0'] - 1, bx['y0'] - 1, bx['x1'] + 1, bx['y1'] + 1)]
        m[max(0, y0):y1, max(0, x0):x1] = diff[max(0, y0):y1, max(0, x0):x1]
        ys, xs = np.where(m)
        out.append(dict(name=bx['name'], mask=m, bbox=(xs.min() / PX, ys.min() / PX, xs.max() / PX, ys.max() / PX)))
    return out

def child_mask(cfg, shape):
    m = np.zeros(shape, np.uint8)
    pts = np.array([[(x * S) * PX, (y * S + cfg['top']) * PX] for x, y in cfg['poly']], np.int32)
    cv2.fillPoly(m, [pts], 1)
    return m.astype(bool), pts

def distances(glyphs, child):
    # расстояние от каждого глифа до ребёнка: distance transform от контура ребёнка, минимум по пикселям глифа
    dt, lab = cv2.distanceTransformWithLabels((~child).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    zy, zx = np.where(child)
    # метка ближайшего нулевого пикселя → его координаты
    idx = np.zeros(lab.max() + 1, np.int64)
    zl = lab[zy, zx]; idx[zl] = np.arange(len(zl))
    res = []
    for g in glyphs:
        m = g['mask']
        if (m & child).any():
            ys, xs = np.where(m & child)
            res.append((g['name'], -1.0, (xs[0], ys[0]), (xs[0], ys[0]))); continue
        d = np.where(m, dt, np.inf)
        y, x = np.unravel_index(np.argmin(d), d.shape)
        k = idx[lab[y, x]]
        res.append((g['name'], d[y, x] / PX, (x, y), (zx[k], zy[k])))
    return res

def razmetka(d, cfg, title, out):
    im = Image.open(os.path.join(d, 'shapka-300dpi.png')).convert('RGB')
    k = 6 / PX                                      # 6 px на мм в разметке
    W, H = int(im.width * k), int(im.height * k)
    base = im.resize((W, H), Image.LANCZOS)
    pad = 280
    can = Image.new('RGB', (W, H + pad), (246, 244, 240)); can.paste(base, (0, pad))
    dr = ImageDraw.Draw(can, 'RGBA')
    P = lambda x, y: (x * 6, y * 6 + pad)
    # рез, безопасная зона, зона пружины, люверс
    dr.rectangle([P(2, 2), P(299, 212)], outline=(255, 45, 85), width=3)
    dr.rectangle([P(0, 202), P(301, 214)], fill=(255, 45, 85, 60))
    dr.ellipse([P(147.5, 9), P(153.5, 15)], outline=(255, 45, 85), width=3, fill=(255, 45, 85, 90))
    dr.text(P(156, 9.5), 'люверс Ø6', font=f(22), fill=(255, 255, 255))
    glyphs = glyph_masks(d)
    lines = []
    if cfg['poly']:
        child, pts = child_mask(cfg, (im.height, im.width))
        buf = cv2.dilate(child.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(16 * PX) | 1,) * 2))
        cs, _ = cv2.findContours(buf, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        for c in cs:
            dr.line([(int(x * k), int(y * k) + pad) for x, y in c[:, 0]] + [(int(c[0, 0, 0] * k), int(c[0, 0, 1] * k) + pad)], fill=(255, 210, 0), width=2)
        dr.polygon([(int(x * k), int(y * k) + pad) for x, y in pts], outline=(255, 45, 85), width=4)
        for i, (name, dist, a, b) in enumerate(distances(glyphs, child)):
            lines.append((name, dist))
            ax, ay = a[0] * k, a[1] * k + pad; bx, by = b[0] * k, b[1] * k + pad
            col = (40, 220, 90) if dist >= 8 else (255, 45, 85)
            dr.line([(ax, ay), (bx, by)], fill=col, width=4)
            dr.ellipse([ax - 6, ay - 6, ax + 6, ay + 6], fill=col)
            lab = ('%d: %.1f мм' % (i + 1, dist)) if dist >= 0 else '%d: наезжает' % (i + 1)
            gb = glyphs[i]['bbox']
            if name in ('logo', '2027'):                       # подпись на середине линии
                tx, ty = (ax + bx) / 2 + 10, (ay + by) / 2 - 14
            elif gb[2] > 200:                                  # столбик справа: подпись слева от строки
                tx, ty = (gb[0] - 3) * 6 - (13 * len(lab) + 6), ((gb[1] + gb[3]) / 2) * 6 + pad - 14
            else:                                              # строки столбика: подпись справа от строки
                tx, ty = (gb[2] + 3) * 6, ((gb[1] + gb[3]) / 2) * 6 + pad - 14
            dr.rectangle([tx - 4, ty - 2, tx + 13 * len(lab) + 6, ty + 28], fill=(0, 0, 0, 185))
            dr.text((tx, ty), lab, font=f(23, True), fill=col)
        # кончики пальцев левой кисти до реза
        xl = min(x for x, y in cfg['poly']) * S
        yl = [y for x, y in cfg['poly'] if x * S == xl][0] * S + cfg['top']
        dr.line([P(2, yl), P(xl, yl)], fill=(0, 229, 255), width=4)
        lab = 'пальцы → рез %.1f мм' % (xl - 2)
        dr.rectangle([P(3, yl + 2), (P(3, yl + 2)[0] + 15 * len(lab), P(3, yl + 2)[1] + 30)], fill=(0, 0, 0, 170))
        dr.text(P(3.5, yl + 2.3), lab, font=f(24, True), fill=(0, 229, 255))
        lines.append(('пальцы левой кисти → рез', xl - 2))
        # люверс до ребёнка
        ey = np.array([150.5 * PX, 12 * PX]); dt = cv2.distanceTransform((~child).astype(np.uint8), cv2.DIST_L2, 5)
        lines.append(('край люверса → ребёнок', dt[int(ey[1]), int(ey[0])] / PX - 3))
    if cfg.get('noz'):
        # форсунка: контур и кратчайшее расстояние до глифов
        cx, cy, rx, ry = cfg['noz']
        nz = np.zeros((im.height, im.width), np.uint8)
        cv2.ellipse(nz, (int(cx * PX), int(cy * PX)), (int(rx * PX), int(ry * PX)), 0, 0, 360, 1, -1)
        dn = cv2.distanceTransform(1 - nz, cv2.DIST_L2, 5)
        best = None
        for g in glyphs:
            if g['name'] in ('logo', '2027'): continue
            dd = np.where(g['mask'], dn, np.inf); y, x = np.unravel_index(np.argmin(dd), dd.shape)
            if best is None or dd[y, x] < best[0]: best = (dd[y, x], x, y)
        dr.ellipse([P(cx - rx, cy - ry), P(cx + rx, cy + ry)], outline=(255, 140, 0), width=4)
        if best:
            dist, x, y = best[0] / PX, best[1] / PX, best[2] / PX
            vx, vy = x - cx, y - cy; t = 1 / np.sqrt((vx / rx) ** 2 + (vy / ry) ** 2)      # точка на эллипсе в сторону глифа
            col = (255, 140, 0) if dist > 0 else (255, 45, 85)
            dr.line([P(cx + vx * t, cy + vy * t), P(x, y)], fill=col, width=4)
            lab = 'форсунка → текст %.1f мм' % dist
            tx, ty = P(cx - rx - 3, cy - 2); tx -= 14 * len(lab) + 10          # подпись слева: справа край листа
            dr.rectangle([tx - 4, ty - 2, tx + 14 * len(lab) + 4, ty + 28], fill=(0, 0, 0, 185))
            dr.text((tx, ty), lab, font=f(23, True), fill=col)
            lines.append(('форсунка → текст (0 — наезжает)', max(dist, 0)))
    for g in glyphs:
        x0, y0, x1, y1 = g['bbox']
        dr.rectangle([P(x0, y0), P(x1, y1)], outline=(0, 229, 255, 200), width=2)
    # поля до реза
    for g in glyphs:
        if g['name'] in ('logo', '2027'):
            x0, y0, x1, y1 = g['bbox']
            if not (g['name'] == 'logo' and y0 > 100):
                lines.append(('%s: до верхнего реза' % g['name'], y0 - 2))
            lines.append(('%s: до бокового реза' % g['name'], (x0 - 2) if g['name'] == 'logo' else (299 - x1)))
            if g['name'] == 'logo' and y0 > 100:
                lines.append(('logo: до нижнего реза', 212 - y1))
    gb = [g['bbox'] for g in glyphs if g['name'] not in ('logo', '2027')]
    if max(b[2] for b in gb) > 200:
        lines.append(('столбик и строка: до правого реза', 299 - max(b[2] for b in gb)))
    else:
        lines.append(('столбик и строка: до левого реза', min(b[0] for b in gb) - 2))
    lines.append(('столбик и строка: до зоны пружины (202 мм файла)', 202 - max(b[3] for b in gb)))
    dr.text((24, 16), title, font=f(36, True), fill=(30, 38, 52))
    leg = ['красный — контур ребёнка с брызгами; жёлтый — граница +8 мм (текст должен быть снаружи); голубой — рамки глифов;',
           'линии — кратчайшее расстояние от глифа до ребёнка' + ('; оранжевый — форсунка' if cfg.get('noz') else '') +
           '; розовое — рез, зона пружины (низ 12 мм), люверс Ø6'] if cfg['poly'] else \
          ['голубой — рамки глифов; розовое — рез, зона пружины (нижние 12 мм файла), люверс Ø6', '']
    dr.text((24, 66), leg[0], font=f(22), fill=(60, 68, 82)); dr.text((24, 96), leg[1], font=f(22), fill=(60, 68, 82))
    summ = ['%s %s' % (n if len(n) < 24 else n[:22] + '…', ('%.1f' % v_) if v_ >= 0 else 'наезжает') for n, v_ in lines]
    for j in range(0, len(summ), 4):
        dr.text((24, 134 + 34 * (j // 4)), '   ·   '.join(summ[j:j + 4]), font=f(20, True), fill=(30, 38, 52))
    can.save(out, dpi=(152, 152))
    return lines

def krops(d, cfg, out_dir):
    im = Image.open(os.path.join(d, 'shapka-300dpi.png')).convert('RGB')
    names = []
    for n, (x0, y0, x1, y1) in cfg['crops'].items():
        fn = 'krop-100-%s.png' % n
        im.crop(tuple(int(v * PX) for v in (x0, y0, x1, y1))).save(os.path.join(out_dir, fn), dpi=(300, 300)); names.append(fn)
    line = 0
    for g in glyph_masks(d):
        x0, y0, x1, y1 = g['bbox']
        nm = NAMES.get(g['name'])
        if not nm:
            line += 1; nm = 'stroka-%d' % line
        fn = 'krop-100-%s.png' % nm
        im.crop(tuple(int(v * PX) for v in (x0 - 4, y0 - 4, x1 + 4, y1 + 4))).save(os.path.join(out_dir, fn), dpi=(300, 300)); names.append(fn)
    return names

def proof(im):
    srgb = ImageCms.createProfile('sRGB'); cmyk = ImageCms.getOpenProfile(ICC)
    fl = ImageCms.Flags.BLACKPOINTCOMPENSATION
    to = ImageCms.buildTransform(srgb, cmyk, 'RGB', 'CMYK', renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC, flags=fl)
    back = ImageCms.buildTransform(cmyk, srgb, 'CMYK', 'RGB', renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC, flags=fl)
    return ImageCms.applyTransform(ImageCms.applyTransform(im, to), back)

M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]])
def oklch(rgb):
    c = rgb.reshape(-1, 3) / 255.0
    l = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    o = np.cbrt(l @ M1.T) @ M2.T
    return o[:, 0], np.hypot(o[:, 1], o[:, 2]), np.degrees(np.arctan2(o[:, 2], o[:, 1])) % 360

def grid(panels, labels, out, cols=2, w=1400):
    ims = [p.resize((w, int(p.height * w / p.width)), Image.LANCZOS) for p in panels]
    h = ims[0].height; top = 70; gap = 30
    rows = (len(ims) + cols - 1) // cols
    can = Image.new('RGB', (cols * w + (cols + 1) * gap, rows * (h + top) + (rows + 1) * gap - gap), (238, 235, 230))
    dr = ImageDraw.Draw(can)
    for i, (p, t) in enumerate(zip(ims, labels)):
        x = gap + (i % cols) * (w + gap); y = gap + (i // cols) * (h + top + gap)
        dr.text((x, y + 12), t, font=f(34, True), fill=(40, 48, 62)); can.paste(p, (x, y + top))
    can.save(out, dpi=(100, 100))

def water_stats(img, region):
    x0, y0, x1, y1 = [int(v * PX) for v in region]
    a = np.asarray(img.convert('RGB'))[y0:y1, x0:x1]
    L, C, h = oklch(a)
    return np.median(a.reshape(-1, 3), 0).astype(int), np.median(L), np.median(C), np.median(h)

def cvetoproba(v, d, out_dir):
    rows = []
    after = Image.open(os.path.join(d, 'shapka-300dpi.png')).convert('RGB')
    pa = proof(after)
    regs = {'3': {'вода у мозаики (180–280 × 100–140 мм)': (180, 100, 280, 140), 'вода у поверхности (150–250 × 25–45 мм)': (150, 25, 250, 45)},
            '4': {'дальняя рябь (100–280 × 10–60 мм)': (100, 10, 280, 60), 'ближняя рябь (100–280 × 150–200 мм)': (100, 150, 280, 200)}}[v]
    if v == '3':
        before = Image.open(os.path.join(d, 'do', 'shapka-300dpi.png')).convert('RGB')
        pb = proof(before)
        grid([before, pb, after, pa], ['ДО поправки: RGB', 'ДО поправки: цветопроба ISO Coated v2 — серее и лиловее',
                                        'ПОСЛЕ поправки (plovec-print.png): RGB', 'ПОСЛЕ поправки: цветопроба — вода чистая голубая'],
             os.path.join(out_dir, 'cvetoproba-do-posle.png'))
        for name, r in regs.items():
            for lab, img in [('RGB до', before), ('проба до', pb), ('RGB после', after), ('проба после', pa)]:
                rgb, L, C, h = water_stats(img, r); rows.append((name, lab, rgb, L, C, h))
        # кожа: лицо и плечо, в пробе до и после
        box = tuple(int(v_ * PX) for v_ in (112, 56, 150, 92))
        grid([before.crop(box), pb.crop(box), after.crop(box), pa.crop(box)], ['RGB до', 'проба до', 'RGB после', 'проба после'],
             os.path.join(out_dir, 'cvetoproba-kozha-100.png'), cols=4, w=int((150 - 112) * PX))
        for lab, img in [('RGB до', before), ('проба до', pb), ('RGB после', after), ('проба после', pa)]:
            a = np.asarray(img)[box[1]:box[3], box[0]:box[2]]
            L, C, h = oklch(a)
            warm = (h > 20) & (h < 110) & (C > 0.03)
            rows.append(('кожа лица (112–150 × 56–92 мм), освещённая (тёплая)', lab, np.median(a.reshape(-1, 3)[warm], 0).astype(int), np.median(L[warm]), np.median(C[warm]), np.median(h[warm])))
            # кожа в тени под водой: малая насыщенность, без очков (розовые) и воды (насыщенная синяя)
            cool = (C < 0.06) & ~((h > 300) | (h < 20)) & (L > 0.35) & (L < 0.8)
            rows.append(('кожа лица (112–150 × 56–92 мм), в тени под водой', lab, np.median(a.reshape(-1, 3)[cool], 0).astype(int), np.median(L[cool]), np.median(C[cool]), np.median(h[cool])))
    else:
        grid([after, pa], ['RGB', 'Цветопроба ISO Coated v2 300 % (так будет в печати)'], os.path.join(out_dir, 'cvetoproba.png'))
        for name, r in regs.items():
            for lab, img in [('RGB', after), ('проба', pa)]:
                rgb, L, C, h = water_stats(img, r); rows.append((name, lab, rgb, L, C, h))
    md = ['| Зона | Что | RGB (медиана) | Oklab L | C | тон, ° |', '|---|---|---|---|---|---|']
    for name, lab, rgb, L, C, h in rows:
        md.append('| %s | %s | %s | %.3f | %.3f | %.1f |' % (name, lab, tuple(int(x) for x in rgb), L, C, h))
    open(os.path.join(out_dir, 'cvetoproba.md'), 'w').write('Мягкая цветопроба ISO Coated v2 300 % (ECI), относительный колориметрический + компенсация чёрной точки.\n\n' + '\n'.join(md) + '\n')
    print('\n'.join(md))

def retush(v, out_dir):
    if v == '3':
        a = Image.open(os.path.join(FOTO, 'plovec-upscale-4k.png')).convert('RGB')
        b = Image.open(os.path.join(FOTO, 'plovec-print.png')).convert('RGB')
        box = (int(66 / S), int(143 / S), int(66 / S) + 760, int(143 / S) + 520)
        grid([a.crop(box), b.crop(box)], ['ДО: след пузырьков (здесь стояли строки v1)', 'ПОСЛЕ: пузырьки убраны под строками v1; в v2 текста тут нет'],
             os.path.join(out_dir, 'retush-puzyrki-do-posle-100.png'), w=760)
    else:
        a = Image.open(os.path.join(FOTO, 'voda-upscale-4k.png')).convert('RGB')
        b = Image.open(os.path.join(FOTO, 'voda-retush.png')).convert('RGB')
        panels, labs = [], []
        for nm, box in [('дальняя зона, слева', (300, 150, 1000, 600)), ('дальняя зона, справа', (2700, 120, 3400, 570)), ('ближняя зона: правились только рыжие точки', (1500, 2300, 2200, 2750))]:
            panels += [a.crop(box), b.crop(box)]; labs += ['ДО: ' + nm, 'ПОСЛЕ: ' + nm]
        grid(panels, labs, os.path.join(out_dir, 'retush-do-posle-100.png'), w=700)

# Правки по критику 25.12, «Пловец»: (файл, подпись, рамка в px кадра, увеличение). Пункты нумерованы как у критика.
PRAVKI = [
    ('2-palcy-pravoj-kisti', 'п. 2: пальцы правой кисти в брызгах, запястье', (2680, 740, 3200, 980), 1),
    ('3-tochka-na-predplechi', 'п. 3: чёрная точка на правом предплечье', (2510, 840, 2660, 980), 1),
    ('3-tochka-na-predplechi-400', 'п. 3: то же, 400 %', (2535, 870, 2635, 950), 4),
    ('4-glaza-za-ochkami', 'п. 4: глаза за стёклами очков', (1500, 760, 1990, 1010), 1),
    ('4-glaza-za-ochkami-200', 'п. 4: то же, 200 %', (1500, 760, 1990, 1010), 2),
    ('5-dugi-u-otrazheniya', 'п. 5: повтор дуг «((((» у отражения', (1040, 500, 1370, 660), 1),
    ('5b-kolca-nad-rukoj', 'найдено при проверке: гроздь колец над левой рукой', (840, 760, 1120, 930), 1),
    ('6-puzyrki-nad-rukoj', 'п. 6: пузырьки над левой рукой', (int(45 / S), int(62 / S), int(80 / S), int(88 / S)), 1),
    ('6-puzyrki-pod-rukoj', 'п. 6: пузырьки под рукой', (int(72 / S), int(112 / S), int(104 / S), int(134 / S)), 1),
    ('6-puzyrki-sled-u-teksta', 'п. 6: след пузырьков справа от строк и край зоны правки (125 мм)', (int(104 / S), int(136 / S), int(136 / S), int(158 / S)), 1),
    ('6-puzyrki-pod-strokami', 'п. 6: под самими строками пузырьки сняты ретушью контраста (BUBBLE_BOXES)', (int(80 / S), int(150 / S), int(112 / S), int(172 / S)), 1),
]

def pravki(out_dir):
    """Кропы до/после по правкам критика рядом с оригиналом: оригинал Lanczos до размера кадра | апскейл (до) | после."""
    d = os.path.join(out_dir, 'pravki-kritika'); os.makedirs(d, exist_ok=True)
    up = Image.open(os.path.join(FOTO, 'plovec-upscale-4k.png')).convert('RGB')
    orig = Image.open(os.path.join(FOTO, 'plovec-original.jpg')).convert('RGB').resize(up.size, Image.LANCZOS)
    pr = Image.open(os.path.join(FOTO, 'plovec-print.png')).convert('RGB')
    names = []
    for fn, lab, box, k in PRAVKI:
        pans = [im.crop(box) for im in (orig, up, pr)]
        if k > 1:
            pans = [p.resize((p.width * k, p.height * k), Image.NEAREST) for p in pans]
        w, h = pans[0].size
        can = Image.new('RGB', (3 * w + 4 * 20, h + 110), (238, 235, 230))
        dr = ImageDraw.Draw(can)
        dr.text((20, 10), lab + ('' if k == 1 else '  (увеличение %d00 %%)' % k) + ('  — 100 %, 1 px кадра = 1 px' if k == 1 else ''),
                font=f(24, True), fill=(30, 38, 52))
        for i, (p, t) in enumerate(zip(pans, ['оригинал (Lanczos до размера кадра)', 'ДО: апскейл', 'ПОСЛЕ: plovec-print.png'])):
            x = 20 + i * (w + 20)
            dr.text((x, 52), t, font=f(20), fill=(60, 68, 82)); can.paste(p, (x, 90))
        can.save(os.path.join(d, fn + '.png'), dpi=(100, 100)); names.append(fn + '.png')
    return names

def kraya(d):
    """Края глифов с точностью до долей пикселя: покрытие белой надписи alpha = (A − B) / (255 − B), край — там, где
    профиль max(alpha) по столбцам (строкам) пересекает 0,5. Левый и правый край — в строках своей рамки (без соседних
    строк столбика), верх и низ — в рамке с запасом 1,5 мм. Возвращает {имя: (лево, право, верх, низ)} в мм файла."""
    A = load(os.path.join(d, 'shapka-300dpi.png')).astype(float)
    B = load(os.path.join(d, 'shapka-300dpi-bez-teksta.png')).astype(float)
    al = np.clip(((A - B) / np.clip(255 - B, 1, None)).mean(2), 0, 1)
    al[(255 - B).min(2) < 25] = 0

    def cross(pr, from_end):
        idx = np.where(pr >= 0.5)[0]
        i = idx[-1] if from_end else idx[0]
        j = i + 1 if from_end else i - 1
        o = pr[j] if 0 <= j < len(pr) else 0
        t = (pr[i] - 0.5) / max(pr[i] - o, 1e-6)
        return i + 0.5 + t if from_end else i + 0.5 - t
    out = {}
    for bx in json.load(open(os.path.join(d, 'ramki-teksta.json'))):
        X0, X1 = max(0, int(round((bx['x0'] - 1.5) * PX))), int(round((bx['x1'] + 1.5) * PX))
        y0, y1 = int(round(bx['y0'] * PX)), int(round(bx['y1'] * PX))
        Y0, Y1 = max(0, int(round((bx['y0'] - 1.5) * PX))), int(round((bx['y1'] + 1.5) * PX))
        cp = al[y0:y1, X0:X1].max(0); rp = al[Y0:Y1, X0:X1].max(1)
        out[bx['name']] = ((X0 + cross(cp, 0)) / PX, (X0 + cross(cp, 1)) / PX, (Y0 + cross(rp, 0)) / PX, (Y0 + cross(rp, 1)) / PX)
    return out

def raskladka_v2(out_dir):
    """Раскладка v2 «Пловца» (26.12): замеры полей, низов, зазоров до ребёнка и форсунки, контраста тремя способами;
    до/после рядом с v1, кропы 100 %: логотип с рукой, текст с форсункой, зоны тонировки без/с. → raskladka-v2/"""
    import importlib.util
    sys.dont_write_bytecode = True                   # без __pycache__ в tools/
    R = os.path.join(out_dir, 'raskladka-v2'); os.makedirs(R, exist_ok=True)
    k = kraya(out_dir)
    lines_ = [n for n in k if n not in ('logo', '2027', 'tag')]
    md = ['# Раскладка v2 «Пловца»: замеры', '',
          'Файл шапки 301×214 мм, рез 2–299 × 2–212 мм файла. Края глифов — по покрытию 50 % с точностью до долей пикселя '
          '(tools/proverka.py, kraya). Числа — мм от реза.', '', '## Поля и выравнивание', '',
          '| Элемент | Слева | Справа | Сверху | Снизу |', '|---|---|---|---|---|']
    for n, (l, r, t, b) in k.items():
        md.append('| %s | %.2f | %.2f | %.2f | %.2f |' % ({'tag': 'Техника под контролем', 'logo': 'логотип'}.get(n, n), l - 2, 299 - r, t - 2, 212 - b))
    rs = [299 - k[n][1] for n in lines_ + ['tag']]
    md += ['', '- правый край строк и «Техники под контролем»: %.2f–%.2f мм от реза, «2027» — %.2f; разброс %.3f мм'
           % (min(rs), max(rs), 299 - k['2027'][1], max(rs + [299 - k['2027'][1]]) - min(rs + [299 - k['2027'][1]])),
           '- низ логотипа %.2f мм файла, низ «Техники под контролем» %.2f — разница %.3f мм (допуск ±0,2)'
           % (k['logo'][3], k['tag'][3], abs(k['logo'][3] - k['tag'][3])),
           '- левый край логотипа %.2f мм от реза (как в v1); нижнее поле %.2f мм — то же, что у столбика в v1'
           % (k['logo'][0] - 2, 212 - k['logo'][3])]
    # зазоры до ребёнка и форсунки
    glyphs = glyph_masks(out_dir)
    child, _ = child_mask(CFG['3'], glyphs[0]['mask'].shape)
    md += ['', '## Зазоры', '', '| Элемент | До ребёнка (контур с брызгами) | До форсунки |', '|---|---|---|']
    cx, cy, rx, ry = FORSUNKA
    nz = np.zeros(child.shape, np.uint8)
    cv2.ellipse(nz, (int(cx * PX), int(cy * PX)), (int(rx * PX), int(ry * PX)), 0, 0, 360, 1, -1)
    dn = cv2.distanceTransform(1 - nz, cv2.DIST_L2, 5) / PX
    for (name, dist, a, b), g in zip(distances(glyphs, child), glyphs):
        if name == '2027': continue
        over = (g['mask'] & nz.astype(bool)).sum() / PX ** 2
        dnz = 'наезжает, %.1f мм²' % over if over else '%.1f мм' % np.where(g['mask'], dn, np.inf).min()
        md.append('| %s | %s | %s |' % ({'tag': 'Техника под контролем', 'logo': 'логотип'}.get(name, name),
                                         ('%.1f мм' % dist) if dist >= 0 else 'наезжает', dnz))
    md += ['', 'Форсунка: x %.1f–%.1f, y %.1f–%.1f мм файла (с тёмной обводкой и тенью).' % (cx - rx, cx + rx, cy - ry, cy + ry)]
    # контраст тремя способами (tools/kontrast.py)
    sp = importlib.util.spec_from_file_location('kontrast', os.path.join(SRC, 'tools', 'kontrast.py'))
    kt = importlib.util.module_from_spec(sp); sp.loader.exec_module(kt)
    rows = kt.measure(*[os.path.join(out_dir, f_) for f_ in ('shapka-300dpi.png', 'shapka-300dpi-bez-teksta.png', 'ramki-teksta.json')])
    md += ['', '## Контраст (WCAG, нужно ≥ 3:1)', '', '| Элемент | Попиксельно | σ 0,1 мм | Кольцо 0,15–0,6 мм | Прежний замер, окно 0,4 мм |', '|---|---|---|---|---|']
    for r in rows:
        md.append('| %s | %.2f | %.2f | %.2f | %.2f |' % ({'tag': 'Техника под контролем', 'logo': 'логотип'}.get(r['name'], r['name']), r['raw'], r['sig'], r['ring'], r['box']))
    open(os.path.join(R, 'zamery.md'), 'w').write('\n'.join(md) + '\n')
    print('\n'.join(md))
    # до/после: v1 из _old, v2 — эта шапка; обе по резу
    trim = tuple(int(v_ * PX) for v_ in (2, 2, 299, 212))
    v1 = Image.open(os.path.join(SRC, '..', '_old', 'shapka-3-plovec-v1.png')).convert('RGB').crop(trim)
    v2 = Image.open(os.path.join(out_dir, 'shapka-300dpi.png')).convert('RGB').crop(trim)
    grid([v1, v2], ['ДО (v1): логотип вверху слева, столбик внизу слева', 'ПОСЛЕ (v2): столбик справа по правому краю, логотип внизу'],
         os.path.join(out_dir, 'raskladka-v2-do-posle.png'), cols=2, w=1400)
    # кропы 100 %: 1 px файла 300 dpi = 1 px кропа
    full = Image.open(os.path.join(out_dir, 'shapka-300dpi.png')).convert('RGB')
    bez = Image.open(os.path.join(R, 'shapka-300dpi-bez-tona.png')).convert('RGB')
    box = lambda x0, y0, x1, y1: tuple(int(v_ * PX) for v_ in (x0, y0, x1, y1))
    def one(im, lab, fn):
        can = Image.new('RGB', (im.width, im.height + 60), (238, 235, 230))
        ImageDraw.Draw(can).text((12, 16), lab, font=f(24, True), fill=(30, 38, 52)); can.paste(im, (0, 60))
        can.save(os.path.join(R, fn), dpi=(300, 300))
    gl = {n: d_ for n, d_, a, b in distances(glyphs, child)}
    one(full.crop(box(2, 84, 72, 196)), '100 %%: логотип и левая рука — %.1f мм до ребёнка' % gl['logo'], 'krop-100-logo-i-ruka.png')
    dmin = min(np.where(g['mask'], dn, np.inf).min() for g in glyphs if g['name'] not in ('logo', '2027'))
    one(full.crop(box(168, 122, 299, 196)), '100 %%: столбик и форсунка — %.1f мм от форсунки до строки, не наезжает' % dmin, 'krop-100-tekst-i-forsunka.png')
    one(full.crop(box(8, 135, 130, 194)), '100 %: след пузырьков возвращён (зона 50–130 × 135–190 мм) и логотип', 'krop-100-puzyrki-i-logo.png')
    for nm, bb, t in [('sprava', box(160, 110, 301, 214), 'низ справа, под столбиком'), ('sleva', box(0, 120, 112, 214), 'низ слева, под логотипом')]:
        grid([bez.crop(bb), full.crop(bb)], ['без тонировки', 'с тонировкой (%s)' % t], os.path.join(R, 'krop-100-zona-tonirovki-%s.png' % nm),
             cols=2, w=bb[2] - bb[0])

def linii(d):
    """Горизонтали заголовка по краске (покрытие 50 %, доли пикселя): верх прописной «Д» строки 1, базовая «Н» строки 3,
    базовая «Т» строки «Техника под контролем»; рамка логотипа по краске. Базовая — по низу штриха первой прописной
    (у «Наслаждайтесь…» не по выносному «д», у «Техники» не по ногам «Д» в «ПОД»). Всё в мм файла."""
    A = load(os.path.join(d, 'shapka-300dpi.png')).astype(float)
    B = load(os.path.join(d, 'shapka-300dpi-bez-teksta.png')).astype(float)
    al = np.clip(((A - B) / np.clip(255 - B, 1, None)).mean(2), 0, 1)
    al[(255 - B).min(2) < 25] = 0

    def cross(pr, from_end):
        idx = np.where(pr >= 0.5)[0]
        i = idx[-1] if from_end else idx[0]
        j = i + 1 if from_end else i - 1
        o = pr[j] if 0 <= j < len(pr) else 0
        t = (pr[i] - 0.5) / max(pr[i] - o, 1e-6)
        return i + 0.5 + t if from_end else i + 0.5 - t

    def ed(x0, x1, y0, y1):
        X0, X1, Y0, Y1 = [int(round(v * PX)) for v in (x0, x1, y0, y1)]
        a = al[Y0:Y1, X0:X1]; cp = a.max(0); rp = a.max(1)
        return (X0 + cross(cp, 0)) / PX, (X0 + cross(cp, 1)) / PX, (Y0 + cross(rp, 0)) / PX, (Y0 + cross(rp, 1)) / PX
    bx = {b['name']: b for b in json.load(open(os.path.join(d, 'ramki-teksta.json')))}
    l1 = next(b for n, b in bx.items() if n.startswith('Дарите')); l3 = next(b for n, b in bx.items() if n.startswith('Наслажд'))
    L1 = ed(l1['x0'] - 1, l1['x1'] + 1, l1['y0'], l1['y1'])[0]
    cap = ed(L1 - 0.2, L1 + 4, l1['y0'] - 1.5, (l1['y0'] + l1['y1']) / 2)[2]
    L3 = ed(l3['x0'] - 1, l3['x1'] + 1, l3['y0'], l3['y1'])[0]
    b3 = ed(L3 - 0.2, L3 + 4, (l3['y0'] + l3['y1']) / 2, l3['y1'] + 1.5)[3]
    t = bx['tag']; Lt = ed(t['x0'] - 1, t['x1'] + 1, t['y0'] - 1.5, t['y1'] + 1.5)[0]
    bt = ed(Lt - 0.2, Lt + 1.5, t['y0'] - 1.5, t['y1'] + 1.5)[3]
    lg = bx['logo']; logo = ed(lg['x0'] - 1.5, lg['x1'] + 1.5, lg['y0'] - 1.5, lg['y1'] + 1.5)
    return dict(cap=cap, base3=b3, baseTag=bt, logo=logo)

def raskladka_v3(out_dir):
    """Раскладка v3 «Пловца» (26.12): логотип по горизонталям заголовка. Вариант 1 (основной) — во всю высоту столбика,
    вариант 2 — в высоту трёх строк (снимки в logo-var2/). Сравнение с линиями, кропы 100 %, замеры → raskladka-v3/"""
    import importlib.util
    sys.dont_write_bytecode = True
    R = os.path.join(out_dir, 'raskladka-v3'); os.makedirs(R, exist_ok=True)
    sp = importlib.util.spec_from_file_location('kontrast', os.path.join(SRC, 'tools', 'kontrast.py'))
    kt = importlib.util.module_from_spec(sp); sp.loader.exec_module(kt)
    V = [('Вариант 1: логотип во всю высоту столбика', out_dir, 'cap', 'baseTag', 'верх «Д»', 'базовая «ТЕХНИКА…»'),
         ('Вариант 2: логотип в высоту трёх строк', os.path.join(out_dir, 'logo-var2'), 'cap', 'base3', 'верх «Д»', 'базовая «Наслаждайтесь…»')]
    md = ['# Раскладка v3 «Пловца»: логотип по горизонталям заголовка', '',
          'Края по краске, покрытие 50 %, растр 300 dpi (tools/proverka.py, linii). Мм файла, рез 2–299 × 2–212. Допуск ±0,15 мм.', '']
    trim = tuple(int(v_ * PX) for v_ in (2, 2, 299, 212))
    halves, labels, crops = [], [], []
    for title, d, top, bot, nt, nb in V:
        g = linii(d); lx0, lx1, ly0, ly1 = g['logo']
        glyphs = glyph_masks(d); child, _ = child_mask(CFG['3'], glyphs[0]['mask'].shape)
        dk = {n: v_ for n, v_, a, b in distances(glyphs, child)}
        rows = {r['name']: r for r in kt.measure(*[os.path.join(d, f_) for f_ in ('shapka-300dpi.png', 'shapka-300dpi-bez-teksta.png', 'ramki-teksta.json')])}
        lr = rows['logo']
        # кожа и брызги: эта шапка против той же без тонировок (raskladka-v2/shapka-300dpi-bez-tona.png; текст и логотип
        # ребёнка не касаются, поэтому пиксели ребёнка сравнимы и для варианта 2)
        def lumi(c):
            c = c / 255.0; l = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
            return l @ np.array([0.2126, 0.7152, 0.0722])
        A_ = load(os.path.join(d, 'shapka-300dpi.png')).astype(float)
        R_ = load(os.path.join(out_dir, 'raskladka-v2', 'shapka-300dpi-bez-tona.png')).astype(float)
        rel = (lumi(A_) / np.maximum(lumi(R_), 1e-4) - 1) * 100
        hand = np.zeros(child.shape, bool); hand[int(92 * PX):int(118 * PX), int(15 * PX):int(45 * PX)] = True
        left = np.zeros(child.shape, bool); left[:, :int(150 * PX)] = True
        skin = []
        for nm, m in (('кисть левой руки (15–45 × 92–118 мм)', child & hand), ('ребёнок левее 150 мм (зона нижней левой тонировки)', child & left)):
            r_ = rel[m]; skin.append('%s: светлота медиана %+.2f %%, худший пиксель %+.2f %%' % (nm, np.median(r_), r_[np.argmax(np.abs(r_))]))
        md += ['## ' + title, '',
               '- логотип по краске: %.2f × %.2f мм (было 31,92 × 30,06), x %.3f–%.3f, y %.3f–%.3f; левый край %.2f мм от реза'
               % (lx1 - lx0, ly1 - ly0, lx0, lx1, ly0, ly1, lx0 - 2),
               '- верх рамки %.3f, %s %.3f — отклонение %+.3f мм' % (ly0, nt, g[top], ly0 - g[top]),
               '- низ рамки %.3f, %s %.3f — отклонение %+.3f мм; нижнее поле логотипа %.2f мм от реза' % (ly1, nb, g[bot], ly1 - g[bot], 212 - ly1),
               '- зазор логотип → ребёнок: %.1f мм (≥ 8)' % dk['logo'],
               '- контраст логотипа: попиксельно %.2f, σ 0,1 мм %.2f, кольцо 0,15–0,6 мм %.2f (≥ 3)' % (lr['raw'], lr['sig'], lr['ring'])]
        md += ['- против шапки без тонировок, ' + t_ for t_ in skin] + ['']
        im = Image.open(os.path.join(d, 'shapka-300dpi.png')).convert('RGB')
        # половина сравнения: шапка по резу, тонкие линии по обеим горизонталям через всю ширину
        h_ = im.crop(trim); dr = ImageDraw.Draw(h_)
        for yy in (g[top], g[bot]):
            y = (yy - 2) * PX
            dr.line([(0, y), (h_.width, y)], fill=(255, 40, 160), width=4)
        halves.append(h_); labels.append('%s: %.1f × %.1f мм' % (title, lx1 - lx0, ly1 - ly0))
        # кроп 100 %: логотип и начало строк, между ними разрыв; линии через оба куска
        a_ = im.crop(tuple(int(v_ * PX) for v_ in (4, 138, 66, 196)))
        b_ = im.crop(tuple(int(v_ * PX) for v_ in (180, 138, 289, 196)))
        gap = 40
        can = Image.new('RGB', (a_.width + gap + b_.width, a_.height + 70), (238, 235, 230))
        can.paste(a_, (0, 70)); can.paste(b_, (a_.width + gap, 70))
        dr = ImageDraw.Draw(can)
        dr.text((12, 10), '100 %%, %s. Линии: %s (%.2f мм) и %s (%.2f мм); слева x 4–66 мм, справа x 180–289 мм'
                % (title.split(':')[0], nt, g[top], nb, g[bot]), font=f(22, True), fill=(30, 38, 52))
        dr.text((12, 40), 'отклонение рамки логотипа: верх %+.3f мм, низ %+.3f мм' % (ly0 - g[top], ly1 - g[bot]), font=f(20), fill=(60, 68, 82))
        for yy in (g[top], g[bot]):
            y = 70 + (yy - 138) * PX
            dr.line([(0, y), (can.width, y)], fill=(255, 40, 160), width=1)
        fn = 'krop-100-logo-linii-var%d.png' % (len(crops) + 1)
        can.save(os.path.join(R, fn), dpi=(300, 300)); crops.append(fn)
    grid(halves, labels, os.path.join(out_dir, 'raskladka-v3-logo-setka.png'), cols=2, w=1400)
    open(os.path.join(R, 'zamery.md'), 'w').write('\n'.join(md) + '\n')
    print('\n'.join(md))

if __name__ == '__main__':
    v, out_dir = sys.argv[1], sys.argv[2]
    cfg = CFG[v]
    rep = []
    rep.append('## Разметка: %s' % cfg['key'])
    title = {'3': 'Вариант 3 «Пловец», раскладка v2: столбик справа, логотип внизу слева',
             '4': 'Вариант 4 «Вода»: столбик слева под логотипом'}[v]
    for name, dist in razmetka(out_dir, cfg, title, os.path.join(out_dir, 'razmetka.png')):
        rep.append('- %s: %.1f мм' % (name, dist))
    if v == '3':
        for sub, t in [('proba-1-sleva', 'Проба 1: столбик слева под логотипом, как у «Прыжка» и «Смеха» — не влезает'),
                       ('proba-2-sprava', 'Проба 2: столбик справа на мозаике под брызгами')]:
            rep.append('### %s' % sub)
            for name, dist in razmetka(os.path.join(out_dir, sub), cfg, t, os.path.join(out_dir, sub, 'razmetka.png')):
                rep.append('- %s: %s' % (name, ('%.1f мм' % dist) if dist >= 0 else 'наезжает'))
    rep.append('## Кропы 100 %: ' + ', '.join(krops(out_dir, cfg, out_dir)))
    open(os.path.join(out_dir, 'razmetka.md'), 'w').write('\n'.join(rep) + '\n')
    print('\n'.join(rep))
    cvetoproba(v, out_dir, out_dir)
    retush(v, out_dir)
    if v == '3':
        print('## Правки критика: pravki-kritika/ — ' + ', '.join(pravki(out_dir)))
        raskladka_v2(out_dir)
        raskladka_v3(out_dir)
