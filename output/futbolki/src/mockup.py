# Наложение принтов на фото футболок: масштаб по ширине груди (M ≈ 52 см), смещение по складкам,
# свет и тень ткани поверх краски. Папка с фото: TEE_DIR=/путь (по умолчанию скретч-папка генерации).
import os, io, functools
import numpy as np
import cv2
import cairosvg

TEE_DIR = os.environ.get('TEE_DIR', '/tmp/claude-0/s/979590799962/scratchpad/tee/gen')
CHEST_CM = 52.0

# Опорные точки сняты вручную по фото 1817×2272 (px). cx — середина, collar — нижний край воротника по центру
# (на спине — шов воротника), hps_r/sp_r — точка у горловины и конец плечевого шва на стороне левой груди носящего.
PHOTOS = {
    'w-front': dict(file='w-front-2.png', tee='white', cx=904, collar=600, hps_r=(1075, 365), sp_r=(1400, 520)),
    'w-back':  dict(file='w-back-1.png',  tee='white', cx=908, collar=470),
    'b-front': dict(file='b-front-2.png', tee='black', cx=905, collar=565, hps_r=(1080, 330), sp_r=(1433, 500)),
    'b-back':  dict(file='b-back-2.png',  tee='black', cx=908, collar=390),
}
CHEST_ROWS = (1150, 1400)  # ниже проймы, где меряем ширину груди


def srgb2lin(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def lin2srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


@functools.lru_cache(maxsize=None)
def photo(key):
    cfg = PHOTOS[key]
    bgr = cv2.imread(os.path.join(TEE_DIR, cfg['file']), cv2.IMREAD_COLOR)
    if bgr is None:
        raise FileNotFoundError(os.path.join(TEE_DIR, cfg['file']))
    rgb = bgr[..., ::-1].astype(np.float32) / 255.0
    # маска футболки (GrabCut на уменьшенной копии)
    h, w = bgr.shape[:2]
    s = 0.25
    sm = cv2.resize(bgr, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    m = np.zeros(sm.shape[:2], np.uint8)
    bg, fg = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(sm, m, (10, 10, sm.shape[1] - 20, sm.shape[0] - 20), bg, fg, 6, cv2.GC_INIT_WITH_RECT)
    m = ((m == 1) | (m == 3)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8) * 255
    m = cv2.resize(m, (w, h), interpolation=cv2.INTER_LINEAR)
    m = cv2.GaussianBlur(m, (0, 0), 2)
    mask = (m > 127).astype(np.uint8)
    rows = [np.where(mask[y] > 0)[0] for y in range(*CHEST_ROWS, 10)]
    width = float(np.median([r.max() - r.min() for r in rows if len(r)]))
    ppc = width / CHEST_CM
    Ls = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    D = cv2.GaussianBlur(Ls, (0, 0), 7) - cv2.GaussianBlur(Ls, (0, 0), 45)
    dstd = float(np.std(D[mask > 0]))
    return dict(cfg, rgb=rgb, mask=mask, ppc=ppc, width_px=width, dstd=dstd)


def render_svg(svg_path, width_px):
    """SVG → RGBA float (непремультиплированный), ширина в px."""
    png = cairosvg.svg2png(url=svg_path, output_width=int(round(width_px)))
    arr = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_UNCHANGED)
    if arr.shape[2] == 3:
        arr = np.dstack([arr, np.full(arr.shape[:2], 255, np.uint8)])
    rgba = arr[..., [2, 1, 0, 3]].astype(np.float32) / 255.0
    return rgba


def svg_size_mm(svg_path):
    import re
    s = open(svg_path, encoding='utf-8').read(600)
    w = float(re.search(r'width="([\d.]+)mm"', s).group(1))
    h = float(re.search(r'height="([\d.]+)mm"', s).group(1))
    return w, h


def composite(base_rgb, base_mask, tee, layers, k=1.0, dstd=None):
    """base_rgb: float sRGB (H,W,3); layers: [(rgba, x0, y0)] в координатах base; k — масштаб относительно исходного фото
    (для крупных врезок). Возвращает float sRGB."""
    H, W = base_rgb.shape[:2]
    lin = srgb2lin(base_rgb)
    Ls = base_rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)       # яркость в sRGB
    # поле складок: локальные отклонения яркости ткани
    # берём крупные складки, а не переплетение нитей, иначе линии «дрожат»
    Lb = cv2.GaussianBlur(Ls, (0, 0), 7 * k)
    D = Lb - cv2.GaussianBlur(Ls, (0, 0), 45 * k)
    sel = base_mask > 0
    Dn = D / ((dstd if dstd else np.std(D[sel])) + 1e-6)  # для врезок масштаб складок берём с целого фото
    shift = cv2.GaussianBlur(np.clip(Dn * 1.2 * k, -3.5 * k, 3.5 * k).astype(np.float32), (0, 0), 3 * k)
    # освещение
    if tee == 'white':
        ref = np.percentile(lin[sel], 97, axis=0)
        illum = np.clip(lin / ref, 0, 1.04)
    else:
        Lin = lin @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        base = cv2.GaussianBlur(Lin, (0, 0), 2.2 * k)
        med = np.median(base[sel])
        s = np.clip((base / med) ** 0.6, 0.45, 1.4)
        hp = Ls - cv2.GaussianBlur(Ls, (0, 0), 1.3 * k)
        tex = np.clip(1 + hp * 3.2, 0.88, 1.12)
        wb = np.median(lin[sel], axis=0); wb = wb / wb.mean()             # оттенок света в кадре
        illum = (0.86 * s * tex)[..., None] * np.clip(wb, 0.9, 1.1)
    out = lin.copy()
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    for rgba, x0, y0 in layers:
        h, w = rgba.shape[:2]
        # прикладываем принт к полотну (премультиплированно, чтобы края не темнели)
        pm = np.zeros((H, W, 4), np.float32)
        xa, ya = int(round(x0)), int(round(y0))
        sx0, sy0 = max(0, -xa), max(0, -ya)
        dx0, dy0 = max(0, xa), max(0, ya)
        ww, hh = min(w - sx0, W - dx0), min(h - sy0, H - dy0)
        src = rgba[sy0:sy0 + hh, sx0:sx0 + ww]
        pm[dy0:dy0 + hh, dx0:dx0 + ww, :3] = srgb2lin(src[..., :3]) * src[..., 3:4]
        pm[dy0:dy0 + hh, dx0:dx0 + ww, 3] = src[..., 3]
        # смещение по складкам только в зоне принта
        y1, y2 = max(0, dy0 - 20), min(H, dy0 + hh + 20)
        x1, x2 = max(0, dx0 - 20), min(W, dx0 + ww + 20)
        sub = pm[y1:y2, x1:x2]
        mx = xx[y1:y2, x1:x2] - x1 + shift[y1:y2, x1:x2] * 0.8
        my = yy[y1:y2, x1:x2] - y1 + shift[y1:y2, x1:x2]
        warped = cv2.remap(sub, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        a = warped[..., 3]
        ink = np.where(a[..., None] > 1e-4, warped[..., :3] / np.maximum(a[..., None], 1e-4), 0)
        a = a * base_mask[y1:y2, x1:x2]
        if tee == 'black':
            a = a * 0.975
        col = ink * illum[y1:y2, x1:x2]
        out[y1:y2, x1:x2] = out[y1:y2, x1:x2] * (1 - a[..., None]) + col * a[..., None]
    return lin2srgb(out)


def place_back(ph, svg_path, top_cm):
    wmm, hmm = svg_size_mm(svg_path)
    wpx = wmm / 10 * ph['ppc']
    rgba = render_svg(svg_path, wpx)
    x0 = ph['cx'] - rgba.shape[1] / 2
    y0 = ph['collar'] + top_cm * ph['ppc']
    return rgba, x0, y0


def place_chest(ph, svg_path, from_center_cm=12.5, below_seam_cm=19.0):
    """Логотип на левой груди носящего (на фото справа): центр на середине левой половины груди,
    ~19 см вниз от плечевого шва над ним в масштабе фото (на футболке это ≈3 см ниже нижней точки горловины, см. tipografiya.py)."""
    wmm, hmm = svg_size_mm(svg_path)
    rgba = render_svg(svg_path, wmm / 10 * ph['ppc'])
    cxl = ph['cx'] + from_center_cm * ph['ppc']
    (x1, y1), (x2, y2) = ph['hps_r'], ph['sp_r']
    seam_y = y1 + (y2 - y1) * (cxl - x1) / (x2 - x1)
    cyl = seam_y + below_seam_cm * ph['ppc']
    return rgba, cxl - rgba.shape[1] / 2, cyl - rgba.shape[0] / 2


def mock(key, layers_spec, k=1.0, crop=None):
    """layers_spec: [('back', svg, top_cm) | ('chest', svg)]. crop=(x0,y0,x1,y1) в координатах фото, k — увеличение."""
    ph = photo(key)
    layers = []
    for spec in layers_spec:
        if spec[0] == 'back':
            layers.append(place_back(ph, spec[1], spec[2]))
        else:
            layers.append(place_chest(ph, spec[1]))
    rgb, mask = ph['rgb'], ph['mask'].astype(np.float32)
    if crop or k != 1.0:
        x0, y0, x1, y1 = crop or (0, 0, rgb.shape[1], rgb.shape[0])
        rgb = cv2.resize(rgb[y0:y1, x0:x1], (int((x1 - x0) * k), int((y1 - y0) * k)), interpolation=cv2.INTER_CUBIC)
        mask = cv2.resize(mask[y0:y1, x0:x1], (rgb.shape[1], rgb.shape[0]), interpolation=cv2.INTER_LINEAR)
        new = []
        for (rgba, lx, ly), spec in zip(layers, layers_spec):
            # перерисовываем вектор в нужном увеличении, а не растягиваем растр
            wmm, _ = svg_size_mm(spec[1])
            r2 = render_svg(spec[1], wmm / 10 * ph['ppc'] * k)
            new.append((r2, (lx - x0) * k, (ly - y0) * k))
        layers = new
    mask = cv2.erode((mask > 0.5).astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32)
    mask = cv2.GaussianBlur(mask, (0, 0), 0.8)
    return composite(rgb, mask, ph['tee'], layers, k=k, dstd=ph['dstd']), ph


def to_u8(img):
    return (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)
