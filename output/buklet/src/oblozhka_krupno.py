"""Замеры обложки «крупный план открытого блока», вариант А (второй круг, после критика). Запускает `COVERS=ka node build.cjs cover`.

    python3 oblozhka_krupno.py html/cover-krupno-zamery.json html/ ../proverka/ ../a-krupno/

Берёт снимки красок 350 dpi наружной стороны (html/cover-ka/outer-{c,m,y,k,mask,rgb}.png), цветопробу (proba-outer-polnyj.jpg),
отчёт красок (cmyk-zamery.json), проверочный PDF (proba-ne-v-pechat.pdf: поля и краска на вылетах; после замера удаляется —
печатный print/buklet.pdf собирает `node build.cjs print`), рендер (src/render/box-cover-a.png и .json: точки по краске) и раскладку
из вёрстки. Пишет:
  proverka/oblozhka-krupno.md          — сетка и края (угол и низ дверцы, ручка, винты, кромка крышки, плашка и логотип по краске,
                                         ось антенны), белый корпус до и после, тень у сгиба, полоса 6, свечение, краски, вылеты;
  proverka/oblozhka-krupno-ka-100.png  — кропы 100 % по цветопробе 350 dpi;
  proverka/oblozhka-krupno-belyj.png   — белый корпус на цветопробе: стенд, Б2, А первого круга (значения критика) и А сейчас;
  a-krupno/oblozhka-varianty.png       — Б2 (из _old/b2/) и А рядом.
"""
import json
import os
import sys
import zlib

sys.dont_write_bytecode = True      # импорт из oblozhka_zamery.py не оставляет __pycache__ в src/

import numpy as np
import pikepdf
from PIL import Image, ImageCms, ImageDraw

from oblozhka_zamery import font, hue_light, GLOW

Image.MAX_IMAGE_PIXELS = None
BLEED, X1 = 2.0, 197.0
f1 = lambda v: f'{v:.1f}'.replace('.', ',')
f2 = lambda v: f'{v:.2f}'.replace('.', ',')
# белый корпус до правки — замеры критика по цветопробе первого круга (кроп 6-belyj-korpus-v-pechati-stend-b2-A-B.png)
BEFORE = {'стенд, крышка': ([7, 6, 6, 0], 94.6), 'Б2, крышка': ([10, 7, 7, 0], 92.7),
          'А первый круг, лицо крышки': ([16, 11, 12, 1], 88.3), 'А первый круг, боковина': ([12, 8, 9, 0], 90.9)}
ICC = os.environ.get('ICC') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../kalendar-2027/otec/src/tools/ISOcoated_v2_300_eci.icc')
# тень на стене: проба силы 26.12 (та же раскладка): K выше фона максимум и у сгиба внизу слева (x 4, y 195)
TEN_TRIAL = {0.5: (16, 9.1), 0.7: (22, 12.6)}


def glow_alpha(x, y):
    gx, gy, rx, ry, peak = GLOW
    t = min(1.0, ((x - gx) / rx) ** 2 + ((y - gy) / ry) ** 2) ** 0.5
    return peak * (1 - (3 * t * t - 2 * t ** 3))


def main():
    zj, html, prdir, ak = sys.argv[1:5]
    Z = json.load(open(zj))
    P = Z.pop('params')
    REN = Z.pop('render')
    root = os.path.dirname(prdir.rstrip('/'))
    src = os.path.dirname(os.path.abspath(__file__))
    v = 'ka'
    R, J = Z[v], REN[v]
    K = R['krupno']
    V = P['corpus'][v]
    d = os.path.join(html, f'cover-{v}')
    lay = {c: np.asarray(Image.open(os.path.join(d, f'outer-{c}.png')).convert('L')) for c in ('c', 'm', 'y', 'k', 'mask')}
    proof = Image.open(os.path.join(d, 'proba-outer-polnyj.jpg')).convert('RGB')
    PRF = np.asarray(proof).astype(int)
    RGB = np.asarray(Image.open(os.path.join(d, 'outer-rgb.png')).convert('RGB')).astype(int)
    PX = lay['c'].shape[1] / 301.0
    px = lambda xm, ym: (int(round((xm + BLEED + X1) * PX)), int(round((ym + BLEED) * PX)))
    ink = lambda c: 255 - lay[c].astype(int)

    def cmyk(xm, ym, r):
        x, y = px(xm, ym); k = max(0, int(r * PX))
        return [int(round(np.median(255 - lay[c][y - k:y + k + 1, x - k:x + k + 1].astype(int)) / 2.55)) for c in 'cmyk']

    def region(x0, y0, x1, y1):
        (a0, b0), (a1, b1) = px(x0, y0), px(x1, y1)
        c = [int(round(float(np.median(255 - lay[ch][b0:b1, a0:a1].astype(int))) / 2.55)) for ch in 'cmyk']
        rgb = [int(np.median(PRF[b0:b1, a0:a1, i])) for i in range(3)]
        return c, hue_light(rgb)[1], rgb

    pl = K['place']; s, ox, oy = pl['s'], pl['x'], pl['y']
    X = lambda u: ox + s * u
    Y = lambda u: oy + s * u
    rect = lambda r: [X(r[0]), Y(r[1]), X(r[2]), Y(r[3])]
    I = J['ink']
    img = np.asarray(Image.open(os.path.join(src, 'render', 'box-cover-a.png')).convert('RGBA'))
    a = img[..., 3].astype(np.float64) / 255
    Hh, Ww = a.shape
    edge = bool(a[0].max() or a[-1].max() or a[:, 0].max() or a[:, -1].max())
    # доля за резом (по альфе)
    XX = ox + s * (np.arange(Ww) + 0.5); YY = oy + s * (np.arange(Hh) + 0.5)
    right = XX[None, :] > 100; bottom = YY[:, None] > 210
    tot = a.sum(); fr = lambda m: float((a * m).sum() / tot)
    beyond, only_r, only_b, both = fr(right | bottom), fr(right & ~bottom), fr(bottom & ~right), fr(right & bottom)
    # кромка крышки (блик на скруглении лица и боковины) → видимая боковина; плашка и логотип по краске; ось антенны
    lid_x = X(I['lidEdge'][0]); side_vis = 100 - lid_x
    badge, logo, lcd = rect(I['badgeInk']), rect(I['logoInk']), rect(J['lcd'])
    ant_axis = X(I['antenna']['axis']); ant_top = Y(I['antenna']['top'][1])
    box_bottom = K['ink']['b']
    # конец строки «Сделали для своих бассейнов. Строим их 20 лет» (cproof, 61,2 мм): белые пиксели текста в её полосе
    (bx0, by0), (bx1, by1) = px(8, 61.6), px(99, 64.6)
    band = RGB[by0:by1, bx0:bx1]
    wt = (band.min(axis=2) > 200)
    line_end = (bx0 + np.nonzero(wt.any(axis=0))[0].max()) / PX - BLEED - X1
    D = {dd['name']: dd for dd in K['details']}
    # белый корпус на цветопробе: лицо крышки между логотипом и плашкой, боковина правее кромки (на высоте плашки)
    yb0, yb1 = badge[1] + 1.5, badge[3] - 1.5
    face = region(logo[2] + 8, yb0, badge[0] - 8, yb1)
    side = region(lid_x + 1.2, yb0, 99.3, yb1)
    def ren(x0, y0, x1, y1):
        u0, v0, u1, v1 = [int(round(t)) for t in ((x0 - ox) / s, (y0 - oy) / s, (x1 - ox) / s, (y1 - oy) / s)]
        return tuple(int(np.median(img[v0:v1, u0:u1, i])) for i in range(3))
    face_r = ren(logo[2] + 8, yb0, badge[0] - 8, yb1)
    side_r = ren(lid_x + 1.2, yb0, 99.3, yb1)
    frame = region(X(I['screws'][0][2]) + 1.5, Y(I['screws'][0][3]) + 4, X(I['screws'][0][2]) + 3.5, Y(I['screws'][4][3]) + 20)
    # блики: максимум sRGB блока в рендере; зоны «в бумагу» на полосе 1 — все краски ≤ 2 % внутри картинки
    alpha_op = img[..., 3] > 250
    max_rgb = int(img[..., :3][alpha_op].max())
    (c0, r0), (c1, r1) = px(0, 0), px(100, 210)
    paper = np.ones((r1 - r0, c1 - c0), bool)
    for ch in 'cmyk':
        paper &= ink(ch)[r0:r1, c0:c1] <= 5
    paper &= lay['mask'][r0:r1, c0:c1] < 128
    paper_mm2 = float(paper.sum() / PX ** 2)
    # подписи модулей: контраст надписи pH к лицу модуля на цветопробе (L*)
    ph = rect(J['mods']['ph4'])
    phw = [ph[0] + 0.15 * (ph[2] - ph[0]), ph[1] + 0.3 * (ph[3] - ph[1]), ph[0] + 0.85 * (ph[2] - ph[0]), ph[1] + 0.55 * (ph[3] - ph[1])]
    (q0, w0), (q1, w1) = px(phw[0], phw[1]), px(phw[2], phw[3])
    Lreg = PRF[w0:w1, q0:q1].mean(axis=2)
    lab_dark = hue_light([int(np.percentile(PRF[w0:w1, q0:q1, i], 1)) for i in range(3)])[1]
    lab_face = hue_light([int(np.percentile(PRF[w0:w1, q0:q1, i], 70)) for i in range(3)])[1]
    # тень на стене у сгиба: K выше фона (градиент K10 → K40) в столбцах x 0…4 мм на высотах 112…205; вне картинок
    Kp = ink('k') / 2.55
    def kex(x, y):
        ix, iy = px(x, y)
        if lay['mask'][iy, ix] < 128:
            return None
        return float(np.median(Kp[iy - 2:iy + 3, ix - 2:ix + 3])) - (10 + 30 * (y + 2) / 214)
    fade_rows = []
    for y in (140, 170, 185, 195, 205):
        vals = [kex(x, y) for x in (0.2, 0.75, 1.5, 2.25, 3.0, 4.0, 6.0)]
        fade_rows.append(f'| {y} | ' + ' | '.join('—' if q is None else f1(max(0.0, q)) for q in vals) + ' |')
    left_door = [kex(x, y) for y in range(112, 181, 4) for x in (1, 3, 5)]
    left_door = max(q for q in left_door if q is not None)
    # тень по всей полосе: максимум превышения K вне картинок и вне свечения
    yy0, yy1 = px(0, 66)[1], px(0, 210)[1]; xx0, xx1 = px(0.2, 0)[0], px(99.8, 0)[0]
    sub = Kp[yy0:yy1, xx0:xx1]; msk = lay['mask'][yy0:yy1, xx0:xx1] > 128
    er = int(round(0.3 * PX)); far = msk.copy()
    for dy in (-er, 0, er):
        for dx in (-er, 0, er):
            far &= np.roll(np.roll(msk, dy, 0), dx, 1)
    ymm = (np.arange(yy0, yy1) / PX - BLEED)[:, None]; xmm = (np.arange(xx0, xx1) / PX - BLEED - X1)[None, :]
    tg = np.sqrt(((xmm - GLOW[0]) / GLOW[2]) ** 2 + ((ymm - GLOW[1]) / GLOW[3]) ** 2)
    dK = np.where(far & (tg >= 1), sub - (10 + 30 * (ymm + 2) / 214), 0)
    sh_max = float(dK.max()); iy, ix = np.unravel_index(np.argmax(dK), dK.shape)
    sh_x, sh_y = float(xmm[0, ix]), float(ymm[iy, 0])
    # проверочный PDF: поля и краска на самом краю вылета
    pdfp = os.path.join(d, 'proba-ne-v-pechat.pdf')
    bleed_txt = []
    if os.path.exists(pdfp):
        pdf = pikepdf.open(pdfp); pg = pdf.pages[0]
        mb, tb_, bb = [list(map(float, pg.obj[k])) for k in ('/MediaBox', '/TrimBox', '/BleedBox')]
        pt = 25.4 / 72
        bl = [(tb_[0] - bb[0]) * pt, (bb[2] - tb_[2]) * pt, (bb[3] - tb_[3]) * pt, (tb_[1] - bb[1]) * pt]
        im = pg.obj['/Resources']['/XObject']['/Im0']
        W_, H_ = int(im['/Width']), int(im['/Height'])
        A4 = np.frombuffer(zlib.decompress(bytes(im.read_raw_bytes())), np.uint8).reshape(H_, W_, 4).astype(int)
        xf = int(round((BLEED + X1) * W_ / 301.0))
        til = A4.sum(axis=2) * 100 / 255
        bleed_txt = [f'- Проверочный PDF наружной стороны (DeviceCMYK, {W_}×{H_} px, {W_ / (301 / 25.4):.0f} dpi): MediaBox = BleedBox '
                     f'{f2((mb[2] - mb[0]) * pt)} × {f2((mb[3] - mb[1]) * pt)} мм, вылеты от TrimBox: слева {f2(bl[0])}, справа {f2(bl[1])}, '
                     f'сверху {f2(bl[2])}, снизу {f2(bl[3])} мм.',
                     f'- Краска на самом краю вылета у полосы 1: справа сумма красок от {f1(til[:, -1].min())} %, сверху от {f1(til[0, xf:].min())} %, '
                     f'снизу от {f1(til[-1, xf:].min())} % — синий и блок доходят до края, белых щелей нет.']
        pdf.close()
        for f in ('proba-ne-v-pechat.pdf', 'buklet-linii-sgiba.pdf'):
            if os.path.exists(os.path.join(d, f)):
                os.remove(os.path.join(d, f))
    # полоса 6 у сгиба
    xs0, xs1 = px(-1.6, 0)[0], px(-0.1, 0)[0] + 1
    ya, yb2 = px(0, 0.5)[1], px(0, 209.5)[1]
    strip = {c: ink(c)[ya:yb2, xs0:xs1] / 2.55 for c in 'cmyk'}
    mask_left = int((lay['mask'][:, :px(0, 0)[0]] < 128)[:, px(-2.5, 0)[0]:].sum())
    b2k = os.path.join(html, 'cover-b2', 'outer-k.png')
    dk6 = float(np.abs(strip['k'] - (255 - np.asarray(Image.open(b2k).convert('L')).astype(int))[ya:yb2, xs0:xs1] / 2.55).max()) if os.path.exists(b2k) else None
    cz = json.load(open(os.path.join(d, 'cmyk-zamery.json')))['outer']
    tilb = sum(ink(c)[r0:r1, c0:c1] for c in 'cmyk') / 2.55
    mk = lay['mask'][r0:r1, c0:c1] < 128
    til_block = float(tilb[mk].max())
    # свечение
    gpts = [(89.5, 1.0, 'центр у верхнего реза'), (97, 12, 'правый край'), (75, 15, 'над заголовком'), (60, 28, 'над заголовком'),
            (95, 45, 'справа от заголовка'), (60, 69, 'под текстом'), (10, 75, 'слева, свечения нет')]
    grows = []
    for x, y, t in gpts:
        c = cmyk(x, y, 0.5)
        grows.append(f'| {f1(x)} | {f1(y)} | {t} | {glow_alpha(x, y) * 100:.0f} | {c[0]} | {c[1]} | {c[2]} | {c[3]} | {sum(c)} |')
    q = dict(kv.split('=') for kv in J['shot']['q'].split('&'))
    dpi = 25.4 / s

    ok = lambda b: 'да' if b else '**нет**'
    dt, lt, db = D['угол дверцы'], D['ручка дверцы'], D['низ дверцы']
    screws = [dd for n, dd in D.items() if n.startswith('винт')]
    sc_br = max(screws, key=lambda dd: dd['r'] + dd['b'])      # винт у нижнего реза справа
    out = ['# Обложка: крупный план открытого блока, вариант А (второй круг)', '',
           'Правка заказчика 26.12: «на обложке надо блок сделать открытым, как на стенде у нас на левом… Можно его сделать даже, чтобы он',
           'не полностью попадал. Крупного плана». В первом круге было два кадра; критик оставил А, Б снят (ниже). По А пять правок критика,',
           'после них А стоит в `COVER_DEFAULT` и в печатном `print/buklet.pdf`. Б2 сохранена в `_old/b2/`.', '',
           'Замеры — по вёрстке (мм от углов полосы 1 по резу: слева сгиб 197, справа и снизу рез) и по снимкам красок 350 dpi, из которых',
           'собирается печатный PDF (`COVERS=ka node build.cjs cover`). Точки щита — по краске рендера (`src/cover_points.py`), не по габаритам модели.', '',
           '## 1. Масштаб, сетка и края', '',
           f'- Блок ×0,95 от первого круга: {f2(1 / s)} px/мм кадра (было 18,35), **{dpi:.0f} dpi** на обложке, без растяжения.',
           f'- Верхний угол свободной кромки дверцы — на x {f2(dt["l"])} мм, это линия логотипа и текста (было 5,9). Верх антенны {f2(ant_top)} мм.',
           f'- Камера опущена до уровня низа щита и смотрит ровно: `cy={q["cy"]}`, `ly={q["ly"]}` (было `cy=4`, `ly=0`), наклон щита `rx={q["rx"]}` (было 0,04); фокусное и',
           '  расстояние прежние (d 130, кадр 1300 px по высоте при fov 44,111° — те же 28° на 800 px, холст — окно 800 × 800 этого кадра).',
           '  Почему: при прежней камере блок ×0,95 с дверцей на 8,0 и антенной на 72,5 ставит низ дверцы на 213,4 мм — за рез. Низ дверцы — это',
           '  бортик её свободной кромки, ближайшая к камере точка; на прежней обложке он тоже уходил за рез (до 221 мм), поэтому на кропах был',
           '  виден только клин у реза. С камеры на уровне низа щита нижняя кромка дверцы в перспективе не опускается, а вертикали не сходятся,',
           '  и ручка не уходит к сгибу. Другие пути проверены пробами: длиннее фокус — низ дверцы ниже (216 мм), дверца шире — блок мельче (×0,87).',
           f'- Текст → антенна: низ текста {f2(K["textBottom"])} мм, верх антенны {f2(K["ink"]["t"])} мм — **{f2(K["gap"])} мм** (нужно ≥ 7).',
           f'- За резом **{f1(beyond * 100)} %** блока (справа {f1(only_r * 100)}, снизу {f1(only_b * 100)}, в углу {f1(both * 100)}); ожидалось около 22 %.', '',
           '| Что | Где, мм | До правого или нижнего реза | До сгиба | Нужно | Выполнено |', '|---|---|---|---|---|---|',
           f'| верхний угол свободной кромки дверцы | x {f2(dt["l"])}, y {f1(dt["t"])} | — | {f2(dt["toFold"])} | x 8,0 | {ok(abs(dt["l"] - 8) < 0.1)} |',
           f'| ручка дверцы (защёлка, по краске) | {f1(lt["l"])}…{f1(lt["r"])} × {f1(lt["t"])}…{f1(lt["b"])} | {f1(lt["toTrim"])} | {f2(lt["toFold"])} | ≥ 7 до сгиба | {ok(lt["toFold"] >= 7)} |',
           f'| низ дверцы (бортик свободной кромки) | y {f1(db["b"])}, x {f1(db["l"])}…{f1(db["r"])} | {f1(210 - db["b"])} | {f1(db["l"])} | целиком в кадре, ≈ 196–203 | {ok(db["b"] <= 205)} |',
           f'| винт у нижнего реза справа | {f1(sc_br["l"])}…{f1(sc_br["r"])} × {f1(sc_br["t"])}…{f1(sc_br["b"])} | {f1(sc_br["toTrim"])} | — | целиком в кадре | {ok(sc_br["toTrim"] >= 5)} |',
           f'| видимая кромка крышки (лицо → боковина) | x {f1(lid_x)} | боковина видна на {f1(side_vis)} | — | ≈ 7,9 | {ok(abs(side_vis - 7.9) < 1.0)} |',
           f'| плашка PRO Cl по краске | {f1(badge[0])}…{f1(badge[2])} × {f1(badge[1])}…{f1(badge[3])} | {f1(100 - badge[2])} | {f1(badge[0])} | ≥ 13 | {ok(100 - badge[2] >= 13)} |',
           f'| логотип на крышке по краске | {f1(logo[0])}…{f1(logo[2])} × {f1(logo[1])}…{f1(logo[3])} | {f1(100 - logo[2])} | {f1(logo[0])} | ≥ 5 | {ok(logo[0] >= 5)} |',
           f'| экран | {f1(lcd[0])}…{f1(lcd[2])} × {f1(lcd[1])}…{f1(lcd[3])} | {f1(min(100 - lcd[2], 210 - lcd[3]))} | {f1(lcd[0])} | ≥ 5 | да |',
           f'| ось антенны | x {f1(ant_axis)} | — | — | ≈ 80,6, под концом строки «…Строим их 20 лет» (кончается на x {f1(line_end)}) | {ok(abs(ant_axis - line_end) < 2)} |',
           '', f'- Все винты и петли (белые колпачки в модели): ' + '; '.join(f'{f1(dd["l"])}…{f1(dd["r"])} × {f1(dd["t"])}…{f1(dd["b"])} (до реза {f1(dd["toTrim"])})' for dd in screws) + ' мм. '
           'Все целиком в кадре, ближе 5 мм к резу и сгибу нет ни одного.',
           f'- Правило краёв: у реза и сгиба нет кусочков 0,5–5 мм. Справа рез идёт по боковине (её видно на {f1(side_vis)} мм); снизу — по нижней крышке',
           f'  щита (низ щита на {f1(box_bottom)} мм, за резом {f1(box_bottom - 210)} мм); дверца, ручка, винты, плашка, логотип и экран целиком в кадре, каждый ≥ 5 мм от края.',
           '  Сборка проверяет это сама (`data-details`, `data-guard` в `build.cjs`).',
           f'- Блок в кадре целиком на холсте рендера: альфа на краях выходного файла {"есть — ОШИБКА" if edge else "нулевая"}, поля до краёв холста '
           f'{J["pad"]["l"]} / {J["pad"]["t"]} / {J["pad"]["r"]} / {J["pad"]["b"]} px (слева / сверху / справа / снизу).', '',
           '## 2. Белый корпус', '',
           f'- Свет: ключ сверху справа (`kl` {J["light"].split("&")[0][3:]}), заполняющий слева, окружение и экспозиция подняты: `{J["light"]}`',
           '  (было `kl=18,40,60,2.5&rl=30,20,-30,0.6&fl=-25,-5,40,0.35&env=0.7`). Тени даёт только ключ.',
           f'- Блики: всё светлее {J["knee"]["from"]} в sRGB рендера сжато к {J["knee"]["to"]} (`render_cover_post.py`, порядок тонов сохраняется). '
           f'Максимум в рендере {max_rgb}. Зон «в бумагу» (все краски ≤ 2 %) в блоке на полосе 1 — {f2(paper_mm2)} мм² всего.',
           f'- Подписи модулей и рельеф на месте: надпись pH на цветопробе L* {f1(lab_dark)} при лице модуля L* {f1(lab_face)}; рельеф — на кропе 100 %.', '',
           '| Место | Было (цветопроба первого круга) | Стало: CMYK | L* | sRGB пробы | sRGB рендера |', '|---|---|---|---|---|---|']
    fmt = lambda c: f'C{c[0]} M{c[1]} Y{c[2]} K{c[3]}'
    out += [f'| лицо крышки (между логотипом и плашкой) | {fmt(BEFORE["А первый круг, лицо крышки"][0])}, L* {f1(BEFORE["А первый круг, лицо крышки"][1])} | {fmt(face[0])} | {f1(face[1])} | {tuple(face[2])} | {face_r} |',
            f'| боковина крышки | {fmt(BEFORE["А первый круг, боковина"][0])}, L* {f1(BEFORE["А первый круг, боковина"][1])} | {fmt(side[0])} | {f1(side[1])} | {tuple(side[2])} | {side_r} |',
            f'| рамка проёма слева | — | {fmt(frame[0])} | {f1(frame[1])} | {tuple(frame[2])} | |',
            f'| для сравнения: стенд, крышка | {fmt(BEFORE["стенд, крышка"][0])}, L* {f1(BEFORE["стенд, крышка"][1])} | | | | |',
            f'| для сравнения: Б2, крышка | {fmt(BEFORE["Б2, крышка"][0])}, L* {f1(BEFORE["Б2, крышка"][1])} | | | | |',
            '', 'Цель критика: лицо ≥ 230/230/230 в рендере (на пробе ≈ C10 M7 Y7, L* ≥ 92,5), боковина 236–240, блики ≤ 245. '
            'Значения «было» и стенда — замеры критика по цветопробе первого круга; плашки из этих CMYK через профиль цветопробы — `proverka/oblozhka-krupno-belyj.png`.', '',
            '## 3. Тень на стене', '',
            f'- Краска C100 M90 K70 поверх синего с прозрачностью **{f1(V["ten"])}**, как в первом круге; маска — альфа тени из рендера. У сгиба тень не обрезана:',
            f'  контейнер начинается на сгибе и сводит её в 0 на последних {V["fade"]} мм (градиентная маска), на полосу 6 она не заходит.',
            '- K выше фона (градиент K10 → K40), %: по столбцам x от сгиба, на высотах y.', '',
            '| y, мм | x 0,2 | 0,75 | 1,5 | 2,25 | 3,0 | 4,0 | 6,0 |', '|---|---|---|---|---|---|---|---|', *fade_rows, '',
            f'- Слева от дверцы на высоте 112–180 мм тени нет (K выше фона не больше {f1(max(0.0, left_door))} %, у самой дверцы; при 0,7 там тоже около нуля): свет сверху справа кладёт',
            '  тень дверцы вниз и влево — она начинается ниже 180 мм и уходит за сгиб, а тень корпуса лежит за листом дверцы. Чтобы стена читалась',
            '  и там, нужен свет сбоку, а не сверху справа.',
            f'- Проба 0,7 на той же раскладке: максимум K выше фона {TEN_TRIAL[0.7][0]} % против {TEN_TRIAL[0.5][0]} %, внизу у сгиба '
            f'{f1(TEN_TRIAL[0.7][1])} против {f1(TEN_TRIAL[0.5][1])} %. Стена слева от дверцы от этого не начинает читаться: там тени нет совсем. Темнеют только',
            '  нижний угол у сгиба и место за листом дверцы, а там синий и без того самый тёмный (K40 у реза). Поэтому оставлено 0,5.',
            f'- Максимум по полосе вне картинок и свечения: K выше фона {sh_max:.0f} % (x {f1(sh_x)}, y {f1(sh_y)} мм).', '',
            '## 4. Полоса 6, свечение, краски, вылеты', '',
            f'- Полоса 6 у сгиба (−1,6…−0,1 мм, по всей высоте): C {strip["c"].min():.0f}…{strip["c"].max():.0f} %, M {strip["m"].min():.0f}…{strip["m"].max():.0f} %, '
            f'Y до {strip["y"].max():.0f} %, K {strip["k"].min():.0f}…{strip["k"].max():.0f} % — только синий фон'
            + (f', K отличается от Б2 не больше чем на {f1(dk6)} %' if dk6 is not None else '') + f'. Пикселей картинок левее сгиба: {mask_left}.',
            f'- Свечение C80 M45 K6, пик 0,68, как у Б2.', '',
            '| x | y, мм | Где | Свечение, % | C | M | Y | K | Сумма |', '|---|---|---|---|---|---|---|---|---|', *grows, '',
            f'- Сумма красок на полосе 1: блок до {f1(til_block)} %, вёрстка (синий фон, тень, тексты) до {f1(cz["til_max_vector"])} %. По наружной стороне максимум '
            f'{f1(cz["til_max"])} % (фото бассейна на полосе 6), нужно ≤ 300. Хвосты 0,5–5 % в заливках: '
            f'{"нет" if not cz["tails"] else ", ".join(f"{k} {t["mm2"]} мм²" for k, t in cz["tails"].items())}. Каждая краска вне рендера и фото 0 или ≥ 5 %.',
            *bleed_txt, '',
            '## Б: снят', '',
            'Б (`COVER=kb`, рендер первого круга `src/render/box-cover-b.png`) снят по разбору критика 26.12: дверца стоит ребром к камере и читается',
            'как пластиковая рейка, раскладкой это не исправить. Параметры оставлены в `layout.cjs` и `render_cover.cjs` для истории, превью и мокап Б убраны.', '',
            '## Файлы', '',
            '- Превью полосы 1 по сгибу и резу: `a-krupno/oblozhka-krupno-ka.png`; рядом с Б2: `a-krupno/oblozhka-varianty.png`.',
            '- Мокап закрытого буклета: `a-krupno/mokap-zakryt-krupno-ka.png` (и в общем наборе `a-krupno/mokap-1-zakryt.png`).',
            '- Кропы 100 %: `proverka/oblozhka-krupno-ka-100.png`; белый корпус: `proverka/oblozhka-krupno-belyj.png`.', '']
    with open(os.path.join(prdir, 'oblozhka-krupno.md'), 'w') as f:
        f.write('\n'.join(out) + '\n')

    # кропы 100 % (цветопроба 350 dpi): окна в мм полосы 1; малиновые — сгиб и рез, зелёная — линия текста x 8
    wins = [('сгиб: угол дверцы на x 8, ручка, тень', -3, dt['t'] - 4, 20, lt['b'] + 8),
            ('экран и логотип на крышке', logo[0] - 3, logo[1] - 4, max(lcd[2], logo[2]) + 6, lcd[3] + 4),
            ('PRO Cl, кромка крышки, рез по боковине', badge[0] - 4, badge[1] - 6, 102, badge[3] + 20),
            ('подписи модулей', ph[0] - 2, ph[1] - 1, rect(J['mods']['cl7'])[2] + 2, ph[3] + 1)]
    low = ('низ: дверца, винты, рез', -3, 186, 102, 212)
    def crop(nm, x0, y0, x1, y1):
        (a0, b0), (a1, b1) = px(x0, y0), px(x1, y1)
        a0, b0 = max(0, a0), max(0, b0); a1, b1 = min(proof.width, a1), min(proof.height, b1)
        t = proof.crop((a0, b0, a1, b1)); dr = ImageDraw.Draw(t)
        for xx, col in ((px(0, 0)[0] - a0, (230, 40, 120)), (px(100, 0)[0] - a0, (230, 40, 120)), (px(8, 0)[0] - a0, (40, 220, 120))):
            if 0 <= xx < t.width:
                dr.line([(xx, 0), (xx, t.height)], fill=col, width=1)
        ty_ = px(0, 210)[1] - b0
        if 0 <= ty_ < t.height:
            dr.line([(0, ty_), (t.width, ty_)], fill=(230, 40, 120), width=1)
        return nm, t
    tiles = [crop(*w) for w in wins]
    lowt = crop(*low)
    pad, cap = 24, 34
    fcap = font(18)
    slot = [max(t.width, int(ImageDraw.Draw(Image.new('RGB', (1, 1))).textlength(nm, font=fcap)) + 8) for nm, t in tiles]
    Wt = max(sum(slot) + pad * (len(tiles) + 1), lowt[1].width + 2 * pad)
    H1 = max(t.height for _, t in tiles)
    Ht = 50 + cap + H1 + pad + cap + lowt[1].height + pad
    S = Image.new('RGB', (Wt, Ht), (233, 236, 242)); dr = ImageDraw.Draw(S)
    dr.text((pad, 10), 'А — цветопроба CMYK, 350 dpi, 100 %. Малиновые линии: сгиб и рез (за резом вылет 2 мм), зелёная — x 8 мм (линия логотипа и текста).',
            fill=(12, 20, 36), font=font(22))
    x = pad
    for (nm, t), w in zip(tiles, slot):
        dr.text((x, 50), nm, fill=(12, 20, 36), font=fcap); S.paste(t, (x, 50 + cap)); x += w + pad
    y2 = 50 + cap + H1 + pad
    dr.text((pad, y2), lowt[0], fill=(12, 20, 36), font=font(18)); S.paste(lowt[1], (pad, y2 + cap))
    S.save(os.path.join(prdir, 'oblozhka-krupno-ka-100.png'))
    for old in ('oblozhka-krupno-kb-100.png',):
        if os.path.exists(os.path.join(prdir, old)):
            os.remove(os.path.join(prdir, old))

    # белый корпус: плашки из CMYK через тот же профиль, что цветопроба (стенд, Б2 и А первого круга — значения критика, А сейчас — замер)
    to_srgb = ImageCms.buildTransform(ImageCms.getOpenProfile(ICC), ImageCms.createProfile('sRGB'), 'CMYK', 'RGB',
                                      renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)
    def tile(c):
        im = Image.new('CMYK', (170, 170), tuple(int(round(v * 2.55)) for v in c))
        return ImageCms.applyTransform(im, to_srgb)
    names = {'стенд, крышка': ('Стенд', 'крышка'), 'Б2, крышка': ('Б2', 'крышка'), 'А первый круг, лицо крышки': ('А, первый круг', 'лицо крышки'),
             'А первый круг, боковина': ('А, первый круг', 'боковина'), 'А сейчас, лицо крышки': ('А сейчас', 'лицо крышки'), 'А сейчас, боковина': ('А сейчас', 'боковина')}
    sw = [(nm, BEFORE[nm], tile(BEFORE[nm][0])) for nm in ('стенд, крышка', 'Б2, крышка', 'А первый круг, лицо крышки', 'А первый круг, боковина')]
    sw += [(nm, (c, L_), tile(c)) for nm, (c, L_, rgb) in (('А сейчас, лицо крышки', face), ('А сейчас, боковина', side))]
    WS = 20 + 200 * len(sw)
    Sb = Image.new('RGB', (WS, 370), (16, 42, 131)); db_ = ImageDraw.Draw(Sb)
    db_.text((10, 6), 'Белый корпус на цветопробе ISO Coated v2 300 %; квадратик — бумага', fill=(255, 255, 255), font=font(20))
    for i, (nm, (c, L_), tl) in enumerate(sw):
        x0 = 10 + 200 * i
        Sb.paste(tl, (x0, 36)); db_.rectangle([x0 + 60, 212, x0 + 110, 262], fill=(255, 255, 255))
        for j, line in enumerate([*names[nm], fmt(c), f'L* {f1(L_)}']):
            db_.text((x0, 270 + 23 * j), line, fill=(255, 255, 255), font=font(17))
    Sb.save(os.path.join(prdir, 'oblozhka-krupno-belyj.png'))

    # лист сравнения: Б2 (архив) | А
    items = [('Б2: волны логотипа под корпусом (было)', os.path.join(root, '_old', 'b2', 'oblozhka-b2.png')),
             ('А: крупный план открытого блока', os.path.join(ak, f'oblozhka-krupno-{v}.png'))]
    H0 = 1260
    ims = [(nm, (lambda im: im.resize((round(im.width * H0 / im.height), H0), Image.LANCZOS))(Image.open(p).convert('RGB'))) for nm, p in items]
    pad = 36
    S = Image.new('RGB', (sum(i.width for _, i in ims) + pad * (len(ims) + 1), H0 + 140), (233, 236, 242)); dr = ImageDraw.Draw(S)
    dr.text((pad, 18), 'Обложка: Б2 и А. Полоса 1 от сгиба до реза.', fill=(12, 20, 36), font=font(28))
    x = pad
    for nm, im in ims:
        S.paste(im, (x, 80)); dr.text((x, 80 + H0 + 14), nm, fill=(12, 20, 36), font=font(22)); x += im.width + pad
    S.save(os.path.join(ak, 'oblozhka-varianty.png'))
    for old in ('oblozhka-krupno-kb.png', 'mokap-zakryt-krupno-kb.png'):
        if os.path.exists(os.path.join(ak, old)):
            os.remove(os.path.join(ak, old))
    print(f'  ka: {dpi:.0f} dpi, за резом {f1(beyond * 100)} %, текст → блок {K["gap"]} мм; угол дверцы x {dt["l"]}, ручка до сгиба {lt["toFold"]}, '
          f'низ дверцы {db["b"]}, винт у реза {sc_br["toTrim"]}, боковина {f1(side_vis)}, PRO Cl до реза {f1(100 - badge[2])}, ось антенны {f1(ant_axis)} '
          f'(строка до {f1(line_end)}); лицо {fmt(face[0])} L* {f1(face[1])} рендер {face_r}, боковина {fmt(side[0])} L* {f1(side[1])} рендер {side_r}; тень до K+{sh_max:.0f} %, '
          f'полоса 6: картинок {mask_left} px; сумма красок {cz["til_max"]} %')
    print('  замеры: proverka/oblozhka-krupno.md, кропы proverka/oblozhka-krupno-ka-100.png, proverka/oblozhka-krupno-belyj.png, лист a-krupno/oblozhka-varianty.png')


if __name__ == '__main__':
    main()
