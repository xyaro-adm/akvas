"""Быстрый просмотр концепции: PDF во временную папку, цветопроба 20 px/мм, рез отмечен тонкой рамкой."""
import sys, os
import numpy as np
from PIL import Image, ImageDraw
import lib, concepts
SCR = '/tmp/claude-0/s/979590799962/scratchpad'
cid = sys.argv[1]
c = concepts.CONCEPTS[cid]()
pdf = os.path.join(SCR, f'{cid}.pdf')
lib.write_pdf(pdf, [c['face'], c['back']], cid)
dpi = 508
pages = lib.gs_cmyk(pdf, dpi)
ims = []
for p in pages:
    im = lib.proof_rgb(p).convert('RGB')
    d = ImageDraw.Draw(im)
    s = dpi / 25.4
    d.rectangle([3 * s, 3 * s, 93 * s, 53 * s], outline=(255, 0, 255), width=1)
    d.rectangle([8 * s, 8 * s, 88 * s, 48 * s], outline=(0, 200, 255), width=1)
    ims.append(im)
w, h = ims[0].size
sheet = Image.new('RGB', (w, h * 2 + 20), (200, 200, 200))
sheet.paste(ims[0], (0, 0)); sheet.paste(ims[1], (0, h + 20))
sheet.save(os.path.join(SCR, f'{cid}.png'))
print('ok')
