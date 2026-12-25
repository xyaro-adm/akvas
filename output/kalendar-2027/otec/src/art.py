"""Векторные картинки шапок, которые берём из круга «Вектор C» (output/kalendar-2027/vektor-c/).

  python3 art.py      → assets/gravura.svg

«Гравюра»: линогравюра Recraft (vektor-c/src/gen/g1-linocut.svg), перекрашенная в две краски:
бумага #F3EFE6 и фирменный синий #102A83. Подписей в картинке нет, вся типографика в page.html.
«Преломление» отдельного файла не требует: вода и преломлённая строка рисуются в lib.js.
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
VC = os.path.normpath(os.path.join(HERE, '..', '..', 'vektor-c', 'src'))
sys.path.insert(0, VC)
os.chdir(VC)
from lib import gen_svg_inner, recolor  # noqa: E402

PAPER, NAVY = '#F3EFE6', '#102A83'


def gravura():
    inner, (vx, vy, vw, vh) = gen_svg_inner('gen/g1-linocut.svg')
    inner = recolor(inner, [PAPER, NAVY])
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx:g} {vy:g} {vw:g} {vh:g}" '
           f'width="{vw:g}" height="{vh:g}">{inner}</svg>')
    out = os.path.join(HERE, 'assets', 'gravura.svg')
    open(out, 'w', encoding='utf-8').write(svg)
    print(out, f'{vw:g}×{vh:g}')


if __name__ == '__main__':
    gravura()
