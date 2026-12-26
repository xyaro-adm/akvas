"""Картинки буклета для печати: разложение на краски и замер рендеров.

    python3 prep_images.py ICC корень_репозитория папка_кэша ключ=путь [ключ=путь ...]

Для каждой картинки:
  1. sRGB -> ISO Coated v2 300 % (ECI), перцептивно (фото и рендеры: мягкое сжатие охвата),
     и четыре файла <ключ>-c/-m/-y/-k.png: краска оттенком серого (255 = 0 %, 0 = 100 %), с той же альфой.
     В печатной сборке браузер подставляет их вместо исходника и снимает лист по одной краске:
     прозрачность и края рендера смешиваются с фоном прямо в CMYK.
  2. У картинок с альфой (рендеры щита): рамка непрозрачной области в долях кадра и проверка,
     что альфа не касается ни одного края файла (иначе предмет срезан краем кадра: ошибка).
Пишет meta.json. Пересчитывает только то, что изменилось (по размеру и времени файла).
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageCms

Image.MAX_IMAGE_PIXELS = None
MAX_SIDE = {'render': 1900, 'photo': 3000}
FULL = ('ka', 'kb')     # крупный план на обложке (рендер под обложку, ~18 px/мм на полосе): краски без уменьшения


def bottom_profile(a, ink):
    """нижняя кромка непрозрачного (альфа > 25) в 201 точке по ширине ink: доля высоты файла под нижним краем кромки"""
    H = a.shape[0]
    x0, x1 = ink[0], ink[2]
    out = []
    for i in range(201):
        x = int(round(x0 + (x1 - x0) * i / 200))
        col = np.where(a[:, x] > 25)[0]
        out.append(round(float(col.max() + 1) / H, 5) if len(col) else None)
    return out


def main():
    icc, root, cache = sys.argv[1:4]
    items = [a.split('=', 1) for a in sys.argv[4:]]
    os.makedirs(cache, exist_ok=True)
    mpath = os.path.join(cache, 'meta.json')
    meta = json.load(open(mpath)) if os.path.exists(mpath) else {}
    srgb = ImageCms.createProfile('sRGB')
    cmyk = ImageCms.getOpenProfile(icc)
    tr = None
    errors = []
    for key, rel in items:
        src = os.path.join(root, rel.lstrip('/'))
        st = os.stat(src)
        stamp = f'{st.st_size}:{int(st.st_mtime)}'
        m = meta.get(key)
        if m and m.get('stamp') == stamp and all(os.path.exists(os.path.join(cache, f'{key}-{c}.png')) for c in 'cmyk'):
            if m.get('alpha') and m.get('edge'):
                errors.append(f'{key}: альфа касается края файла {rel}')
            if m.get('alpha') and 'bot' not in m:       # кэш старше профиля кромки: досчитать по альфе, краски не трогать
                m['bot'] = bottom_profile(np.asarray(Image.open(src).convert('RGBA'))[..., 3], m['ink'])
            continue
        if tr is None:
            tr = ImageCms.buildTransform(srgb, cmyk, 'RGB', 'CMYK', renderingIntent=ImageCms.Intent.PERCEPTUAL)
        im = Image.open(src)
        has_alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
        im = im.convert('RGBA' if has_alpha else 'RGB')
        W, H = im.size
        info = {'src': rel, 'stamp': stamp, 'w': W, 'h': H, 'alpha': has_alpha}
        if has_alpha:
            a = np.asarray(im)[..., 3]
            ys, xs = np.where(a > 0)
            info['ink'] = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]
            info['inkf'] = [xs.min() / W, ys.min() / H, (xs.max() + 1) / W, (ys.max() + 1) / H]
            info['edge'] = bool(a[0].max() or a[-1].max() or a[:, 0].max() or a[:, -1].max())
            info['pad'] = [int(xs.min()), int(ys.min()), int(W - 1 - xs.max()), int(H - 1 - ys.max())]
            info['bot'] = bottom_profile(a, info['ink'])     # нижняя кромка рендера: тень на обложке ложится по ней
            if info['edge']:
                errors.append(f'{key}: альфа касается края файла {rel}')
        kind = 'render' if has_alpha else 'photo'
        k = 1.0 if key in FULL else min(1.0, MAX_SIDE[kind] / max(W, H))
        if k < 1:
            im = im.resize((round(W * k), round(H * k)), Image.LANCZOS)
        rgb = im.convert('RGB')
        c = np.asarray(ImageCms.applyTransform(rgb, tr))
        alpha = np.asarray(im)[..., 3] if has_alpha else None
        for i, ch in enumerate('cmyk'):
            g = 255 - c[..., i]
            out = Image.fromarray(np.dstack([g, alpha]).astype(np.uint8), 'LA') if has_alpha else Image.fromarray(g.astype(np.uint8), 'L')
            out.save(os.path.join(cache, f'{key}-{ch}.png'), optimize=False, compress_level=3)
        info['cw'], info['ch'] = im.size
        meta[key] = info
        print(f'  картинка {key}: {W}×{H}' + (f', непрозрачное {info["ink"]}, поля {info["pad"]} px' if has_alpha else '') + f' -> краски {im.size[0]}×{im.size[1]}')
    json.dump(meta, open(mpath, 'w'), ensure_ascii=False, indent=1)
    if errors:
        for e in errors:
            print('  ! ' + e)
        sys.exit(2)


if __name__ == '__main__':
    main()
