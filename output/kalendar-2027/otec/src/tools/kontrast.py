# Замер контраста текста и логотипа шапки (метод круга 3, README «Контраст текста шапки»).
#   python3 -I kontrast.py s-tekstom.png bez-teksta.png ramki.json [karta.png]
# Входы — шапка 1:1 в 300 dpi с текстом и без (render.js kontrast делает оба снимка и ramki.json сам).
# Глиф — пиксели, где снимок с текстом отличается от снимка без текста и совпадает с цветом надписи
# (у белого текста и логотипа: все каналы ≥ 235). Фон — снимок без текста, сглаженный окном 0,4 мм.
# Худшая точка — самый светлый фон под глифом (для тёмной надписи — самый тёмный). Контраст по WCAG:
# (L1 + 0,05) / (L2 + 0,05). Ещё печатается контраст, который выдерживают 95 % пикселей глифа.
# Кольцо — фон в полосе 0,5 мм вокруг глифа (снаружи контура): там глаз отделяет букву от фона. Для него печатается
# своя худшая точка, тоже по сглаженному фону.
# karta.png — глифы, раскрашенные по контрасту: красный < 3, жёлтый 3–4,5, зелёный ≥ 4,5.
import sys, json, re
import numpy as np, cv2
from PIL import Image

PX = 300 / 25.4

def lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def lum(rgb):
    l = lin(rgb.astype(np.float64))
    return 0.2126 * l[..., 0] + 0.7152 * l[..., 1] + 0.0722 * l[..., 2]

def rgb_of(css):
    m = re.findall(r'[\d.]+', css or '')
    return np.array([float(v) for v in m[:3]]) if len(m) >= 3 else np.array([255.0, 255, 255])

def measure(with_txt, no_txt, boxes, karta=None):
    A = np.asarray(Image.open(with_txt).convert('RGB')).astype(np.int16)
    B = np.asarray(Image.open(no_txt).convert('RGB'))
    k = max(1, int(round(0.4 * PX)))
    rk = max(1, int(round(0.5 * PX)))
    ring_k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * rk + 1, 2 * rk + 1))
    Lbg = lum(cv2.blur(B, (k, k)).astype(np.float64))
    diff = np.abs(A - B.astype(np.int16)).max(axis=2)
    vis = (B * 0.35).astype(np.uint8) if karta else None
    rows = []
    for bx in json.load(open(boxes)):
        name = bx['name']
        col = np.array([255.0, 255, 255]) if name == 'logo' else rgb_of(bx.get('color'))
        x0, y0 = max(0, int((bx['x0'] - 1) * PX)), max(0, int((bx['y0'] - 1) * PX))
        x1, y1 = min(A.shape[1], int((bx['x1'] + 1) * PX)), min(A.shape[0], int((bx['y1'] + 1) * PX))
        a = A[y0:y1, x0:x1].astype(np.float64)
        if col.min() > 230:
            g = (a.min(axis=2) >= 235) & (diff[y0:y1, x0:x1] > 30)
        else:
            g = (np.abs(a - col).max(axis=2) < 28) & (diff[y0:y1, x0:x1] > 30)
        if g.sum() < 20:
            rows.append((name, None, None, None, None)); continue
        Lt = float(lum(col[None])[0])
        lb = Lbg[y0:y1, x0:x1][g]
        light = Lt > 0.5
        worstL = lb.max() if light else lb.min()
        p95L = np.percentile(lb, 95 if light else 5)
        cr = lambda l: (max(Lt, l) + 0.05) / (min(Lt, l) + 0.05)
        ring = cv2.dilate(g.astype(np.uint8), ring_k).astype(bool) & ~g & (diff[y0:y1, x0:x1] <= 30)
        lr = Lbg[y0:y1, x0:x1][ring]
        ringW = (lr.max() if light else lr.min()) if lr.size else None
        rows.append((name, cr(worstL), cr(p95L), int(g.sum()), None if ringW is None else cr(ringW)))
        if karta:
            c = np.vectorize(cr)(Lbg[y0:y1, x0:x1])
            sub = vis[y0:y1, x0:x1]
            sub[g & (c < 3)] = (255, 40, 40)
            sub[g & (c >= 3) & (c < 4.5)] = (255, 210, 0)
            sub[g & (c >= 4.5)] = (40, 220, 90)
    if karta:
        Image.fromarray(vis).save(karta, dpi=(300, 300))
    return rows

if __name__ == '__main__':
    import os
    rows = measure(*sys.argv[1:4], karta=sys.argv[4] if len(sys.argv) > 4 else None)
    out = ['| Элемент | Худшая точка под глифом | 95 % глифа | Худшая точка в кольце 0,5 мм | Пикселей глифа |', '|---|---|---|---|---|']
    f2 = lambda v: '—' if v is None else '%.2f' % v
    for name, w, p, n, r in rows:
        nm = {'tag': 'Техника под контролем', 'logo': 'логотип'}.get(name, name)
        out.append('| %s | %s | %s | %s | %s |' % (nm, f2(w), f2(p), f2(r), n or '—'))
    print('\n'.join(out))
    # таблица ещё и в kontrast.md рядом со снимками
    open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'kontrast.md'), 'w').write(
        'Контраст белого текста и логотипа, файл 300 dpi, фон сглажен окном 0,4 мм (tools/kontrast.py).\n\n' + '\n'.join(out) + '\n')
