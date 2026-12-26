"""Печатные PDF визиток: векторный слой Chromium + CMYK-растр bg.py, цвета — точные плашки.

    python3 pdf.py proof "100,90,0,10" ...      → JSON: цветопроба sRGB каждого CMYK (ISO Coated v2 300 %)
    python3 pdf.py make GEN PRINT                → PRINT/vizitka.pdf (стр. 1 тёмная, стр. 2 светлая)

Что делает make с каждым PDF из Chromium:
  * операторы цвета `r g b rg/RG` (условные коды из build.cjs) → `c m y k k/K` по палитре; неизвестный код — ошибка;
  * картинку-заглушку (sRGB-цветопроба подложки) → CMYK-растр из bg.py, DeviceCMYK, Flate, тот же размер;
  * MediaBox = BleedBox = 96 × 56 мм, TrimBox = 90 × 50 мм со сдвигом 3 мм;
  * текст в кривые: Ghostscript pdfwrite -dNoOutputFonts (растр и цвета не трогает, проверяется после);
  * страницы склеиваются: 1 — тёмная, 2 — светлая.
"""
import json
import os
import subprocess
import sys
import zlib

import numpy as np
import pikepdf
from PIL import Image, ImageCms

Image.MAX_IMAGE_PIXELS = None
ICC = os.environ.get('ICC', '/home/user/akvas/output/kalendar-2027/otec/src/tools/ISOcoated_v2_300_eci.icc')
W, H, B = 90.0, 50.0, 3.0
PT = 72 / 25.4


def c2s():
    return ImageCms.buildTransform(ImageCms.getOpenProfile(ICC), ImageCms.createProfile('sRGB'), 'CMYK', 'RGB',
                                   renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)


def proof(specs):
    t = c2s()
    out = []
    for s in specs:
        v = [float(x) for x in s.split(',')]
        im = Image.new('CMYK', (1, 1), tuple(round(x * 2.55) for x in v))
        out.append('#%02X%02X%02X' % ImageCms.applyTransform(im, t).getpixel((0, 0)))
    print(json.dumps(out))


def key3(ops):
    return ','.join(str(round(float(v) * 255)) for v in ops)


def fix_page(pdf, page, codes, cmyk_path, used):
    # 1) цвета
    found = []

    def conv(ops, op):
        k = key3(ops)
        if k not in codes:
            raise SystemExit(f'неизвестный цвет {k} ({op})')
        used.add(k)
        found.append(k)
        c = codes[k]
        return [pikepdf.Object.parse(f'{v / 100:.4f}'.encode()) for v in c], pikepdf.Operator('K' if op == 'RG' else 'k')

    PAINT_F = {'f', 'F', 'f*', 'B', 'B*', 'b', 'b*', 'Tj', 'TJ', "'", '"'}
    PAINT_S = {'S', 's', 'B', 'B*', 'b', 'b*'}

    def walk(obj):
        # Chromium ставит «0 0 0 rg» перед картинкой (картинке цвет не нужен). Такой цвет допускаем, только если
        # им ничего не закрашено: следим за текущим цветом заливки и обводки (с учётом q/Q).
        ins = pikepdf.parse_content_stream(obj)
        out = []
        st = [{'f': None, 's': None}]
        for operands, op in ins:
            o = str(op)
            if o == 'q':
                st.append(dict(st[-1]))
            elif o == 'Q':
                st.pop()
            if o in ('rg', 'RG'):
                k = key3(operands)
                st[-1]['s' if o == 'RG' else 'f'] = k
                if k == '0,0,0':
                    out.append(([pikepdf.Object.parse(b'0')] * 4, pikepdf.Operator('K' if o == 'RG' else 'k')))
                    continue
                v, nop = conv(operands, o)
                out.append((v, nop))
                continue
            if (o in PAINT_F and st[-1]['f'] == '0,0,0') or (o in PAINT_S and st[-1]['s'] == '0,0,0'):
                raise SystemExit(f'закрашено служебным чёрным: {o}')
            if o in ('sc', 'scn', 'SC', 'SCN', 'cs', 'CS', 'sh', 'k', 'K', 'g', 'G'):
                raise SystemExit(f'неожиданный оператор цвета {o}')
            out.append((operands, op))
        return pikepdf.unparse_content_stream(out)

    contents = page.obj.Contents
    if isinstance(contents, pikepdf.Array):
        page.obj.Contents = pdf.make_stream(b''.join(c.read_bytes() for c in contents))
    page.obj.Contents = pdf.make_stream(walk(page.obj.Contents))
    # XObject-формы внутри (Chromium иногда кладёт SVG в форму)
    res = page.obj.Resources
    imgs = []
    if '/XObject' in res:
        for name, xo in res.XObject.items():
            if xo.Subtype == '/Image':
                imgs.append((res.XObject, name, xo))
            elif xo.Subtype == '/Form':
                xo.write(walk(xo))
                if '/Resources' in xo and '/XObject' in xo.Resources:
                    for n2, x2 in xo.Resources.XObject.items():
                        if x2.Subtype == '/Image':
                            imgs.append((xo.Resources.XObject, n2, x2))
    # шрифты Type3: глифы d1 (без своего цвета) — проверяем
    if '/Font' in res:
        for fn, f in res.Font.items():
            if f.get('/Subtype') == '/Type3':
                for gn, g in f.CharProcs.items():
                    b = g.read_bytes()
                    if b' d0' in b[:60] or b' rg' in b or b' k\n' in b:
                        raise SystemExit(f'глиф {fn}/{gn} со своим цветом')
    # 2) картинка-заглушка → CMYK
    cm = Image.open(cmyk_path)
    assert cm.mode == 'CMYK'
    if not imgs and not cm.getbbox():
        return                                   # светлая сторона: подложка — чистая бумага, картинки в PDF нет
    if len(imgs) != 1:
        raise SystemExit(f'ожидалась одна картинка подложки, найдено {len(imgs)}')
    holder, name, xo = imgs[0]
    if (int(xo.Width), int(xo.Height)) != cm.size:
        raise SystemExit(f'размер заглушки {xo.Width}×{xo.Height} ≠ подложки {cm.size}')
    new = pikepdf.Stream(pdf, zlib.compress(cm.tobytes(), 9))
    new.Type, new.Subtype = pikepdf.Name.XObject, pikepdf.Name.Image
    new.Width, new.Height = cm.size
    new.ColorSpace, new.BitsPerComponent = pikepdf.Name.DeviceCMYK, 8
    new.Filter = pikepdf.Name.FlateDecode
    new.Interpolate = False
    holder[name] = new
    return found


def set_boxes(pdf, page):
    mb = [float(v) for v in page.obj.MediaBox]
    w, h = (W + 2 * B) * PT, (H + 2 * B) * PT
    # Chromium кладёт в начало ".24 0 0 -.24 0 Hpage cm": начало координат сверху слева. Ставим точный формат
    # и сдвигаем содержимое так, чтобы верх страницы остался верхом.
    dy = h - mb[3]
    if abs(dy) > 1e-6:
        c = page.obj.Contents
        data = b''.join(x.read_bytes() for x in c) if isinstance(c, pikepdf.Array) else c.read_bytes()
        page.obj.Contents = pdf.make_stream(f'1 0 0 1 0 {dy:.5f} cm\n'.encode() + data)
    page.obj.MediaBox = [0, 0, round(w, 4), round(h, 4)]
    page.obj.BleedBox = [0, 0, round(w, 4), round(h, 4)]
    page.obj.TrimBox = [round(B * PT, 4), round(B * PT, 4), round((W + B) * PT, 4), round((H + B) * PT, 4)]
    page.obj.CropBox = [0, 0, round(w, 4), round(h, 4)]
    return mb


def outline(src, dst):
    """Текст в кривые через Ghostscript. Растр не пережимается (Flate), цвета не конвертируются."""
    cmd = ['gs', '-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite', '-dNoOutputFonts', '-r9600',
           '-sColorConversionStrategy=LeaveColorUnchanged', '-dAutoFilterColorImages=false',
           '-dColorImageFilter=/FlateEncode', '-dDownsampleColorImages=false', '-dEncodeColorImages=true',
           '-dPassThroughJPEGImages=false', '-dCompatibilityLevel=1.6', '-dPDFSETTINGS=/prepress',
           '-dDetectDuplicateImages=false', '-dAutoRotatePages=/None', f'-sOutputFile={dst}', src]
    subprocess.run(cmd, check=True)


def make(gen, out):
    os.makedirs(out, exist_ok=True)
    codes = {k: v for k, v in json.load(open(os.path.join(gen, 'codes.json'))).items()}
    report = {}
    for v in ('',):
        merged = pikepdf.new()
        info = {}
        for side in ('dark', 'light'):
            pdf = pikepdf.open(os.path.join(gen, f'{side}-raw.pdf'))
            if len(pdf.pages) != 1:
                raise SystemExit(f'{side}: страниц {len(pdf.pages)}')
            used = set()
            pg = pdf.pages[0]
            mb = set_boxes(pdf, pg)
            fix_page(pdf, pg, codes, os.path.join(gen, f'{side}-cmyk.tif'), used)
            tmp = os.path.join(gen, f'{side}-fixed.pdf')
            pdf.save(tmp)
            info[side] = {'chromium_mediabox_pt': mb, 'colors_used': sorted(used)}
            merged.pages.extend(pikepdf.open(tmp).pages)
        mtmp = os.path.join(gen, 'vizitka-fonts.pdf')
        merged.save(mtmp)
        dst = os.path.join(out, 'vizitka.pdf')
        outline(mtmp, dst)
        # gs пересобирает страницу: возвращаем рамки и проверяем, что шрифтов не осталось
        p = pikepdf.open(dst, allow_overwriting_input=True)
        for pg in p.pages:
            w, h = (W + 2 * B) * PT, (H + 2 * B) * PT
            pg.obj.MediaBox = [0, 0, round(w, 4), round(h, 4)]
            pg.obj.BleedBox = [0, 0, round(w, 4), round(h, 4)]
            pg.obj.TrimBox = [round(B * PT, 4), round(B * PT, 4), round((W + B) * PT, 4), round((H + B) * PT, 4)]
            pg.obj.CropBox = [0, 0, round(w, 4), round(h, 4)]
            if '/Font' in pg.obj.Resources and len(pg.obj.Resources.Font):
                raise SystemExit('после перевода в кривые остались шрифты')
        p.docinfo['/Title'] = 'Визитка Аквасервиса, v4.1'
        p.save(dst)
        report['vizitka'] = info
    print(json.dumps(report, ensure_ascii=False))


if __name__ == '__main__':
    if sys.argv[1] == 'proof':
        proof(sys.argv[2:])
    elif sys.argv[1] == 'make':
        make(sys.argv[2], sys.argv[3])
