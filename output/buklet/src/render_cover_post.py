"""Обложка, крупный план: сборка кадра из трёх проходов render_cover.cjs.

    python3 render_cover_post.py папка_raw папка_выхода имя доля_тени_дверцы размытие_тени_px

Вход: raw/<имя>-block.png (блок, RGBA), raw/<имя>-wall-box.png и raw/<имя>-wall-door.png (тень на стене: чёрный с альфой),
raw/<имя>.json (точки кадра из box-cover.html).
Выход:
  box-cover-<имя>.png      — блок на прозрачном фоне;
  box-cover-<имя>-ten.png  — тень на стене в той же рамке (чёрный, сила тени в альфе): корпус целиком,
                             дверца с долей k (тонированный лист пропускает свет): S = 1 − (1 − Sкорпус)(1 − k·Sдверца),
                             размыта гауссом (σ в px кадра): у теневой карты край жёсткий, а свет на обложке мягкий;
  box-cover-<имя>.json     — точки кадра в пикселях выходной рамки: модули, части щита, наклейка (логотип, плашка версии),
                             экран контроллера (зелёные пиксели), поля альфы блока до краёв исходного холста.
Проверка: альфа блока не касается краёв исходного холста (иначе блок срезан рамкой рендера, а не резом обложки) — ошибка.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.dont_write_bytecode = True
from cover_points import points

Image.MAX_IMAGE_PIXELS = None
KNEE, TOP = 238, 245     # плечо бликов: выше 238 яркость сжимается линейно так, что 255 → 245 (порядок тонов и рельеф сохраняются)


def main():
    raw, out, name, k = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
    blur = float(sys.argv[5]) if len(sys.argv) > 5 else 0
    blk = np.asarray(Image.open(os.path.join(raw, f'{name}-block.png')).convert('RGBA'))
    sb = np.asarray(Image.open(os.path.join(raw, f'{name}-wall-box.png')).convert('RGBA'))[..., 3] / 255.0
    sd = np.asarray(Image.open(os.path.join(raw, f'{name}-wall-door.png')).convert('RGBA'))[..., 3] / 255.0
    A = json.load(open(os.path.join(raw, f'{name}.json')))
    H, W = blk.shape[:2]
    a = blk[..., 3]
    ys, xs = np.nonzero(a > 0)
    pad = {'l': int(xs.min()), 't': int(ys.min()), 'r': int(W - 1 - xs.max()), 'b': int(H - 1 - ys.max())}
    if min(pad.values()) < 8:
        print(f'  ! {name}: альфа блока у края холста, поля {pad} px')
        sys.exit(2)
    # блики: белый корпус светлый, но без зон «в бумагу» — каналы выше KNEE сжаты к TOP
    rgbf = blk[..., :3].astype(np.float64)
    hi = rgbf > KNEE
    knee_px = int(hi.any(axis=2)[a > 0].sum())
    rgbf[hi] = KNEE + (rgbf[hi] - KNEE) * (TOP - KNEE) / (255 - KNEE)
    blk = blk.copy()
    blk[..., :3] = np.clip(np.round(rgbf), 0, 255).astype(np.uint8)
    sh = 1 - (1 - sb) * (1 - k * sd)
    if blur > 0:
        sh = np.asarray(Image.fromarray(np.round(sh * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))) / 255.0
    # тень касается края холста? (тогда на обложке будет ровный край тени) — пишем поля, решает вёрстка
    sy, sx = np.nonzero(sh > 0.01)
    spad = {'l': int(sx.min()), 't': int(sy.min()), 'r': int(W - 1 - sx.max()), 'b': int(H - 1 - sy.max())} if len(sx) else None
    # рамка выхода: блок и тень, поле 40 px, в пределах холста
    x0 = max(0, min(xs.min(), sx.min() if len(sx) else W) - 40); y0 = max(0, min(ys.min(), sy.min() if len(sy) else H) - 40)
    x1 = min(W, max(xs.max(), sx.max() if len(sx) else 0) + 41); y1 = min(H, max(ys.max(), sy.max() if len(sy) else 0) + 41)
    Image.fromarray(blk[y0:y1, x0:x1]).save(os.path.join(out, f'box-cover-{name}.png'), compress_level=6)
    ten = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
    ten[..., 3] = np.clip(np.round(sh[y0:y1, x0:x1] * 255), 0, 255).astype(np.uint8)
    Image.fromarray(ten).save(os.path.join(out, f'box-cover-{name}-ten.png'), compress_level=6)
    # экран контроллера: зелёные пиксели ЖКИ внутри рамки контроллера
    cx0, cy0, cx1, cy1 = A['mods']['ctrl0']
    reg = blk[max(0, cy0):cy1, max(0, cx0):cx1, :3].astype(int)
    r, g, b = reg[..., 0], reg[..., 1], reg[..., 2]
    green = (g > 150) & (g - b > 70) & (g - r > 10)
    gy, gx = np.nonzero(green)
    lcd = [int(gx.min() + max(0, cx0)), int(gy.min() + max(0, cy0)), int(gx.max() + max(0, cx0)), int(gy.max() + max(0, cy0))] if len(gx) else None
    x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
    sh4 = lambda v: [int(v[0] - x0), int(v[1] - y0), int(v[2] - x0), int(v[3] - y0)]
    sh2 = lambda v: [int(v[0] - x0), int(v[1] - y0)]
    # точки по краске (cover_points.py): дверца, ручка, кромка крышки, плашка и логотип, антенна; винты и защёлка — рамки из модели
    Pt = points(blk, A)
    ink = {
        'doorTop': sh2(Pt['doorTop']), 'doorBottom': [Pt['doorBottom'][0] - x0, Pt['doorBottom'][1] - y0, Pt['doorBottom'][2] - x0],
        'latch': sh4(Pt['latch']) if Pt.get('latch') else None, 'lidEdge': sh2(Pt['lidEdge']),
        'badgeInk': sh4(Pt['badgeInk']), 'logoInk': sh4(Pt['logoInk']),
        'antenna': {'top': sh2(Pt['antenna']['top']), 'axis': Pt['antenna']['axis'] - x0, 'mid': Pt['antenna']['mid'] - y0, 'lid': Pt['antenna']['lid'] - y0},
        'screws': [sh4(r) for r in A.get('screws', [])],
    }
    J = {
        'size': [int(x1 - x0), int(y1 - y0)], 'off': [int(x0), int(y0)], 'raw': [W, H], 'pad': pad, 'shadowPad': spad,
        'frame': sh4(A['frame']), 'mods': {n: sh4(v) for n, v in A['mods'].items()}, 'parts': {n: sh4(v) for n, v in A['parts'].items()},
        'corners': {n: [int(v[0] - x0), int(v[1] - y0)] for n, v in A['corners'].items()},
        'logo': sh4(A['sticker'][0]), 'badge': sh4(A['sticker'][-1]), 'lcd': sh4(lcd) if lcd else None,
        'shot': A.get('shot'), 'light': A.get('light'), 'doorShadow': k, 'shadowBlurPx': blur, 'depth': A.get('depth'), 'box': A.get('size'),
        'ink': ink, 'knee': {'from': KNEE, 'to': TOP, 'px': knee_px},
    }
    json.dump(J, open(os.path.join(out, f'box-cover-{name}.json'), 'w'), ensure_ascii=False, indent=1)
    print(f'  {name}: холст {W}×{H}, блок от краёв холста {pad} px, тень {spad}, кадр {J["size"][0]}×{J["size"][1]}, экран {J["lcd"]}')


if __name__ == '__main__':
    main()
