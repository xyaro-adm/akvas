"""Проверка печатных PDF визиток по растру Ghostscript и цветопробы для листов и мокапа.

    python3 check.py GEN PRINT     → PRINT/vizitka-?-1-temnaya.png / -2-svetlaya.png (цветопроба 350 dpi с вылетами),
                                     GEN/proof-*.png (10 px/мм по резу), GEN/zamery.json (все замеры)

Что меряем:
  * поля по краске: от реза до ближайшей краски значимых объектов — вектора (текст, знак, линии, QR, точка)
    и растровых предметов (рендер щита по альфе, белая карточка). Фон, свечение и тени в вылет не считаются.
    Для вектора отдельный PDF-«маска» (все цвета → K100, подложка убрана), растр 2400 dpi;
  * сумма красок и краски по формам — по растру итогового PDF 600 dpi без сглаживания;
  * совпадение растра в PDF с CMYK из bg.py (нет конвертации) и векторных цветов с палитрой;
  * QR — декодирование zbar с цветопробы 350 dpi;
  * полосы в градиенте — по растру 350 dpi: длина ступенек 8 бит в столбцах фона и отклонение от гладкой кривой;
  * толщина штриха выворотки у мелкого белого текста и знака.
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
W, H, B, S = 90.0, 50.0, 3.0, 4.5


def gs_render(pdf, page, dpi, out, aa=False):
    cmd = ['gs', '-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=tiff32nc', f'-r{dpi}',
           f'-dFirstPage={page}', f'-dLastPage={page}', f'-sOutputFile={out}']
    cmd += ['-dGraphicsAlphaBits=4', '-dTextAlphaBits=4'] if aa else ['-dGraphicsAlphaBits=1', '-dTextAlphaBits=1']
    cmd.append(pdf)
    subprocess.run(cmd, check=True)
    return np.asarray(Image.open(out))           # H × W × 4, 0…255 = 0…100 %


def to_srgb(cmyk):
    t = ImageCms.buildTransform(ImageCms.getOpenProfile(ICC), ImageCms.createProfile('sRGB'), 'CMYK', 'RGB',
                                renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)
    return ImageCms.applyTransform(Image.fromarray(cmyk, 'CMYK'), t)


def mask_pdf(src, dst):
    """Копия PDF: все цвета вектора → K100, подложка → пустая (белая) картинка того же размера."""
    p = pikepdf.open(src)
    for pg in p.pages:
        ins = pikepdf.parse_content_stream(pg)
        out = []
        for ops, op in ins:
            o = str(op)
            if o in ('k', 'K'):
                v = [float(x) for x in ops]
                if all(abs(x) < 1e-6 for x in v) and False:
                    pass
                out.append(([0, 0, 0, 1], op))
            else:
                out.append((ops, op))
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
    p.save(dst)


def bbox(mask):
    ys, xs = np.nonzero(mask)
    if not len(xs):
        return None
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def margins_from(mask, dpi, extra_boxes):
    """Поля по краске от реза (мм): маска вектора + рамки растровых предметов в мм."""
    k = dpi / 25.4
    bb = bbox(mask)
    x0, y0, x1, y1 = bb[0] / k - B, bb[1] / k - B, bb[2] / k - B, bb[3] / k - B
    src = {'l': 'вектор', 't': 'вектор', 'r': 'вектор', 'b': 'вектор'}
    for nm, (a0, b0, a1, b1) in extra_boxes.items():
        if a0 < x0: x0, src['l'] = a0, nm
        if b0 < y0: y0, src['t'] = b0, nm
        if a1 > x1: x1, src['r'] = a1, nm
        if b1 > y1: y1, src['b'] = b1, nm
    return {'left': round(x0, 2), 'top': round(y0, 2), 'right': round(W - x1, 2), 'bottom': round(H - y1, 2), 'source': src}


def element_boxes(mask, dpi, layout):
    """Рамки краски каждого векторного элемента по маске: берём компоненты внутри рамки из замера вёрстки."""
    k = dpi / 25.4
    out = {}
    for eid, bb in layout['M'].items():
        if eid.endswith('_base') or eid.endswith('_base0'):
            continue
        x0, y0, x1, y1 = [int(round((v + B) * k)) for v in bb]
        pad = int(0.3 * k)
        sub = mask[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad]
        b = bbox(sub)
        if b is None:
            out[eid] = None
            continue
        ox, oy = max(0, x0 - pad), max(0, y0 - pad)
        out[eid] = [round((ox + b[0]) / k - B, 3), round((oy + b[1]) / k - B, 3), round((ox + b[2]) / k - B, 3), round((oy + b[3]) / k - B, 3)]
    return out


def stroke_width(mask, dpi, box_mm):
    """Толщина штриха по маске: медиана и 10-й процентиль ширины по гребням distance transform, мм."""
    k = dpi / 25.4
    x0, y0, x1, y1 = [int(round((v + B) * k)) for v in box_mm]
    sub = mask[y0:y1, x0:x1].astype(np.uint8)
    dt = cv2.distanceTransform(sub, cv2.DIST_L2, 5)
    from numpy.lib.stride_tricks import sliding_window_view
    pad = np.pad(dt, 1)
    win = sliding_window_view(pad, (3, 3)).reshape(dt.shape[0], dt.shape[1], 9)
    ridge = (dt > 1) & (dt >= win.max(axis=2))
    r = dt[ridge] * 2 / k
    if not len(r):
        return None
    return {'p10': round(float(np.percentile(r, 10)), 3), 'median': round(float(np.median(r)), 3)}


def banding(c350, layout, kind, ctrl_box, card):
    """Полосы: столбцы фона без объектов, 350 dpi. Ступеньки 8 бит и отклонение среднего от гладкой кривой."""
    k = 350 / 25.4
    h, w = c350.shape[:2]
    res = {}
    if kind != 'dark':
        return res
    # полоса фона: x 56…57,5 мм (между колонкой текста и щитом) и x 87…92 (правый вылет), во всю высоту
    for nm, (a, b) in {'between': (55.8, 57.6), 'right_bleed': (87.0, 92.5)}.items():
        xs = slice(int((a + B) * k), int((b + B) * k))
        strip = c350[:, xs, :].astype(np.float32)
        prof = strip.mean(axis=1)                        # по y, 4 краски
        ys = np.arange(h)
        dev = []
        for ch in range(4):
            p = np.polyfit(ys, prof[:, ch], 8)
            dev.append(float(np.abs(prof[:, ch] - np.polyval(p, ys)).max() / 2.55))
        # длина ступенек: сколько пикселей подряд в столбце одно значение (без дизеринга было бы ≈ 10–20 px)
        runs = []
        for ch in range(4):
            col = strip[:, strip.shape[1] // 2, ch]
            ch_runs, n = [], 1
            for i in range(1, len(col)):
                if col[i] == col[i - 1]:
                    n += 1
                else:
                    ch_runs.append(n); n = 1
            ch_runs.append(n)
            runs.append(float(np.mean(ch_runs)))
        res[nm] = {'x_mm': [a, b], 'max_dev_from_smooth_pct': [round(v, 2) for v in dev], 'mean_run_px': [round(v, 2) for v in runs]}
    return res


def main():
    gen, prn = sys.argv[1], sys.argv[2]
    lay = json.load(open(os.path.join(gen, 'layout.json')))
    codes = json.load(open(os.path.join(gen, 'codes.json')))
    pal = sorted({tuple(v) for v in codes.values()})
    Z = {}
    for v in ('a', 'b'):
        pdf = os.path.join(prn, f'vizitka-{v}.pdf')
        mpdf = os.path.join(gen, f'vizitka-{v}-mask.pdf')
        mask_pdf(pdf, mpdf)
        for page, side, nm in ((1, f'{v}-dark', '1-temnaya'), (2, f'{v}-light', '2-svetlaya')):
            kind = 'dark' if 'dark' in side else 'light'
            L = lay[side]
            info_bg = json.load(open(os.path.join(gen, f'{side}.json')))
            z = {}
            # 600 dpi без сглаживания: краски
            c600 = gs_render(pdf, page, 600, os.path.join(gen, f'{side}-600.tif'))
            tac = c600.astype(np.uint16).sum(axis=2) / 2.55
            z['tac_max'] = round(float(tac.max()), 1)
            z['plates'] = {n: {'max': round(float(c600[:, :, i].max() / 2.55), 1),
                               'area_pct': round(float((c600[:, :, i] > 1).mean() * 100), 1)} for i, n in enumerate('CMYK')}
            # совпадение подложки: пиксели, где нет вектора, должны совпасть с CMYK bg.py
            bgc = np.asarray(Image.open(os.path.join(gen, f'{side}-cmyk.tif')))
            m600 = gs_render(mpdf, page, 600, os.path.join(gen, f'{side}-m600.tif'))[:, :, 3] > 0
            if bgc.shape == c600.shape:
                diff = np.abs(c600.astype(np.int16) - bgc.astype(np.int16)).max(axis=2)
                far = cv2.dilate(m600.astype(np.uint8), np.ones((5, 5), np.uint8)) == 0
                z['raster_identical_outside_vector_px_diff>1'] = int((diff[far] > 1).sum())
            # цвета вектора: в пикселях маски (с отступом от края) значения должны быть одним из цветов палитры
            core = cv2.erode(m600.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
            vals = c600[core]
            if len(vals):
                uniq, cnt = np.unique(vals, axis=0, return_counts=True)
                top = sorted(zip(cnt.tolist(), [tuple(round(x / 2.55, 1) for x in u) for u in uniq]), reverse=True)[:6]
                z['vector_colors_top'] = [{'cmyk': list(c), 'px': n} for n, c in top]
            # маска 2400 dpi: поля и рамки элементов
            m = gs_render(mpdf, page, 2400, os.path.join(gen, f'{side}-m2400.tif'))[:, :, 3] > 127
            extra = {}
            if info_bg.get('alpha_bbox_mm'):
                extra['рендер щита'] = info_bg['alpha_bbox_mm']
            if L.get('card'):
                c = L['card']
                extra['карточка'] = [c['x'], c['y'], c['x'] + c['w'], c['y'] + c['h']]
                # белая карточка в растре должна стоять там же, где её ждёт вёрстка текста
                k6 = 600 / 25.4
                xs_ = slice(0, int((56 + B) * k6))
                wh = bgc[:, xs_, :].astype(np.uint16).sum(axis=2) < 3
                bbw = bbox(wh)
                rc = [bbw[0] / k6 - B, bbw[1] / k6 - B, bbw[2] / k6 - B, bbw[3] / k6 - B]
                z['card_raster_vs_layout_mm'] = {'raster': [round(v, 3) for v in rc], 'layout': [round(v, 3) for v in extra['карточка']],
                                                 'max_diff': round(max(abs(a - b) for a, b in zip(rc, extra['карточка'])), 3)}
                if z['card_raster_vs_layout_mm']['max_diff'] > 0.05:
                    raise SystemExit(f'{side}: карточка в растре сдвинута относительно вёрстки: {z["card_raster_vs_layout_mm"]}')
            z['margins'] = margins_from(m, 2400, extra)
            z['elements'] = element_boxes(m, 2400, L)
            # штрих выворотки: мелкий белый текст и знак на синем
            if kind == 'dark':
                sw = {}
                for el in L['els']:
                    if el['kind'] == 'text' and el['col'] == 'white' and el['pt'] < 9:
                        sw[el['id']] = stroke_width(m, 2400, z['elements'][el['id']])
                lb = z['elements']['logo']
                hgt = lb[3] - lb[1]
                sw['logo_waves'] = stroke_width(m, 2400, [lb[0] + hgt * 0.12, lb[1] + hgt * (3269 - 250 - 120) / 4801, lb[2] - hgt * 0.12, lb[1] + hgt * (3695 - 250 + 60) / 4801])
                sw['logo_SERVICE'] = stroke_width(m, 2400, [lb[0] + hgt * 0.15, lb[1] + hgt * (3992 - 250 - 20) / 4801, lb[2] - hgt * 0.15, lb[1] + hgt * (4362 - 250 + 20) / 4801])
                z['knockout_stroke_mm'] = sw
            # цветопроба 350 dpi с вылетами (сглаживание), из неё же 10 px/мм по резу
            c350 = gs_render(pdf, page, 350, os.path.join(gen, f'{side}-350.tif'), aa=True)
            rgb = to_srgb(c350)
            rgb.save(os.path.join(prn, f'vizitka-{v}-{nm}.png'), dpi=(350, 350))
            c1200 = gs_render(pdf, page, 1016, os.path.join(gen, f'{side}-1016.tif'), aa=True)   # 40 px/мм
            big = to_srgb(c1200)
            k40 = 1016 / 25.4
            trim = big.crop((round(B * k40), round(B * k40), round((W + B) * k40), round((H + B) * k40)))
            trim.resize((900, 500), Image.LANCZOS).save(os.path.join(gen, f'proof-{side}-10.png'))
            trim.resize((1800, 1000), Image.LANCZOS).save(os.path.join(gen, f'proof-{side}-20.png'))
            big.resize((960, 560), Image.LANCZOS).save(os.path.join(gen, f'proof-{side}-bleed-10.png'))
            big.resize((1920, 1120), Image.LANCZOS).save(os.path.join(gen, f'proof-{side}-bleed-20.png'))
            trim.save(os.path.join(gen, f'proof-{side}-40.png'))
            # полосы
            z['banding_350dpi'] = banding(np.asarray(gs_render(pdf, page, 350, os.path.join(gen, f'{side}-350n.tif'))), L, kind, info_bg.get('alpha_bbox_mm'), L.get('card'))
            # QR
            if 'qr' in z['elements'] and z['elements']['qr']:
                q = z['elements']['qr']
                k = 350 / 25.4
                crop = rgb.crop((int((q[0] + B - 3) * k), int((q[1] + B - 3) * k), int((q[2] + B + 3) * k), int((q[3] + B + 3) * k)))
                dec = pyzbar.decode(crop.convert('L'))
                z['qr'] = {'decoded': [d.data.decode() for d in dec], 'type': [d.type for d in dec], 'size_mm': round(q[2] - q[0], 2)}
                # тихая зона: ближайшая краска вокруг QR, мм
                kk = 2400 / 25.4
                x0, y0, x1, y1 = [int(round((vv + B) * kk)) for vv in q]
                ring = m.copy()
                ring[y0:y1, x0:x1] = False
                def near(dist):
                    d = int(dist * kk)
                    return bool(ring[max(0, y0 - d):y1 + d, max(0, x0 - d):x1 + d].any())
                lo, hi = 0.0, 10.0
                for _ in range(30):
                    mid = (lo + hi) / 2
                    if near(mid): hi = mid
                    else: lo = mid
                z['qr']['quiet_zone_mm'] = round(lo, 2)
            z['controller'] = {kk2: info_bg[kk2] for kk2 in ('alpha_bbox_mm', 'body_h_mm', 'antenna_h_mm', 'total_h_mm', 'w_mm', 'render_alpha_touches_frame', 'alpha_px_at_frame_edge', 'alpha_px_at_cut_edge', 'render_dpi_at_size') if kk2 in info_bg} if info_bg.get('alpha_bbox_mm') else None
            # минимальный кегль (по вёрстке: кегли заданы числом, в PDF текст в кривых)
            pts = []
            for el in L['els']:
                if el.get('kind') == 'text':
                    pts.append((el['pt'], el['id']))
                    if el.get('unit'):
                        pts.append((el['unit']['pt'], el['id'] + ' (единица)'))
            z['min_pt'] = {'pt': min(pts)[0], 'where': [i for p_, i in pts if p_ == min(pts)[0]]}
            # подложка светлой стороны: только мягкое свечение, максимум по формам
            if kind == 'light':
                z['light_bg_max_pct'] = {n: round(float(bgc[:, :, i].max() / 2.55), 1) for i, n in enumerate('CMYK')}
            # место под ручку
            if 'line1' in z['elements'] and z['elements']['line1']:
                l1, l2, q = z['elements']['line1'], z['elements']['line2'], z['elements']['qr']
                cn = z['elements']['capName']
                pitch = l2[1] - l1[1]
                band = {'x0': 0.0, 'x1': round(q[0] - 1.5, 2), 'y0': round(l1[1] - pitch, 2), 'y1': H}
                a_band = (band['x1'] - band['x0']) * (band['y1'] - band['y0'])
                a_rows = (l1[2] - l1[0]) * (l2[3] - (l1[1] - pitch))
                z['pen'] = {'pitch_mm': round(pitch, 3), 'line_mm': round(l1[3] - l1[1], 3), 'line_len_mm': round(l1[2] - l1[0], 2),
                            'band': band, 'band_share_pct': round(a_band / (W * H) * 100, 1),
                            'rows_only_share_pct': round(a_rows / (W * H) * 100, 1),
                            'caption_baseline_above_line_mm': round(l1[1] - L['M']['capName_base'], 2)}
            Z[side] = z
            for tmp in ('600', 'm600', 'm2400', '350', '350n', '1016'):      # временные растры проверки
                f_ = os.path.join(gen, f'{side}-{tmp}.tif')
                if os.path.exists(f_):
                    os.remove(f_)
            print(side, json.dumps({k2: z[k2] for k2 in ('tac_max', 'margins')}, ensure_ascii=False))
    # PDF: коробки, шрифты, страницы
    for v in ('a', 'b'):
        p = pikepdf.open(os.path.join(prn, f'vizitka-{v}.pdf'))
        fonts = 0
        for pg in p.pages:
            fonts += len(pg.obj.Resources.get('/Font', {}))
            for xo in pg.obj.Resources.get('/XObject', {}).values():
                if xo.Subtype == '/Form':
                    fonts += len(xo.get('/Resources', {}).get('/Font', {}))
        pg = p.pages[0]
        mm = lambda a: [round(float(x) / 72 * 25.4, 3) for x in a]
        imgs = [(str(xo.ColorSpace), int(xo.Width), int(xo.Height)) for xo in pg.obj.Resources.XObject.values() if xo.Subtype == '/Image']
        Z[f'pdf-{v}'] = {'pages': len(p.pages), 'fonts': fonts, 'MediaBox_mm': mm(pg.MediaBox), 'TrimBox_mm': mm(pg.TrimBox),
                         'BleedBox_mm': mm(pg.BleedBox), 'images': imgs, 'title': str(p.docinfo.get('/Title'))}
    json.dump(Z, open(os.path.join(gen, 'zamery.json'), 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
