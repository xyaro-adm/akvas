"""Текстуры для мокапа прямо из печатных PDF: Ghostscript → CMYK 800 dpi → sRGB по ISO Coated v2 300 % → обрез по резу.
Строки под ручку в мокапе пустые: пример заполнения есть только на листе вариантов, с подписью.

    python3 tex.py   (из любой папки; читает ../print/vizitka-a.pdf и -b.pdf, пишет ./tex/{a,b}-{dark,light}.png)
"""
import os
import subprocess
import tempfile

from PIL import Image, ImageCms

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
PRINT = os.path.join(HERE, '..', 'print')
OUT = os.path.join(HERE, 'tex')
ICC = os.environ.get('ICC', '/home/user/akvas/output/kalendar-2027/otec/src/tools/ISOcoated_v2_300_eci.icc')
W, H, B, DPI = 90, 50, 3, 800
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    os.remove(os.path.join(OUT, f))
xf = ImageCms.buildTransform(ImageCms.getOpenProfile(ICC), ImageCms.createProfile('sRGB'), 'CMYK', 'RGB',
                             renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)
with tempfile.TemporaryDirectory() as td:
    for v in ('a', 'b'):
        for page, side in ((1, 'dark'), (2, 'light')):
            t = os.path.join(td, f'{v}{page}.tif')
            subprocess.run(['gs', '-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=tiff32nc', f'-r{DPI}',
                            '-dGraphicsAlphaBits=4', '-dTextAlphaBits=4', f'-dFirstPage={page}', f'-dLastPage={page}',
                            f'-sOutputFile={t}', os.path.join(PRINT, f'vizitka-{v}.pdf')], check=True)
            im = ImageCms.applyTransform(Image.open(t), xf)
            k = DPI / 25.4
            im.crop((round(B * k), round(B * k), round((W + B) * k), round((H + B) * k))).save(os.path.join(OUT, f'{v}-{side}.png'))
print('ok', sorted(os.listdir(OUT)))
