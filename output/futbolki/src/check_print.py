# Проверка принтов под печать: линии и просветы не уже 0,5 мм в масштабе 1:1, число красок, размер.
# Запуск: python3 check_print.py [../print/*.svg]
import sys, glob, os, re, io
import numpy as np
import cv2
import cairosvg

PPM = 20          # пикселей на мм
MIN_MM = 0.5
MIN_AREA_MM2 = 0.6  # меньшие кусочки — это углы и острия букв, их не считаем


def check(path):
    s = open(path, encoding='utf-8').read()
    w = float(re.search(r'width="([\d.]+)mm"', s).group(1)); h = float(re.search(r'height="([\d.]+)mm"', s).group(1))
    inks = sorted(set(re.findall(r'id="ink-([0-9A-Fa-f]{6})"', s)))
    png = cairosvg.svg2png(bytestring=s.encode(), output_width=int(w * PPM))
    a = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_UNCHANGED)
    rgb = a[..., 2::-1].astype(int); al = a[..., 3]
    union = (al > 127).astype(np.uint8)
    d = int(MIN_MM * PPM) | 1
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (d, d))
    probs = []
    for ink in inks:
        c = np.array([int(ink[i:i + 2], 16) for i in (0, 2, 4)])
        m = ((np.abs(rgb - c).sum(-1) < 40) & (al > 127)).astype(np.uint8)
        thin = m & (1 - cv2.morphologyEx(m, cv2.MORPH_OPEN, k))
        n, lab, st, _ = cv2.connectedComponentsWithStats(thin)
        big = [st[i, 4] / PPM ** 2 for i in range(1, n) if st[i, 4] / PPM ** 2 > MIN_AREA_MM2]
        if big:
            probs.append('#%s: %d мест тоньше %.1f мм (макс. %.1f мм²)' % (ink, len(big), MIN_MM, max(big)))
    gaps = (cv2.morphologyEx(union, cv2.MORPH_CLOSE, k) & (1 - union))
    n, lab, st, _ = cv2.connectedComponentsWithStats(gaps)
    big = [st[i, 4] / PPM ** 2 for i in range(1, n) if st[i, 4] / PPM ** 2 > MIN_AREA_MM2]
    if big:
        probs.append('просветы уже %.1f мм: %d мест (макс. %.1f мм²)' % (MIN_MM, len(big), max(big)))
    if os.environ.get('DEBUG_DIR'):
        vis = cv2.cvtColor(union * 200, cv2.COLOR_GRAY2BGR)
        for ink in inks:
            c = np.array([int(ink[i:i + 2], 16) for i in (0, 2, 4)])
            m = ((np.abs(rgb - c).sum(-1) < 40) & (al > 127)).astype(np.uint8)
            thin = m & (1 - cv2.morphologyEx(m, cv2.MORPH_OPEN, k))
            n2, lab2, st2, _ = cv2.connectedComponentsWithStats(thin)
            for i in range(1, n2):
                if st2[i, 4] / PPM ** 2 > MIN_AREA_MM2:
                    x, y, ww, hh = st2[i, :4]; cv2.rectangle(vis, (x - 20, y - 20), (x + ww + 20, y + hh + 20), (0, 0, 255), 6)
        n2, lab2, st2, _ = cv2.connectedComponentsWithStats(gaps)
        for i in range(1, n2):
            if st2[i, 4] / PPM ** 2 > MIN_AREA_MM2:
                x, y, ww, hh = st2[i, :4]; cv2.rectangle(vis, (x - 20, y - 20), (x + ww + 20, y + hh + 20), (255, 0, 0), 6)
        cv2.imwrite(os.path.join(os.environ['DEBUG_DIR'], os.path.basename(path) + '.png'), cv2.resize(vis, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA))
    size_ok = w <= 300.01 and h <= 400.01
    print('%-44s %5.0f×%-5.0f мм  красок: %d  %s%s' % (os.path.basename(path), w, h, len(inks), 'OK' if not probs else '; '.join(probs),
                                                    '' if size_ok else '  БОЛЬШЕ A3'))
    return not probs and size_ok and len(inks) <= 3


if __name__ == '__main__':
    files = sys.argv[1:] or sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'print', '*.svg')))
    ok = all([check(f) for f in files])
    sys.exit(0 if ok else 1)
