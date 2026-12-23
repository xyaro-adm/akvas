# ПР200 из STEP -> компактный бинарный меш для сайта, без марок производителя.
# python3 conv.py pr200.step excl.json out.bin size curv
import sys, json, struct, time, gmsh
import numpy as np
inp, exf, out, size, curv = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5])
excl = set(json.load(open(exf)))
# логотип и название прибора вырезаны гравировкой в верхней стенке рамки экрана (грань 36, плоскость
# с нормалью (0, -0.707, 0.707) через точку (8, 60.35, 45.8)). Грани букв выкидываем, а дыры по их контуру
# закрываем гладкой заплаткой на 0,03 мм над стенкой
brand = set()
t0 = time.time()
gmsh.initialize(); gmsh.option.setNumber('General.Terminal', 0)
gmsh.option.setNumber('Geometry.OCCImportLabels', 1)
gmsh.model.occ.importShapes(inp); gmsh.model.occ.synchronize()
bbox = gmsh.model.getBoundingBox(-1, -1)

def mat(col, bb):
    x0, y0, z0, x1, y1, z1 = bb
    if col == '1a1a1a':
        return 'ink' if z0 >= 50.9 else 'body'
    if col == 'ffffff':
        if z0 >= 49.5 and (x1 - x0) > 5 and (y1 - y0) > 3: return 'key'
        if z1 >= 50.5: return 'key'       # стенки и фаски кнопок, внутренности букв O и A
        if z1 < 40: return None            # подписи клемм на ступенях: мелочь, под крышкой бокса не видна
        if (x1 - x0) > 20 or (y1 - y0) > 20: return 'body'  # белые стенки вставки с экраном
        return 'mark'
    if col == '94e268': return 'lcd'
    if col == 'a59e99': return 'led'
    if col in ('b11919', 'f7e099'): return None  # разъём под крышкой справа, не виден
    return None

keep = {}
for dim, tag in gmsh.model.getEntities(2):
    if tag in excl: continue
    r, g, b, a = gmsh.model.getColor(dim, tag)
    m = mat('%02x%02x%02x' % (r, g, b), gmsh.model.getBoundingBox(dim, tag))
    if m: keep[tag] = m
hide = [(2, t) for d, t in gmsh.model.getEntities(2) if t not in keep]
gmsh.model.setVisibility(gmsh.model.getEntities(3), 0)
gmsh.model.setVisibility(hide, 0)
gmsh.model.setVisibility([(2, t) for t in keep], 1)
gmsh.option.setNumber('Mesh.MeshOnlyVisible', 1)
gmsh.option.setNumber('Mesh.MeshSizeMax', size); gmsh.option.setNumber('Mesh.MeshSizeMin', float(sys.argv[6]) if len(sys.argv) > 6 else size / 30)
gmsh.option.setNumber('Mesh.MeshSizeFromCurvature', curv); gmsh.option.setNumber('Mesh.Algorithm', 6)
gmsh.option.setNumber('Mesh.MeshSizeExtendFromBoundary', 1)
gmsh.model.mesh.generate(2)
groups = {}
for tag, m in keep.items():
    types, _, nodeTags = gmsh.model.mesh.getElements(2, tag)
    nt, coords, _ = gmsh.model.mesh.getNodes(2, tag, includeBoundary=True)
    if not len(nt): continue
    idx = {int(n): i for i, n in enumerate(nt)}
    P = np.array(coords).reshape(-1, 3)
    T = []
    for ty, nodes in zip(types, nodeTags):
        if ty != 2: continue
        T.extend(idx[int(n)] for n in nodes)
    if not T: continue
    T = np.array(T).reshape(-1, 3)
    used = np.unique(T)
    remap = -np.ones(len(P), int); remap[used] = np.arange(len(used))
    G = groups.setdefault(m, {'P': [], 'T': [], 'n': 0})
    G['P'].append(P[used]); G['T'].append(remap[T] + G['n']); G['n'] += len(used)
gmsh.finalize()
B = np.array(bbox).reshape(2, 3)
head = {'bbox': [round(v, 3) for v in bbox], 'groups': []}
# съёмные клеммники 2×5,08: на сайте рисуются простыми брусками по габаритам из STEP
import os.path
pf = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'plugs.json')
if os.path.exists(pf): head['plugs'] = json.load(open(pf))
pos, ind = [], []
d = (-60.35 + 45.8) / 2 ** 0.5 + 0.03
zf = lambda y: y + d * 2 ** 0.5
P = np.array([[12.2, y, zf(y)] for y in (61.2, 64.3)] + [[62.5, y, zf(y)] for y in (61.2, 64.3)])
G = groups['body']; G['P'].append(P); G['T'].append(np.array([[0, 2, 1], [1, 2, 3]]) + G['n']); G['n'] += 4
for name in ['body', 'key', 'ink', 'mark', 'lcd', 'led']:
    if name not in groups: continue
    G = groups[name]
    P = np.vstack(G['P']); T = np.vstack(G['T'])
    q = np.round((P - B[0]) / (B[1] - B[0]) * 65535).clip(0, 65535).astype('<u2')
    assert G['n'] < 65536
    pos.append(q.ravel()); ind.append(T.astype('<u2').ravel())
    head['groups'].append([name, int(G['n']), int(T.size)])
    print(name, 'verts', G['n'], 'tris', len(T))
h = json.dumps(head, separators=(',', ':')).encode()
h += b' ' * (-(len(h) + 4) % 4)
with open(out, 'wb') as f:
    f.write(struct.pack('<I', len(h))); f.write(h)
    for p in pos: f.write(p.tobytes())
    for i in ind: f.write(i.tobytes())
import os
print('tris', sum(g[2] for g in head['groups']) // 3, 'bytes', os.path.getsize(out), 'sec', round(time.time() - t0))
