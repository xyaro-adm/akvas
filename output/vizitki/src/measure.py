"""Замер полей визиток по пикселям рендера.

    python3 measure.py PXMM BLEED file1.png [file2.png ...]  → JSON в stdout

Каждый PNG — карточка с вылетом, отрисованная в режиме замера: прозрачный фон, без декора до вылета,
только содержимое (текст, логотип, QR, строки). Ищем рамку непрозрачных пикселей (альфа ≥ 50 %)
и пересчитываем в мм от реза: слева, сверху, справа, снизу.
"""
import json
import sys

import numpy as np
from PIL import Image


def bbox(path, pxmm, bleed):
    a = np.asarray(Image.open(path).convert('RGBA'))[:, :, 3]
    h, w = a.shape
    ys, xs = np.nonzero(a >= 128)
    if not len(xs):
        return None
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    W, H = w / pxmm - 2 * bleed, h / pxmm - 2 * bleed
    return {
        'left': round(x0 / pxmm - bleed, 2),
        'top': round(y0 / pxmm - bleed, 2),
        'right': round(W - (x1 / pxmm - bleed), 2),
        'bottom': round(H - (y1 / pxmm - bleed), 2),
        'box': [round(x0 / pxmm - bleed, 2), round(y0 / pxmm - bleed, 2), round(x1 / pxmm - bleed, 2), round(y1 / pxmm - bleed, 2)],
    }


if __name__ == '__main__':
    pxmm, bleed = float(sys.argv[1]), float(sys.argv[2])
    print(json.dumps({f: bbox(f, pxmm, bleed) for f in sys.argv[3:]}, ensure_ascii=False))
