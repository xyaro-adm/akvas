#!/usr/bin/env python3
"""Печатный CMYK из pdf/*.pdf (план v4.2; запускать после выбора Миши, см. README «Печать»).

  python3 cmyk.py d2-kontroller [k2-stroitelstvo …]   → ../pdf-cmyk/<имя>.pdf

1) Ghostscript: RGB → CMYK по ISO Coated v2 300 % (ECI), относительный колориметрический, без пересжатия и даунсэмплинга
   картинок, текст в кривые (-dNoOutputFonts).
2) pikepdf: фирменный синий #102A83 после профиля даёт C100 M95 Y17 K6 — меняем его во всех векторных заливках и обводках
   на печатный C100 M90 Y0 K10 (context/company.md). Градиенты воды и фото этим не трогаются.
Нужны gs (apt-get install ghostscript) и pikepdf; профиль — путь в ICC ниже или переменная ICC.
"""
import os, re, subprocess, sys
import pikepdf

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(HERE, '..', 'pdf'), os.path.join(HERE, '..', 'pdf-cmyk')
ICC = os.environ.get('ICC', '/tmp/claude-0/s/979590799962/scratchpad/icc/ISOcoated_v2_300_eci.icc')
BRAND_IN = rb'1 0\.953 0\.169 0\.059 ([kK])'      # #102A83 после ISO Coated v2 (проверено 25.12 на d2-kontroller)
BRAND_OUT = rb'1 0.9 0 0.1 \1'


def gs(src, dst):
    subprocess.run(['gs', '-q', '-o', dst, '-sDEVICE=pdfwrite', '-dPDFSETTINGS=/default',
                    '-dAutoFilterColorImages=false', '-dColorImageFilter=/FlateEncode', '-dPassThroughJPEGImages=true',
                    '-dDownsampleColorImages=false', '-dDownsampleGrayImages=false', '-dDownsampleMonoImages=false',
                    '-sColorConversionStrategy=CMYK', '-sProcessColorModel=DeviceCMYK', f'-sOutputICCProfile={ICC}',
                    '-dRenderIntent=1', '-dNoOutputFonts', src], check=True)


def brand(path):
    pdf = pikepdf.open(path, allow_overwriting_input=True)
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
    pdf.save(path)
    return n


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name in sys.argv[1:] or ['d2-kontroller', 'd2-stroitelstvo', 'k2-kontroller', 'k2-stroitelstvo']:
        dst = os.path.join(OUT, name + '.pdf')
        gs(os.path.join(SRC, name + '.pdf'), dst)
        print(name, 'заменено фирменного синего:', brand(dst))
