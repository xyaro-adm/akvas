"""RGB-растры буклета или визиток -> один PDF в CMYK для типографии.

    python3 to_cmyk.py ISOcoated_v2_300_eci.icc out.pdf [--size 301x214] page1.png [page2.png ...]

Каждый PNG становится страницей PDF. С --size страница ровно этого размера в мм (формат с вылетами),
растр вписывается в неё целиком; без --size размер берётся из растра при 350 dpi.
Перевод sRGB -> ISO Coated v2 300% (ECI), relative colorimetric с компенсацией чёрной точки.
Профиль 300% сам держит сумму красок не выше 300 %, скрипт это проверяет.
ICC в PDF не встраивается (так просит fastprint), сжатие Flate, без LZW.
Профиль: пакет icc-profiles (Debian) или eci.org, файл ISOcoated_v2_300_eci.icc.
"""
import sys
import zlib

import pikepdf
from PIL import Image, ImageCms

Image.MAX_IMAGE_PIXELS = None


def main():
    icc, out, pages = sys.argv[1], sys.argv[2], sys.argv[3:]
    size = None
    if pages and pages[0] == '--size':
        size = [float(v) for v in pages[1].split('x')]
        pages = pages[2:]
    dpi_default = 350
    srgb = ImageCms.createProfile('sRGB')
    cmyk = ImageCms.getOpenProfile(icc)
    tr = ImageCms.buildTransform(srgb, cmyk, 'RGB', 'CMYK',
                                 renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC,
                                 flags=ImageCms.Flags.BLACKPOINTCOMPENSATION)
    pdf = pikepdf.new()
    for f in pages:
        im = Image.open(f)
        dpi = dpi_default
        im = im.convert('RGB')
        c = ImageCms.applyTransform(im, tr)
        # сумма красок: проверка по уменьшенной копии
        small = c.resize((c.width // 4, c.height // 4))
        data = small.get_flattened_data() if hasattr(small, 'get_flattened_data') else small.getdata()
        til = max(sum(px) for px in data) / 255 * 100
        if size:
            w_pt, h_pt = size[0] / 25.4 * 72, size[1] / 25.4 * 72
            dpi = round(c.width / (size[0] / 25.4))
        else:
            w_pt, h_pt = c.width / dpi * 72, c.height / dpi * 72
        img = pikepdf.Stream(pdf, zlib.compress(c.tobytes(), 9))
        img.Type, img.Subtype = pikepdf.Name.XObject, pikepdf.Name.Image
        img.Width, img.Height = c.width, c.height
        img.ColorSpace, img.BitsPerComponent = pikepdf.Name.DeviceCMYK, 8
        img.Filter = pikepdf.Name.FlateDecode
        content = pikepdf.Stream(pdf, f'q {w_pt:.4f} 0 0 {h_pt:.4f} 0 0 cm /Im0 Do Q'.encode())
        page = pikepdf.Dictionary(Type=pikepdf.Name.Page, MediaBox=[0, 0, w_pt, h_pt],
                                  Resources=pikepdf.Dictionary(XObject=pikepdf.Dictionary(Im0=img)),
                                  Contents=content)
        pdf.pages.append(pikepdf.Page(page))
        print(f'  {f}: {c.width}×{c.height} px, {dpi} dpi, {w_pt / 72 * 25.4:.1f}×{h_pt / 72 * 25.4:.1f} мм, сумма красок до {til:.0f} %')
    pdf.save(out)
    print('ok', out)


if __name__ == '__main__':
    main()
