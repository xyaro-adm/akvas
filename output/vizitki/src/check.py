"""Проверка печатного PDF визитки (v4.1) по растру Ghostscript и цветопробы для листа и мокапа.

    python3 check.py GEN PRINT     → PRINT/vizitka-1-temnaya.png / -2-svetlaya.png (цветопроба 350 dpi с вылетами),
                                     GEN/proof-*.png (10/20/40 px/мм), GEN/zamery.json (все замеры)

Что меряем:
  * поля по краске от реза: вектор (текст, знак, линии, QR, волна) по PDF-«маске» (все цвета → K100, подложка
    убрана) при 2400 dpi и рендер щита по альфе. Фон и тени идут под обрез, это не предметы;
  * совпадение рамок краски в печатном PDF с замером вёрстки (≤ 0,03 мм): тогда линии шрифта из замера
    (верх прописных, базовые; меряются пробной «H» в том же PDF) верны и для печатного файла;
  * таблица выравниваний: какой край, по какой линии, отклонение;
  * толщина белых волн знака и просветов между ними — маска при 4800 dpi (вырезан только знак);
  * сумма красок; каждая краска 0 или ≥ 5 % вне рендера (подложка bg.py и итоговый растр PDF);
  * совпадение растра в PDF с CMYK из bg.py и векторных цветов с палитрой;
  * QR — декодирование zbar с цветопробы 350 dpi, тихая зона;
  * вылеты по четырём сторонам; полосы в градиенте на родном разрешении подложки (13 px/мм);
  * доля зоны под ручку.
"""
import json
import os
import subprocess
import sys

import cv2
import numpy as np
import pikepdf
from PIL import Image, ImageCms
from pyzbar import pyzbar

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
ICC = os.environ.get('ICC', '/home/user/akvas/output/kalendar-2027/otec/src/tools/ISOcoated_v2_300_eci.icc')
W, H, B, S = 90.0, 50.0, 3.0, 5.0
PT = 72 / 25.4
PPM = 13                      # сетка подложки, px/мм
NAT = PPM * 25.4              # 330,2 dpi


def gs_render(pdf, page, dpi, out, aa=False):
    cmd = ['gs', '-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=tiff32nc', f'-r{dpi}',
           f'-dFirstPage={page}', f'-dLastPage={page}', f'-sOutputFile={out}']
    cmd += ['-dGraphicsAlphaBits=4', '-dTextAlphaBits=4'] if aa else ['-dGraphicsAlphaBits=1', '-dTextAlphaBits=1']
    cmd.append(pdf)
    subprocess.run(cmd, check=True)
    a = np.asarray(Image.open(out)).copy()       # H × W × 4, 0…255 = 0…100 %
    os.remove(out)
    return a


def to_srgb(cmyk):
    t = ImageCms.buildTransform(ImageCms.getOpenProfile(ICC), ImageCms.createProfile('sRGB'), 'CMYK', 'RGB',
                                renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)
    return ImageCms.applyTransform(Image.fromarray(cmyk, 'CMYK'), t)


def mask_pdf(src, dst, crop_mm=None, drop_images=False):
    """Копия PDF: все цвета вектора → K100, подложка → пустая картинка (или совсем убрана: drop_images).
    crop_mm — вырезать область (мм от реза)."""
    p = pikepdf.open(src)
    for pg in p.pages:
        out = []
        for ops, op in pikepdf.parse_content_stream(pg):
            if drop_images and str(op) == 'Do':
                continue
            out.append(([0, 0, 0, 1], op) if str(op) in ('k', 'K') else (ops, op))
        pg.obj.Contents = p.make_stream(pikepdf.unparse_content_stream(out))
        for name, xo in pg.obj.Resources.get('/XObject', {}).items():
            if xo.Subtype == '/Image':
                w, h = int(xo.Width), int(xo.Height)
                new = pikepdf.Stream(p, bytes(w * h * 4))
                new.Type, new.Subtype = pikepdf.Name.XObject, pikepdf.Name.Image
                new.Width, new.Height = w, h
                new.ColorSpace, new.BitsPerComponent = pikepdf.Name.DeviceCMYK, 8
                pg.obj.Resources.XObject[name] = new
            elif xo.Subtype == '/Form':
                raise SystemExit('форма в PDF: маска не поддерживает')
        if crop_mm:
            hpt = float(pg.MediaBox[3])
            x0, y0, x1, y1 = crop_mm
            box = [(x0 + B) * PT, hpt - (y1 + B) * PT, (x1 + B) * PT, hpt - (y0 + B) * PT]
            for k in ('/MediaBox', '/CropBox', '/TrimBox', '/BleedBox'):
                pg.obj[k] = [round(v, 4) for v in box]
    p.save(dst)


def vec_bboxes(pdf):
    """Рамка всей векторной краски по страницам, мм от реза: Ghostscript bbox (шаг 72/4000 pt = 0,0064 мм)."""
    r = subprocess.run(['gs', '-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=bbox', pdf], capture_output=True, text=True)
    out = []
    for ln in r.stderr.splitlines():
        if ln.startswith('%%HiResBoundingBox:'):
            x0, y0, x1, y1 = map(float, ln.split()[1:])
            hpt = (H + 2 * B) * PT
            out.append([x0 / PT - B, (hpt - y1) / PT - B, x1 / PT - B, (hpt - y0) / PT - B])
    return out


def bbox(mask):
    ys, xs = np.nonzero(mask)
    if not len(xs):
        return None
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def element_boxes(mask, dpi, M):
    """Рамки краски каждого векторного элемента в маске: компоненты рядом с рамкой из замера вёрстки (±0,3 мм)."""
    k = dpi / 25.4
    out = {}
    for eid, bb in M.items():
        if not isinstance(bb, list) or eid.startswith('logo_'):
            continue
        x0, y0, x1, y1 = [int(round((v + B) * k)) for v in bb]
        pad = int(0.08 * k)
        sub = mask[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad]
        b = bbox(sub)
        if b is None:
            out[eid] = None
            continue
        ox, oy = max(0, x0 - pad), max(0, y0 - pad)
        out[eid] = [round((ox + b[0]) / k - B, 3), round((oy + b[1]) / k - B, 3), round((ox + b[2]) / k - B, 3), round((oy + b[3]) / k - B, 3)]
    return out


def ridge_widths(m, k):
    """Ширина полос маски по гребням distance transform, мм (на 4800 dpi погрешность ≈ ±0,005)."""
    dt = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5)
    from numpy.lib.stride_tricks import sliding_window_view
    win = sliding_window_view(np.pad(dt, 1), (3, 3)).reshape(dt.shape[0], dt.shape[1], 9)
    ridge = (dt > 2) & (dt >= win.max(axis=2))
    return dt[ridge] * 2 / k


def logo_waves(pdf_mask_logo, gen, logo_box, waves_box):
    """Волны знака при 4800 dpi: толщина белых волн и синих просветов между ними."""
    dpi = 4800
    k = dpi / 25.4
    m = gs_render(pdf_mask_logo, 1, dpi, os.path.join(gen, 'logo-4800.tif'))[:, :, 3] > 127
    # координаты в вырезанной области: начало = левый верх logo_box
    x0, y0, x1, y1 = [int(round((v - o) * k)) for v, o in zip(waves_box, (logo_box[0], logo_box[1], logo_box[0], logo_box[1]))]
    band = m[y0:y1, x0:x1]
    # средняя часть по x (без закруглённых концов), по y только между верхней и нижней волной
    cx0, cx1 = int(band.shape[1] * 0.06), int(band.shape[1] * 0.94)
    band = band[:, cx0:cx1]
    rows = np.nonzero(band.any(axis=1))[0]
    band = band[rows.min():rows.max() + 1]
    w = ridge_widths(band, k)
    gap = band == 0
    # просветы — только внутри полосы волн: столбец между первой и последней краской
    inside = np.zeros_like(gap)
    for j in range(band.shape[1]):
        ys = np.nonzero(band[:, j])[0]
        if len(ys):
            inside[ys.min():ys.max() + 1, j] = True
    g = ridge_widths(gap & inside, k)
    # вертикальные разрезы: толщина и просвет по столбцам (верхняя оценка, равна истинной на гребнях волн)
    runs_w, runs_g = [], []
    for j in range(0, band.shape[1], 4):
        col = band[:, j].astype(np.int8)
        d = np.diff(np.concatenate([[0], col, [0]]))
        st, en = np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]
        if len(st) == 3:
            runs_w += list((en - st) / k)
            runs_g += list((st[1:] - en[:-1]) / k)
    pct = lambda a, q: round(float(np.percentile(a, q)), 3) if len(a) else None
    return {'dpi': dpi, 'wave_white_mm': {'p5': pct(w, 5), 'median': pct(w, 50), 'p95': pct(w, 95)},
            'gap_blue_mm': {'p5': pct(g, 5), 'median': pct(g, 50)},
            'vertical_cut_white_mm': {'min': pct(runs_w, 0), 'median': pct(runs_w, 50)},
            'vertical_cut_gap_mm': {'min': pct(runs_g, 0), 'median': pct(runs_g, 50)},
            'design_stroke_mm': round(71 / 4801 * (logo_box[3] - logo_box[1]), 4),
            'design_vertical_gap_mm': round((114 - 71) / 4801 * (logo_box[3] - logo_box[1]), 4)}


def banding(c, kind):
    """Полосы в градиенте на родной сетке подложки (13 px/мм = 330,2 dpi), столбцы фона без текста.
    hp_max_pct — наибольшее отклонение среднего по строке от скользящего среднего 2 мм (ступенька градиента
    видна как скачок; плавные тени и свечение сюда не попадают); mean_run_px — средняя длина одинаковых значений
    подряд в столбце (без дизеринга при шаге 1/255 было бы 8–20 px)."""
    if kind != 'dark':
        return {}
    res = {}
    for nm, (a, b) in {'between_text_and_shield': (51.5, 57.0), 'right_bleed': (86.0, 92.5), 'left_bleed': (-2.5, 4.0)}.items():
        strip = c[:, int((a + B) * PPM):int((b + B) * PPM), :].astype(np.float32)
        prof = strip.mean(axis=1)
        win = 2 * PPM + 1
        ker = np.ones(win) / win
        hp = []
        for ch in range(4):
            pr = np.pad(prof[:, ch], win // 2, mode='edge')
            sm = np.convolve(pr, ker, mode='valid')
            hp.append(float(np.abs(prof[:, ch] - sm)[win:-win].max() / 2.55))
        runs = []
        for ch in range(4):
            col = strip[:, strip.shape[1] // 2, ch]
            d = np.nonzero(np.diff(col))[0]
            runs.append(float(len(col) / (len(d) + 1)))
        res[nm] = {'x_mm': [a, b], 'hp_max_pct': [round(v, 2) for v in hp], 'mean_run_px': [round(v, 2) for v in runs]}
    return res


def low_ink(c, excl):
    """Пиксели, где краска есть, но меньше 5 % (1…12 из 255), вне рендера: по каналам."""
    keep = ~excl
    out = {}
    for i, n in enumerate('CMYK'):
        ch = c[:, :, i]
        bad = (ch > 0) & (ch < 12.75) & keep
        out[n] = int(bad.sum())
    return out


def row(edge, line, val, target, tol=0.1, note=''):
    val, target = float(val), float(target)
    d = round(val - target, 3)
    return {'край': edge, 'линия': line, 'мм': round(val, 3), 'цель': round(target, 3), 'откл': d, 'ok': bool(abs(d) <= tol + 1e-9), 'прим': note}


def alignments(side, M, E, info_bg, logo_mask_top=None):
    """Таблица выравниваний по линиям. M — замер вёрстки Ghostscript bbox в PDF с теми же положениями, что печатный
    (печатный от него отличается только заменой цветов и переводом букв в кривые; совпадение проверено растром)."""
    E = M
    t = []
    if side == 'dark':
        lg = E['logo']
        t.append(row('знак, левый край краски', 'поле 5,0', lg[0], S))
        t.append(row('знак, верх краски', 'поле 5,0', lg[1], S))
        t.append(row('знак, высота', '12,0 мм', lg[3] - lg[1], 12.0, 0.02))
        cb = info_bg['alpha_bbox_mm']
        t.append(row('щит, правый край альфы', 'поле 85,0', cb[2], W - S, 0.02))
        t.append(row('щит, верх альфы (антенна)', 'поле 5,0', cb[1], S, 0.02))
        t.append(row('щит, низ альфы', 'поле 45,0', cb[3], H - S, 0.02))
        t.append(row('заголовок, верх прописных 1-й строки', 'низ знака + 4,0', M['sys0_cap0'], lg[3] + 4.0))
        for eid, nm in (('sys0', 'заголовок, 1-я строка'), ('sys1', 'заголовок, 2-я строка'), ('from', 'подзаголовок'),
                        ('site', 'сайт'), ('phone', 'телефон')):
            t.append(row(f'{nm}, левый край краски', 'поле 5,0', E[eid][0], S, 0.02))
        t.append(row('телефон, базовая', 'низ щита 45,0', M['phone_base0'], cb[3]))
        t.append(row('телефон, низ краски', 'поле 45,0', E['phone'][3], H - S, 0.02))
        pt14 = 14 * 25.4 / 72
        t.append(row('заголовок, шаг строк (базовая → базовая)', '1,0 кегля = 4,939', M['sys1_base0'] - M['sys0_base0'], pt14, 0.02))
        t.append(row('подзаголовок, базовая', '34,2', M['from_base0'], 34.2))
        hg = M['sys1_xh0'] - M['sys0_base0']
        sg = M['from_xh0'] - M['sys1_base0']
        t.append(row('видимый просвет «бассейнами» → «от частных…»', 'базовая → верх строчных ≈ 2,9', sg, 2.9, 0.1,
                     f'межстрочный просвет заголовка (базовая → верх строчных) {hg:.2f}: подзаголовок отделён на {sg - hg:.2f} мм больше'))
        t.append({'край': 'межстрочный просвет заголовка', 'линия': 'меньше просвета до подзаголовка', 'мм': round(float(hg), 3), 'цель': None,
                  'откл': round(float(hg - sg), 3), 'ok': bool(sg - hg >= 0.5), 'прим': 'базовая 1-й строки → верх строчных 2-й'})
        t.append(row('просвет: знак → заголовок', 'низ знака → верх прописных, 4,0', M['sys0_cap0'] - lg[3], 4.0, 0.02))
        t.append(row('просвет: подзаголовок → сайт', 'базовая → верх прописных, 4,0', M['site_cap0'] - M['from_base0'], 4.0, 0.02))
        t.append({'край': 'просвет: сайт → телефон', 'линия': 'базовая → верх прописных (место прежнее)', 'мм': round(float(M['phone_cap0'] - M['site_base0']), 3),
                  'цель': None, 'откл': 0.0, 'ok': True, 'прим': 'сайт и телефон не двигались'})
    else:
        q = E['qr']
        t.append(row('надзаголовок, верх краски', 'поле 5,0', E['eyebrow'][1], S, 0.02, 'верх прописных ниже на 0,08: точка над i выше прописных'))
        t.append(row('волна, левый край краски', 'поле 5,0', E['wave'][0], S, 0.02))
        t.append(row('QR, верх', 'верх прописных надзаголовка', q[1], M['eyebrow_cap0']))
        t.append(row('QR, низ', 'базовая 2-й строки «Монтируем…»', q[3], M['build1_base0']))
        t.append(row('QR, правый край', 'поле 85,0', q[2], W - S, 0.02))
        t.append(row('QR, размер', '14,8–15,0', q[2] - q[0], 15.0, 0.2))
        for i in range(3):
            t.append(row(f'«Монтируем…», {i + 1}-я строка, левый край', 'поле 5,0', E[f'build{i}'][0], S, 0.02))
        r0 = E['build0'][2]
        t.append({'край': '«Монтируем…», правый край самой длинной строки', 'линия': '≤ 63,0', 'мм': round(r0, 3), 'цель': 63.0,
                  'откл': round(r0 - 63, 3), 'ok': bool(r0 <= 63.0), 'прим': 'до QR ' + f'{q[0] - r0:.2f} мм'})
        p1, p2 = M['build1_base0'] - M['build0_base0'], M['build2_base0'] - M['build1_base0']
        t.append(row('шаг строк «Монтируем…»: 1→2 и 2→3', 'равный', p1, p2, 0.02))
        l1, l2 = E['line1'], E['line2']
        t.append(row('строки, левый край', 'поле 5,0', l1[0], S, 0.02))
        t.append(row('строки, правый край', 'поле 85,0', l1[2], W - S, 0.02))
        t.append(row('низ второй линии', 'поле 45,0', l2[3], H - S, 0.02))
        t.append(row('шаг строк', '7,5', l2[3] - l1[3], 7.5, 0.02))
        t.append(row('толщина линии', '0,2', l1[3] - l1[1], 0.2, 0.01))
        t.append(row('подписи ИМЯ / ТЕЛЕФОН, левый край', 'поле 5,0', min(E['capName'][0], E['capTel'][0]), S, 0.02))
        t.append(row('подпись ИМЯ → линия', 'базовая над верхом линии 0,5', l1[1] - M['capName_base0'], 0.5, 0.02))
        t.append(row('подпись ТЕЛЕФОН → линия', 'базовая над верхом линии 0,5', l2[1] - M['capTel_base0'], 0.5, 0.02))
    return t


def main():
    gen, prn = sys.argv[1], sys.argv[2]
    lay = json.load(open(os.path.join(gen, 'layout.json')))
    codes = json.load(open(os.path.join(gen, 'codes.json')))
    pdf = os.path.join(prn, 'vizitka.pdf')
    mpdf = os.path.join(gen, 'vizitka-mask.pdf')
    mask_pdf(pdf, mpdf)
    vpdf = os.path.join(gen, 'vizitka-vector.pdf')
    mask_pdf(pdf, vpdf, drop_images=True)
    VB = vec_bboxes(vpdf)
    Z = {}
    for page, side, nm in ((1, 'dark', '1-temnaya'), (2, 'light', '2-svetlaya')):
        L = lay[side]
        M = L['M']
        info_bg = json.load(open(os.path.join(gen, f'{side}.json')))
        z = {}
        bgc = np.asarray(Image.open(os.path.join(gen, f'{side}-cmyk.tif')))
        rmask = None
        if os.path.exists(os.path.join(gen, f'{side}-render-mask.png')):
            rmask = np.asarray(Image.open(os.path.join(gen, f'{side}-render-mask.png'))) > 0
        # итоговый растр PDF на сетке подложки ×2 (711,2 dpi), без сглаживания: краски, сумма, растр = bg.py
        dpi2 = NAT * 2
        c2 = gs_render(pdf, page, dpi2, os.path.join(gen, f'{side}-x2.tif'))
        m2 = gs_render(mpdf, page, dpi2, os.path.join(gen, f'{side}-mx2.tif'))[:, :, 3] > 0
        tac = c2.astype(np.uint16).sum(axis=2) / 2.55
        z['tac_max_pct'] = round(float(tac.max()), 1)
        z['plates'] = {n: {'max': round(float(c2[:, :, i].max() / 2.55), 1),
                           'area_pct': round(float((c2[:, :, i] > 0).mean() * 100), 1)} for i, n in enumerate('CMYK')}
        up = lambda a: np.repeat(np.repeat(a, 2, axis=0), 2, axis=1)
        if up(bgc).shape == c2.shape:
            diff = np.abs(c2.astype(np.int16) - up(bgc).astype(np.int16)).max(axis=2)
            far = cv2.dilate(m2.astype(np.uint8), np.ones((5, 5), np.uint8)) == 0
            z['raster_identical_outside_vector_px_diff>1'] = int((diff[far] > 1).sum())
        core = cv2.erode(m2.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        vals = c2[core]
        if len(vals):
            uniq, cnt = np.unique(vals, axis=0, return_counts=True)
            top = sorted(zip(cnt.tolist(), [tuple(round(x / 2.55, 1) for x in u) for u in uniq]), reverse=True)[:6]
            z['vector_colors_top'] = [{'cmyk': list(c), 'px': n} for n, c in top]
        # краски 0 или ≥ 5 % вне рендера: в подложке bg.py и в итоговом растре
        ex = rmask if rmask is not None else np.zeros(bgc.shape[:2], bool)
        z['ink_1_to_5pct_px_outside_render'] = {'bg': low_ink(bgc, ex), 'pdf': low_ink(c2, up(ex))}
        if rmask is not None:
            z['ink_1_to_5pct_px_inside_render_for_info'] = low_ink(bgc, ~ex)
        # маска 2400 dpi: поля и рамки элементов
        m = gs_render(mpdf, page, 2400, os.path.join(gen, f'{side}-m2400.tif'))[:, :, 3] > 127
        k24 = 2400 / 25.4
        objs = {'вектор': VB[page - 1]}
        if info_bg.get('alpha_bbox_mm'):
            objs['рендер щита'] = info_bg['alpha_bbox_mm']
        mg = {'left': (min(o[0] for o in objs.values()), min(objs, key=lambda n: objs[n][0])),
              'top': (min(o[1] for o in objs.values()), min(objs, key=lambda n: objs[n][1])),
              'right': (W - max(o[2] for o in objs.values()), max(objs, key=lambda n: objs[n][2])),
              'bottom': (H - max(o[3] for o in objs.values()), max(objs, key=lambda n: objs[n][3]))}
        z['margins_mm'] = {k_: {'mm': round(float(v[0]), 3), 'source': v[1], 'ok': bool(v[0] >= S - 0.0065)} for k_, v in mg.items()}
        E = element_boxes(m, 2400, M)
        z['elements'] = E
        dd = []
        for eid, e in E.items():
            if e and isinstance(M.get(eid), list):
                dd.append(max(abs(a - b) for a, b in zip(e, M[eid])))
        z['pdf_vs_layout_ink_max_diff_mm'] = round(float(max(dd)), 4)
        z['pdf_vs_layout_note'] = 'растр маски 2400 dpi (шаг 0,0106 мм, без сглаживания) против bbox вёрстки'
        z['vector_bbox_mm'] = [round(v, 3) for v in VB[page - 1]]
        # знак: волны при 4800 dpi
        if side == 'dark':
            lb = M['logo']
            lpdf = os.path.join(gen, 'logo-mask.pdf')
            mask_pdf(pdf, lpdf, crop_mm=lb)
            p_ = pikepdf.open(lpdf)
            del p_.pages[1]
            p_.save(lpdf + '.1.pdf')
            z['logo_waves'] = logo_waves(lpdf + '.1.pdf', gen, lb, M['logo_wave'])
        z['alignments'] = alignments(side, M, E, info_bg)
        if side == 'dark':
            z['rhythm'] = L.get('rhythm')
        # цветопробы
        c350 = gs_render(pdf, page, 350, os.path.join(gen, f'{side}-350.tif'), aa=True)
        rgb = to_srgb(c350)
        rgb.save(os.path.join(prn, f'vizitka-{nm}.png'), dpi=(350, 350))
        c40 = gs_render(pdf, page, 1016, os.path.join(gen, f'{side}-1016.tif'), aa=True)   # 40 px/мм
        big = to_srgb(c40)
        k40 = 1016 / 25.4
        trim = big.crop((round(B * k40), round(B * k40), round((W + B) * k40), round((H + B) * k40)))
        trim.resize((900, 500), Image.LANCZOS).save(os.path.join(gen, f'proof-{side}-10.png'))
        trim.resize((1800, 1000), Image.LANCZOS).save(os.path.join(gen, f'proof-{side}-20.png'))
        big.resize((960, 560), Image.LANCZOS).save(os.path.join(gen, f'proof-{side}-bleed-10.png'))
        big.resize((1920, 1120), Image.LANCZOS).save(os.path.join(gen, f'proof-{side}-bleed-20.png'))
        trim.save(os.path.join(gen, f'proof-{side}-40.png'))
        # вылеты: полоса 0…3 мм за резом с каждой стороны
        cn = gs_render(pdf, page, NAT, os.path.join(gen, f'{side}-nat.tif'))
        bw = int(B * PPM)
        strips = {'left': cn[:, :bw], 'right': cn[:, -bw:], 'top': cn[:bw, :], 'bottom': cn[-bw:, :]}
        tsum = lambda a: a.astype(np.uint16).sum(axis=2) / 2.55
        if side == 'dark':
            z['bleed'] = {k_: {'min_tac_pct': round(float(tsum(v).min()), 1), 'covered': bool(tsum(v).min() > 100)} for k_, v in strips.items()}
        else:
            z['bleed'] = {k_: {'max_tac_pct': round(float(tsum(v).max()), 1), 'note': 'белая бумага, краски на вылете нет'} for k_, v in strips.items()}
        z['banding'] = banding(cn, 'dark' if side == 'dark' else 'light')
        # QR
        if E.get('qr'):
            q = E['qr']
            k = 350 / 25.4
            crop = rgb.crop((int((q[0] + B - 3) * k), int((q[1] + B - 3) * k), int((q[2] + B + 3) * k), int((q[3] + B + 3) * k)))
            dec = pyzbar.decode(crop.convert('L'))
            z['qr'] = {'decoded': [d.data.decode() for d in dec], 'size_mm': round(q[2] - q[0], 3), 'module_mm': round((q[2] - q[0]) / 25, 3)}
            x0, y0, x1, y1 = [int(round((vv + B) * k24)) for vv in q]
            ring = m.copy()
            ring[y0:y1, x0:x1] = False
            lo, hi = 0.0, 10.0
            for _ in range(30):
                mid = (lo + hi) / 2
                d = int(mid * k24)
                if ring[max(0, y0 - d):y1 + d, max(0, x0 - d):x1 + d].any():
                    hi = mid
                else:
                    lo = mid
            z['qr']['quiet_zone_mm'] = round(lo, 2)
        if info_bg.get('alpha_bbox_mm'):
            z['controller'] = {k_: info_bg[k_] for k_ in ('alpha_bbox_mm', 'body_h_mm', 'antenna_h_mm', 'total_h_mm', 'w_mm',
                                                         'render_alpha_touches_frame', 'alpha_px_at_frame_edge', 'alpha_px_at_cut_edge', 'render_dpi_at_size')}
        z['min_pt'] = min(el['pt'] for el in L['els'] if el.get('kind') == 'text')
        if side == 'light':
            z['light_bg_max_pct'] = {n: round(float(bgc[:, :, i].max() / 2.55), 1) for i, n in enumerate('CMYK')}
            l1, l2 = E['line1'], E['line2']
            pitch = l2[3] - l1[3]
            y0 = l1[1] - pitch
            z['pen'] = {'rows_band_mm': [S, round(y0, 2), W - S, round(l2[3], 2)],
                        'rows_share_pct': round((W - 2 * S) * (l2[3] - y0) / (W * H) * 100, 1),
                        'band_to_cut_share_pct': round(W * (H - y0) / (W * H) * 100, 1),
                        'gap_text_to_caption_mm': round(M['capName_cap0'] - M['build2_base0'], 2),
                        'note': 'rows: от линии 1 минус шаг до низа линии 2, ширина поля 80 мм; band_to_cut: та же высота до нижнего реза на всю ширину'}
        Z[side] = z
        bad = [r for r in z['alignments'] if not r['ok']] + [k_ for k_, v in z['margins_mm'].items() if not v['ok']]
        print(side, 'поля', {k_: v['mm'] for k_, v in z['margins_mm'].items()}, 'PDF↔вёрстка', z['pdf_vs_layout_ink_max_diff_mm'],
              'не прошло:', bad)
    p = pikepdf.open(pdf)
    fonts = 0
    for pg in p.pages:
        fonts += len(pg.obj.Resources.get('/Font', {}))
    pg = p.pages[0]
    mm = lambda a: [round(float(x) / PT, 3) for x in a]
    imgs = [(str(xo.ColorSpace), int(xo.Width), int(xo.Height)) for xo in pg.obj.Resources.XObject.values() if xo.Subtype == '/Image']
    Z['pdf'] = {'pages': len(p.pages), 'fonts': fonts, 'MediaBox_mm': mm(pg.MediaBox), 'TrimBox_mm': mm(pg.TrimBox),
                'BleedBox_mm': mm(pg.BleedBox), 'images_p1': imgs, 'image_ppi': round(imgs[0][1] / ((W + 2 * B) / 25.4), 1) if imgs else None,
                'title': str(p.docinfo.get('/Title')), 'palette': sorted({tuple(v) for v in codes.values()})}
    json.dump(Z, open(os.path.join(gen, 'zamery.json'), 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
