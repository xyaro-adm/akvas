"""Растровая подложка визиток в CMYK: тёмно-синяя панель со свечением, рендер контроллера, тени, белые карточки.

    python3 bg.py spec.json OUTDIR

Версия 4.1: сетка 13 px/мм (330,2 dpi; типография просит 260–350), линии поля 5,0 мм (65 px от реза) идут ровно по
границам пикселей: рендер щита обрезан по ним и не заходит за поле ни на долю пикселя. Светлая сторона — бумага.

Всё растровое на визитке собирается здесь, прямо в CMYK, и потом одной картинкой ложится в PDF под векторный
текст. Фон, свечение и тени считаются в процентах красок (как задано в ТЗ), а рендер контроллера — RGB, его
переводим через профиль ISO Coated v2 300 % (perceptual + компенсация чёрной точки) и кладём на фон по альфе.

Координаты в мм от левого верхнего угла реза. Картинка покрывает рез и вылеты: −3…93 × −3…53 мм.
На выходе для каждой стороны:
    NAME-cmyk.tif   CMYK 8 бит, 13 px/мм, для PDF
    NAME-rgb.png    цветопроба (ISO Coated v2 → sRGB), те же пиксели: служит заглушкой при вёрстке
    NAME.json       где оказался рендер: рамка альфы в мм, высота корпуса, касание краёв кадра
"""
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageCms

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
ICC = os.environ.get('ICC', '/home/user/akvas/output/kalendar-2027/otec/src/tools/ISOcoated_v2_300_eci.icc')
RENDER = os.path.join(HERE, '..', '..', 'korpus-3d', 'print', 'pro-cl.png')   # щит IP40 на 24 модуля, PRO Cl

W, H, B = 90.0, 50.0, 3.0
PPM = 13                                          # px на мм
DPI = PPM * 25.4                                  # 330,2
NX, NY = round((W + 2 * B) * PPM), round((H + 2 * B) * PPM)   # 1248 × 728
SX, SY = float(PPM), float(PPM)

rng = np.random.default_rng(7)


def grid():
    xs = (np.arange(NX) + 0.5) / SX - B
    ys = (np.arange(NY) + 0.5) / SY - B
    return np.meshgrid(xs, ys)


def smoothstep(t):
    t = np.clip(t, 0, 1)
    return t * t * t * (t * (t * 6 - 15) + 10)    # smootherstep: без излома на краю, нет кольца Маха


def mix(a, b, t):
    t = t[..., None]
    return a * (1 - t) + b * t


def rrect_mask(X, Y, x, y, w, h, r):
    """Маска скруглённого прямоугольника со сглаживанием (доля покрытия пикселя)."""
    cx, cy = x + w / 2, y + h / 2
    qx = np.abs(X - cx) - (w / 2 - r)
    qy = np.abs(Y - cy) - (h / 2 - r)
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    return np.clip(0.5 - d * SX, 0, 1)


def blur(m, sigma_mm):
    s = sigma_mm * SX
    k = int(s * 4) * 2 + 1
    return cv2.GaussianBlur(m.astype(np.float32), (k, k), s, borderType=cv2.BORDER_CONSTANT)


def shift(m, dx_mm, dy_mm):
    M = np.float32([[1, 0, dx_mm * SX], [0, 1, dy_mm * SY]])
    return cv2.warpAffine(m.astype(np.float32), M, (NX, NY), flags=cv2.INTER_LINEAR, borderValue=0)


def place_render(ctrl):
    """Рендер в сетку подложки: масштаб по полной высоте альфы, LANCZOS по премультиплицированной картинке."""
    im = Image.open(RENDER).convert('RGBA')
    a = np.asarray(im)[:, :, 3]
    ys, xs = np.nonzero(a > 0)
    u0, v0, u1, v1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1        # рамка альфы в пикселях рендера
    rows = (a > 8).sum(axis=1)
    body_top = int(np.nonzero(rows > 100)[0].min())                           # корпус начинается там, где строка шире антенны (52 px)
    s = ctrl['h'] / (v1 - v0)                                                  # мм на пиксель рендера
    # область назначения в пикселях подложки (с запасом 2 px); правый край альфы = ctrl['right']
    X0, Y0 = ctrl['right'] - (u1 - u0) * s, ctrl['y']
    px0 = int(np.floor((X0 + B) * SX)) - 2
    py0 = int(np.floor((Y0 + B) * SY)) - 2
    px1 = int(np.ceil((X0 + (u1 - u0) * s + B) * SX)) + 2
    py1 = int(np.ceil((Y0 + (v1 - v0) * s + B) * SY)) + 2
    # те же края в координатах рендера
    def su(px):
        return u0 + ((px / SX - B) - X0) / s

    def sv(py):
        return v0 + ((py / SY - B) - Y0) / s
    arr = np.asarray(im).astype(np.float32) / 255
    pm = arr.copy()
    pm[:, :, :3] *= pm[:, :, 3:4]
    pm_im = [Image.fromarray(pm[:, :, i]) for i in range(4)]                  # mode F, по каналу
    box = (su(px0), sv(py0), su(px1), sv(py1))
    out = np.dstack([np.asarray(c.resize((px1 - px0, py1 - py0), Image.LANCZOS, box=box)) for c in pm_im])
    out = np.clip(out, 0, 1)
    # краска рендера строго внутри рамки альфы: верх, низ и правый край лежат на границах пикселей,
    # всё, что LANCZOS вынес за них (звон ядра), обнуляем
    gx = (np.arange(px0, px1) + 0.5) / SX - B
    gy = (np.arange(py0, py1) + 0.5) / SY - B
    inside = ((gy[:, None] > Y0) & (gy[:, None] < Y0 + (v1 - v0) * s) & (gx[None, :] < X0 + (u1 - u0) * s)
              & (gx[None, :] > X0 - 0.5 / SX))
    out[~inside] = 0
    alpha = out[:, :, 3]
    rgb = np.where(alpha[..., None] > 1e-4, out[:, :, :3] / np.maximum(alpha[..., None], 1e-4), 0)
    rgb8 = Image.fromarray(np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8), 'RGB')
    t = ImageCms.buildTransform(ImageCms.createProfile('sRGB'), ImageCms.getOpenProfile(ICC), 'RGB', 'CMYK',
                                renderingIntent=ImageCms.Intent.PERCEPTUAL,
                                flags=ImageCms.Flags.BLACKPOINTCOMPENSATION)
    cmyk = np.asarray(ImageCms.applyTransform(rgb8, t)).astype(np.float32) / 255
    A = np.zeros((NY, NX), np.float32)
    C = np.zeros((NY, NX, 4), np.float32)
    A[py0:py1, px0:px1] = alpha
    C[py0:py1, px0:px1] = cmyk
    info = {
        'alpha_bbox_mm': None,
        'body_h_mm': round(float((v1 - body_top) * s), 2),
        'antenna_h_mm': round(float((body_top - v0) * s), 2),
        'total_h_mm': round(float((v1 - v0) * s), 2),
        'w_mm': round(float((u1 - u0) * s), 2),
        'render_px': [int(u1 - u0), int(v1 - v0)],
        'render_dpi_at_size': round(float(25.4 / s), 0),
        'render_alpha_touches_frame': bool((a[0] > 0).any() or (a[-1] > 0).any() or (a[:, 0] > 0).any() or (a[:, -1] > 0).any()),
    }
    return A, C, info


def dark(spec):
    X, Y = grid()
    top = np.array([100, 85, 0, 10], np.float32) / 100
    bot = np.array([100, 90, 0, 45], np.float32) / 100
    t = smoothstep((Y + B) / (H + 2 * B)) * 0.35 + (Y + B) / (H + 2 * B) * 0.65   # почти линейно, мягко у краёв
    img = mix(np.broadcast_to(top, (NY, NX, 4)), np.broadcast_to(bot, (NY, NX, 4)), t)
    g = spec['glow']                                                       # лазурный свет из правого верхнего угла
    d = np.hypot((X - g['cx']) / g['rx'], (Y - g['cy']) / g['ry'])
    gl = np.exp(-d * d * 2.2) * g['a']
    img = mix(img, np.broadcast_to(np.array(g['cmyk'], np.float32) / 100, img.shape), gl)
    info = {}
    shadow_col = np.array([100, 90, 0, 80], np.float32) / 100
    if spec.get('controller'):
        A, Cc, info = place_render(spec['controller'])
        for sh in spec['controller'].get('shadows', []):
            m = shift(blur(A, sh['sigma']), sh['dx'], sh['dy']) * sh['a']
            img = mix(img, np.broadcast_to(shadow_col, img.shape), m)
    for card in spec.get('cards', []):
        m0 = rrect_mask(X, Y, card['x'], card['y'], card['w'], card['h'], card['r'])
        for sh in card.get('shadows', []):
            m = shift(blur(m0, sh['sigma']), sh['dx'], sh['dy']) * sh['a']
            img = mix(img, np.broadcast_to(shadow_col, img.shape), m)
    # дизеринг гладких слоёв: ±0,5 шага 8-бит, против полос в градиенте
    img = img + (rng.random(img.shape, np.float32) - 0.5) / 255
    if spec.get('controller'):
        img = mix(img, Cc, A)
        ys, xs = np.nonzero(A > 0)
        info['alpha_bbox_mm'] = [round(float(xs.min() / SX - B), 3), round(float(ys.min() / SY - B), 3),
                                 round(float((xs.max() + 1) / SX - B), 3), round(float((ys.max() + 1) / SY - B), 3)]
        info['alpha_px_at_frame_edge'] = int((A[0] > 0.004).sum() + (A[-1] > 0.004).sum() + (A[:, 0] > 0.004).sum() + (A[:, -1] > 0.004).sum())
        cut = A[int(B * SY):int((B + H) * SY), int(B * SX):int((B + W) * SX)]
        info['_A'] = A
        info['alpha_px_at_cut_edge'] = int((cut[0] > 0.004).sum() + (cut[-1] > 0.004).sum() + (cut[:, 0] > 0.004).sum() + (cut[:, -1] > 0.004).sum())
    for card in spec.get('cards', []):
        m0 = rrect_mask(X, Y, card['x'], card['y'], card['w'], card['h'], card['r'])
        img = mix(img, np.zeros_like(img), m0)                              # белая карточка = бумага
    return img, info


def light(spec):
    return np.zeros((NY, NX, 4), np.float32), {}                           # бумага 0/0/0/0, без свечения


def main():
    spec = json.load(open(sys.argv[1]))
    out = sys.argv[2]
    os.makedirs(out, exist_ok=True)
    c2s = ImageCms.buildTransform(ImageCms.getOpenProfile(ICC), ImageCms.createProfile('sRGB'), 'CMYK', 'RGB',
                                  renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)
    res = {}
    only = sys.argv[3:] or None
    for side in spec['sides']:
        if only and side['name'] not in only:
            continue
        img, info = (dark if side['kind'] == 'dark' else light)(side)
        A = info.pop('_A', None)
        if A is not None:                                                     # где рендер (A > 0): для проверки 5 %
            Image.fromarray(((A > 0) * 255).astype(np.uint8), 'L').save(os.path.join(out, side['name'] + '-render-mask.png'))
        c8 = np.clip(img * 255 + 0.5, 0, 255).astype(np.uint8)
        im = Image.fromarray(c8, 'CMYK')
        im.save(os.path.join(out, side['name'] + '-cmyk.tif'), compression='tiff_deflate', dpi=(DPI, DPI))
        ImageCms.applyTransform(im, c2s).save(os.path.join(out, side['name'] + '-rgb.png'))
        tac = c8.astype(np.uint16).sum(axis=2) / 2.55
        info.update({'size_px': [NX, NY], 'dpi': DPI, 'tac_max': round(float(tac.max()), 1)})
        json.dump(info, open(os.path.join(out, side['name'] + '.json'), 'w'), ensure_ascii=False, indent=1)
        res[side['name']] = info
    print(json.dumps(res, ensure_ascii=False))


if __name__ == '__main__':
    main()
