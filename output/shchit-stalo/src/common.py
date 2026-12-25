# Общие пути и загрузка кадров для сборки «стало» (см. README.md рядом).
import json, os
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
PHOTO = os.path.join(ROOT, 'site/src/assets/img/photo')
OUT = os.path.join(ROOT, 'output/shchit-stalo')
WORK = os.path.join(OUT, 'work')          # промежуточные PNG (пересобираются)
SRC = os.path.join(OUT, 'src')
os.makedirs(WORK, exist_ok=True)

def load(path, mode='RGB'):
    return np.asarray(Image.open(path).convert(mode)).astype(np.float32)

def save(path, arr):
    a = np.clip(np.round(arr), 0, 255).astype(np.uint8)
    Image.fromarray(a).save(path)

def bylo():
    return load(os.path.join(PHOTO, 'shchit-bylo-1600.webp'))

def stalo_old():
    # прежний «стало» (сгенерированный кадр с серым ящиком), лежит в _old/
    return load(os.path.join(OUT, '_old/shchit-stalo-1600.webp'))

def cam():
    return json.load(open(os.path.join(SRC, 'camera.json')))
