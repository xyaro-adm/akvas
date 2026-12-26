"""koncepcii.png: три концепции, лицо и оборот 1 : 1 по резу (10 px/мм), рядом левый стенд и обложка буклета в том же масштабе 10 px/мм."""
import json, os
from PIL import Image, ImageDraw, ImageFont
V6 = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
O = '/home/user/akvas/output'
F = '/home/user/akvas/site/src/assets/fonts'
def font(sz, bold=False):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        return ImageFont.truetype(p, sz)
Z = json.load(open(os.path.join(V6, 'zamery.json')))
rows = [('k1', 'k1-oblozhka'), ('k2', 'k2-stend'), ('k3', 'k3-zagolovok')]
# обложка буклета 100 × 210 мм → 10 px/мм: 1000 × 2100 (источник 798 × 1679, ×1,25)
cov = Image.open(O + '/buklet/a-krupno/oblozhka-krupno-ka.png').convert('RGB')
cov = cov.resize((1000, round(1000 * cov.height / cov.width)), Image.LANCZOS)
# левый стенд: кусок со щитом из para-d2 (полотно 850 мм ≈ 330 px в источнике) → 10 px/мм нельзя (это 8500 px);
# показываем кусок «щит + выноски» в том же масштабе, что и обложка, по высоте строки
st = Image.open(O + '/bannery-vystavka/v4/d2-kontroller.png').convert('RGB')   # левый стенд плоско, 850 мм = 2550 px (3 px/мм)
crop = st.crop((0, 3300, 2550, 4660))
crop = crop.resize((round(crop.width * 1560 / crop.height), 1560), Image.LANCZOS)
pad, gap = 60, 40
cw = 900
W = pad + (cw * 2 + gap) + gap * 2 + crop.width + gap + cov.width + pad
H = 230 + 3 * (500 + 120) + 80
sh = Image.new('RGB', (W, max(H, 200 + cov.height + 200)), (238, 239, 242))
d = ImageDraw.Draw(sh)
d.text((pad, 50), 'Визитки Аквасервиса · v6 · три концепции', font=font(56, True), fill=(20, 24, 40))
d.text((pad, 125), 'Визитки 1 : 1 по резу (10 px на мм, 90 × 50 мм), цветопроба печатного PDF (ISO Coated v2 300 %). Обложка буклета тоже 10 px на мм (100 × 210 мм). Стенд — кусок со щитом из d2-kontroller.png (3 px/мм), уменьшен до высоты трёх строк: в 10 px/мм стенд 850 мм не помещается.', font=font(24), fill=(70, 74, 90))
y = 230
for k, slug in rows:
    z = Z[k]
    import textwrap
    for j, ln in enumerate(textwrap.wrap(f"{z['название']}: {z['идея']}", 118)):
        d.text((pad, y - 30 + j * 32), ln, font=font(24, True if j == 0 else False), fill=(20, 24, 40))
    y += 50
    for i, n in enumerate(['lico', 'oborot']):
        im = Image.open(os.path.join(V6, slug, f'{n}-1x.png'))
        x = pad + i * (cw + gap)
        sh.paste(im, (x, y))
        d.rectangle([x - 1, y - 1, x + cw, y + 500], outline=(200, 202, 210))
        d.text((x, y + 508), 'лицо' if i == 0 else 'оборот', font=font(22), fill=(90, 94, 110))
    y += 570
x2 = pad + cw * 2 + gap * 3
d.text((x2, 200), 'Левый стенд, кусок со щитом (d2-kontroller.png)', font=font(26, True), fill=(20, 24, 40))
sh.paste(crop, (x2, 250))
x3 = x2 + crop.width + gap
d.text((x3, 200), 'Обложка буклета, 10 px/мм', font=font(26, True), fill=(20, 24, 40))
sh.paste(cov, (x3, 250))
sh.save(os.path.join(V6, 'koncepcii.png'))
print(sh.size)
