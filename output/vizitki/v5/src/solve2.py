"""Подбор камеры К1 по деталям, а не по габариту щита (v5.1):
   python3 solve2.py ИМЯ hinge_x gsm_right low_top [ключ=значение ...]
hinge_x — левый край щита (петли), gsm_right — правый край окна модуля связи, low_top — верх окна нижнего ряда
(мм от реза). Масштаб — по расстоянию петли → GSM, сдвиг — по петлям и нижнему ряду. Рендер pr 1, кадр в shots.json."""
import json, math, os, subprocess, sys
name, X0, XG, YL = sys.argv[1], *map(float, sys.argv[2:5])
extra = dict(a.split('=', 1) for a in sys.argv[5:])
S = json.load(open('shots.json'))
q = dict(S.get(name, S['k1'])['q'])
q.update(extra)
K = 1248 / 96
def run():
    q['lx'], q['ly'] = q['cx'], q['cy']
    S[name] = {"vp": [1248, 728], "pr": 1, "q": q}
    json.dump(S, open('shots.json', 'w'), indent=1, ensure_ascii=False)
    subprocess.run(['node', 'render.cjs', 'shots.json', name], check=True, capture_output=True, env={**os.environ, 'NODE_PATH': '/opt/node-tools/node_modules'})
    a = json.load(open(f'r/{name}.json'))
    mm = lambda v: v / K - 3
    x0 = mm(a['frame'][0]); xg = mm(a['win']['gsm1'][2]); yl = min(mm(a['win'][k][1]) for k in ('ph4', 'rx5', 'psu6', 'cl7'))
    return x0, xg, yl
for it in range(12):
    x0, xg, yl = run()
    print(it, round(x0, 2), round(xg, 2), round(yl, 2), {k: q[k] for k in ('d', 'cx', 'cy')})
    if abs(x0 - X0) < 0.08 and abs(xg - XG) < 0.08 and abs(yl - YL) < 0.08:
        break
    s = (xg - x0) / (XG - X0)
    d0 = float(q['d']); d = d0 * (1 + (s - 1) * 0.8)
    k2 = 2 * d * math.tan(math.radians(float(q['fov']) / 2)) / 56
    # после смены d точки сжимаются к центру кадра (45, 25)
    x0m = 45 + (x0 - 45) * d0 / d; ylm = 25 + (yl - 25) * d0 / d
    q['d'] = f'{d:.3f}'
    q['cx'] = f'{float(q["cx"]) + (x0m - X0) * k2 * 0.9:.3f}'
    q['cy'] = f'{float(q["cy"]) - (ylm - YL) * k2 * 0.9:.3f}'
