# Постобработка рендеров календаря.
#   dpi  file[:dpi] ...            прописать разрешение в PNG (pHYs). Без «:dpi» — 300.
#   proof in.png out.png           мягкая цветопроба ISO Coated v2 300 % (ECI): sRGB → CMYK → sRGB,
#                                  относительный колориметрический + компенсация чёрной точки; RGB и проба рядом.
import sys, os
from PIL import Image, ImageCms, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
ICC = os.path.join(HERE, 'ISOcoated_v2_300_eci.icc')

def set_dpi(path, dpi):
    im = Image.open(path); im.load()
    im.save(path, dpi=(dpi, dpi), optimize=False)

def proof(src, out):
    im = Image.open(src).convert('RGB')
    srgb = ImageCms.createProfile('sRGB'); cmyk = ImageCms.getOpenProfile(ICC)
    fl = ImageCms.Flags.BLACKPOINTCOMPENSATION if hasattr(ImageCms, 'Flags') else ImageCms.FLAGS['BLACKPOINTCOMPENSATION']
    to = ImageCms.buildTransform(srgb, cmyk, 'RGB', 'CMYK', renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC, flags=fl)
    back = ImageCms.buildTransform(cmyk, srgb, 'CMYK', 'RGB', renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC, flags=fl)
    pr = ImageCms.applyTransform(ImageCms.applyTransform(im, to), back)
    gap, top = 40, 90
    W, H = im.width * 2 + gap, im.height + top
    m = Image.new('RGB', (W, H), (238, 235, 230))
    m.paste(im, (0, top)); m.paste(pr, (im.width + gap, top))
    d = ImageDraw.Draw(m)
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 44)
    d.text((40, 22), 'RGB, как на экране', font=f, fill=(40, 48, 62))
    d.text((im.width + gap + 40, 22), 'Цветопроба ISO Coated v2 300 % (так будет в печати)', font=f, fill=(40, 48, 62))
    m.save(out, dpi=(int(round(im.info.get('dpi', (66, 66))[0])),) * 2)
    print('цветопроба →', out)

if __name__ == '__main__':
    mode, *args = sys.argv[1:]
    if mode == 'dpi':
        for a in args:
            p, _, d = a.partition('::')
            set_dpi(p, int(d) if d else 300)
        print('pHYs прописан:', len(args), 'файл(ов)')
    elif mode == 'proof':
        proof(*args)
