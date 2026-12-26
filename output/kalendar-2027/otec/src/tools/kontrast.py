# Замер контраста текста и логотипа шапки (README «Контраст текста шапки», «Раскладка v2»).
#   python3 -I kontrast.py s-tekstom.png bez-teksta.png ramki.json [karta.png]
# Входы — шапка 1:1 в 300 dpi с текстом и без (render.js kontrast делает оба снимка и ramki.json сам).
# Глиф — пиксели, где снимок с текстом отличается от снимка без текста и совпадает с цветом надписи
# (у белого текста и логотипа: все каналы ≥ 235). Фон — снимок без текста. Контраст по WCAG: (L1 + 0,05) / (L2 + 0,05).
# Три замера критика (25.12, раскладка v2), в каждом — худшая точка (для белой надписи — самый светлый фон):
#   попиксельно — фон без сглаживания под каждым пикселем глифа;
#   σ 0,1 мм — фон, сглаженный гауссом σ 0,1 мм, под глифом;
#   кольцо 0,15–0,6 мм — фон σ 0,1 мм в полосе снаружи контура глифа от 0,15 до 0,6 мм: там глаз отделяет букву от фона.
# Для сравнения с прежними таблицами печатается и старый замер: фон, сглаженный окном 0,4 мм, под глифом.
# karta.png — глифы, раскрашенные по контрасту σ 0,1 мм: красный < 3, жёлтый 3–4,5, зелёный ≥ 4,5.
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
    disk = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    r_in, r_out = disk(max(1, int(round(0.15 * PX)))), disk(max(1, int(round(0.6 * PX))))
    Lraw = lum(B.astype(np.float64))
    Lsig = lum(cv2.GaussianBlur(B.astype(np.float64), (0, 0), 0.1 * PX))
    Lbox = lum(cv2.blur(B, (k, k)).astype(np.float64))
    diff = np.abs(A - B.astype(np.int16)).max(axis=2)
    vis = (B * 0.35).astype(np.uint8) if karta else None
    rows = []
    for bx in json.load(open(boxes)):
        name = bx['name']
        col = np.array([255.0, 255, 255]) if name == 'logo' else rgb_of(bx.get('color'))
        x0, y0 = max(0, int((bx['x0'] - 1) * PX)), max(0, int((bx['y0'] - 1) * PX))
        x1, y1 = min(A.shape[1], int((bx['x1'] + 1) * PX)), min(A.shape[0], int((bx['y1'] + 1) * PX))
        a = A[y0:y1, x0:x1].astype(np.float64)
        d = diff[y0:y1, x0:x1]
        if col.min() > 230:
            g = (a.min(axis=2) >= 235) & (d > 30)
        else:
            g = (np.abs(a - col).max(axis=2) < 28) & (d > 30)
        if g.sum() < 20:
            rows.append(dict(name=name)); continue
        Lt = float(lum(col[None])[0])
        light = Lt > 0.5
        cr = lambda l: (max(Lt, l) + 0.05) / (min(Lt, l) + 0.05)
        worst = lambda arr: (arr.max() if light else arr.min()) if arr.size else None
        g8 = g.astype(np.uint8)
        # кольцо: снаружи контура глифа, не задевая сглаженный край (0,15 мм) и пиксели самой надписи
        ring = cv2.dilate(g8, r_out).astype(bool) & ~cv2.dilate(g8, r_in).astype(bool) & (d <= 30)
        sub = lambda L: L[y0:y1, x0:x1]
        lraw = sub(Lraw)[g]
        rows.append(dict(name=name, n=int(g.sum()),
            raw=cr(worst(lraw)), raw_lt3=float((((Lt + 0.05) / (lraw + 0.05)) < 3).mean() * 100) if light else None,
            sig=cr(worst(sub(Lsig)[g])), ring=cr(worst(sub(Lsig)[ring])) if ring.any() else None,
            box=cr(worst(sub(Lbox)[g]))))
        if karta:
            c = np.vectorize(cr)(sub(Lsig))
            v = vis[y0:y1, x0:x1]
            v[g & (c < 3)] = (255, 40, 40)
            v[g & (c >= 3) & (c < 4.5)] = (255, 210, 0)
            v[g & (c >= 4.5)] = (40, 220, 90)
    if karta:
        Image.fromarray(vis).save(karta, dpi=(300, 300))
    return rows

if __name__ == '__main__':
    import os
    rows = measure(*sys.argv[1:4], karta=sys.argv[4] if len(sys.argv) > 4 else None)
    out = ['| Элемент | Попиксельно, худшая точка | Пикселей глифа < 3:1 | σ 0,1 мм, худшая | Кольцо 0,15–0,6 мм, худшая | Прежний замер (окно 0,4 мм) | Пикселей глифа |',
           '|---|---|---|---|---|---|---|']
    f2 = lambda v: '—' if v is None else '%.2f' % v
    for r in rows:
        nm = {'tag': 'Техника под контролем', 'logo': 'логотип'}.get(r['name'], r['name'])
        lt = '—' if r.get('raw_lt3') is None else '%.2f %%' % r['raw_lt3']
        out.append('| %s | %s | %s | %s | %s | %s | %s |' % (nm, f2(r.get('raw')), lt, f2(r.get('sig')), f2(r.get('ring')), f2(r.get('box')), r.get('n', '—')))
    print('\n'.join(out))
    # таблица ещё и в kontrast.md рядом со снимками
    open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'kontrast.md'), 'w').write(
        'Контраст белого текста и логотипа, файл 300 dpi (tools/kontrast.py): попиксельно, фон σ 0,1 мм, кольцо 0,15–0,6 мм '
        'снаружи глифа по фону σ 0,1 мм; для сравнения — прежний замер с окном 0,4 мм.\n\n' + '\n'.join(out) + '\n')
