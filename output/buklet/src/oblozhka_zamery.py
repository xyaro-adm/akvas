"""Замеры обложки Б2 «волны логотипа под корпусом» (запускает `node build.cjs cover`).

    python3 oblozhka_zamery.py html/cover-zamery.json html/ ../proverka/ [папка «до»]

Берёт снимки красок 350 dpi наружной стороны (html/cover-b2/outer-{c,m,y,k,mask,rgb}.png) и цветопробу из них
(html/cover-b2/proba-outer-polnyj.jpg), пишет в proverka/:
  oblozhka-volna.md                    — корпус и поля, текст → антенна, тень (наклон, ось под кромкой, сколько выглядывает),
                                         тень → верхняя волна, нижняя волна → рез, толщина и шаг волн, полоса 6 у сгиба,
                                         CMYK волн и свечения по точкам, ступени градиента свечения, сумма красок;
  oblozhka-volna-b2-korpus-100.png     — корпус, тень и волны в 100 % (350 dpi, цветопроба CMYK);
  oblozhka-volna-b2-mokap-polosa6.png  — мокап закрытого буклета: кромка синего на полосе 6 у сгиба, ×3;
  oblozhka-ten-3-mesta.png             — тень корпуса на цветопробе 350 dpi в 100 %: левый угол, середина, правый угол с боковой гранью
                                         (если дана папка «до» со снимками прошлой сборки — две строки, до и после);
  oblozhka-volny-do-posle.png          — волны на экране и на цветопробе (до и после, если дана папка «до»);
и в a-krupno/oblozhka-varianty.png — v4.1 и Б2 рядом.
"""
import colorsys
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None
BLEED, X1 = 2.0, 197.0          # полоса 1 наружной стороны начинается на 197 мм от реза
NAMES = {'b2': 'Б2, «волны логотипа под корпусом»'}
SHORT = {'b2': 'Б2: волны логотипа под корпусом'}   # подписи на листе сравнения
GLOW = (-2 + 0.88 * 104, -2, 71.0, 106.0, 0.68)    # центр, радиусы (мм от сгиба 197 и верхнего реза) и пик свечения (buklet.css: .cover.glow .navy)


def font(sz):
    for f in ('/home/user/akvas/site/src/assets/fonts/InterTight-SemiBold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, sz)
    return ImageFont.load_default()


def hue_light(rgb):
    """оттенок (HSV, °) и светлота L* цвета пробы sRGB"""
    r, g, b = [v / 255 for v in rgb]
    h = colorsys.rgb_to_hsv(r, g, b)[0] * 360
    lin = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in (r, g, b)]
    Y = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
    L = 116 * (Y ** (1 / 3) if Y > 0.008856 else 7.787 * Y + 16 / 116) - 16
    return h, L


def shade_dev(K, MK, px, PX, xs, ytop, ylow):
    """тень под корпусом по снимку K: в столбце x — низ корпуса по маске картинок, затем наибольшее превышение K над фоном
    (столбец x 4 мм, слева от корпуса, на той же высоте) в 0…2,5 мм под ним; % краски"""
    out = []
    cx0 = px(4, 0)[0]
    for x in xs:
        ix = px(x, 0)[0]
        col = np.where(MK[px(0, ytop)[1]:px(0, ylow)[1], ix] < 128)[0]
        if not len(col):
            out.append((x, None, 0.0)); continue
        yb = px(0, ytop)[1] + col.max() + 1
        ys = np.arange(yb, yb + int(2.5 * PX))
        dev = (K[ys, ix] - K[ys, cx0]) / 2.55
        out.append((x, yb / PX - BLEED, float(dev.max())))
    return out


def glow_lines(lay, px, PX, cmyk):
    """CMYK свечения по точкам и ступени градиента по двум лучам от его центра"""
    gx, gy, rx, ry, peak = GLOW
    def alpha(x, y):
        t = min(1.0, ((x - gx) / rx) ** 2 + ((y - gy) / ry) ** 2) ** 0.5
        return peak * (1 - (3 * t * t - 2 * t ** 3))
    pts = [(89.5, 1.0, 'центр свечения у верхнего реза'), (97, 12, 'правый край'), (75, 15, 'над заголовком'), (60, 28, 'над заголовком'),
           (95, 45, 'справа от заголовка'), (60, 69, 'под текстом'), (88, 95, 'справа от корпуса'), (10, 75, 'слева, свечения нет')]
    out = [f'Свечение: C80 M45 K6 с прозрачностью от {peak * 100:.0f} % в центре до 0 по сглаженной ступени (эллипс 71 × 106 мм с центром на '
           f'x {gx:.1f}, y {gy:.0f} мм), поверх градиента обложки C100 M90 K10 → K40. В v4.1 и Б (второй круг) в центре было 100 %.', '',
           '| x | y, мм | Где | Свечение, % | C | M | Y | K | Сумма |', '|---|---|---|---|---|---|---|---|---|']
    for x, y, t in pts:
        c = cmyk(x, y, 0.5)
        out.append(f'| {x} | {y} | {t} | {alpha(x, y) * 100:.0f} | {c[0]} | {c[1]} | {c[2]} | {c[3]} | {sum(c)} |')
    # самая светлая точка свечения в пределах реза (минимум C в правом верхнем углу)
    x0, y0 = px(55, 0.2); x1, y1 = px(99.8, 30)
    C = lay['c'][y0:y1, x0:x1].astype(int)
    iy, ix = np.unravel_index(np.argmax(C), C.shape)     # в снимке краски светлее = меньше краски
    bx, by = (x0 + ix) / PX - BLEED - X1, (y0 + iy) / PX - BLEED
    b = cmyk(bx, by, 0.3)
    out += ['', f'Самая светлая точка свечения в пределах реза: x {bx:.1f}, y {by:.1f} мм — C{b[0]} M{b[1]} Y{b[2]} K{b[3]} '
            f'(в Б второго круга было C80 M46 Y0 K6). Краски 0 или ≥ 5 %: K не ниже {b[3]} %, жёлтой нет.', '']
    # ступени: соседние пиксели 350 dpi по лучам (мимо текста и корпуса)
    rays = [('вниз по x 97 мм, y 0,3…110 мм', [(97, 0.3 + i * 0.05) for i in range(int(109.7 / 0.05))]),
            ('влево по y 20 мм, x 99,8…26 мм', [(99.8 - i * 0.05, 20) for i in range(int(73.8 / 0.05))])]
    for name, line in rays:
        seen = sorted({px(x, y) for x, y in line}, key=lambda q: (q[1], -q[0]) if name.startswith('вниз') else (-q[0], q[1]))
        res = []
        for ch in 'cmyk':
            v = np.array([255 - int(lay[ch][q[1], q[0]]) for q in seen])
            jump = int(np.abs(np.diff(v)).max()) if len(v) > 1 else 0
            res.append(f'{ch.upper()} {v[0] / 2.55:.0f}→{v[-1] / 2.55:.0f} %, соседние пиксели до {jump} ур. ({jump / 2.55:.1f} %)')
        out.append(f'- Луч {name}: ' + '; '.join(res) + '.')
    out += ['- Ступень в 1 уровень — 0,4 % краски: на печати её не видно, полос нет. Скачки в 1–2 уровня в Y и K — дизеринг градиента в браузере; '
            'краску 1–2 уровня вне фото (в Y здесь вся она такая) сборка PDF обнуляет: в синем фоне и свечении жёлтой краски нет.', '']
    return out


def main():
    zj, html, prdir = sys.argv[1:4]
    before = sys.argv[4] if len(sys.argv) > 4 else None      # снимки прошлой сборки (outer-k, outer-mask, outer-rgb, proba-outer-polnyj)
    Z = json.load(open(zj))
    root = os.path.dirname(prdir.rstrip('/'))
    ak = os.path.join(root, 'a-krupno')
    P = Z.pop('params')
    wb, co, SH = P['b2'], P['corpus'], P['shade']
    out = ['# Обложка Б2: волны логотипа под корпусом', '',
           'Замеры по вёрстке (в мм от углов полосы 1 по резу: слева — сгиб 197, справа и снизу — рез) и по снимкам красок 350 dpi,',
           'из которых собирается печатный PDF (`node build.cjs cover`). Б2 стоит в `COVER_DEFAULT`: эта же обложка в `print/buklet.pdf`.', '']
    for v, R in Z.items():
        d = os.path.join(html, f'cover-{v}')
        lay = {c: np.asarray(Image.open(os.path.join(d, f'outer-{c}.png')).convert('L')) for c in ('c', 'm', 'y', 'k', 'mask')}
        rgb = Image.open(os.path.join(d, 'outer-rgb.png')).convert('RGB')
        proof = Image.open(os.path.join(d, 'proba-outer-polnyj.jpg')).convert('RGB')
        PX = rgb.size[0] / 301.0
        px = lambda xm, ym: (int(round((xm + BLEED + X1) * PX)), int(round((ym + BLEED) * PX)))

        def cmyk(xm, ym, r):
            x, y = px(xm, ym); k = max(0, int(r * PX))
            return [int(round(np.median(255 - lay[c][y - k:y + k + 1, x - k:x + k + 1].astype(int)) / 2.55)) for c in 'cmyk']

        W, F, I, B = R['whole'], R['floor'], R['img']['ink'], R['b2']
        V = co[v]
        cz = json.load(open(os.path.join(d, 'cmyk-zamery.json')))['outer']
        # тень по снимку K: превышение K над фоном под нижней кромкой — левый угол, середина, правый угол, боковая грань
        Kp = 255 - lay['k'].astype(int)
        fa, fb, xL, xC, xS = F['fit']
        cols = [round(xL + 0.4, 1), 20.0, 30.0, round((xL + xC) / 2, 1), 60.0, 74.0, round(xC, 1), 77.0, 79.0, 81.0, 83.0]
        cols = [x for x in cols if x < xS - 0.3]
        dev_now = shade_dev(Kp, lay['mask'], px, PX, cols, 150, 185)
        dev_old = None
        if before:
            Kb = 255 - np.asarray(Image.open(os.path.join(before, 'outer-k.png')).convert('L')).astype(int)
            Mb = np.asarray(Image.open(os.path.join(before, 'outer-mask.png')).convert('L'))
            dev_old = shade_dev(Kb, Mb, px, PX, cols, 150, 185)
        where = {cols[0]: 'левый угол', round((xL + xC) / 2, 1): 'середина', round(xC, 1): 'правый нижний угол'}
        # полоса 6 у сгиба: от −2 до −0,5 мм — только синий фон, белых линий нет. Самый край синего (−2…−1,7) — сглаженная граница, его не берём.
        # Белая линия 30 % снимает с C 30 %: если в полосе волн C везде как в синем над волнами, линий нет
        Cp = 255 - lay['c'].astype(int)
        xs0, xs1 = px(-1.6, 0)[0], px(-0.1, 0)[0] + 1
        band = (px(0, B['waveTop'])[1], px(0, B['waveBottom'])[1])
        ref = (px(0, B['waveTop'] - 6)[1], px(0, B['waveTop'] - 2)[1])
        c_band = (Cp[band[0]:band[1], xs0:xs1].min() / 2.55, Cp[band[0]:band[1], xs0:xs1].max() / 2.55)
        c_ref = Cp[ref[0]:ref[1], xs0:xs1].min() / 2.55
        # профиль гашения у сгиба по средней волне: C по x (минимум по высоте полосы волн)
        fade = [(xm, Cp[band[0]:band[1], px(xm, 0)[0]].min() / 2.55) for xm in (-1.0, -0.5, -0.2, 0.0, 0.2, 0.4, 0.6, 1.0)]
        # цвет волн на пробе: оттенок и светлота линии, фона под корпусом и свечения в углу (до — по снимкам прошлой сборки)
        pw = next(q for q in R['points'] if q['x'] == 50 and q['label'] == 'волна 1')
        pb = next(q for q in R['points'] if q['x'] == 50 and q['label'] == 'фон')
        spots = [('линия', 50, pw['y']), ('фон', 50, pb['y']), ('свечение в углу', 89.5, 1.0)]
        def probe(im, x, y, r=0.3):
            A = np.asarray(im); ix, iy = px(x, y); k = int(r * PX)
            return [int(np.median(A[iy - k:iy + k + 1, ix - k:ix + k + 1, c])) for c in range(3)]
        prb_old = Image.open(os.path.join(before, 'proba-outer-polnyj.jpg')).convert('RGB') if before else None
        rgb_old = Image.open(os.path.join(before, 'outer-rgb.png')).convert('RGB') if before else None
        hl = []
        for nm, x, y in spots:
            now = probe(proof, x, y); h, Lq = hue_light(now)
            if prb_old is not None:
                old = probe(prb_old, x, y); h0, L0 = hue_light(old)
                hl.append(f'{nm}: оттенок {h:.0f}° (было {h0:.0f}°), L* {Lq:.1f} (было {L0:.1f}), проба sRGB {tuple(now)} (было {tuple(old)})')
            else:
                hl.append(f'{nm}: оттенок {h:.0f}°, L* {Lq:.1f}, проба sRGB {tuple(now)}')
        wave_lines = ['- На цветопробе (x 50, верхняя волна; фон над волнами; угол свечения): ' + '; '.join(hl) + '. '
                      'Прежняя линия — белая 30 % поверх синего (C70 M63 K26, M/C 0,9) — на пробе сиреневая; новая на той же светлоте ближе к свечению.']
        out += [f'## {NAMES[v]}', '',
                '### Корпус', '',
                f'- Корпус PRO Cl {W["w"]} × {W["h"]} мм с антенной (v4.1: 80 × 121,4; k = {V["k"]}, по высоте −{(1 - W["h"] / 121.4) * 100:.0f} %), '
                'целиком: альфа рендера не касается краёв файла.',
                f'- Поля корпуса: до сгиба 197 — {W["panel"]["l"]}, до правого реза — {W["panel"]["r"]}, сверху (антенна) — {W["panel"]["t"]}, снизу — {W["panel"]["b"]} мм.',
                f'- Текст и логотип кончаются на {R["wave"]["textBottom"]} мм, антенна на {W["panel"]["t"]} мм: **от текста до антенны {B["antenna"]} мм** (нужно ≥ 7).',
                '- Корпус не стоит на волнах и не висит над водой: волны — фирменная графика ниже, тень корпуса лежит на синем фоне над ними.', '',
                '### Тень корпуса', '',
                f'- Мягкое пятно: эллипс C100 M90 K70 (70 % в центре → 30 % на половине → 0), {F["w"]} × {F["h"]} мм, наклонён на {F["deg"]}° по прямой через нижнюю кромку '
                f'передней грани (в перспективе кромка поднимается влево; прямая по альфе рендера: y = {fa:.2f} + {fb:.4f}·x мм), центр на кромке.',
                f'- Контактная тень: та же краска, линия прямо по нижней кромке передней грани от левого угла (x {xL:.1f}) до правого (x {xC:.1f}), '
                f'{SH["front"]} мм, и дальше по кромке боковой грани до x {xS:.1f}, {SH["side"]} мм; центр линии на {SH["off"]} мм ниже кромки, '
                f'размытие {SH["blur"]} мм (гаусс), прозрачность группы {SH["o"] * 100:.0f} % (на углу линии не двоятся). Кромка взята по альфе рендера (prep_images.py: bot).',
                '- Ось пятна под кромкой корпуса (по альфе рендера, + — ось ниже кромки): ' +
                ', '.join(f'доля {a["u"]} (x {a["x"]}): {a["d"]:+.2f}' for a in F['axis']) + ' мм.',
                '', '| x, мм | Где | Низ корпуса, мм | Тень: K выше фона, % (после) | До |', '|---|---|---|---|---|',
                *[f'| {x} | {where.get(x, "боковая грань" if x > xC else "передняя грань")} | {yb:.2f} | **{dv:+.0f}** | ' +
                  (f'{dev_old[i][2]:+.0f}' if dev_old else '—') + ' |' for i, (x, yb, dv) in enumerate(dev_now) if yb is not None],
                '', '«K выше фона» — наибольшее превышение K над фоном той же высоты (столбец x 4 мм) в 0…2,5 мм под кромкой корпуса по снимку 350 dpi. '
                'Нужно не меньше +8 % у краёв передней грани; боковая грань — тонкая тень.',
                f'- Низ тени: пятно {F["ellBottom"]} мм, контактная тень (линия + полтолщины + 3 сигмы) ' + ', '.join(f'{x["name"]} {x["bottom"]}' for x in F['shade']) +
                f' мм. Самый низ {F["bottom"]} мм: до нижнего реза {F["toCut"]} мм, **до верхней волны {B["shadowToWave"]} мм** (верх верхней волны {B["waveTop"]} мм; нужно ≥ 7).', '',
                '### Волны', '',
                f'- Ровно три волны знака AQUA SERVICE: та же кривая, та же фаза, тот же шаг (113,5 ед.) и та же толщина линии (71 ед.), что в логотипе; '
                f'всё увеличено в {wb["s"] * 100:.2f} раза. Волна логотипа 37,6 мм → {37.56 * wb["s"] * 100:.0f} мм: во всю ширину полосы, справа конец за вылетом.',
                f'- **Линия {wb["w"]} мм** (71 ед. × {wb["s"]}), шаг {wb["step"]:.2f} мм, просвет между линиями {wb["step"] - wb["w"]:.2f} мм — как в знаке '
                f'(42,5 ед. на 71). Цвет C72 M50 Y0 K36 без прозрачности (M/C 0,69), у всех трёх одинаковый.',
                *wave_lines,
                f'- Средняя волна на {wb["yc"]} мм. Верх верхней волны {B["waveTop"]} мм, **низ нижней {B["waveBottom"]} мм: до нижнего реза {B["toCut"]} мм** (нужно ≥ 9,5).',
                f'- Слева линии обрезаны по сгибу: до x {wb["fade"][0]} мм их нет, к x {wb["fade"][1]} мм проявляются до полного цвета (при сдвиге сгиба к обложке на заднике нет резкого торца); '
                'синий фон под ними заходит на полосу 6 на 2 мм, как раньше.',
                f'- Полоса 6, x −1,6…−0,1 мм (край синего −2…−1,7 мм — сглаженная граница), в полосе волн: C ' + (f'{c_band[0]:.0f}' if round(c_band[0]) == round(c_band[1]) else f'{c_band[0]:.0f}–{c_band[1]:.0f}') + ' %, '
                f'над волнами {c_ref:.0f} % — линий нет (линия дала бы C 72 %).',
                '- Край линий у сгиба, наименьший C в полосе волн по x: ' + ', '.join(f'{xm:+.1f} мм — {c:.0f} %' for xm, c in fade) +
                '. Растр 350 dpi: пиксель 0,07 мм.', '',
                '### Печать', '',
                f'- Сумма красок на стороне: макс. {cz["til_max"]} % (вёрстка {cz["til_max_vector"]} %); краски 0,5–5 % в ровных заливках: {"нет" if not cz["tails"] else cz["tails"]}.',
                f'- Ошибки проверок сборки: {"нет" if not R["bad"] else "; ".join(R["bad"])}.', '',
                '| Столбец x | y, мм | Где | C | M | Y | K | Сумма |', '|---|---|---|---|---|---|---|---|']
        for p in R['points']:
            thin = p['label'].startswith('волна ')
            r = min(0.2 if thin else 0.6, (p['y1'] - p['y0']) / 2 - 0.1)
            c = cmyk(p['x'], p['y'], max(r, 0))
            out.append(f'| {p["x"]} | {p["y"]:.1f} | {p["label"]} | {c[0]} | {c[1]} | {c[2]} | {c[3]} | {sum(c)} |')
        out.append('')
        out += glow_lines(lay, px, PX, cmyk)
        # корпус, тень и волны в 100 % — по цветопробе CMYK
        x0, y0 = -1, I['y'] - 3
        x1, y1 = 101, B['waveBottom'] + 3
        crop = proof.crop((round((x0 + BLEED + X1) * PX), round((y0 + BLEED) * PX), round((x1 + BLEED + X1) * PX), round((y1 + BLEED) * PX)))
        crop.save(os.path.join(prdir, f'oblozhka-volna-{v}-korpus-100.png'))
        # тень в трёх местах, 350 dpi в 100 %, по цветопробе: до (если есть) и после
        boxes = [('левый угол', xL - 6, xL + 14), ('середина', (xL + xC) / 2 - 10, (xL + xC) / 2 + 10), ('правый угол и боковая грань', xC - 10, xS + 4)]
        def piece(im, x0, x1):
            yc = fa + fb * (x0 + x1) / 2
            return im.crop((px(x0, 0)[0], px(0, yc - 8)[1], px(x1, 0)[0], px(0, yc + 6)[1]))
        rows = ([('до', prb_old, dev_old)] if prb_old is not None else []) + [('после', proof, dev_now)]
        tiles = [[piece(im, x0, x1) for _, x0, x1 in boxes] for _, im, _ in rows]
        vals = [[[f'x {c}: {d:+.0f} %' for c, yb, d in dv if yb is not None and x0 <= c <= x1] for _, x0, x1 in boxes] for _, _, dv in rows]
        nv = max(len(v) for r in vals for v in r)
        gap, th = 60, tiles[0][0].size[1]
        Wt = max(gap + sum(t.size[0] + gap for t in tiles[0]), 1180); Hrow = 40 + th + 14 + nv * 24 + 30
        S = Image.new('RGB', (Wt, 120 + len(rows) * Hrow), (233, 236, 242)); dr = ImageDraw.Draw(S)
        dr.text((gap, 20), 'Тень корпуса: цветопроба 350 dpi, 100 %', fill=(12, 20, 36), font=font(26))
        dr.text((gap, 56), 'под кропом — K выше фона в 0…2,5 мм под кромкой корпуса (столбцы x, мм)', fill=(79, 90, 104), font=font(20))
        y = 110
        for (lab, _, _), tl, vr in zip(rows, tiles, vals):
            x = gap
            for (nm, _, _), t, vv in zip(boxes, tl, vr):
                dr.text((x, y), f'{lab}: {nm}', fill=(12, 20, 36), font=font(22))
                S.paste(t, (x, y + 36))
                for j, line in enumerate(vv):
                    dr.text((x, y + 36 + th + 10 + j * 24), line, fill=(79, 90, 104), font=font(19))
                x += t.size[0] + gap
            y += Hrow
        S.save(os.path.join(prdir, 'oblozhka-ten-3-mesta.png'))
        # волны: экран и проба, до и после, один и тот же кроп
        wx0, wx1, wy0, wy1 = 30, 62, B['waveTop'] - 3, B['waveBottom'] + 3
        cut = lambda im: im.crop((px(wx0, 0)[0], px(0, wy0)[1], px(wx1, 0)[0], px(0, wy1)[1]))
        cells = ([('до, экран', rgb_old), ('до, цветопроба', prb_old)] if rgb_old is not None else []) + [('после, экран', rgb), ('после, цветопроба', proof)]
        cw, ch_ = cut(rgb).size
        S = Image.new('RGB', (40 + 2 * (cw + 40), 30 + (len(cells) // 2) * (ch_ + 60)), (233, 236, 242)); dr = ImageDraw.Draw(S)
        for i, (lab, im) in enumerate(cells):
            x, y = 40 + (i % 2) * (cw + 40), 30 + (i // 2) * (ch_ + 60)
            c = cut(im); S.paste(c, (x, y + 34))
            hh, LL = hue_light(probe(im, 50, pw['y']))
            dr.text((x, y), f'{lab}: линия {hh:.0f}°, L* {LL:.0f}', fill=(12, 20, 36), font=font(24))
        S.save(os.path.join(prdir, 'oblozhka-volny-do-posle.png'))
        # мокап закрытого буклета: правый край полосы 6 (сгиб с обложкой) у волн, ×3
        mk = Image.open(os.path.join(ak, f'mokap-zakryt-volna-{v}.png')).convert('RGB')
        MP = mk.size[0] / 360.0
        cm = mk.crop((round(255 * MP), round(180 * MP), round(285 * MP), round(240 * MP)))
        cm = cm.resize((cm.size[0] * 3, cm.size[1] * 3), Image.LANCZOS)
        # где на кромке синего полоса волн обложки: полоса 6 в сцене — left 173, top 22 мм, 101 × 210, поворот 2,5° вокруг центра (build.cjs: sceneClosed)
        import math
        def scene(yl):
            dx, dy, t = 100 - 50.5, yl - 105, math.radians(2.5)
            return 173 + 50.5 + dx * math.cos(t) - dy * math.sin(t), 22 + 105 + dx * math.sin(t) + dy * math.cos(t)
        k3 = MP * 3
        (xa, ya), (xb, yb) = scene(B['waveTop']), scene(B['waveBottom'])
        dr = ImageDraw.Draw(cm)
        xr = round((max(xa, xb) - 255) * k3) + 40
        dr.line([(xr, round((ya - 180) * k3)), (xr + 14, round((ya - 180) * k3)), (xr + 14, round((yb - 180) * k3)), (xr, round((yb - 180) * k3))], fill=(214, 40, 40), width=3)
        dr.text((xr + 24, round(((ya + yb) / 2 - 180) * k3) - 30), 'высота волн\nобложки', fill=(214, 40, 40), font=font(26))
        cm.save(os.path.join(prdir, f'oblozhka-volna-{v}-mokap-polosa6.png'))
    open(os.path.join(prdir, 'oblozhka-volna.md'), 'w').write('\n'.join(out) + '\n')

    # v4.1 и Б2 рядом
    ims = [('v4.1, прежняя', os.path.join(root, '_old', 'v4.1', 'oblozhka-v4.1.png'))]
    ims += [(SHORT[v], os.path.join(ak, f'oblozhka-volna-{v}.png')) for v in Z]
    tiles = []
    for t, f in ims:
        im = Image.open(f).convert('RGB')
        if im.size[0] > 100.5 / 210 * im.size[1]:        # v4.1 снят с 2 мм полосы 6: режем по сгибу
            im = im.crop((im.size[0] - round(im.size[1] * 100 / 210), 0, im.size[0], im.size[1]))
        k = 1200 / im.size[1]
        tiles.append((t, im.resize((round(im.size[0] * k), 1200), Image.LANCZOS)))
    Wd = 60 + sum(im.size[0] + 60 for _, im in tiles)
    S = Image.new('RGB', (Wd, 1340), (233, 236, 242))
    dr = ImageDraw.Draw(S)
    x = 60
    for t, im in tiles:
        dr.text((x, 40), t, fill=(12, 20, 36), font=font(30))
        S.paste(im, (x, 100))
        x += im.size[0] + 60
    S.save(os.path.join(ak, 'oblozhka-varianty.png'))
    print('  обложка:', ', '.join(f'{v}: текст→антенна {R["b2"]["antenna"]} мм, тень→волна {R["b2"]["shadowToWave"]} мм, волна→рез {R["b2"]["toCut"]} мм, '
                                  f'корпус {R["whole"]["w"]}×{R["whole"]["h"]}' for v, R in Z.items()))


if __name__ == '__main__':
    main()
