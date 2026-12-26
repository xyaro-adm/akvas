"""Подбор камеры под заданную рамку щита на визитке (мм от реза): левый край, правый край, верх крышки.
   python3 solve.py ИМЯ x0 x1 y0 [ключ=значение ...]  → кадр в shots.json, рендер r/ИМЯ.png (pr 1)"""
import json, math, subprocess, sys
name, X0, X1, Y0 = sys.argv[1], *map(float, sys.argv[2:5])
extra = dict(a.split('=') for a in sys.argv[5:])
S = json.load(open('shots.json'))
q = {"v": "pro-cl", "flat": "1", "o": "0.9", "ry": "0.06", "rx": "0.07", "d": "80", "cx": "-14", "cy": "9", "fov": "24", "sh": "0", "dp": "50,0.45,0.25,0.3"}
q.update(S.get(name, {}).get('q', {}))
q.update(extra)
def run():
    q['lx'], q['ly'] = q['cx'], q['cy']
    S[name] = {"vp": [1248, 728], "pr": 1, "q": q}
    json.dump(S, open('shots.json', 'w'), indent=1)
    subprocess.run(['node', 'render.cjs', 'shots.json', name], check=True, capture_output=True, env={**__import__('os').environ, 'NODE_PATH': '/opt/node-tools/node_modules'})
    a = json.load(open(f'r/{name}.json'))
    return [v / 13 - 3 for v in a['frame']]
for it in range(10):
    f = run()
    w, wt = f[2] - f[0], X1 - X0
    print(it, [round(v, 2) for v in f], {k: q[k] for k in ('d', 'cx', 'cy')})
    if abs(f[0] - X0) < 0.15 and abs(f[2] - X1) < 0.15 and abs(f[1] - Y0) < 0.15:
        break
    d = float(q['d']) * w / wt
    k = 2 * float(q['d']) * math.tan(math.radians(float(q['fov']) / 2)) / 56          # см на мм кадра при текущем d (tan 12°)
    cx = float(q['cx']) + ((f[0] + f[2]) / 2 * wt / w - (X0 + X1) / 2) * k * 0  # центр корректируем ниже
    # сдвиг: после масштабирования центр кадра остаётся, края сжимаются к центру кадра (45, 25)
    cxm = 45 + ((f[0] + f[2]) / 2 - 45) * w / wt      # где окажется центр щита после смены d
    cym = 25 + (f[1] - 25) * w / wt
    k2 = 2 * d * math.tan(math.radians(float(q['fov']) / 2)) / 56
    d = float(q['d']) + (d - float(q['d'])) * 0.7
    q['d'] = f'{d:.3f}'
    q['cx'] = f'{float(q["cx"]) + (cxm - (X0 + X1) / 2) * k2:.3f}'
    q['cy'] = f'{float(q["cy"]) - (cym - Y0) * k2:.3f}'
print('frame', [round(v, 2) for v in run()])
