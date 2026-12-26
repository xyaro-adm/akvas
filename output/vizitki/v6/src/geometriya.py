"""Замер горизонтальности/вертикальности полосы К3 на цветопробе 1 : 1 (10 px/мм): край ищется по максимуму
градиента яркости в окне, с субпиксельной параболой; по точкам — прямая МНК и размах."""
import json, sys
import numpy as np
from PIL import Image
RGB = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
IMS = {'L': RGB.mean(axis=2), 'B': RGB[..., 2]}   # B: синий канал — зелёный экран против серой рамки
k = 10.0

def edge_profile(win0, win1, along0, along1, axis, half=4, ch='L'):
    im = IMS[ch]
    # 1) где в окне общий край: средний по всей длине градиент; 2) в каждом столбце/строке ищем край только в ±half px от него
    sl = slice(int(along0 * k), int(along1 * k))
    blk = im[int(win0 * k):int(win1 * k), sl] if axis == 'y' else im[sl, int(win0 * k):int(win1 * k)].T
    g0 = np.abs(np.diff(blk, axis=0)).mean(axis=1)
    p = int(g0.argmax())
    win0, win1 = win0 + (p - half) / k, win0 + (p + half + 1) / k
    pts = []
    for a in range(int(along0 * k), int(along1 * k)):
        if axis == 'y':          # горизонтальный край: для столбца a ищем y
            col = im[int(win0 * k):int(win1 * k), a]
        else:                    # вертикальный край: для строки a ищем x
            col = im[a, int(win0 * k):int(win1 * k)]
        g = np.abs(np.diff(col))
        i = int(g.argmax())
        if 0 < i < len(g) - 1:
            y0, y1, y2 = g[i - 1], g[i], g[i + 1]
            d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2) if (y0 - 2 * y1 + y2) != 0 else 0
        else:
            d = 0
        pts.append((a, win0 * k + i + 0.5 + d, float(g[i])))
    P = np.array(pts)
    strong = P[:, 2] >= np.percentile(P[:, 2], 30)
    P = P[strong]
    A = np.vstack([P[:, 0], np.ones(len(P))]).T
    m, c = np.linalg.lstsq(A, P[:, 1], rcond=None)[0]
    res = P[:, 1] - (m * P[:, 0] + c)
    L = 940 if axis == 'y' else 245
    return {'точек': int(len(P)), ('наклон_px_на_ширину_полосы_940px' if axis == 'y' else 'наклон_px_на_высоту_полосы_245px'): round(float(m * L), 3),
            'наклон_px_на_длину_замера': round(float(m * (along1 - along0) * k), 3),
            'размах_точек_px': round(float(np.percentile(res, 98) - np.percentile(res, 2)), 3),
            'положение_мм': round(float(c / k + m * (along0 + along1) / 2), 3)}

out = {
    'верх экрана (горизонталь), x 16–33 мм': edge_profile(33.2, 34.4, 16, 33, 'y', ch='B'),
    'низ экрана (горизонталь), x 16–33 мм': edge_profile(37.6, 39.1, 16, 33, 'y', ch='B'),
    'верх плиты ряда (горизонталь), x 14–76 мм': edge_profile(30.3, 31.7, 14, 76, 'y'),
    'низ плиты ряда (горизонталь), x 14–76 мм': edge_profile(45.8, 47.2, 14, 76, 'y'),
    'левый край экрана (вертикаль), y 34,5–38 мм': edge_profile(14.5, 15.5, 34.5, 38, 'x', ch='B'),
    'правый край экрана (вертикаль), y 34,5–38 мм': edge_profile(32.8, 34.3, 34.5, 38, 'x', ch='B'),
    'левый край модуля GSM (вертикаль), y 32–45 мм': edge_profile(49.8, 51.3, 32, 45, 'x'),
    'левый край плиты (вертикаль), y 32–45,5 мм': edge_profile(11.3, 12.7, 32, 45.5, 'x'),
    'правый край плиты (вертикаль), y 32–45,5 мм': edge_profile(77.3, 78.7, 32, 45.5, 'x'),
}
print(json.dumps(out, ensure_ascii=False, indent=1))
