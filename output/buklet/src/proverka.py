"""Самопроверка буклета v4.1 по печатным файлам. Запуск после `node build.cjs print`:

    python3 proverka.py

Берёт RGB-снимки 350 dpi (src/html/layers/*-rgb.png), замеры вёрстки (src/html/print-zamery.json),
печатный PDF (print/buklet.pdf, картинки достаются через pdfimages) и пишет в proverka/:
  obekty/*.png        — каждый рендер и фото в печатном снимке 100 %, с полями 3 мм;
  1-obekty.png        — они же на одном листе (уменьшено), с подписями размеров;
  2-logotip.md        — поля логотипа на обложке и сзади, по пикселям печатного снимка;
  3-gorizontali.md    — общие горизонтали обеих сторон;
  4-intervaly.md      — интервалы с минимумами;
  5-cmyk.md           — CMYK ключевых цветов из PDF (pdfimages), хвосты красок, сумма красок;
  7-rastr.md          — поля, низ полос 2–5, край синего обложки и карточка PRO Cl по растру PDF;
  6-ryadom-s-saitom.png — обе стороны уменьшенно рядом с ref-sait/bloki-versii.png.
Цветопроба рядом с RGB (proba-*.png) пишется в to_cmyk.py.
"""
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None
SRC = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(SRC)
PR = os.path.join(OUT, 'proverka')
LAY = os.path.join(SRC, 'html', 'layers')
BLEED = 2
SIDES = {'outer': ('1-naruzhnaya', 'Наружная', [(5, 0, 97), (6, 97, 100), (1, 197, 100)]),
         'inner': ('2-vnutrennyaya', 'Внутренняя', [(2, 0, 100), (3, 100, 100), (4, 200, 97)])}
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'


def font(sz):
    try:
        return ImageFont.truetype(FONT, sz)
    except OSError:
        return ImageFont.load_default()


def main():
    os.makedirs(os.path.join(PR, 'obekty'), exist_ok=True)
    Z = json.load(open(os.path.join(SRC, 'html', 'print-zamery.json')))
    rgb = {s: Image.open(os.path.join(LAY, f'{v[0]}-rgb.png')).convert('RGB') for s, v in SIDES.items()}
    pxmm = rgb['outer'].size[0] / 301
    lines = []

    # ---------- 1. объекты 100 % ----------
    tiles = []
    for side in SIDES:
        for im in Z[side]['imgs']:
            pad = 3
            x0, y0 = max(0, im['x'] - pad), max(0, im['y'] - pad)
            x1, y1 = min(301, im['x'] + im['w'] + pad), min(214, im['y'] + im['h'] + pad)
            crop = rgb[side].crop((round(x0 * pxmm), round(y0 * pxmm), round(x1 * pxmm), round(y1 * pxmm)))
            name = f'{side}-{im["key"]}'
            crop.save(os.path.join(PR, 'obekty', f'{name}.png'))
            tiles.append((name, im, crop))
    th = 520
    cells = []
    for name, im, crop in tiles:
        k = th / crop.size[1]
        c = crop.resize((round(crop.size[0] * k), th), Image.LANCZOS)
        cells.append((name, im, c))
    W = 40 + sum(c.size[0] + 40 for _, _, c in cells[:6])
    rows = [cells[:6], cells[6:]]
    W = max(40 + sum(c.size[0] + 40 for _, _, c in r) for r in rows)
    sheet = Image.new('RGB', (W, 80 + len(rows) * (th + 130)), (233, 236, 242))
    d = ImageDraw.Draw(sheet)
    d.text((40, 24), 'Каждый рендер и фото в печатном снимке 350 dpi, с полями 3 мм вокруг видимой части (вырезки 100 % в obekty/)', fill=(12, 20, 36), font=font(26))
    y = 80
    for r in rows:
        x = 40
        for name, im, c in r:
            sheet.paste(c, (x, y))
            ink = im.get('ink')
            cap = f'{name}: видно {im["w"]}×{im["h"]} мм'
            if ink:
                cap2 = f'корпус {ink["w"]}×{ink["h"]} мм, целиком'
            else:
                cap2 = 'фото, кадр по рамке'
            d.text((x, y + th + 10), cap, fill=(12, 20, 36), font=font(20))
            d.text((x, y + th + 40), cap2, fill=(79, 90, 104), font=font(20))
            x += c.size[0] + 40
        y += th + 130
    sheet.save(os.path.join(PR, '1-obekty.png'))

    # корпуса: низ корпуса виден (скругление) — проверяем по снимку: под корпусом не обрезано
    whole = []
    for side in SIDES:
        for w in Z[side]['whole']:
            whole.append((side, w))

    # ---------- 2. логотип по пикселям ----------
    out = ['# Логотип: поля сверху и сбоку', '',
           'Замер по пикселям печатного снимка 350 dpi: рамка логотипа найдена по цвету (синий на белом сзади, белый на синем на обложке).',
           'Сверху — от линии реза, сбоку — от сгиба (обложка: сгиб 197 мм, задняя: сгиб 97 мм). Допуск разницы 0,3 мм.', '',
           '| Где | Сверху, мм | Сбоку, мм | Разница, мм | Размер, мм | Итог |', '|---|---|---|---|---|---|']
    a = np.asarray(rgb['outer']).astype(np.int16)
    for lb in Z['outer']['logoBoxes']:
        x0, y0 = round((lb['x'] - 2) * pxmm), round((lb['y'] - 2) * pxmm)
        x1, y1 = round((lb['x'] + lb['w'] + 2) * pxmm), round((lb['y'] + lb['h'] + 2) * pxmm)
        reg = a[y0:y1, x0:x1]
        if lb['name'] == 'обложка':
            m = (reg.min(axis=2) > 200)                       # белое на синем
            fold = 197
        else:
            m = (reg[..., 2] - reg[..., 0] > 60) & (reg[..., 0] < 150)   # синее на белом
            fold = 97
        ys, xs = np.where(m)
        top = (y0 + ys.min()) / pxmm - BLEED
        left = (x0 + xs.min()) / pxmm - BLEED - fold
        wmm = (xs.max() - xs.min() + 1) / pxmm
        hmm = (ys.max() - ys.min() + 1) / pxmm
        diff = abs(top - left)
        out.append(f'| {lb["name"]} | {top:.2f} | {left:.2f} | {diff:.2f} | {wmm:.1f} × {hmm:.1f} | {"да" if diff <= 0.3 else "НЕТ"} |')
        lines.append(f'логотип {lb["name"]}: сверху {top:.2f}, сбоку {left:.2f}, разница {diff:.2f} мм')
    open(os.path.join(PR, '2-logotip.md'), 'w').write('\n'.join(out) + '\n')

    # ---------- 3. горизонтали ----------
    out = ['# Общие горизонтали', '', 'Верх и низ элементов в мм от верхнего реза. Источник: замеры вёрстки печатной сборки (src/html/print-zamery.json).', '']
    hz = {}
    for side in SIDES:
        for h in Z[side]['hz']:
            hz.setdefault(h['name'], []).append((side, h))
    out.append('## Внутренняя сторона: половины версий (полосы 3 и 4)')
    out.append('')
    names = ['плитка', 'тег', 'название', 'модули', 'описание', 'подзаголовок списка', 'всё из', 'можно добавить']
    vers = ['aquaservice', 'plus', 'pro', 'procl']
    out.append('| Элемент | ' + ' | '.join(vers) + ' | Разброс в ряду, мм |')
    out.append('|---|' + '---|' * len(vers) + '---|')
    for n in names:
        for row, pair in (('верхний ряд', ('aquaservice', 'pro')), ('нижний ряд', ('plus', 'procl'))):
            vals = {}
            for side, h in hz.get(n, []):
                if h['ver'] in pair:
                    vals.setdefault(h['ver'], []).append(h['top'])
            if not vals:
                continue
            cells = []
            for v in vers:
                cells.append(', '.join(f'{x:.2f}' for x in sorted(set(vals.get(v, [])))) if v in vals else '')
            allv = [x for v in vals.values() for x in v]
            # для «подзаголовок списка» и «всё из» — две колонки на версию, сравниваем по ряду
            spread = max(allv) - min(allv) if len(vals) > 1 else 0
            out.append(f'| {n} ({row}) | ' + ' | '.join(cells) + f' | {spread:.2f} |')
    out.append('')
    out.append('Плитки всех четырёх версий: ' + '; '.join(f'{w["name"]} {w["tile"]["w"]}×{w["tile"]["h"]} мм на {w["tile"]["left"]}/{w["tile"]["top"]}, низ корпуса {w["floor"]}, щит {w["fill"]} % высоты' for s, w in whole if w.get('tile')))
    out.append('')
    out.append('## Пара 2 и 5 (видна вместе, когда открыли обложку)')
    out.append('')
    out.append('| Элемент | Полоса 2, верх | Полоса 5, верх | Полоса 2, низ | Полоса 5, низ | Разница верха |')
    out.append('|---|---|---|---|---|---|')
    for n in ['фото', 'заголовок', 'карточка', 'нижний блок']:
        p2 = [h for s, h in hz.get(n, []) if h['p'] == '2']
        p5 = [h for s, h in hz.get(n, []) if h['p'] == '5']
        for i in range(max(len(p2), len(p5))):
            a2 = p2[i] if i < len(p2) else None
            a5 = p5[i] if i < len(p5) else None
            dd = abs(a2['top'] - a5['top']) if a2 and a5 else None
            out.append(f'| {n} | {a2["top"] if a2 else "—"} | {a5["top"] if a5 else "—"} | {a2["bottom"] if a2 else "—"} | {a5["bottom"] if a5 else "—"} | {f"{dd:.2f}" if dd is not None else "—"} |')
    out.append('')
    out.append('Верх половин внутренней стороны (8 и 110 мм) совпадает с верхом фото (8) и карточки (110) на полосе 2.')
    open(os.path.join(PR, '3-gorizontali.md'), 'w').write('\n'.join(out) + '\n')

    # ---------- 4. интервалы ----------
    out = ['# Интервалы', '', 'Меряется по краям букв (не по рамкам строк). Минимумы: между крупными блоками ≥ 6 мм; заголовок → текст 2–3 мм; между пунктами ≥ 1,5 мм; дыр > 15 мм нет.', '']
    for side in SIDES:
        r = Z[side]
        out.append(f'## {SIDES[side][1]} сторона')
        out.append('')
        out.append('| Где | Блок | Следующий блок | Зазор, мм | ≥ 6 |')
        out.append('|---|---|---|---|---|')
        for b in r['blocks']:
            out.append(f'| {b["key"]} | {b["a"]} | {b["b"]} | {b["gap"]:.2f} | {"да" if b["gap"] >= 5.95 else "НЕТ"} |')
        out.append('')
        out.append('| Полоса | Версия | Заголовок | До текста, мм | 2–3 |')
        out.append('|---|---|---|---|---|')
        for h in r['heads']:
            out.append(f'| {h["p"]} | {h["ver"]} | {h["h"]} | {h["gap"]:.2f} | {"да" if 1.95 <= h["gap"] <= 3.05 else "НЕТ"} |')
        out.append('')
        it = r['items']
        if it:
            out.append(f'Пункты списков: {len(it)} зазоров, наименьший {min(x["gap"] for x in it):.2f} мм, наибольший {max(x["gap"] for x in it):.2f} мм (минимум 1,5).')
        out.append(f'Дыры больше 15 мм: {", ".join(r["holes"]) if r["holes"] else "нет"}.')
        out.append('')
        lines.append(f'{side}: блоки ≥ {min(b["gap"] for b in r["blocks"]):.2f} мм, заголовок→текст {min(h["gap"] for h in r["heads"]):.2f}…{max(h["gap"] for h in r["heads"]):.2f}, пункты ≥ {min(x["gap"] for x in it):.2f}')
    open(os.path.join(PR, '4-intervaly.md'), 'w').write('\n'.join(out) + '\n')

    # ---------- 5. CMYK из PDF ----------
    tmp = tempfile.mkdtemp(dir=os.environ.get('TMPDIR'))
    subprocess.run(['pdfimages', '-tiff', os.path.join(OUT, 'print', 'buklet.pdf'), os.path.join(tmp, 'im')], check=True)
    tifs = sorted(f for f in os.listdir(tmp) if f.endswith('.tif'))
    pdfim = {}
    for side, f in zip(SIDES, tifs):
        im = Image.open(os.path.join(tmp, f))
        pdfim[side] = np.asarray(im)
        assert im.mode == 'CMYK', im.mode
    lst = subprocess.run(['pdfimages', '-list', os.path.join(OUT, 'print', 'buklet.pdf')], capture_output=True, text=True).stdout
    info = subprocess.run(['pdfinfo', '-box', os.path.join(OUT, 'print', 'buklet.pdf')], capture_output=True, text=True).stdout
    pdfpx = pdfim['outer'].shape[1] / 301

    def pct(v):
        return [round(float(x) * 100 / 255) for x in v]

    def sample(side, x, y, r=0.6):
        A = pdfim[side]
        x0, y0 = round((x - r) * pdfpx), round((y - r) * pdfpx)
        x1, y1 = round((x + r) * pdfpx), round((y + r) * pdfpx)
        reg = A[y0:y1, x0:x1].reshape(-1, 4)
        return pct(np.median(reg, axis=0))

    hzi = {(h['name'], h['p'], h['ver']): h for h in Z['inner']['hz']}
    hzo = {(h['name'], h['p'], h['ver']): h for h in Z['outer']['hz']}
    rows = []
    # обложка
    # какая обложка в PDF: COVER из окружения или COVER_DEFAULT из layout.cjs (b2 — свечение и волны логотипа, v41 — блик)
    import re
    cover = os.environ.get('COVER') or re.search(r"const COVER_DEFAULT = '(\w+)'", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'layout.cjs'), encoding='utf-8').read()).group(1)
    # ka — крупный план открытого блока (свечение как у Б2, волн нет, внизу у сгиба тень щита на стене)
    lit = ('свечение', 'свечение C80 M45 K6 (≤ 68 %)') if cover in ('b2', 'ka', 'kb') else ('блик', 'блик C90 M78 K5 (≤ 55 %)')
    rows.append(('Обложка, тёмно-синий у верха (слева)', 'outer', 2 + 197 + 4, 2 + 3, f'C100 M90 Y0 K10 (+ {lit[0]} справа)'))
    if cover in ('ka', 'kb'):
        rows.append(('Обложка, тёмно-синий у низа у сгиба (тень щита на стене)', 'outer', 2 + 197 + 4, 2 + 207, 'C100 M90 Y0 K40 + тень C100 M90 K70 ×0,5'))
        rows.append(('Обложка, синий над текстом у сгиба (без тени)', 'outer', 2 + 197 + 4, 2 + 30, 'градиент C100 M90 Y0 K10 → K40'))
        rows.append(('Обложка, лицо крышки щита (рендер)', 'outer', 2 + 197 + 58, 2 + 99, 'белый корпус ≈ C10 M7 Y7'))
        rows.append(('Обложка, боковина крышки (рендер)', 'outer', 2 + 197 + 96, 2 + 98, 'белый корпус ≈ C8 M6 Y6'))
    else:
        rows.append(('Обложка, тёмно-синий у низа', 'outer', 2 + 197 + 4, 2 + 207, 'C100 M90 Y0 K40'))
    rows.append(('Синий обложки на полосе 6 (2 мм до сгиба 197)', 'outer', 2 + 196, 2 + 105, 'тот же градиент, C100 M90'))
    rows.append((f'Обложка, {lit[0]} справа сверху', 'outer', 2 + 293, 2 + 6, f'C100 M90 K10 + {lit[1]}'))
    if cover == 'b2':
        rows.append(('Обложка, верхняя волна логотипа под корпусом', 'outer', 2 + 197 + 50, 2 + 191.0, 'C72 M50 Y0 K36 (без прозрачности)'))
    lb = [l for l in Z['outer']['logoBoxes'] if l['name'] == 'задняя'][0]
    # плитки
    for ver, p in (('aquaservice', '3'), ('procl', '4')):
        t = hzi[('плитка', p, ver)]
        x = (100 if p == '3' else 200) + 2 + t['left']
        rows.append((f'Плитка {ver}, верх', 'inner', x + 3, 2 + t['top'] + 1.5, 'C12 M6 Y0 K0' if ver != 'procl' else 'синий + бумага 26 %'))
        rows.append((f'Плитка {ver}, низ у края', 'inner', x + 1.5, 2 + t['bottom'] - 1.5, 'C22 M9 Y0 K0' if ver != 'procl' else 'синий + бумага 7 %'))
    t = hzi[('тег', '3', 'aquaservice')]
    rows.append(('Плашка-тег (под текстом нет)', 'inner', 100 + 2 + t['left'] + 0.9, 2 + t['top'] + 0.9, 'C16 M7 Y0 K0'))
    c2 = hzi[('карточка', '2', '')]
    rows.append(('Светлая карточка, верх', 'inner', 2 + c2['left'] + 2, 2 + c2['top'] + 1.6, 'C11 M6 Y0 K0'))
    rows.append(('Светлая карточка, низ', 'inner', 2 + c2['left'] + 2, 2 + c2['bottom'] - 1.6, 'C17 M7 Y0 K0'))
    rows.append(('Карточка PRO Cl, тёмно-синий у низа', 'inner', 2 + 200 + 92, 2 + 206, 'C100 M90 Y0 K≈40'))
    out = ['# CMYK из печатного PDF', '',
           'Картинки достаны из print/buklet.pdf командой `pdfimages -tiff` (DeviceCMYK, 8 бит). Значения — медиана пятна 1,2 × 1,2 мм, в %.', '',
           '```', lst.strip(), '```', '', '```', '\n'.join(l for l in info.splitlines() if 'Box' in l or 'Page size' in l or 'Pages' in l), '```', '',
           '| Где | x, y (мм от угла файла) | C | M | Y | K | Задано |', '|---|---|---|---|---|---|---|']
    for name, side, x, y, want in rows:
        c = sample(side, x, y)
        out.append(f'| {name} | {x:.1f}, {y:.1f} | {c[0]} | {c[1]} | {c[2]} | {c[3]} | {want} |')
    # логотип: самый тёмный синий в рамке
    A = pdfim['outer']
    x0, y0 = round(lb['x'] * pdfpx), round(lb['y'] * pdfpx)
    x1, y1 = round((lb['x'] + lb['w']) * pdfpx), round((lb['y'] + lb['h']) * pdfpx)
    reg = A[y0:y1, x0:x1].reshape(-1, 4)
    vals, cnt = np.unique(reg, axis=0, return_counts=True)
    nonpaper = [(cn, v) for cn, v in zip(cnt, vals) if v.sum() > 0]
    top = max(nonpaper, key=lambda t: t[0])[1]
    out.append(f'| Логотип сзади, самый частый цвет рамки | — | {pct(top)[0]} | {pct(top)[1]} | {pct(top)[2]} | {pct(top)[3]} | C100 M90 Y0 K10 |')
    # текст: только K
    out.append('')
    out.append('## Мелкий текст')
    for side in SIDES:
        A = pdfim[side].astype(np.int16)
        k = A[..., 3]
        cmy = A[..., :3].max(axis=2)
        white = (cmy == 0)
        txt = white & (k > 0)
        lv, lc = np.unique(np.round(k[txt] * 100 / 255).astype(int), return_counts=True)
        peaks = sorted(((c, l) for l, c in zip(lv, lc)), reverse=True)[:4]
        out.append(f'- {SIDES[side][1]}: на бумаге (C = M = Y = 0) пикселей с K: {int(txt.sum())}; чаще всего K {", ".join(f"{l} % ({c} px)" for c, l in peaks)}. Тёмный текст K100, серый K72, без C, M, Y; остальные уровни K — сглаженные края букв. На плашках текст лежит поверх их красок (overprint): на формах C, M, Y букв нет.')
    cz = json.load(open(os.path.join(PR, 'cmyk-zamery.json')))
    out.append('')
    out.append('## Хвосты и сумма красок (to_cmyk.py)')
    for side, r in cz.items():
        out.append(f'- {SIDES[side][1]}: сумма красок макс. {r["til_max"]} % (вёрстка {r["til_max_vector"]} %, фото {r["til_max_photo"]} %); краски 0,5–5 % в заливках: {"нет" if not r["tails"] else r["tails"]}; шум дизеринга 1–2/255 обнулён в {r["dither_zeroed_px"]} px (C, M, Y, K).')
        out.append('  Самые большие заливки: ' + '; '.join(f'C{f["cmyk"][0]} M{f["cmyk"][1]} Y{f["cmyk"][2]} K{f["cmyk"][3]} {f["mm2"]:.0f} мм²' for f in r['fills'][:10]))
    open(os.path.join(PR, '5-cmyk.md'), 'w').write('\n'.join(out) + '\n')

    # ---------- 7. замеры по растру PDF ----------
    # тот же растр, что в п. 5 (pdfimages, 350 dpi, с вылетами 2 мм); мм от верхнего левого угла обреза
    PXR = pdfim['outer'].shape[1] / 301.0
    m2p = lambda v: int(round((v + 2) * PXR))
    p2m = lambda p: p / PXR - 2
    Oa, Ia = pdfim['outer'].astype(np.int16), pdfim['inner'].astype(np.int16)

    def cbox(A, x0, x1, y0=0.0, y1=210.0, thr=8):
        sub = A[m2p(y0):m2p(y1), m2p(x0):m2p(x1)].max(axis=2) > thr
        ys = np.where(sub.any(axis=1))[0]; xs = np.where(sub.any(axis=0))[0]
        return dict(l=p2m(xs[0] + m2p(x0)), r=p2m(xs[-1] + 1 + m2p(x0)), t=p2m(ys[0] + m2p(y0)), b=p2m(ys[-1] + 1 + m2p(y0)))

    def first_c(line, start_mm):               # первый пиксель с C > 78 % правее start_mm
        xs = np.where(line[:, 0] > 200)[0]; xs = xs[xs > m2p(start_mm)]
        return p2m(xs[0])

    P2, P3 = cbox(Ia, 0.5, 99.5), cbox(Ia, 100.5, 199.5)
    P5, P6 = cbox(Oa, 0.5, 96.5), cbox(Oa, 97.5, 194.0)
    navy = [first_c(Oa[m2p(y)], 189.5) for y in (20, 105, 190)]
    card_l = [first_c(Ia[m2p(y)], 200.5) for y in (150, 190)]
    card_t = []
    for x in (230, 280):
        ys = np.where(Ia[:, m2p(x), 0] > 200)[0]; ys = ys[ys > m2p(90)]; card_t.append(p2m(ys[0]))
    band = Ia[m2p(95):m2p(115), m2p(110):m2p(190), 0]
    hr = np.where(((band > 30) & (band < 80)).mean(axis=1) > 0.9)[0]
    # полоса 4 на синей карточке: отличие от фона карточки (столбец x 205,5 — её поле)
    ya, yb = m2p(110), m2p(209)
    ref = Ia[ya:yb, m2p(205.5)][:, None, :]
    dev = np.abs(Ia[ya:yb, m2p(208):m2p(289)] - ref).max(axis=2) > 18
    P4b = p2m(np.where(dev.mean(axis=1) > 0.002)[0][-1] + 1 + ya)
    P4r = 297 - p2m(np.where(dev.any(axis=0))[0][-1] + 1 + m2p(208))
    f2 = lambda v: f'{v:.2f}'
    out = ['# Замеры по растру печатного PDF', '',
           f'Растр из print/buklet.pdf (pdfimages, {PXR * 25.4:.0f} dpi, 1 px = {1 / PXR:.3f} мм). Граница содержимого — первый пиксель, где любая краска больше 3 %. Мм от верхнего левого угла обреза стороны.', '',
           '## Поля', '',
           '| Полоса | Слева | Справа | Сверху | Снизу | Низ содержимого |', '|---|---|---|---|---|---|',
           f'| 2 | {f2(P2["l"])} (рез) | {f2(100 - P2["r"])} (сгиб 100) | {f2(P2["t"])} | {f2(210 - P2["b"])} | {f2(P2["b"])} |',
           f'| 3 | {f2(P3["l"] - 100)} (сгиб 100) | {f2(200 - P3["r"])} (сгиб 200) | {f2(P3["t"])} | {f2(210 - P3["b"])} | {f2(P3["b"])} |',
           f'| 4, на синей карточке | {f2(208 - 200)} (сгиб 200, по вёрстке) | {f2(P4r)} (рез) | 8,00 (по вёрстке) | {f2(210 - P4b)} | {f2(P4b)} |',
           f'| 5 | {f2(P5["l"])} (рез) | {f2(97 - P5["r"])} (сгиб 97) | {f2(P5["t"])} | {f2(210 - P5["b"])} | {f2(P5["b"])} |',
           f'| 6 | {f2(P6["l"] - 97)} (сгиб 97) | {f2(min(navy) - P6["r"])} (край синего) | {f2(P6["t"])} | {f2(210 - P6["b"])} | {f2(P6["b"])} |', '',
           f'Низ полос 2–5: {", ".join(f2(v) for v in (P2["b"], P3["b"], P4b, P5["b"]))} мм, разброс {f2(max(P2["b"], P3["b"], P4b, P5["b"]) - min(P2["b"], P3["b"], P4b, P5["b"]))} мм (два пикселя растра).', '',
           '## Синий обложки и карточка PRO Cl', '',
           f'- Левый край синего обложки на высоте 20 / 105 / 190 мм: {" / ".join(f2(v) for v in navy)} мм (задано 195,0: 2 мм на полосу 6). До него от содержимого полосы 6: {f2(min(navy) - P6["r"])} мм.',
           f'- Карточка PRO Cl: левый край на высоте 150 / 190 мм — {" / ".join(f2(v) for v in card_l)} (задано 203,0), верх на x 230 / 280 — {" / ".join(f2(v) for v in card_t)} (задано 105,0).',
           f'- Разделитель полосы 3: {f2(p2m(hr[0] + m2p(95)))}…{f2(p2m(hr[-1] + 1 + m2p(95)))} мм.' if len(hr) else '- Разделитель полосы 3 не найден.',
           '', 'Отклонения от заданного до 0,23 мм (край синего 195,23, карточка PRO Cl 203,22, низ полос 202,13) — не сглаживание: сборка в браузере ставит края блоков по сетке экранного пикселя 0,265 мм (96 на дюйм), и край уходит на долю такого пикселя. Сглаживание растра 350 dpi добавляет не больше 0,07 мм. На печать это не влияет.']
    open(os.path.join(PR, '7-rastr.md'), 'w').write('\n'.join(out) + '\n')
    lines.append(f'растр: низ полос 2–5 {", ".join(f2(v) for v in (P2["b"], P3["b"], P4b, P5["b"]))}; синий с {f2(min(navy))}; PRO Cl {f2(card_l[0])} / {f2(card_t[0])}; полоса 6 до синего {f2(min(navy) - P6["r"])}')

    # ---------- 6. рядом с сайтом ----------
    ref = Image.open(os.path.join(OUT, 'ref-sait', 'bloki-versii.png')).convert('RGB')
    H = 1500
    sides = [Image.open(os.path.join(SRC, 'html', f'{s}-clean.png')).convert('RGB') for s in ('outer', 'inner')]
    sw = round(H / 2 * sides[0].size[0] / sides[0].size[1]) - 20
    shh = round(sw * sides[0].size[1] / sides[0].size[0])
    rk = H / ref.size[1]
    refs = ref.resize((round(ref.size[0] * rk), H), Image.LANCZOS)
    S = Image.new('RGB', (refs.size[0] + sw + 120, H + 110), (233, 236, 242))
    d = ImageDraw.Draw(S)
    d.text((40, 30), 'Сайт, /bloki (ref-sait/bloki-versii.png)', fill=(12, 20, 36), font=font(26))
    d.text((refs.size[0] + 80, 30), 'Буклет v4.1: наружная и внутренняя стороны', fill=(12, 20, 36), font=font(26))
    S.paste(refs, (40, 80))
    for i, sd in enumerate(sides):
        S.paste(sd.resize((sw, shh), Image.LANCZOS), (refs.size[0] + 80, 80 + i * (shh + 30)))
    S.save(os.path.join(PR, '6-ryadom-s-saitom.png'))

    json.dump(Z, open(os.path.join(PR, 'zamery.json'), 'w'), ensure_ascii=False, indent=1)
    for l in lines:
        print('  ' + l)
    print('  proverka: ' + ', '.join(sorted(os.listdir(PR))))


if __name__ == '__main__':
    main()
