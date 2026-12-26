"""Лист v5/koncepcii.png (v5.2): К1 «Макро» — лицо и оборот 1 : 1 (10 px на мм) рядом с левым стендом
и новой обложкой буклета (a-krupno/oblozhka-krupno-ka.png). К2 и К3 сняты 26.12. Запуск после build.py."""
import os

from PIL import Image, ImageDraw, ImageFont


HERE = os.path.dirname(os.path.abspath(__file__))
V5 = os.path.dirname(HERE)
OUT = os.path.join(V5, '..', '..')
REPO = os.path.abspath(os.path.join(V5, '..', '..', '..'))
FD = '/usr/share/fonts/opentype/inter/'
f = lambda w, s: ImageFont.truetype(FD + {'b': 'Inter-Bold.otf', 's': 'Inter-SemiBold.otf', 'r': 'Inter-Regular.otf',
                                           'm': 'Inter-Medium.otf'}[w], s)
INK, MUTED, BG = (16, 24, 40), (92, 102, 118), (240, 242, 246)
COL, GAP, M = 900, 70, 80


def wrap(d, text, font, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=font) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    return lines


def shadowed(sheet, im, xy):
    sh = Image.new('RGBA', (im.size[0] + 40, im.size[1] + 40), (0, 0, 0, 0))
    from PIL import ImageFilter
    ImageDraw.Draw(sh).rectangle([20, 26, im.size[0] + 20, im.size[1] + 26], fill=(20, 30, 60, 60))
    sh = sh.filter(ImageFilter.GaussianBlur(10))
    sheet.alpha_composite(sh, (xy[0] - 20, xy[1] - 20))
    sheet.alpha_composite(im.convert('RGBA'), xy)


def main():
    face = Image.open(os.path.join(V5, 'makro', 'lico-1x.png'))
    back = Image.open(os.path.join(V5, 'makro', 'oborot-1x.png'))
    stand_full = Image.open(os.path.join(REPO, 'output', 'bannery-vystavka', 'v4', 'd2-kontroller.png')).convert('RGB')
    # волна левого стенда в том же масштабе по ширине: ширина стенда = ширине визитки
    def stand_wave(width):
        k = width / stand_full.size[0]
        band = stand_full.crop((0, 2800, stand_full.size[0], 3130))
        return band.resize((width, round(band.size[1] * k)), Image.LANCZOS)
    sw = stand_wave(face.size[0])
    # отдельный лист сверки волны 2 : 1
    b2 = Image.open(os.path.join(V5, 'makro', 'oborot-2x.png')).convert('RGB')
    sw2 = stand_wave(b2.size[0])
    vs = Image.new('RGB', (b2.size[0] + 80, b2.size[1] + sw2.size[1] + 200), BG)
    dv = ImageDraw.Draw(vs)
    dv.text((40, 24), 'Оборот 2 : 1 и волна левого стенда D2 (ширина стенда приведена к ширине визитки)', font=f('m', 26), fill=INK)
    vs.paste(b2, (40, 70))
    dv.text((40, 70 + b2.size[1] + 16), 'стенд D2, кусок с волной; в масштабе визитки период 23–29 мм (в среднем 26), размах ±1,8 мм; на визитке 29,5 мм и ±1,6 мм', font=f('r', 24), fill=MUTED)
    vs.paste(sw2, (40, 70 + b2.size[1] + 56))
    vs.save(os.path.join(V5, 'makro', 'volna-sverka.png'), optimize=True)
    hh = face.size[1] * 2 + 60 + 50 + sw.size[1]
    st = stand_full.crop((0, 2900, 2550, 4520))
    st = st.resize((round(st.size[0] * hh / st.size[1]), hh), Image.LANCZOS)
    bk = Image.open(os.path.join(REPO, 'output', 'buklet', 'a-krupno', 'oblozhka-krupno-ka.png')).convert('RGB')
    bk = bk.resize((round(bk.size[0] * hh / bk.size[1]), hh), Image.LANCZOS)
    Wd = M * 2 + face.size[0] + GAP * 2 + st.size[0] + bk.size[0]
    Hd = 330 + hh + 120
    sheet = Image.new('RGBA', (Wd, Hd), BG + (255,))
    d = ImageDraw.Draw(sheet)
    d.text((M, 60), 'Визитка Аквасервиса · v5.2 · К1 «Макро»', font=f('b', 56), fill=INK)
    d.text((M, 136), 'Визитка в натуральную величину: 10 px на мм, 90 × 50 мм, цветопроба печатного PDF (ISO Coated v2 300 %). '
                     'Синяя сторона матовая, белая без ламинации, под ручку.', font=f('r', 26), fill=MUTED)
    d.text((M, 176), 'Рядом то, с чем визитка должна быть одной семьёй: левый стенд и новая обложка буклета (масштаб другой, '
                     'сравниваем язык: открытый щит, белый корпус, оранжевые выноски, синий фон).', font=f('r', 26), fill=MUTED)
    y0 = 260
    d.text((M, y0), 'Визитка', font=f('b', 36), fill=INK)
    xs = M + face.size[0] + GAP
    d.text((xs, y0), 'Левый стенд (кусок со щитом)', font=f('b', 36), fill=INK)
    xb = xs + st.size[0] + GAP
    d.text((xb, y0), 'Буклет, обложка', font=f('b', 36), fill=INK)
    yi = y0 + 70
    shadowed(sheet, face, (M, yi))
    d.text((M, yi + face.size[1] + 12), 'лицо', font=f('m', 22), fill=MUTED)
    shadowed(sheet, back, (M, yi + face.size[1] + 60))
    yb = yi + face.size[1] * 2 + 60
    d.text((M, yb + 12), 'оборот; ниже волна левого стенда в том же масштабе по ширине', font=f('m', 22), fill=MUTED)
    sheet.paste(sw, (M, yb + 50))
    shadowed(sheet, st, (xs, yi))
    shadowed(sheet, bk, (xb, yi))
    sheet.convert('RGB').save(os.path.join(V5, 'koncepcii.png'), optimize=True)
    print('koncepcii.png', sheet.size)


if __name__ == '__main__':
    main()
