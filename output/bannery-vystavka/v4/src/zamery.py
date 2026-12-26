# Лист замеров v4.4: поля, логотип и все интервалы между блоками в мм, поверх полотен.
#   python3 zamery.py   (после node build.cjs) → ../zamery/<тема>-<ролл-ап>.png, ../zamery/zamery.json и таблица в stdout
# Интервалы считаются по пикселям PNG (3 px/мм), по видимым краям («чернилам»), а не по рамкам строк:
# так меряет человек линейкой на распечатке. Рамки элементов берутся из zamery.json (build.cjs); для поиска чернил рамка
# каждого блока расширяется по вертикали до середины зазора с соседями (выносные элементы букв не теряются).
import json, os, glob
from PIL import Image, ImageDraw, ImageFont
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'zamery')
os.makedirs(OUT, exist_ok=True)
PX = 3
Z = json.load(open(os.path.join(HERE, 'zamery.json')))
ttf = (glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf', recursive=True) or glob.glob('/usr/share/fonts/**/DejaVuSans.ttf', recursive=True) or [None])[0]
F = ImageFont.truetype(ttf, 40) if ttf else ImageFont.load_default()
FS = ImageFont.truetype(ttf, 30) if ttf else ImageFont.load_default()

# прежние логотипы (замер по PNG тем же способом): третий круг D2 и K2, и v4
OLD_LOGO = {'d2': (119.0, 112.0), 'k2': (84.3, 80.0)}
V4_LOGO = {'kontroller': (376.0, 354.0), 'stroitelstvo': (148.7, 140.0)}
# нормы координатора 25.12: между блоками ≥ 80, заголовок → подстрока 15–20, между пунктами ≥ 40, текст → QR ≥ 30,
# «в деле» → «Монтируем…» 60, плашки → строка про опции 15, интервалы фото 12
# v4.4 (правки заказчика к D2, письмо координатора): «Контроллер» — заголовок → подстрока 28–30, подпись → плашки 16,
# плашки → опции 24, пункты → гребень волны ≥ 45, впадина над блоком → антенна ≥ 40, интервалы 80 можно сжать до 60,
# низ контактов → 1950 ≥ 8, верх QR = верх прописных призыва ±0,3
NORM = {'blok': (80, None), 'pod': (15, 20), 'punkt': (40, None), 'qr': (30, None), 'what': (60, None), 'kitF': (15, None),
        'foto': (12, 12), 'free': (None, None), 'lab': (20, None), 'blokH': (410, None), 'safe': (0, None),
        'pod44': (28, 30), 'kitH44': (16, 16.5), 'kitF44': (16, 16.5), 'blok60': (60, None), 'greben': (45, None), 'vpadina': (40, None),
        'safe8': (8, None), 'qrcap': (-0.3, 0.3), 'lupa4': (4, None),
        # v4.6: подстрока → «Поможем…» заметно больше межстрочного (и больше «Монтируем…» → подстрока 15–20); «20» ≤ 2 высоты строчных «лет»
        'pomozhem': (22, None), 'k20': (None, 2.0),
        # v4.7 (критик): блок ≥ 410 (цель 420), плашки → опции 16 (как подпись → плашки), «Монтируем…» → подстрока 24, подстрока → «Поможем…» 28
        'pod47': (23.7, 24.3), 'pom47': (27.7, 28.3)}
SEQ = {'kontroller': ['logo', 'h1', 'sub', 'feat', 'hero', 'kit-h', 'kit', 'kit-f', 'ctatext'],
       'stroitelstvo': ['logo', 'y20', 'vdele', 'what', 'sub', 'help', 'photos', 'ctarow']}   # v4.6: + «Поможем…»


def mask(arr, theme, crest=None, trough=None):
    """Чернила. Над водой: D2 — всё, что заметно темнее белого; K2 — светлое (R > 120).
    В воде (v4.2: комплектации и призыв «Контроллера» стоят в воде): D2 — светлое (R > 120), как K2.
    Полоса волны D2 (между гребнем и впадиной) — без чернил: там белый фон и синяя вода вперемешку, текста там нет."""
    reg = arr.astype(int)
    if theme != 'd2':
        return reg[:, :, 0] > 120
    M = np.abs(reg - 250).sum(axis=2) > 120
    if crest is not None:
        c, tr = int(crest * PX), int(trough * PX)
        M[c - 3 * PX:tr] = False   # v4.4: и 3 мм над гребнем — линия кромки (2,2 мм) выступает над кривой на 1,1
        M[tr:] = reg[tr:, :, 0] > 150   # в воде D2 (R ≈ 26) — белое и светло-голубое; линия волны (R 131) не в счёт
    return M


def ink(M, box, pad=3):
    x0, y0, x1, y1 = [int(round(v * PX)) for v in (box[0] - pad, box[1], box[2] + pad, box[3])]
    x0, y0 = max(0, x0), max(0, y0)
    ys, xs = np.where(M[y0:y1, x0:x1])
    if not len(xs):
        return list(box)
    return [(x0 + xs.min()) / PX, (y0 + ys.min()) / PX, (x0 + xs.max() + 1) / PX, (y0 + ys.max() + 1) / PX]


def r1(v):
    return float(round(float(v) + 1e-9, 1))


report = {}
THEMES = os.environ.get('THEMES', 'd2').split(',')   # v4.4: заказчик выбрал D2; K2 — THEMES=d2,k2
for idd in sorted(k for k in Z if not k.startswith('_') and k.split('-')[0] in THEMES):
    th, name = idd.split('-')
    z = Z[idd]
    im = Image.open(os.path.join(HERE, '..', f'{idd}.png')).convert('RGB')
    arr = np.array(im)
    cw = z['_crest']
    tw = z.get('_trough', cw + 35)
    M = mask(arr, th, cw, tw)
    d = ImageDraw.Draw(im, 'RGBA')
    # рамки для поиска чернил: по вертикали до середины зазора с соседями по потоку
    seq = SEQ[name]
    # граница между соседями — середина самого длинного пустого (без чернил) отрезка между центрами их рамок
    def border(a, b):
        A, B = z[a], z[b]
        y0, y1 = int((A[1] + A[3]) / 2 * PX), int((B[1] + B[3]) / 2 * PX)
        x0, x1 = int(min(A[0], B[0]) * PX), int(max(A[2], B[2]) * PX)
        rows = M[y0:y1, x0:x1].any(axis=1)
        best, cur, bs = (0, y0), 0, y0
        for i, r in enumerate(rows):
            if not r:
                if cur == 0: bs = y0 + i
                cur += 1
                if cur > best[0]: best = (cur, bs)
            else: cur = 0
        return (best[1] + best[0] / 2) / PX
    ex = {}
    for i, k in enumerate(seq):
        b = list(z[k])
        top = border(seq[i - 1], k) if i else b[1] - 20
        bot = border(k, seq[i + 1]) if i + 1 < len(seq) else (b[3] + 20 if b[1] > cw else min(b[3] + 20, cw - 2))
        ex[k] = [b[0], top, b[2], bot]
    I = {k: ink(M, ex[k]) for k in seq}
    if '_heroInk' in z:
        I['hero'] = list(z['_heroInk'])   # блок — по альфе рендера (белый щит на белом фоне по пикселям не найти)
    # вложенные элементы: тоже по чернилам, в пределах своего блока
    def sub_ink(k, parent, pad=3):
        b = z[k]; p = ex[parent]
        return ink(M, [b[0], max(p[1], b[1] - 12), b[2], min(p[3], b[3] + 12)], pad)
    gaps = []

    def vg(label, y0, y1, norm, x=425):
        gaps.append(('v', label, norm, r1(y1 - y0), x, y0, y1))

    def hg(label, x0, x1, norm, y):
        gaps.append(('h', label, norm, r1(x1 - x0), y, x0, x1))

    extra = {}
    if name == 'kontroller':
        f = {i: sub_ink(f'f{i}', 'feat') for i in range(6)}
        fh = {i: sub_ink(f'fh{i}', 'feat', 0) for i in range(6)}
        vg('логотип → заголовок', I['logo'][3], I['h1'][1], 'blok60')
        extra['verh_zagolovka'] = r1(I['h1'][1])
        vg('заголовок → подстрока', I['h1'][3], I['sub'][1], 'pod44')
        vg('подстрока → пункты', I['sub'][3], I['feat'][1], 'blok60')
        for a, b, x in ((0, 1, 160), (1, 2, 160), (3, 4, 520), (4, 5, 520)):
            vg(f'пункт {a + 1} → {b + 1}', f[a][3], f[b][1], 'punkt', x)
        for a, b, x in ((0, 3, 0), (1, 4, 0), (2, 5, 0)):
            pass
        lc = max(f[i][2] for i in (0, 1, 2)); rc = min(f[i][0] for i in (3, 4, 5))
        hg('колонки пунктов', lc, rc, 'punkt', (f[1][1] + f[1][3]) / 2)
        extra['zagolovki_v_ryadu'] = [r1(fh[b][1] - fh[a][1]) for a, b in ((0, 3), (1, 4), (2, 5))]
        # v4.4: волна целиком над блоком — по видимой кромке (линия #83A3EF шириной 2,2 мм поверх кривой):
        # верх кромки по всей ширине → от низа пунктов; низ кромки над блоком (x блока) → до антенны (верх блока)
        R_, G_, B_ = [arr[:, :, i].astype(int) for i in range(3)]
        y0w, y1w = int((cw - 5) * PX), int((tw + 5) * PX)
        band = (np.abs(arr[y0w:y1w].astype(int) - 250).sum(axis=2) > 60)
        wtop = (y0w + np.where(band.any(axis=1))[0].min()) / PX
        hx0, hx1 = int(I['hero'][0] * PX), int(I['hero'][2] * PX)
        line = (R_[y0w:y1w, hx0:hx1] > 90) & (R_[y0w:y1w, hx0:hx1] < 215) & (B_[y0w:y1w, hx0:hx1] > 200)
        wbot = (y0w + np.where(line.any(axis=1))[0].max() + 1) / PX
        vg('пункты → верх волны', I['feat'][3], wtop, 'greben', 560)
        vg('низ кромки над блоком → антенна', wbot, I['hero'][1], 'vpadina', 640)
        vg('пункты → блок', I['feat'][3], I['hero'][1], 'free', 720)
        vg('блок: видимая высота', I['hero'][1], I['hero'][3], 'blokH', 40)
        vg('блок → «Четыре основные…»', I['hero'][3], I['kit-h'][1], 'blok60', 230)
        vg('«Четыре основные…» → плашки', I['kit-h'][3], I['kit'][1], 'kitH44')
        vg('плашки → строка про опции', I['kit'][3], I['kit-f'][1], 'kitF44')
        vg('опции → призыв', I['kit-f'][3], I['ctatext'][1], 'blok60')
        # QR справа от призыва (v4.4: без подписи), верх QR = верх прописных первой строки призыва
        q = z['qr']; qb = z['qrbox']
        Q = ink(M, [qb[0] - 2, qb[1] - 10, 851, qb[3] + 12], 0)
        hg('призыв → QR', I['ctatext'][2], Q[0], 'qr', (Q[1] + Q[3]) / 2)
        vg('опции → QR', I['kit-f'][3], Q[1], 'blok60', 725)
        vg('призыв (контакты) → 1950', I['ctatext'][3], 1950, 'safe8', 300)
        vg('QR → 1950', Q[3], 1950, 'safe', 760)
        cap = z.get('_capTop', {}).get('cta1')
        qbase = z.get('_qrBase', {}).get('cta1', {}).get('base')
        if cap is not None:
            gaps.append(('n', 'верх QR − верх прописных призыва', 'qrcap', round(Q[1] - cap, 2), 0, 0, 0))
        if qbase is not None:   # v4.5: низ плашки QR — по базе строки контактов
            gaps.append(('n', 'низ QR (плашка) − база контактов', 'qrcap', round(Q[3] - qbase, 2), 0, 0, 0))
        extra['qr'] = {'x': [r1(Q[0]), r1(Q[2])], 'y': [r1(Q[1]), r1(Q[3])], 'razmer': r1(Q[2] - Q[0]), 'niz_kontaktov': r1(I['ctatext'][3]),
                       'verh_propisnyh_prizyva': cap, 'baza_kontaktov': qbase}
        # v4.5: выноски — горизонталь выноски (оранжевые пиксели в 6 мм левее подписи) против середины строчных последней строки (браузер)
        OR = (arr[:, :, 0].astype(int) > 200) & (arr[:, :, 1].astype(int) > 60) & (arr[:, :, 1].astype(int) < 190) & (arr[:, :, 2].astype(int) < 110)
        vys = []
        for i, lb in enumerate(z.get('_labs', [])):
            xl = int((z[f'lab{i}'][0] - 10) * PX)
            col_ = np.nonzero(OR[int((lb['lead'] - 8) * PX):int((lb['lead'] + 8) * PX), xl])[0]
            yline = (int((lb['lead'] - 8) * PX) + (col_.min() + col_.max() + 1) / 2) / PX if len(col_) else None
            gaps.append(('n', f'выноска {i + 1}: горизонталь − середина строчных посл. строки', 'qrcap', round((yline if yline else lb['lead']) - lb['xmid'], 2), 0, 0, 0))
            vys.append({'gorizontal_px': None if yline is None else round(yline, 2), 'gorizontal_dom': lb['lead'], 'seredina_strochnyh': lb['xmid']})
        extra['vynoski'] = vys
        extra['volna'] = {'srednyaya': z.get('_wave'), 'greben_krivoy': r1(cw), 'vpadina_krivoy': r1(tw), 'verh_kromki': r1(wtop), 'niz_kromki_nad_blokom': r1(wbot)}
        # подписи к блоку: зазоры между ними и правое поле (проба a, D2 — тёмный текст на белом; иначе белый)
        dark = th == 'd2' and z.get('_proba') == 'a'
        WM = (np.abs(arr.astype(int) - 250).sum(axis=2) > 120) if dark else (arr.min(axis=2) > 200)
        L = {i: ink(WM, [z[f'lab{i}'][0] - 2, z[f'lab{i}'][1] - 6, z[f'lab{i}'][2] + 2, z[f'lab{i}'][3] + 6], 0) for i in range(3)}
        for a in (0, 1):
            vg(f'подпись {a + 1} → {a + 2}', L[a][3], L[a + 1][1], 'lab', (L[a][0] + L[a][2]) / 2)
        extra['podpisi_pravoe_pole'] = [r1(850 - L[i][2]) for i in range(3)]
        extra['blok'] = {'x': [r1(I['hero'][0]), r1(I['hero'][2])], 'y': [r1(I['hero'][1]), r1(I['hero'][3])], 'vysota': r1(I['hero'][3] - I['hero'][1])}
        extra['proba'] = z.get('_proba')
        extra['plashki_mm'] = r1(z['kit'][3] - z['kit'][1])
    else:
        vg('логотип → «20 лет»', I['logo'][3], I['y20'][1], 'blok60')   # v4.5: как «логотип → заголовок» на «Контроллере», верх заголовков в одну линию
        extra['verh_zagolovka'] = r1(I['y20'][1])
        vg('«20 лет» → «в деле»', I['y20'][3], I['vdele'][1], 'free')
        vg('«в деле» → «Монтируем…»', I['vdele'][3], I['what'][1], 'what')
        vg('«Монтируем…» → подстрока', I['what'][3], I['sub'][1], 'pod47')
        vg('подстрока → «Поможем…»', I['sub'][3], I['help'][1], 'pom47')   # v4.6; v4.7 — 28
        vg('«Поможем…» → фото', I['help'][3], I['photos'][1], 'blok')
        # v4.6: межстрочный просвет «Поможем…» (по краске: строки — по пустому ряду посередине блока)
        hb = I['help']; rows_ = M[int(hb[1] * PX):int(hb[3] * PX), int(hb[0] * PX):int(hb[2] * PX)].any(axis=1)
        emp = np.nonzero(~rows_)[0]
        extra['pomozhem_mezhstrochnyj_prosvet'] = r1(len(emp) / PX) if len(emp) else 0.0
        # v4.6: «20» и «лет» по краске — высота цифр против высоты строчных «лет» (отец: «20» не больше двух высот «лет»)
        n20 = ink(M, [z['n20'][0], ex['y20'][1], z['n20'][2], ex['y20'][3]], 0)
        l20 = ink(M, [z['l20'][0], ex['y20'][1], z['l20'][2], ex['y20'][3]], 0)
        k20 = (n20[3] - n20[1]) / (l20[3] - l20[1])
        gaps.append(('n', '«20» / строчные «лет» (по краске)', 'k20', round(k20, 3), 0, 0, 0))
        extra['20_i_let'] = {'20_vysota': round(n20[3] - n20[1], 2), 'let_vysota': round(l20[3] - l20[1], 2), 'otnoshenie': round(k20, 3),
                             '20_baza': round(n20[3], 2), 'let_baza': round(l20[3], 2)}
        P = [z[k] for k in sorted((k for k in z if k.startswith('ph') and k[2:].isdigit()), key=lambda k: int(k[2:]))]
        rows = {}
        for b_ in P:
            rows.setdefault(round(b_[1]), []).append(b_)
        R = [sorted(v, key=lambda q: q[0]) for _, v in sorted(rows.items())]
        n = 0
        for ri, row in enumerate(R):
            for a_, b_ in zip(row, row[1:]):
                n += 1
                hg(f'фото: ряд {ri + 1}, зазор {n}', a_[2], b_[0], 'foto', (a_[1] + a_[3]) / 2)
        vg('фото ряд 1 → ряд 2', max(q[3] for q in R[0]), min(q[1] for q in R[1]), 'foto', 300)
        vg('фото → QR и призыв', I['photos'][3], I['ctarow'][1], 'blok')
        t = sub_ink('ctatext', 'ctarow'); q = z['qr']
        Q = sub_ink('qr', 'ctarow', 0)
        hg('QR → текст', Q[2], t[0], 'qr', (Q[1] + Q[3]) / 2)
        hg('поле слева → QR', 0, Q[0], 'free', Q[1] + 10)
        hg('текст → поле справа', t[2], 850, 'free', Q[1] + 10)
        cap = z.get('_capTop', {}).get('cta2')
        qb2 = z.get('_qrBase', {}).get('cta2', {})
        if cap is not None:
            gaps.append(('n', 'верх QR − верх прописных призыва', 'qrcap', round(Q[1] - cap, 2), 0, 0, 0))
        if qb2.get('base') is not None:   # v4.5: низ модулей — по базе строки контактов (как на «Контроллере»: от линии до линии)
            gaps.append(('n', 'низ модулей QR − база контактов', 'qrcap', round(Q[3] - qb2['base'], 2), 0, 0, 0))
        extra['qr'] = {'x': [r1(Q[0]), r1(Q[2])], 'y': [r1(Q[1]), r1(Q[3])], 'razmer': r1(Q[2] - Q[0]), 'verh_propisnyh_prizyva': cap,
                       'baza_kontaktov': qb2.get('base'), 'plashka_mm': qb2.get('size'), 'modul_mm': None if not qb2.get('size') else round(qb2['size'] / 37, 3)}
        if '_lupa' in z and z['_lupa'] and z['_lupa'].get('fit'):
            # зазор от силуэта блока (альфа рендера > 8) до края серого круга лупы, мм
            fit = z['_lupa']['fit']; (cx, cy, rr), (bx, by, bw, bh) = fit['krug'], fit['blok']
            A = np.array(Image.open(os.path.join(HERE, 'assets', 'lupa', 'print', 'pro-cl-sleva.png')))[:, :, 3] > 8
            ys_, xs_ = np.nonzero(A)
            k = bw / A.shape[1]
            dx, dy = bx + (xs_ + 0.5) * k - cx, by + (ys_ + 0.5) * k - cy
            dist = np.sqrt(dx * dx + dy * dy).max() + 0.5 * k * 1.415
            gaps.append(('n', 'лупа: силуэт блока → край круга', 'lupa4', round(float(rr - dist), 2), 0, 0, 0))
            lr_ = z.get('_lupaRing') or {}
            ring = lr_.get('ring', 0)
            gaps.append(('n', 'лупа: внешний край ободка − поле 780', 'qrcap', round(float(cx + rr + ring - 780), 2), 0, 0, 0))
            if lr_.get('path'):
                ex_, ey_ = [float(v) for v in lr_['path'].split('L')[1].split(',')]
                gaps.append(('n', 'лупа: конец линии − внешний край ободка', 'qrcap', round(float(np.hypot(ex_ - cx, ey_ - cy) - rr - ring), 2), 0, 0, 0))
            extra['lupa'] = {'krug_centr': [r1(cx), r1(cy)], 'krug_r': r1(rr), 'obodok': ring, 'blok_v_kruge_mm': [r1(bx + xs_.min() * k), r1(by + ys_.min() * k), r1(bx + (xs_.max() + 1) * k), r1(by + (ys_.max() + 1) * k)],
                             'blok_vysota': r1((ys_.max() + 1 - ys_.min()) * k), 'zazor_min': round(float(rr - dist), 2)}
        vg('QR и призыв → гребень воды', I['ctarow'][3], cw, 'blok', 300)
        kg = z.get('_kegli', {})
        extra['20_let'] = {'kegl': kg.get('n20'), 'kegl_let': kg.get('l20'), 'shirina': r1(I['y20'][2] - I['y20'][0]), 'vysota_cifr': r1(I['y20'][3] - I['y20'][1]),
                           'dolya_shiriny_polotna_%': r1(100 * (I['y20'][2] - I['y20'][0]) / 850), 'polya': [r1(I['y20'][0]), r1(850 - I['y20'][2])]}
        extra['v_dele'] = {'kegl': kg.get('vdele'), 'verh': r1(I['vdele'][1]), 'niz': r1(I['vdele'][3])}
        extra['foto_mm'] = [[r1(q[2] - q[0]), r1(q[3] - q[1])] for q in P]
        extra['shema'] = {'x': [r1(z['schema'][0]), r1(z['schema'][2])], 'y': [r1(z['schema'][1]), r1(z['schema'][3])]}

    # рисунок: поля, зоны, интервалы
    col = (255, 40, 120, 255)
    for x in (70, 780):
        for y in range(0, 2160 * PX, 24):
            d.line([(x * PX, y), (x * PX, y + 12)], fill=col, width=3)
    d.rectangle([0, 0, 850 * PX, 60 * PX], fill=(255, 40, 120, 40))
    d.rectangle([0, 1950 * PX, 850 * PX, 2000 * PX], fill=(255, 160, 0, 60))
    d.rectangle([0, 2000 * PX, 850 * PX, 2160 * PX], fill=(255, 40, 120, 70))
    d.text((12, 2010 * PX), 'кассета 2000–2160', font=F, fill=(255, 255, 255, 255))
    d.text((12, 1953 * PX), 'ниже 1950 — ничего важного', font=FS, fill=(255, 255, 255, 255))
    d.text((12, 10), 'планка: верхние 60 мм без текста', font=F, fill=(140, 0, 50, 255))
    d.line([(0, cw * PX), (850 * PX, cw * PX)], fill=(0, 220, 255, 255), width=3)
    d.text((620 * PX, cw * PX - 40), f'гребень воды {r1(cw)}', font=FS, fill=(0, 220, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0, 255))
    for k in I:
        L_, T_, R_, B_ = I[k]
        if B_ < T_ or R_ < L_:
            print('  !! пустая рамка чернил:', idd, k, I[k], 'поиск в', ex.get(k)); continue
        d.rectangle([L_ * PX, T_ * PX, R_ * PX, B_ * PX], outline=(0, 190, 110, 200), width=2)
    rows = []
    for g in gaps:
        kind, label, norm, val, a, b0, b1 = g
        lo, hi = NORM[norm]
        ok = (lo is None or val >= lo - 0.05) and (hi is None or val <= hi + 0.05)
        c_ = (0, 170, 60, 255) if ok else (230, 0, 0, 255)
        if kind == 'n':
            rows.append({'interval': label, 'mm': float(val), 'norma': [lo, hi], 'ok': bool(ok)}); continue
        if kind == 'v':
            x = a * PX
            d.line([(x, b0 * PX), (x, b1 * PX)], fill=c_, width=5)
            for y in (b0, b1):
                d.line([(x - 18, y * PX), (x + 18, y * PX)], fill=c_, width=5)
            d.text((x + 14, (b0 + b1) / 2 * PX - 20), f'{val}', font=F, fill=c_, stroke_width=3, stroke_fill=(255, 255, 255, 255))
        else:
            y = a * PX
            d.line([(b0 * PX, y), (b1 * PX, y)], fill=c_, width=5)
            d.text(((b0 + b1) / 2 * PX - 30, y + 10), f'{val}', font=F, fill=c_, stroke_width=3, stroke_fill=(255, 255, 255, 255))
        rows.append({'interval': label, 'mm': float(val), 'norma': [lo, hi], 'ok': bool(ok)})
    lg = I['logo']
    logo = {'w': r1(lg[2] - lg[0]), 'h': r1(lg[3] - lg[1]), 'verh': r1(lg[1]), 'pole_l': r1(lg[0]), 'pole_r': r1(850 - lg[2]),
            'bylo_v3': OLD_LOGO[th], 'bylo_v4': V4_LOGO[name]}
    d.text((lg[2] * PX + 20, lg[1] * PX), f'логотип {logo["w"]} × {logo["h"]}, верх {logo["verh"]}', font=F, fill=(0, 120, 60, 255))
    marg = {k: [r1(I[k][0]), r1(850 - I[k][2])] for k in seq if k != 'logo'}
    report[idd] = {'logo': logo, 'intervaly': rows, 'polya_l_r': marg, 'greben_vody': r1(cw), **extra}
    im.resize((850 * 6 // 5, 2160 * 6 // 5), Image.LANCZOS).save(os.path.join(OUT, f'{idd}.png'))

json.dump(report, open(os.path.join(OUT, 'zamery.json'), 'w'), ensure_ascii=False, indent=1)
for k, v in report.items():
    print(k, 'логотип', v['logo'], 'гребень', v['greben_vody'])
    for r in v['intervaly']:
        print('   %-34s %6.1f  %s %s' % (r['interval'], r['mm'], r['norma'], '' if r['ok'] else '  <-- НЕ ПРОХОДИТ'))
    print('   поля:', v['polya_l_r'])
    for x in ('zagolovki_v_ryadu', 'podpisi_pravoe_pole', 'podpisi_niz', 'blok', 'volna', 'qr', 'lupa', '20_let', '20_i_let', 'v_dele', 'pomozhem_mezhstrochnyj_prosvet', 'foto_mm', 'shema'):
        if x in v:
            print('  ', x, v[x])
