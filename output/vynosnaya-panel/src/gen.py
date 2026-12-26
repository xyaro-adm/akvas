# -*- coding: utf-8 -*-
"""Генератор SVG: два экрана программы Аквасервиса для выносной панели 7" и панель анфас.

Экран рисуется в сетке 800 x 480 (разрешение панели). Физически пиксель матрицы
шире, чем выше: рабочая зона 154,1 x 85,9 мм, поэтому плоский экран выводится
с пропорцией 1,794 : 1, как его видно на самой панели.

Запуск: python3 gen.py  -> пишет *.svg рядом с собой.
"""
import os
import math

HERE = os.path.dirname(os.path.abspath(__file__))

# ---------------- значения ----------------
V = dict(
    ph_big='7.2', ph_mn='7.20', cl='0.32', rx='583', t='28.4', t_set='31.0',
    ph_lo='7.00', ph_hi='7.60', cl_lo='0.30', cl_hi='0.50', power='100%',
    can_cl='25.7', can_ph='20.8', fill='430.0', amp='2.1', hh='15', mm='07',
)

SANS = "'Liberation Sans', Arial, Helvetica, sans-serif"
SERIF = "'Liberation Serif', 'Times New Roman', serif"


def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def T(x, y, s, size, fill='#fff', weight='normal', anchor='middle', family=SANS,
      outline=None, ow=1.6, width=None, extra=''):
    """Текст. width -> подогнать ширину строки (как на панели)."""
    a = [f'x="{x}"', f'y="{y}"', f'font-size="{size}"', f'fill="{fill}"',
         f'font-family="{family}"', f'text-anchor="{anchor}"']
    if weight != 'normal':
        a.append(f'font-weight="{weight}"')
    if outline:
        a.append(f'stroke="{outline}" stroke-width="{ow}" paint-order="stroke" stroke-linejoin="round"')
    if width:
        a.append(f'textLength="{width}" lengthAdjust="spacingAndGlyphs"')
    if extra:
        a.append(extra)
    return f'<text {" ".join(a)}>{esc(s)}</text>'


# ---------------- общие иконки ----------------

def house(x, y, s=1.0):
    """Дом: оранжевый корпус, синяя крыша, белая дверь. Локально 0..96 x 0..88."""
    return f'''<g transform="translate({x},{y}) scale({s})">
  <rect x="70" y="2" width="11" height="26" fill="#e9952c" stroke="#3b2814" stroke-width="2"/>
  <rect x="11" y="34" width="74" height="52" fill="#ec9a30" stroke="#3b2814" stroke-width="2.2"/>
  <rect x="11" y="34" width="74" height="10" fill="#c97818" opacity=".55"/>
  <polyline points="3,44 48,6 93,44" fill="none" stroke="#3b2814" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/>
  <polyline points="3,44 48,6 93,44" fill="none" stroke="#2f73c6" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
  <polyline points="6,42 48,8" fill="none" stroke="#7fb3f0" stroke-width="2" stroke-linecap="round"/>
  <rect x="36" y="48" width="24" height="38" fill="#f6f6f2" stroke="#3b2814" stroke-width="2"/>
</g>'''


def journal(x, y):
    """Журнал: планшет со списком и глаз в лупе. Локально 0..66 x 0..62."""
    rows = ''
    for i, yy in enumerate((18, 28, 38, 48)):
        rows += f'<rect x="8" y="{yy}" width="6" height="6" fill="#fff" stroke="#3c3c50" stroke-width="1.2"/>'
        rows += f'<rect x="18" y="{yy+1.5}" width="{22 if i % 2 else 18}" height="3" fill="#4a5a8a"/>'
    return f'''<g transform="translate({x},{y})">
  <rect x="2" y="4" width="46" height="56" rx="3" fill="#c03a58" stroke="#3a1622" stroke-width="1.6"/>
  <rect x="6" y="9" width="38" height="47" fill="#f3f5fb" stroke="#8c90a8" stroke-width="1"/>
  <rect x="16" y="1" width="18" height="8" rx="2" fill="#5a6488" stroke="#262c44" stroke-width="1.2"/>
  {rows}
  <circle cx="52" cy="32" r="13" fill="#e8f2ff" stroke="#2b5aa8" stroke-width="3"/>
  <path d="M42,32 Q52,24 62,32 Q52,40 42,32Z" fill="#fff" stroke="#22406e" stroke-width="1.3"/>
  <circle cx="52" cy="32" r="3.6" fill="#22406e"/>
  <rect x="44" y="45" width="5" height="12" rx="2" transform="rotate(35 46 51)" fill="#c03a58" stroke="#3a1622" stroke-width="1"/>
</g>'''


def gear(cx, cy, r, teeth, fill, dark):
    pts = []
    n = teeth * 2
    for i in range(n * 2):
        a = math.pi * 2 * i / (n * 2)
        rr = r if (i // 2) % 2 == 0 else r * 0.78
        pts.append(f'{cx + rr*math.cos(a):.2f},{cy + rr*math.sin(a):.2f}')
    return (f'<polygon points="{" ".join(pts)}" fill="{fill}" stroke="{dark}" stroke-width="1.2" stroke-linejoin="round"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r*0.38:.2f}" fill="#f4f2ec" stroke="{dark}" stroke-width="1.2"/>')


def settings(x, y):
    """Настройки: две шестерёнки на ладони. Локально 0..64 x 0..56."""
    return f'''<g transform="translate({x},{y})">
  {gear(20, 13, 12, 8, '#d0574f', '#5a1e1a')}
  {gear(42, 26, 14, 9, '#e7b744', '#6a4a10')}
  <path d="M2,44 Q8,36 20,38 L34,40 Q40,41 38,46 L26,46 Q36,48 46,42 Q54,38 58,42 Q52,52 36,55 L10,55 Z" fill="#43b3a8" stroke="#164a46" stroke-width="1.4" stroke-linejoin="round"/>
  <rect x="0" y="40" width="9" height="16" rx="1.5" fill="#2f6fa8" stroke="#163452" stroke-width="1.2"/>
</g>'''


def power(cx, cy):
    rays = ''
    for i in range(12):
        a = math.pi * 2 * i / 12 + math.pi / 12
        r1, r2 = 19, 25
        rays += (f'<line x1="{cx + r1*math.cos(a):.2f}" y1="{cy + r1*math.sin(a):.2f}" '
                 f'x2="{cx + r2*math.cos(a):.2f}" y2="{cy + r2*math.sin(a):.2f}" stroke="#7d5cc8" stroke-width="1.6" stroke-linecap="round"/>')
    return f'''<g>
  <circle cx="{cx}" cy="{cy}" r="32" fill="url(#gPowOuter)"/>
  <circle cx="{cx}" cy="{cy}" r="27" fill="url(#gPow)"/>
  {rays}
  <circle cx="{cx}" cy="{cy}" r="15" fill="#d6cdf6"/>
  <path d="M{cx-6.5},{cy-7} A9.5,9.5 0 1,0 {cx+6.5},{cy-7}" fill="none" stroke="#7a52d0" stroke-width="3.4" stroke-linecap="round"/>
  <line x1="{cx}" y1="{cy-12}" x2="{cx}" y2="{cy-1}" stroke="#7a52d0" stroke-width="3.4" stroke-linecap="round"/>
</g>'''


def pump(x, y, s=1.0, stub=False, outlet=False):
    """Насос с электродвигателем. Локально: фланец входа 0..14, корпус 14..80,
    муфта 80..90, мотор 90..168, высота 0..78."""
    fins = ''.join(f'<line x1="98" y1="{yy}" x2="158" y2="{yy}" stroke="#7b8088" stroke-width="1.6"/>'
                   for yy in range(9, 64, 5))
    extra = ''
    if stub:
        extra += '<rect x="-14" y="22" width="16" height="26" fill="url(#gPipeV)" stroke="#6c7178" stroke-width="1"/>'
    if outlet:
        extra += ('<rect x="38" y="-22" width="16" height="24" fill="url(#gPipeH)" stroke="#6c7178" stroke-width="1"/>'
                  '<rect x="30" y="-24" width="32" height="7" rx="1.5" fill="url(#gPipeH)" stroke="#6c7178" stroke-width="1"/>')
    return f'''<g transform="translate({x},{y}) scale({s})">
  {extra}
  <rect x="24" y="68" width="44" height="9" fill="#7d838c" stroke="#4a4f56" stroke-width="1"/>
  <rect x="106" y="64" width="50" height="12" fill="#7d838c" stroke="#4a4f56" stroke-width="1"/>
  <rect x="0" y="8" width="15" height="56" rx="2" fill="url(#gPipeH)" stroke="#5f646b" stroke-width="1.2"/>
  <rect x="14" y="0" width="67" height="70" rx="6" fill="url(#gGrille)" stroke="#646970" stroke-width="1.2"/>
  <rect x="14" y="0" width="67" height="70" rx="6" fill="url(#gBodyShade)"/>
  <rect x="80" y="-3" width="11" height="78" rx="3" fill="url(#gPipeH)" stroke="#5f646b" stroke-width="1.2"/>
  <path d="M91,3 L158,3 Q168,3 168,18 L168,52 Q168,67 158,67 L91,67 Z" fill="url(#gMotor)" stroke="#5f646b" stroke-width="1.2"/>
  {fins}
  <circle cx="128" cy="35" r="14" fill="#3a3f48"/>
  <circle cx="128" cy="35" r="11" fill="url(#gLampG)"/>
  <ellipse cx="124.5" cy="30.5" rx="4" ry="2.8" fill="#d9ffd9" opacity=".75"/>
</g>'''


DEFS = '''<defs>
  <linearGradient id="gPipeH" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#8a9098"/><stop offset=".45" stop-color="#f1f3f5"/><stop offset="1" stop-color="#9aa0a8"/>
  </linearGradient>
  <linearGradient id="gPipeV" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#8a9098"/><stop offset=".45" stop-color="#f1f3f5"/><stop offset="1" stop-color="#9aa0a8"/>
  </linearGradient>
  <pattern id="gGrille" width="5" height="5" patternUnits="userSpaceOnUse">
    <rect width="5" height="5" fill="#dcdfe3"/><rect x="1" y="1" width="2.4" height="2.4" fill="#a3a8af"/>
  </pattern>
  <linearGradient id="gBodyShade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/>
  </linearGradient>
  <linearGradient id="gMotor" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#9ea4ab"/><stop offset=".35" stop-color="#f2f4f6"/><stop offset="1" stop-color="#8d939a"/>
  </linearGradient>
  <radialGradient id="gLampG" cx=".42" cy=".38" r=".7">
    <stop offset="0" stop-color="#b8ffb0"/><stop offset=".45" stop-color="#2fd63c"/><stop offset="1" stop-color="#0f7a1c"/>
  </radialGradient>
  <radialGradient id="gPow" cx=".45" cy=".4" r=".7">
    <stop offset="0" stop-color="#d8f08a"/><stop offset=".7" stop-color="#a5d33c"/><stop offset="1" stop-color="#7db22a"/>
  </radialGradient>
  <radialGradient id="gPowOuter" cx=".5" cy=".5" r=".5">
    <stop offset=".7" stop-color="#c9ec6a" stop-opacity=".9"/><stop offset="1" stop-color="#c9ec6a" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="gBtnRed" cx=".42" cy=".36" r=".72">
    <stop offset="0" stop-color="#ff8aa0"/><stop offset=".45" stop-color="#ea4a68"/><stop offset="1" stop-color="#b3274a"/>
  </radialGradient>
  <radialGradient id="gBtnRing" cx=".5" cy=".5" r=".5">
    <stop offset=".72" stop-color="#121218"/><stop offset=".93" stop-color="#2c2c36"/><stop offset="1" stop-color="#16161c"/>
  </radialGradient>
  <linearGradient id="gBarCap" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#16804a"/><stop offset=".5" stop-color="#58c07e"/><stop offset="1" stop-color="#1b8a52"/>
  </linearGradient>
  <linearGradient id="gBarFrame" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#5aa87c"/><stop offset=".5" stop-color="#d6e8dc"/><stop offset="1" stop-color="#7cb896"/>
  </linearGradient>
  <linearGradient id="gBarMag" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#b42fd8"/><stop offset=".45" stop-color="#d45af0"/><stop offset="1" stop-color="#a926cc"/>
  </linearGradient>
  <linearGradient id="gFilter" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#1478c8"/><stop offset=".22" stop-color="#7fd4ff"/><stop offset=".5" stop-color="#3db2f2"/><stop offset="1" stop-color="#1268b4"/>
  </linearGradient>
  <linearGradient id="gHeater" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#b4409a"/><stop offset=".4" stop-color="#f7a6e2"/><stop offset="1" stop-color="#c24aa6"/>
  </linearGradient>
  <linearGradient id="gCan" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#c9cdd3"/><stop offset=".35" stop-color="#f7f8fa"/><stop offset="1" stop-color="#b9bec6"/>
  </linearGradient>
  <linearGradient id="gDrain" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#a9afb6"/><stop offset=".4" stop-color="#f5f6f8"/><stop offset="1" stop-color="#9aa1a9"/>
  </linearGradient>
  <linearGradient id="gHeadGrey" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#9aa0a7"/><stop offset=".45" stop-color="#f0f2f4"/><stop offset="1" stop-color="#9097a0"/>
  </linearGradient>
  <linearGradient id="gValve" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#a49c8c"/><stop offset=".45" stop-color="#f3efe6"/><stop offset="1" stop-color="#9c9484"/>
  </linearGradient>
  <linearGradient id="gValveV" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#a49c8c"/><stop offset=".45" stop-color="#f3efe6"/><stop offset="1" stop-color="#9c9484"/>
  </linearGradient>
  <radialGradient id="gSensor" cx=".4" cy=".35" r=".7">
    <stop offset="0" stop-color="#9cc8ff"/><stop offset=".45" stop-color="#2f6fd6"/><stop offset="1" stop-color="#0e2f7e"/>
  </radialGradient>
  <radialGradient id="gBulb" cx=".4" cy=".35" r=".7">
    <stop offset="0" stop-color="#f2f8ff"/><stop offset=".5" stop-color="#7fa8ec"/><stop offset="1" stop-color="#2a56b0"/>
  </radialGradient>
  <linearGradient id="gWater" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#7fd2f6"/><stop offset="1" stop-color="#5cbdee"/>
  </linearGradient>
  <linearGradient id="gHome" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#dfe2fb"/><stop offset="1" stop-color="#b7bdf0"/>
  </linearGradient>
</defs>'''


# ======================================================================
#                      ЭКРАН 1: ПАНЕЛЬ ПОКАЗАНИЙ
# ======================================================================

def screen_pokazaniya():
    BG = '#5a7cf0'
    LINE = '#d3dcfb'
    OUT = '#1c2758'
    o = []
    o.append(f'<rect width="800" height="480" fill="{BG}"/>')

    def hl(x1, x2, y):
        o.append(f'<rect x="{x1}" y="{y-1}" width="{x2-x1}" height="2" fill="{LINE}"/>')

    def vl(x, y1, y2):
        o.append(f'<rect x="{x-1}" y="{y1}" width="2" height="{y2-y1}" fill="{LINE}"/>')

    for x in (175, 346, 520, 692):
        vl(x, 0, 480)
    hl(0, 692, 131)
    hl(0, 692, 204)
    hl(0, 346, 241)
    hl(0, 346, 305)
    hl(346, 520, 345)
    hl(520, 692, 390)
    vl(88, 131, 204)
    vl(261, 131, 204)

    # заголовки и большие значения
    o.append(T(87, 52, 'pH', 45))
    o.append(T(87, 121, V['ph_big'], 63, weight='bold'))
    o.append(T(262, 50, 'CL', 45))
    o.append(T(262, 67, 'mg/l', 15, weight='bold'))
    o.append(T(262, 121, V['cl'], 63, weight='bold'))
    o.append(T(434, 52, 'Rx', 45))
    o.append(T(434, 68, 'mv', 15, weight='bold'))
    o.append(T(434, 121, V['rx'], 63, weight='bold'))
    o.append(T(602, 52, 'T', 45))
    o.append(T(602, 121, V['t'], 63, weight='bold'))

    # уровни
    for cx, lab in ((44, 'нижний'), (131, 'верхний'), (218, 'нижний'), (302, 'верхний')):
        o.append(T(cx, 148, lab, 15, fill='#eef2ff'))
        o.append(T(cx, 168, 'уровень', 15, fill='#eef2ff'))
    o.append(T(47, 197, V['ph_lo'], 25))
    o.append(T(136, 197, V['ph_hi'], 25))
    o.append(T(218, 197, V['cl_lo'], 25))
    o.append(T(301, 197, V['cl_hi'], 25))

    # дозация разрешена
    TEAL = '#3fe0b4'
    o.append(T(87, 228, 'дозация разрешена', 16, fill=TEAL, width=160))
    o.append(T(261, 228, 'дозация разрешена', 16, fill=TEAL, width=160))

    # мощность / ОК
    o.append(T(86, 258, 'мощность дозации', 15, fill='#e9edff'))
    o.append(T(86, 299, V['power'], 44, fill='#f4f6ff'))
    o.append(T(262, 291, 'OK', 44, fill='#f4f6ff'))

    # шкалы канистр
    def bar(x, top_white):
        g = []
        g.append(f'<rect x="{x}" y="313" width="38" height="165" rx="2" fill="url(#gBarFrame)" stroke="#2f6e4c" stroke-width="1"/>')
        g.append(f'<rect x="{x}" y="313" width="38" height="13" rx="2" fill="url(#gBarCap)"/>')
        g.append(f'<rect x="{x+5}" y="328" width="28" height="{top_white-328}" fill="#f4f6fb"/>')
        g.append(f'<rect x="{x+5}" y="{top_white}" width="28" height="{458-top_white}" fill="url(#gBarMag)"/>')
        g.append(f'<rect x="{x+5}" y="458" width="28" height="15" fill="#c6dccc"/>')
        g.append(f'<rect x="{x+5}" y="328" width="28" height="145" fill="none" stroke="#5f7f74" stroke-width="1"/>')
        return ''.join(g)
    o.append(bar(12, 368))
    o.append(bar(186, 342))
    o.append(T(113, 327, 'остаток', 20, weight='bold', outline=OUT))
    o.append(T(108, 354, 'в канистре', 20, weight='bold', outline=OUT))
    o.append(T(285, 327, 'остаток', 20, weight='bold', outline=OUT))
    o.append(T(282, 354, 'в канистре', 20, weight='bold', outline=OUT))
    GR = '#32d24c'
    o.append(T(108, 407, V['can_ph'], 48, fill=GR))
    o.append(T(97, 466, 'L', 46, fill=GR))
    o.append(T(281, 407, V['can_cl'], 48, fill=GR))
    o.append(T(270, 466, 'L', 46, fill=GR))

    # Rx колонка
    o.append(T(434, 163, 'Нагрев', 17, weight='bold', outline=OUT))
    o.append(T(434, 184, 'включен', 17, weight='bold', outline=OUT))
    o.append(T(433, 233, 'Противоток', 27))

    def btn(cx, cy):
        return (f'<circle cx="{cx}" cy="{cy}" r="47" fill="url(#gBtnRing)"/>'
                f'<circle cx="{cx}" cy="{cy}" r="33.8" fill="#5a1022"/>'
                f'<circle cx="{cx}" cy="{cy}" r="32.3" fill="url(#gBtnRed)"/>')
    o.append(btn(431, 288))
    o.append(T(434, 358, 'Внешнее', 14, outline=OUT, ow=2.0))
    o.append(T(434, 373, 'оборудование', 14, outline=OUT, ow=2.0))
    o.append(btn(431, 431))

    # T колонка
    o.append(T(609, 149, 'уставка', 18, weight='bold', outline=OUT))
    o.append(T(607, 172, 'температуры', 18, weight='bold', outline=OUT))
    o.append(T(604, 198, V['t_set'], 23, weight='bold', outline=OUT))
    o.append(T(602, 234, 'Фильтрация', 22, weight='bold', outline=OUT))
    o.append(T(602, 266, 'режим', 22, weight='bold', outline=OUT))
    o.append(T(602, 298, 'Круглосут.', 22, weight='bold', outline=OUT))
    o.append(pump(549, 324, 0.765, stub=True, outlet=True))
    o.append(T(638, 411, 'последнее', 14, weight='bold', family=SERIF, outline=OUT, ow=1.2))
    o.append(T(638, 431, 'наполнение', 14, weight='bold', family=SERIF, outline=OUT, ow=1.2))
    o.append(T(627, 457, V['fill'], 26, weight='bold', family=SERIF, outline=OUT, ow=1.4))
    o.append(T(674, 452, 'L', 17, outline=OUT, ow=1.2))

    # правая колонка
    o.append(T(718, 33, V['hh'], 25))
    o.append(T(748, 31, ':', 18, fill='#b0405e'))
    o.append(T(779, 33, V['mm'], 25))
    o.append(house(699, 37, 1.0))
    o.append(journal(730, 131))
    o.append(settings(727, 212))
    o.append(power(757, 316))
    return '\n'.join(o)


# ======================================================================
#                      ЭКРАН 2: МНЕМОСХЕМА
# ======================================================================

def pipe(d, w=10):
    """Труба по пути d: тёмный край, тело, блик."""
    return (f'<path d="{d}" fill="none" stroke="#6f757d" stroke-width="{w+1.6}" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="#b7bcc3" stroke-width="{w}" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="#dfe2e6" stroke-width="{w*0.55:.2f}" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="#f8f9fa" stroke-width="{w*0.18:.2f}" stroke-linejoin="round"/>')


def coupler_h(x, y, w=14, h=15):
    return f'<rect x="{x}" y="{y-h/2}" width="{w}" height="{h}" rx="1.5" fill="url(#gPipeV)" stroke="#5f656c" stroke-width="1"/>'


def coupler_v(x, y, w=15, h=14):
    return f'<rect x="{x-w/2}" y="{y}" width="{w}" height="{h}" rx="1.5" fill="url(#gPipeH)" stroke="#5f656c" stroke-width="1"/>'


def valve_h(cx, cy):
    """Шаровой кран на горизонтальной трубе, ручка сверху."""
    return f'''<g>
  <rect x="{cx-15}" y="{cy-9}" width="6" height="18" rx="1" fill="url(#gValve)" stroke="#6c6558" stroke-width="1"/>
  <rect x="{cx+9}" y="{cy-9}" width="6" height="18" rx="1" fill="url(#gValve)" stroke="#6c6558" stroke-width="1"/>
  <rect x="{cx-9}" y="{cy-11}" width="18" height="22" rx="4" fill="url(#gValve)" stroke="#6c6558" stroke-width="1"/>
  <rect x="{cx-2.5}" y="{cy-19}" width="5" height="9" fill="#cfd2d6" stroke="#5f656c" stroke-width="1"/>
  <rect x="{cx-12}" y="{cy-22}" width="24" height="5" rx="2" fill="#e9ebee" stroke="#5f656c" stroke-width="1"/>
</g>'''


def valve_v(cx, cy):
    """Шаровой кран на вертикальной трубе, ручка влево."""
    return f'''<g>
  <rect x="{cx-9}" y="{cy-15}" width="18" height="6" rx="1" fill="url(#gValveV)" stroke="#6c6558" stroke-width="1"/>
  <rect x="{cx-9}" y="{cy+9}" width="18" height="6" rx="1" fill="url(#gValveV)" stroke="#6c6558" stroke-width="1"/>
  <rect x="{cx-11}" y="{cy-9}" width="22" height="18" rx="4" fill="url(#gValveV)" stroke="#6c6558" stroke-width="1"/>
  <rect x="{cx-19}" y="{cy-2.5}" width="9" height="5" fill="#cfd2d6" stroke="#5f656c" stroke-width="1"/>
  <rect x="{cx-23}" y="{cy-12}" width="5" height="24" rx="2" fill="#e9ebee" stroke="#5f656c" stroke-width="1"/>
</g>'''


def canister(x, y, label):
    """Канистра 58 x 86, (x, y) - левый верх."""
    return f'''<g transform="translate({x},{y})">
  <path d="M4,10 Q4,6 10,6 L34,6 L38,2 L50,2 Q56,2 56,8 L56,80 Q56,86 50,86 L8,86 Q2,86 2,80 L2,14 Q2,10 4,10Z" fill="url(#gCan)" stroke="#7d838b" stroke-width="1.3"/>
  <rect x="8" y="9" width="22" height="7" rx="3" fill="none" stroke="#9aa0a8" stroke-width="1.6"/>
  <rect x="40" y="-4" width="12" height="9" rx="1.5" fill="#d8dbe0" stroke="#6d737b" stroke-width="1"/>
  <rect x="41" y="-6" width="10" height="3" fill="#e2603c"/>
  <line x1="46" y1="4" x2="46" y2="80" stroke="#8a9098" stroke-width="1.6"/>
  <rect x="42" y="70" width="8" height="10" fill="none" stroke="#8a9098" stroke-width="1.2"/>
  <text x="22" y="54" font-size="9.5" font-style="italic" fill="#59606a" font-family="{SANS}" text-anchor="middle">{esc(label)}</text>
</g>'''


def wave_path(x1, x2, y, amp=3.2, per=22):
    d = f'M{x1},{y}'
    x = x1
    up = True
    while x < x2:
        nx = min(x + per / 2, x2)
        cy = y - amp if up else y + amp
        d += f' Q{(x+nx)/2:.2f},{cy:.2f} {nx:.2f},{y}'
        x = nx
        up = not up
    return d


def screen_mnemoshema():
    RED = '#e5455f'
    o = []
    o.append('<rect width="800" height="480" fill="#0b0d1a"/>')

    # --- трубы (под оборудованием) ---
    o.append(pipe('M28,100 L28,418 Q28,432 42,432 L137,432'))
    o.append('<rect x="70" y="424" width="50" height="16" rx="2" fill="url(#gPipeV)" stroke="#5f656c" stroke-width="1"/>')
    o.append(pipe('M181,400 L181,301 Q181,288 194,288 L344,288'))
    o.append(coupler_v(181, 376, 17, 10))
    o.append(coupler_h(330, 288, 14, 15))
    o.append(pipe('M376,278 L536,278 Q550,278 550,292 L550,340 Q550,354 564,354 L600,354'))
    o.append(coupler_h(376, 278, 12, 15))
    o.append(coupler_h(584, 354, 14, 15))
    o.append(pipe('M620,288 L738,288 Q752,288 752,274 L752,84 Q752,70 738,70 L668,70'))
    o.append(coupler_h(622, 288, 14, 15))
    o.append('<rect x="664" y="61" width="30" height="18" rx="2" fill="url(#gPipeV)" stroke="#5f656c" stroke-width="1"/>')
    o.append('<path d="M611,270 L611,245 Q611,233 623,233 L792,233" fill="none" stroke="#ff4f6e" stroke-width="6"/>')
    o.append('<rect x="605" y="372" width="12" height="104" fill="#2aaaf0"/>')
    o.append('<rect x="0" y="472" width="402" height="2.2" fill="#c9ccd2"/>')

    # --- краны ---
    o.append(valve_v(28, 357))
    o.append(valve_h(493, 278))
    o.append(valve_h(660, 288))

    # --- нагреватель ---
    o.append('<rect x="598" y="266" width="25" height="108" rx="3" fill="url(#gHeater)" stroke="#7a2a66" stroke-width="1.2"/>')
    o.append('<rect x="595" y="264" width="31" height="7" rx="2" fill="url(#gHeater)" stroke="#7a2a66" stroke-width="1"/>')
    o.append('<circle cx="598" cy="354" r="5" fill="#f29ad8" stroke="#7a2a66" stroke-width="1"/>')
    o.append('<circle cx="623" cy="288" r="5" fill="#f29ad8" stroke="#7a2a66" stroke-width="1"/>')

    # --- фильтр ---
    o.append('<path d="M338,318 C320,322 309,334 305,350 L306,359 C311,398 317,438 321,474 L399,474 C403,438 409,398 414,359 L415,350 C411,334 400,322 382,318 Z" fill="url(#gFilter)" stroke="#0e5a9c" stroke-width="1.4"/>')
    o.append('<path d="M306,356 L414,356" stroke="#1a6fb8" stroke-width="2.4"/>')
    o.append('<path d="M322,330 C316,345 316,350 316,352" fill="none" stroke="#d8f4ff" stroke-width="3" stroke-linecap="round" opacity=".8"/>')
    o.append('<path d="M320,368 C323,400 327,430 330,460" fill="none" stroke="#c4ecff" stroke-width="4" stroke-linecap="round" opacity=".6"/>')
    o.append('<rect x="343" y="272" width="34" height="46" rx="3" fill="url(#gHeadGrey)" stroke="#5f656c" stroke-width="1.2"/>')
    o.append('<rect x="339" y="266" width="42" height="10" rx="3" fill="url(#gHeadGrey)" stroke="#5f656c" stroke-width="1.2"/>')
    o.append('<path d="M366,266 Q368,256 380,253" fill="none" stroke="#d9dce0" stroke-width="2.2" stroke-linecap="round"/>')

    # --- насос ---
    o.append(pump(136, 397, 1.0))

    # --- канистры ---
    o.append(canister(418, 392, 'ХЛОР'))
    o.append(canister(507, 392, 'pH-'))

    # --- дренажный насос ---
    o.append('''<g>
  <rect x="733" y="322" width="13" height="34" rx="2" fill="url(#gDrain)" stroke="#6f767e" stroke-width="1"/>
  <rect x="729" y="350" width="21" height="9" rx="2" fill="url(#gDrain)" stroke="#6f767e" stroke-width="1"/>
  <rect x="718" y="356" width="44" height="94" rx="9" fill="url(#gDrain)" stroke="#6f767e" stroke-width="1.2"/>
  <path d="M719,382 L761,382 L761,418 Q740,424 719,418 Z" fill="#45b6ec" opacity=".85"/>
  <rect x="707" y="416" width="28" height="36" rx="6" fill="#2b9fe2" stroke="#155f9a" stroke-width="1.2"/>
  <rect x="711" y="420" width="6" height="26" rx="3" fill="#8fd2fa" opacity=".6"/>
</g>''')

    # --- бассейн ---
    pool_l, pool_r, pool_b = 104, 667, 189
    o.append(f'<rect x="{pool_l}" y="6" width="{pool_r-pool_l}" height="{pool_b-6}" fill="#eaeef3"/>')
    wv = wave_path(pool_l, pool_r, 47)
    o.append(f'<path d="{wv} L{pool_r},{pool_b} L{pool_l},{pool_b} Z" fill="url(#gWater)"/>')
    o.append(f'<path d="{wv}" fill="none" stroke="#4aa8dc" stroke-width="1.2"/>')
    o.append(f'<path d="M{pool_l},6 L{pool_l},{pool_b} L{pool_r},{pool_b} L{pool_r},6" fill="none" stroke="#c3c7cd" stroke-width="4"/>')
    o.append(f'<rect x="{pool_l-8}" y="2" width="{pool_r-pool_l+12}" height="4" fill="#c9cdd2"/>')

    # --- скиммер / переливная ёмкость ---
    o.append('<rect x="4" y="9" width="98" height="47" fill="#e8ecf1"/>')
    wv2 = wave_path(4, 102, 47)
    o.append(f'<path d="{wv2} L102,56 L4,56 Z" fill="url(#gWater)"/>')
    o.append(f'<path d="{wv2}" fill="none" stroke="#4aa8dc" stroke-width="1.2"/>')
    o.append('<path d="M4,9 L102,9 M4,9 L4,56 L102,56" fill="none" stroke="#c3c7cd" stroke-width="3"/>')
    grid = ''.join(f'<line x1="{x}" y1="64" x2="{x}" y2="100" stroke="#9aa0a8" stroke-width=".8"/>' for x in range(12, 46, 4))
    grid += ''.join(f'<line x1="8" y1="{y}" x2="48" y2="{y}" stroke="#9aa0a8" stroke-width=".8"/>' for y in range(68, 100, 4))
    o.append(f'''<g><clipPath id="cpBasket"><path d="M8,64 L48,64 L44,100 L12,100 Z"/></clipPath>
  <path d="M8,64 L48,64 L44,100 L12,100 Z" fill="#f1f3f6"/>
  <g clip-path="url(#cpBasket)">{grid}</g>
  <path d="M8,64 L48,64 L44,100 L12,100 Z" fill="none" stroke="#b9bec5" stroke-width="2"/>
  <rect x="6" y="60" width="44" height="5" fill="#d4d8dd" stroke="#9aa0a8" stroke-width=".8"/></g>''')
    o.append('<circle cx="34" cy="27" r="16" fill="#2c3440"/>')
    o.append('<circle cx="34" cy="27" r="13.5" fill="url(#gLampG)"/>')
    o.append('<ellipse cx="29.5" cy="21.5" rx="5" ry="3.2" fill="#dcffd8" opacity=".75"/>')

    # --- термометр и датчики ---
    ticks = ''.join(f'<line x1="183" y1="{y}" x2="{188 if i % 2 == 0 else 186}" y2="{y}" stroke="#a83046" stroke-width="1"/>'
                    for i, y in enumerate(range(56, 98, 4)))
    o.append(f'''<g>
  <rect x="171" y="44" width="18" height="62" rx="9" fill="#f6dde2" stroke="#9c3a4c" stroke-width="1.6"/>
  <rect x="177" y="58" width="6" height="46" fill="#d63548"/>
  {ticks}
  <ellipse cx="180" cy="108" rx="15" ry="11" fill="url(#gBulb)" stroke="#2a4f98" stroke-width="1.4"/>
</g>''')

    def sensor(cx, cy):
        return (f'<circle cx="{cx}" cy="{cy}" r="21" fill="#d7e6f7" stroke="#16264e" stroke-width="2.2"/>'
                f'<circle cx="{cx}" cy="{cy}" r="16" fill="url(#gSensor)" stroke="#0c2050" stroke-width="1"/>'
                f'<circle cx="{cx}" cy="{cy-19}" r="1.8" fill="#16264e"/><circle cx="{cx}" cy="{cy+19}" r="1.8" fill="#16264e"/>')
    o.append(sensor(250, 118))
    o.append(sensor(522, 118))

    # --- подписи бассейна ---
    o.append(T(397, 21, 'последнее', 12, fill=RED, width=58))
    o.append(T(397, 40, 'наполнение', 12, fill=RED, width=74))
    o.append(T(448, 43, V['fill'], 33, fill=RED, anchor='start', width=92))
    o.append(T(570, 43, 'L', 33, fill=RED))
    o.append(T(331, 116, 'pH', 36, fill=RED, width=47))
    o.append(T(452, 117, 'CL', 36, fill=RED, width=46))
    o.append(T(601, 117, 'Redox', 36, fill=RED, width=107))
    o.append(T(170, 164, V['t'], 33, fill=RED, width=74))
    o.append(T(325, 164, V['ph_mn'], 33, fill=RED, width=74))
    o.append(T(446, 164, V['cl'], 33, fill=RED, width=74))
    o.append(T(607, 164, V['rx'], 33, fill=RED, width=60))

    # --- подписи оборудования ---
    o.append(T(245, 312, 'Фильтрация', 16, fill=RED, weight='bold', width=99))
    o.append(T(245, 333, 'режим', 16, fill=RED, weight='bold'))
    o.append(T(245, 353, 'Круглосут.', 16, fill=RED, weight='bold', width=86))
    o.append(T(245, 385, V['amp'], 37, fill=RED, weight='bold', width=56))
    o.append(T(520, 222, 'Нагрев', 18, fill=RED, weight='bold', width=68))
    o.append(T(520, 246, 'включен', 18, fill=RED, weight='bold', width=77))
    o.append(T(448, 382, V['can_cl'], 29, fill=RED, weight='bold', width=62))
    o.append(T(535, 382, V['can_ph'], 29, fill=RED, weight='bold', width=62))

    # --- кнопка «домой» ---
    o.append('<rect x="720" y="15" width="58" height="47" rx="3" fill="url(#gHome)" stroke="#7e86c4" stroke-width="1.2"/>')
    o.append(house(727, 19, 0.46))
    return '\n'.join(o)


# ======================================================================
#                            СБОРКА SVG
# ======================================================================

FONTFACE = '''<style>
  text { text-rendering: geometricPrecision; }
</style>'''

# физическая пропорция рабочей зоны 154,1 x 85,9 мм
ASPECT = 154.08 / 85.92


def screen_svg(body, w=3200):
    h = round(w / ASPECT)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 800 480" '
            f'preserveAspectRatio="none">{FONTFACE}{DEFS}{body}</svg>'), h


def panel_svg(body, W=4000):
    """Панель анфас: корпус 200,4 x 146,9 мм, рабочая зона 154,1 x 85,9 мм.
    Фаска по краю (свет сверху-слева), мягкий переход к окну, тень под панелью."""
    mm = W * 0.88 / 200.4               # корпус занимает 88 % ширины кадра (место под тень)
    pw, ph = 200.4 * mm, 146.9 * mm
    side = (W - pw) / 2
    H = round(ph + 2 * side)
    ox, oy = side, side * 0.85           # чуть выше центра: тень уходит вниз
    aw, ah = 154.08 * mm, 85.92 * mm
    ax = ox + (pw - aw) / 2
    ay = oy + 26.0 * mm                  # верхнее поле до экрана, по фото
    lcd = 1.1 * mm                       # тёмная кромка матрицы
    lip = 2.4 * mm                       # светлая рамка окна
    r_out = 4.2 * mm
    bev = 1.9 * mm                       # ширина фаски
    gx, gy = ax - lcd - lip, ay - lcd - lip
    gw, gh = aw + 2 * (lcd + lip), ah + 2 * (lcd + lip)
    groove = 0.45 * mm
    X0, Y0, X1, Y1 = ox, oy, ox + pw, oy + ph
    b = bev
    s = []
    s.append(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
    s.append(FONTFACE)
    s.append(DEFS)
    s.append(f'''<defs>
  <linearGradient id="hFace" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#d9dcda"/><stop offset=".5" stop-color="#cfd2d0"/><stop offset="1" stop-color="#c4c7c5"/>
  </linearGradient>
  <linearGradient id="hFaceX" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#fff" stop-opacity=".06"/><stop offset=".4" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#000" stop-opacity=".05"/>
  </linearGradient>
  <linearGradient id="hLip" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#a3a6a3"/><stop offset=".5" stop-color="#d4d6d4"/><stop offset="1" stop-color="#e8eae8"/>
  </linearGradient>
  <linearGradient id="hGlassTop" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".07"/><stop offset=".12" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="hGlassDiag" x1="0" y1="0" x2=".55" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".09"/><stop offset=".28" stop-color="#fff" stop-opacity=".03"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <clipPath id="cpAct"><rect x="{ax:.2f}" y="{ay:.2f}" width="{aw:.2f}" height="{ah:.2f}"/></clipPath>
  <clipPath id="cpBody"><rect x="{X0:.2f}" y="{Y0:.2f}" width="{pw:.2f}" height="{ph:.2f}" rx="{r_out:.2f}"/></clipPath>
  <filter id="fShadow" x="-10%" y="-10%" width="120%" height="125%"><feGaussianBlur stdDeviation="{0.9*mm:.2f}"/></filter>
  <filter id="fShadowNear" x="-5%" y="-5%" width="110%" height="115%"><feGaussianBlur stdDeviation="{0.3*mm:.2f}"/></filter>
  <filter id="fSoft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="{0.35*mm:.2f}"/></filter>
  <filter id="fAO" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="{0.7*mm:.2f}"/></filter>
</defs>''')
    # тень под панелью: широкая мягкая и короткая контактная
    s.append(f'<rect x="{X0+0.8*mm:.2f}" y="{Y0+1.6*mm:.2f}" width="{pw-1.6*mm:.2f}" height="{ph:.2f}" rx="{r_out:.2f}" fill="#000" fill-opacity=".22" filter="url(#fShadow)"/>')
    s.append(f'<rect x="{X0+0.3*mm:.2f}" y="{Y0+0.5*mm:.2f}" width="{pw-0.6*mm:.2f}" height="{ph:.2f}" rx="{r_out:.2f}" fill="#000" fill-opacity=".25" filter="url(#fShadowNear)"/>')
    # корпус: база
    s.append(f'<rect x="{X0:.2f}" y="{Y0:.2f}" width="{pw:.2f}" height="{ph:.2f}" rx="{r_out:.2f}" fill="#cfd2d0"/>')
    # фаска: свет сверху и слева, тень снизу и справа, края смягчены
    s.append(f'''<g clip-path="url(#cpBody)"><g filter="url(#fSoft)">
  <polygon points="{X0-b:.2f},{Y0-b:.2f} {X1+b:.2f},{Y0-b:.2f} {X1-b:.2f},{Y0+b:.2f} {X0+b:.2f},{Y0+b:.2f}" fill="#f6f7f6"/>
  <polygon points="{X0-b:.2f},{Y0-b:.2f} {X0+b:.2f},{Y0+b:.2f} {X0+b:.2f},{Y1-b:.2f} {X0-b:.2f},{Y1+b:.2f}" fill="#eceeed"/>
  <polygon points="{X0-b:.2f},{Y1+b:.2f} {X0+b:.2f},{Y1-b:.2f} {X1-b:.2f},{Y1-b:.2f} {X1+b:.2f},{Y1+b:.2f}" fill="#9a9d9b"/>
  <polygon points="{X1+b:.2f},{Y0-b:.2f} {X1+b:.2f},{Y1+b:.2f} {X1-b:.2f},{Y1-b:.2f} {X1-b:.2f},{Y0+b:.2f}" fill="#b2b5b3"/>
</g></g>''')
    # лицевая плоскость
    fi = b * 0.95
    face = f'x="{X0+fi:.2f}" y="{Y0+fi:.2f}" width="{pw-2*fi:.2f}" height="{ph-2*fi:.2f}" rx="{max(r_out-fi*0.8, 0.8*mm):.2f}"'
    s.append(f'<g filter="url(#fSoft)"><rect {face} fill="url(#hFace)"/></g>')
    s.append(f'<rect x="{X0+fi+0.4*mm:.2f}" y="{Y0+fi+0.4*mm:.2f}" width="{pw-2*fi-0.8*mm:.2f}" height="{ph-2*fi-0.8*mm:.2f}" rx="{max(r_out-fi, 0.6*mm):.2f}" fill="url(#hFace)"/>')
    s.append(f'<rect {face} fill="url(#hFaceX)"/>')
    # внешний контур
    s.append(f'<rect x="{X0:.2f}" y="{Y0:.2f}" width="{pw:.2f}" height="{ph:.2f}" rx="{r_out:.2f}" fill="none" stroke="#7f8280" stroke-width="{0.2*mm:.2f}"/>')
    # мягкий переход к окну: затенение вокруг проёма (окно утоплено), свет на нижней и правой кромке
    s.append(f'<rect x="{gx-groove-0.6*mm:.2f}" y="{gy-groove-0.9*mm:.2f}" width="{gw+2*groove+1.0*mm:.2f}" height="{gh+2*groove+1.1*mm:.2f}" fill="#000" fill-opacity=".16" filter="url(#fAO)"/>')
    s.append(f'<rect x="{gx-groove-0.35*mm:.2f}" y="{gy-groove-0.35*mm:.2f}" width="{gw+2*groove+0.7*mm:.2f}" height="{gh+2*groove+0.7*mm:.2f}" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="{0.3*mm:.2f}" filter="url(#fShadowNear)" clip-path="url(#cpHi)"/>')
    s.append(f'<clipPath id="cpHi"><polygon points="{gx+gw+2*mm:.2f},{gy-2*mm:.2f} {gx+gw+2*mm:.2f},{gy+gh+2*mm:.2f} {gx-2*mm:.2f},{gy+gh+2*mm:.2f}"/></clipPath>')
    # окно: тёмная канавка, светлая рамка с внутренней тенью, кромка матрицы
    s.append(f'<rect x="{gx-groove:.2f}" y="{gy-groove:.2f}" width="{gw+2*groove:.2f}" height="{gh+2*groove:.2f}" fill="#2a2c2b"/>')
    s.append(f'<rect x="{gx:.2f}" y="{gy:.2f}" width="{gw:.2f}" height="{gh:.2f}" fill="url(#hLip)"/>')
    s.append(f'<g clip-path="url(#cpLip)"><rect x="{gx-1*mm:.2f}" y="{gy-1*mm:.2f}" width="{gw+2*mm:.2f}" height="{gh+2*mm:.2f}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="{1.6*mm:.2f}" filter="url(#fShadowNear)" transform="translate({0.25*mm:.2f},{0.35*mm:.2f})"/></g>')
    s.append(f'<clipPath id="cpLip"><rect x="{gx:.2f}" y="{gy:.2f}" width="{gw:.2f}" height="{gh:.2f}"/></clipPath>')
    s.append(f'<rect x="{ax-lcd:.2f}" y="{ay-lcd:.2f}" width="{aw+2*lcd:.2f}" height="{ah+2*lcd:.2f}" fill="#14161c"/>')
    # экран
    s.append(f'<svg x="{ax:.2f}" y="{ay:.2f}" width="{aw:.2f}" height="{ah:.2f}" viewBox="0 0 800 480" preserveAspectRatio="none">{body}</svg>')
    # стекло (как было)
    s.append(f'<g clip-path="url(#cpAct)"><rect x="{ax-lcd:.2f}" y="{ay-lcd:.2f}" width="{aw+2*lcd:.2f}" height="{ah+2*lcd:.2f}" fill="url(#hGlassTop)"/>'
             f'<rect x="{ax:.2f}" y="{ay:.2f}" width="{aw:.2f}" height="{ah:.2f}" fill="url(#hGlassDiag)"/></g>')
    s.append(f'<rect x="{ax-lcd:.2f}" y="{ay-lcd:.2f}" width="{aw+2*lcd:.2f}" height="{0.5*mm:.2f}" fill="#000" fill-opacity=".35"/>')
    s.append('</svg>')
    return '\n'.join(s), H


if __name__ == '__main__':
    out = {}
    for name, fn in (('pokazaniya', screen_pokazaniya), ('mnemoshema', screen_mnemoshema)):
        body = fn()
        svg, h = screen_svg(body)
        open(os.path.join(HERE, f'ekran-{name}.svg'), 'w').write(svg)
        ref = (f'<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="960" viewBox="0 0 800 480" '
               f'preserveAspectRatio="none">{FONTFACE}{DEFS}{body}</svg>')
        open(os.path.join(HERE, f'check-{name}.svg'), 'w').write(ref)
        psvg, ph = panel_svg(body)
        open(os.path.join(HERE, f'panel-{name}.svg'), 'w').write(psvg)
        out[name] = (h, ph)
    print(out)
