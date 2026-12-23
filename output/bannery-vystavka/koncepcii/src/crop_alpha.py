# Обрезка рендеров по альфе (с полем 1 %), кроме крупного плана
import sys
from PIL import Image
for f in sys.argv[1:]:
    im = Image.open(f)
    bb = im.split()[3].point(lambda a: 255 if a > 6 else 0).getbbox()
    pad = int(max(im.size) * 0.01)
    bb = (max(bb[0]-pad,0), max(bb[1]-pad,0), min(bb[2]+pad, im.width), min(bb[3]+pad, im.height))
    im.crop(bb).save(f, optimize=True)
    print(f, im.crop(bb).size)
