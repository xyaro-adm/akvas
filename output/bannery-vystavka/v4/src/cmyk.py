#!/usr/bin/env python3
"""Печатный CMYK из pdf/*.pdf (v4.5: тема D2, с вылетами; см. README «Печать»).

  python3 cmyk.py d2-kontroller [k2-stroitelstvo …]   → ../pdf-cmyk/<имя>.pdf

1) Ghostscript: RGB → CMYK по ISO Coated v2 300 % (ECI), относительный колориметрический, без пересжатия и даунсэмплинга
   картинок, текст в кривые (-dNoOutputFonts).
2) pikepdf: фирменный синий #102A83 после профиля даёт C100 M95 Y17 K6 — меняем его во всех векторных заливках и обводках
   на печатный C100 M90 Y0 K10 (context/company.md). Градиенты воды и фото этим не трогаются.
3) v4.5, pikepdf: серый круг лупы (картинка 330 × 330 из build.cjs pdf) после профиля собран из одних CMY (около C12 M8 Y8
   в центре, C20 M13 Y13 K2 у края) и в печати может уйти в оттенок. Меняем его на нейтральный серый на чёрной основе:
   C5 M3 Y3 K8 в центре → C5 M3 Y3 K18 у края (по L* то же, что было: 91,8 и 85,5 против 91,8 и 85,1).
4) v4.5, проверка вылетов (падает с ошибкой): PDF растрируется gs (tiff32nc), и вдоль каждого края BleedBox краска на самом
   краю сравнивается с краской на линии обреза. Где на линии обреза фон с краской (вода), он обязан дойти до края.
Нужны gs (apt-get install ghostscript), pikepdf, numpy, Pillow; профиль — путь в ICC ниже или переменная ICC.
"""
import os, re, subprocess, sys, tempfile, zlib
import numpy as np
import pikepdf
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(HERE, '..', 'pdf'), os.path.join(HERE, '..', 'pdf-cmyk')
ICC = os.environ.get('ICC', os.path.join(HERE, 'assets', 'icc', 'ISOcoated_v2_300_eci.icc'))   # v4.4: копия профиля ECI в assets/icc
BRAND_IN = rb'1 0\.953 0\.169 0\.059 ([kK])'      # #102A83 после ISO Coated v2 (проверено 25.12 на d2-kontroller)
BRAND_OUT = rb'1 0.9 0 0.1 \1'


def gs(src, dst):
    subprocess.run(['gs', '-q', '-o', dst, '-sDEVICE=pdfwrite', '-dPDFSETTINGS=/default',
                    '-dAutoFilterColorImages=false', '-dColorImageFilter=/FlateEncode', '-dPassThroughJPEGImages=true',
                    '-dDownsampleColorImages=false', '-dDownsampleGrayImages=false', '-dDownsampleMonoImages=false',
                    '-sColorConversionStrategy=CMYK', '-sProcessColorModel=DeviceCMYK', f'-sOutputICCProfile={ICC}',
                    '-dRenderIntent=1', '-dNoOutputFonts', src], check=True)


BLEED = float(os.environ.get('BLEED', 5))           # вылеты, мм (как в build.cjs pdf)
LUPA_PX = int(os.environ.get('LUPA_PX', 330))       # круг лупы в PDF: картинка LUPA_PX × LUPA_PX (build.cjs pdf, 2 px/мм)
LUPA_C0, LUPA_C1 = (5, 3, 3, 8), (5, 3, 3, 18)      # серый лупы, % CMYK: центр → край (radial-gradient 70 % at 45 % 40 %)
W_MM, H_MM = 850, 2160                              # полотно (обрез)
MM = 72 / 25.4


def brand(path):
    pdf = pikepdf.open(path, allow_overwriting_input=True)
    # v4.4: обрез и вылеты. Chromium округляет размер страницы вверх (на 0,3–0,5 мм справа и снизу), а полотно ставит от
    # левого верхнего угла со сдвигом BLEED. Поэтому TrimBox = полотно 850 × 2160 от левого верхнего угла + BLEED,
    # BleedBox = MediaBox = TrimBox + BLEED со всех сторон (лишние доли мм справа и снизу отрезаются)
    for pg in pdf.pages:
        x0, y0, x1, y1 = [float(v) for v in pg.obj.MediaBox]
        b = BLEED * MM
        trim = [x0 + b, y1 - b - H_MM * MM, x0 + b + W_MM * MM, y1 - b]
        bleed = [trim[0] - b, trim[1] - b, trim[2] + b, trim[3] + b]
        pg.obj.TrimBox = pikepdf.Array([round(v, 3) for v in trim])
        pg.obj.BleedBox = pikepdf.Array([round(v, 3) for v in bleed])
        pg.obj.MediaBox = pikepdf.Array([round(v, 3) for v in bleed])
        if '/CropBox' in pg.obj: del pg.obj['/CropBox']
    n = 0
    streams = []
    for pg in pdf.pages:
        c = pg.obj.Contents
        streams += list(c) if isinstance(c, pikepdf.Array) else [c]
    streams += [o for o in pdf.objects if isinstance(o, pikepdf.Stream) and o.get('/Subtype') == '/Form']
    for s in streams:
        d = s.read_bytes()
        d2, k = re.subn(BRAND_IN, BRAND_OUT, d)
        if k:
            s.write(d2); n += k
    g = lupa_gray(pdf)
    pdf.save(path)
    return n, g


def lupa_gray(pdf):
    """Картинки LUPA_PX × LUPA_PX в DeviceCMYK (серый круг лупы) → нейтральный серый на чёрной основе.
    Геометрия та же, что в build.cjs: круг r = 0,7 стороны с центром в (0,45; 0,40). Ориентацию строк сверяем с тем,
    что дал gs (по сумме краски), чтобы не перевернуть градиент"""
    out = []
    for o in pdf.objects:
        if not (isinstance(o, pikepdf.Stream) and o.get('/Subtype') == '/Image' and o.get('/Width') == LUPA_PX and o.get('/Height') == LUPA_PX):
            continue
        cs = o.get('/ColorSpace')
        if cs != '/DeviceCMYK' and not (isinstance(cs, pikepdf.Array) and cs[0] == '/ICCBased' and int(cs[1].get('/N')) == 4):
            raise SystemExit(f'лупа: картинка {LUPA_PX}² не в CMYK ({cs})')
        old = np.frombuffer(o.read_bytes(), np.uint8).reshape(LUPA_PX, LUPA_PX, 4).astype(float)
        yy, xx = np.mgrid[0:LUPA_PX, 0:LUPA_PX] + 0.5
        t = np.clip(np.hypot(xx - 0.45 * LUPA_PX, yy - 0.40 * LUPA_PX) / (0.7 * LUPA_PX), 0, 1)
        ink = old.sum(2)
        if np.corrcoef(ink.ravel(), t.ravel())[0, 1] < np.corrcoef(ink.ravel(), t[::-1].ravel())[0, 1]:
            t = t[::-1]
        c0, c1 = np.array(LUPA_C0) * 2.55, np.array(LUPA_C1) * 2.55
        new = np.round(c0 + (c1 - c0) * t[..., None]).astype(np.uint8)
        o.write(zlib.compress(new.tobytes(), 9), filter=pikepdf.Name.FlateDecode)
        for k in ('/DecodeParms', '/Decode'):
            if k in o: del o[k]
        out.append({'было_центр': [round(float(v) / 2.55, 1) for v in old[int(0.40 * LUPA_PX), int(0.45 * LUPA_PX)]],
                    'было_край': [round(float(v) / 2.55, 1) for v in old[-1, -1]], 'стало': [LUPA_C0, LUPA_C1]})
    return out


def bleed_check(path, dpi=60, tac_min=10, keep=0.6, skip_mm=3):
    """Краска фона должна доходить до края BleedBox. Страница (MediaBox = BleedBox) растрируется в CMYK; для каждого края
    берём ряд пикселей на самом краю и ряд на 0,5 мм внутрь от линии обреза. Где на обрезе краски больше tac_min %, на краю
    её должно быть не меньше keep от неё. Места, где краска на обрезе или на краю появляется или пропадает (кромка волны),
    пропускаем на ±skip_mm. Возвращает сводку по сторонам, при нарушении — SystemExit"""
    pdf = pikepdf.open(path)
    pg = pdf.pages[0].obj
    mb, bb = [float(v) for v in pg.MediaBox], [float(v) for v in pg.get('/BleedBox', pg.MediaBox)]
    if max(abs(a - b) for a, b in zip(mb, bb)) > 0.01:
        raise SystemExit(f'{os.path.basename(path)}: MediaBox {mb} ≠ BleedBox {bb}')
    with tempfile.TemporaryDirectory() as td:
        tif = os.path.join(td, 'c.tif')
        subprocess.run(['gs', '-q', '-o', tif, '-sDEVICE=tiff32nc', f'-r{dpi}', path], check=True)
        a = np.asarray(Image.open(tif)).astype(np.int32)
    tac = a.sum(2) / 2.55                            # % суммарной краски
    H, W = tac.shape
    px = dpi / 25.4
    i_trim = int(round((BLEED + 0.5) * px))          # ряд в 0,5 мм внутри от линии обреза
    sides = {'слева': (tac[:, 0], tac[:, i_trim]), 'справа': (tac[:, W - 1], tac[:, W - 1 - i_trim]),
             'сверху': (tac[0, :], tac[i_trim, :]), 'снизу': (tac[H - 1, :], tac[H - 1 - i_trim, :])}
    rep, bad = {}, []
    k = int(np.ceil(skip_mm * px))
    for side, (edge, trim) in sides.items():
        ink = trim > tac_min
        ch = np.zeros_like(ink)
        # переходы краски и на обрезе, и на краю: кромка волны идёт наклонно, на краю она на несколько мм ниже, чем на обрезе
        for i in np.concatenate([np.nonzero(np.diff(v.astype(np.int8)))[0] for v in (ink, edge > tac_min)]):
            ch[max(0, i - k):i + k + 2] = True
        need = ink & ~ch
        fail = need & (edge < keep * trim)
        if need.any():
            ratio = float((edge[need] / trim[need]).min())
        else:
            ratio = None
        rep[side] = {'фон_в_вылет_мм': round(float(need.sum() / px), 1), 'мин_край_к_обрезу': None if ratio is None else round(ratio, 3),
                     'нарушений_мм': round(float(fail.sum() / px), 1)}
        if fail.any():
            idx = np.nonzero(fail)[0]
            bad.append(f'{side}: краска не доходит до края на {fail.sum() / px:.1f} мм (от {idx[0] / px - BLEED:.1f} до {idx[-1] / px - BLEED:.1f} мм вдоль стороны)')
    if bad:
        raise SystemExit(f'{os.path.basename(path)}: вылет — ' + '; '.join(bad))
    return rep


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name in sys.argv[1:] or ['d2-kontroller', 'd2-stroitelstvo']:
        dst = os.path.join(OUT, name + '.pdf')
        gs(os.path.join(SRC, name + '.pdf'), dst)
        n, g = brand(dst)
        print(name, 'заменено фирменного синего:', n, '· серый лупы:', g or 'нет лупы')
        print('   вылеты:', bleed_check(dst))
