"""Печатные формы визиток: заданный CMYK вместо перевода через профиль.

Вёрстка рендерится четыре раза, по разу на краску: в каждом проходе цвет из палитры заменён серым
уровнем этой краски (чёрный = 100 %). Здесь четыре серых PNG собираются в CMYK как есть, без ICC.
Профиль ISO Coated v2 300 % нужен только для цветопробы на экране (sRGB) и подбора палитры.

    python3 sep.py proof ICC "100,90,0,0" "32,14,0,0" ...      → JSON: sRGB-цветопроба каждого CMYK
    python3 sep.py combine ICC out.pdf --size 96x56 [--bleed 3] proof.png c.png m.png y.png k.png [proof2.png c m y k ...]
        → PDF (DeviceCMYK, ICC не встроен, Flate), proof*.png (цветопроба sRGB), статистика в stdout (JSON)
"""
import json
import sys
import zlib

import numpy as np
import pikepdf
from PIL import Image, ImageCms

Image.MAX_IMAGE_PIXELS = None


def tr_c2s(icc):
    return ImageCms.buildTransform(ImageCms.getOpenProfile(icc), ImageCms.createProfile('sRGB'), 'CMYK', 'RGB',
                                   renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)


def proof(icc, specs):
    t = tr_c2s(icc)
    out = []
    for s in specs:
        v = [float(x) for x in s.split(',')]
        im = Image.new('CMYK', (1, 1), tuple(round(x * 2.55) for x in v))
        out.append('#%02X%02X%02X' % ImageCms.applyTransform(im, t).getpixel((0, 0)))
    print(json.dumps(out))


def plate(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
    tint = int(np.abs(a[:, :, 0] - a[:, :, 1]).max() + np.abs(a[:, :, 1] - a[:, :, 2]).max())
    return (255 - a[:, :, 0]).astype(np.uint8), tint          # краска: 255 = 100 %


def combine(icc, out, args):
    size, bleed = None, 3.0
    while args and args[0] in ('--size', '--bleed'):
        if args[0] == '--size':
            size = [float(v) for v in args[1].split('x')]
        else:
            bleed = float(args[1])
        args = args[2:]
    bl_pt = bleed * 72 / 25.4                                  # вылет: TrimBox = формат после реза
    t = tr_c2s(icc)
    pdf = pikepdf.new()
    stats = []
    for i in range(0, len(args), 5):
        prf, files = args[i], args[i + 1:i + 5]
        chans, tints = zip(*(plate(f) for f in files))
        cmyk = np.dstack(chans)
        im = Image.fromarray(cmyk, 'CMYK')
        ImageCms.applyTransform(im, t).save(prf)
        tac = cmyk.astype(np.uint16).sum(axis=2) / 255 * 100
        st = {'page': prf, 'tac_max': round(float(tac.max()), 1), 'tint_check': max(tints)}
        for n, ch in zip('CMYK', chans):
            p = ch.astype(np.float32) / 2.55
            used = p > 0.5
            st[n] = {
                'used_pct_area': round(float(used.mean() * 100), 2),
                'max': round(float(p.max()), 1),
                # доля «краски меньше 5 %» среди закрашенных пикселей (края сглаживания)
                'under5_share': round(float(((p > 0.5) & (p < 5)).sum() / max(used.sum(), 1) * 100), 2),
            }
        stats.append(st)
        w, h = im.size
        if size:
            w_pt, h_pt = size[0] / 25.4 * 72, size[1] / 25.4 * 72
        else:
            w_pt, h_pt = w / 350 * 72, h / 350 * 72
        img = pikepdf.Stream(pdf, zlib.compress(im.tobytes(), 9))
        img.Type, img.Subtype = pikepdf.Name.XObject, pikepdf.Name.Image
        img.Width, img.Height = w, h
        img.ColorSpace, img.BitsPerComponent = pikepdf.Name.DeviceCMYK, 8
        img.Filter = pikepdf.Name.FlateDecode
        content = pikepdf.Stream(pdf, f'q {w_pt:.4f} 0 0 {h_pt:.4f} 0 0 cm /Im0 Do Q'.encode())
        page = pikepdf.Dictionary(Type=pikepdf.Name.Page, MediaBox=[0, 0, w_pt, h_pt], BleedBox=[0, 0, w_pt, h_pt],
                                  TrimBox=[round(bl_pt, 3), round(bl_pt, 3), round(w_pt - bl_pt, 3), round(h_pt - bl_pt, 3)],
                                  Resources=pikepdf.Dictionary(XObject=pikepdf.Dictionary(Im0=img)), Contents=content)
        pdf.pages.append(pikepdf.Page(page))
    pdf.save(out)
    print(json.dumps(stats, ensure_ascii=False))


if __name__ == '__main__':
    cmd, icc = sys.argv[1], sys.argv[2]
    if cmd == 'proof':
        proof(icc, sys.argv[3:])
    else:
        combine(icc, sys.argv[3], sys.argv[4:])
