"""Доля блока за резом: тот же кадр, но окно втрое больше по каждой стороне (fov расширен, масштаб и центр те же).
   python3 area.py ИМЯ → печатает долю площади силуэта (альфа > 0,5) внутри реза и за ним."""
import json, math, subprocess, sys, os
import numpy as np
from PIL import Image
name = sys.argv[1]
S = json.load(open('shots.json'))
s = json.loads(json.dumps(S[name]))
k = 3
fov = float(s['q']['fov'])
s['q']['fov'] = str(2 * math.degrees(math.atan(math.tan(math.radians(fov / 2)) * k)))
s['vp'] = [s['vp'][0] * k // 2, s['vp'][1] * k // 2]   # пол-разрешения: на долю площади хватает
s['pr'] = 1
json.dump({name + '-wide': s}, open('/tmp/claude-0/s/979590799962/scratchpad/wide.json', 'w'))
subprocess.run(['node', 'render.cjs', '/tmp/claude-0/s/979590799962/scratchpad/wide.json', name + '-wide'], check=True,
               capture_output=True, env={**os.environ, 'NODE_PATH': '/opt/node-tools/node_modules'})
a = np.asarray(Image.open(f'r/{name}-wide.png'))[:, :, 3] > 127
h, w = a.shape
# окно исходного кадра — средняя треть; рез внутри него
ppm = w / (96 * k)
cx0 = w / 2 - 48 * ppm; cy0 = h / 2 - 28 * ppm
x0, x1 = int(round(cx0 + 3 * ppm)), int(round(cx0 + 93 * ppm))
y0, y1 = int(round(cy0 + 3 * ppm)), int(round(cy0 + 53 * ppm))
tot = a.sum(); ins = a[y0:y1, x0:x1].sum()
ys, xs = np.nonzero(a)
bb = [(xs.min() - cx0) / ppm - 3, (ys.min() - cy0) / ppm - 3, (xs.max() - cx0) / ppm - 3, (ys.max() - cy0) / ppm - 3]
edges = {}
for yy in (9, 10, 12, 15, 20, 25, 35, 50):
    r = a[int(round(cy0 + (yy + 3) * ppm))]
    xs = np.nonzero(r)[0]
    edges[yy] = round((xs.max() - cx0) / ppm - 3, 1) if len(xs) else None
print(json.dumps({'right_edge_by_y': edges}))
res = {'inside': round(ins / tot, 3), 'outside': round(1 - ins / tot, 3), 'silhouette_mm': [round(v, 1) for v in bb], 'right_edge_by_y': edges}
json.dump(res, open(f'r/{name}.area.json', 'w'))
print(json.dumps({'inside': round(ins / tot, 3), 'outside': round(1 - ins / tot, 3), 'silhouette_mm': [round(v, 1) for v in bb]}))
os.remove(f'r/{name}-wide.png'); os.remove(f'r/{name}-wide.json')
