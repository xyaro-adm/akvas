# Камера кадра по кладке: швы блоков (модуль 400 × 200 мм) → фокус, поворот и положение камеры.
# Точки — концы вертикальных швов на линиях горизонтальных швов, сняты с кадра (стена чистая на «стало»,
# геометрия у «было» та же). Система стены: X вправо, Y вверх, мм; X = 0 — вертикальный шов у u≈1006 (ряд под
# горизонтом), Y = 0 — горизонтальный шов на линии горизонта (v≈372). Z — от стены к камере.
import numpy as np, cv2, json, os
from common import SRC

# (u, v) пикселя 1600×900  ↔  (X, Y) мм на стене
C = [((1009.8, 199.5), (0, 200)), ((1393.9, 181.1), (400, 200)),
     ((557.9, 221.2), (-600, 200)), ((564.1, 372), (-600, 0)), ((1199.7, 190.9), (200, 200)), ((1192.2, 372), (200, 0)),
     ((1596.5, 171.5), (600, 200)), ((1580.4, 372), (600, 0)),
     ((204.1, 372), (-1200, 0)), ((213.9, 501.7), (-1200, -200)), ((433.4, 372), (-800, 0)), ((440.9, 512.1), (-800, -200)),
     ((1008.3, 372), (0, 0)), ((1006.7, 538), (0, -200)), ((1388.4, 372), (400, 0)), ((1376.2, 555.3), (400, -200)),
     ((1183.8, 545.9), (200, -200)), ((1175, 714.2), (200, -400)), ((1583.3, 564.2), (600, -200)), ((1568.5, 749.9), (600, -400))]

img = np.array([c[0] for c in C], np.float64)
obj = np.array([(c[1][0], -c[1][1], 0) for c in C], np.float64)  # OpenCV: Y вниз, Z в стену
K0 = np.array([[1250, 0, 800], [0, 1250, 450], [0, 0, 1]], float)
flags = (cv2.CALIB_USE_INTRINSIC_GUESS | cv2.CALIB_FIX_PRINCIPAL_POINT | cv2.CALIB_FIX_ASPECT_RATIO |
         cv2.CALIB_ZERO_TANGENT_DIST | cv2.CALIB_FIX_K1 | cv2.CALIB_FIX_K2 | cv2.CALIB_FIX_K3)
rms, K, dist, rvs, tvs = cv2.calibrateCamera([obj.astype(np.float32)], [img.astype(np.float32)], (1600, 900), K0.copy(), np.zeros(5), flags=flags)
R, _ = cv2.Rodrigues(rvs[0]); t = tvs[0].ravel(); f = K[0, 0]
F = np.diag([1., -1., -1.])          # OpenCV ↔ three.js (Y вверх, Z из стены; камера смотрит в −Z)
C3 = F @ (-R.T @ t)                  # положение камеры, мм
Rc = F @ R @ F                       # мир → камера (three.js)
fwd = -Rc.T[:, 2]
Hw = K @ np.c_[R[:, 0], -R[:, 1], t]  # стена (X, Y вверх, мм) → пиксели
Hw /= Hw[2, 2]
out = dict(f=f, cx=800.0, cy=450.0, W=1600, H=900, rms=rms, R=R.tolist(), t=t.tolist(), Rc=Rc.tolist(), C3=C3.tolist(),
           vfov=2 * np.degrees(np.arctan(450 / f)), Hw=Hw.tolist(),
           yaw=float(np.degrees(np.arctan2(fwd[0], -fwd[2]))), pitch=float(np.degrees(np.arcsin(fwd[1]))))
json.dump(out, open(os.path.join(SRC, 'camera.json'), 'w'), indent=1)
pr, _ = cv2.projectPoints(obj, rvs[0], tvs[0], K, dist)
err = np.sqrt(((pr.reshape(-1, 2) - img) ** 2).sum(1))
print(f'f = {f:.1f} px (вертикальный угол {out["vfov"]:.2f}°, по горизонтали {2*np.degrees(np.arctan(800/f)):.1f}°, ЭФР ≈ {36*f/1600*1.0:.0f} мм по ширине кадра 36 мм)')
print(f'камера: X {C3[0]:.0f}, Y {C3[1]:.0f}, до стены {C3[2]:.0f} мм; поворот {out["yaw"]:.1f}°, наклон {out["pitch"]:.1f}°')
print(f'ошибка по точкам: средняя {err.mean():.1f} px, макс {err.max():.1f} px')
