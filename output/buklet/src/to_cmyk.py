"""Печатный PDF буклета в CMYK из поканальных снимков (без конвертации вёрстки через ICC).

    python3 to_cmyk.py ICC out.pdf --size 301x214 --bleed 2 --folds "outer=97,197;inner=100,200" --proof DIR \
        c.png:m.png:y.png:k.png:mask.png:rgb.png  [ещё страница ...]

Каждый снимок c/m/y/k — лист, где все цвета вёрстки заменены одной краской оттенком серого (255 = 0 %, 0 = 100 %),
фото и рендеры заменены их же краской (prep_images.py: sRGB -> ISO Coated v2 300 %, перцептивно). Значит,
краска = 1 - серый / 255 без пересчёта: синий остаётся C100 M90 Y0 K10, плитка — своими красками.
mask — фото и рендеры чёрным: там проверки заливок не действуют.

Проверки (ошибка — выход с кодом 2):
  * снимки краски серые (R = G = B), иначе где-то цвет не из палитры;
  * сумма красок ≤ 300 % (вне фото — по построению палитры, в фото — после ICC);
  * в заливках (ровные участки вне фото и рендеров, без краёв букв) нет краски от 0,5 до 5 %;
  * сводка ровных заливок: какие CMYK и сколько площади.
Пишет: PDF (DeviceCMYK, Flate, MediaBox = BleedBox 301 × 214, TrimBox 297 × 210 по центру, ICC не встраивается),
отдельный PDF линий сгиба, цветопробу (CMYK -> sRGB через ICC, относительная колориметрия: бумага показана белой) рядом с RGB.
"""
import argparse
import json
import os
import sys
import zlib

import numpy as np
import pikepdf
from PIL import Image, ImageCms, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None
MMPT = 72 / 25.4


def load_gray(p):
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.int16)
    spread = int((a.max(axis=2) - a.min(axis=2)).max())
    return (255 - a[..., 0]).astype(np.uint8), spread


def box_minmax(a, r):
    """локальные min и max в окне (2r+1)²: ровный ли участок"""
    from numpy.lib.stride_tricks import sliding_window_view as sw
    p = np.pad(a, r, mode='edge')
    w = sw(p, (2 * r + 1, 2 * r + 1))
    return w.min(axis=(2, 3)), w.max(axis=(2, 3))


def erode(mask, r):
    lo, _ = box_minmax(mask.astype(np.uint8), r)
    return lo.astype(bool)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('icc')
    ap.add_argument('out')
    ap.add_argument('pages', nargs='+')
    ap.add_argument('--size', default='301x214')
    ap.add_argument('--bleed', type=float, default=2)
    ap.add_argument('--folds', default='')
    ap.add_argument('--proof', default='')
    a = ap.parse_args()
    W, H = [float(v) for v in a.size.split('x')]
    folds = {}
    for part in filter(None, a.folds.split(';')):
        k, v = part.split('=')
        folds[k] = [float(x) for x in v.split(',')]
    names = ['outer', 'inner']
    errors, report = [], {}

    pdf = pikepdf.new()
    cmyk_prof = ImageCms.getOpenProfile(a.icc)
    to_srgb = ImageCms.buildTransform(cmyk_prof, ImageCms.createProfile('sRGB'), 'CMYK', 'RGB',
                                      renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)
    for pi, spec in enumerate(a.pages):
        c_p, m_p, y_p, k_p, mask_p, rgb_p = spec.split(':')
        side = names[pi] if pi < len(names) else f'p{pi + 1}'
        chans, spreads = [], []
        for p in (c_p, m_p, y_p, k_p):
            g, s = load_gray(p)
            chans.append(g)
            spreads.append(s)
        cmyk = np.dstack(chans)                      # 0..255 = 0..100 %
        h, w = cmyk.shape[:2]
        dpi = w / (W / 25.4)
        rep = {'px': [w, h], 'dpi': round(dpi, 1)}
        if max(spreads) > 3:
            errors.append(f'{side}: снимок краски не серый (разброс R/G/B до {max(spreads)}): цвет не из палитры')
        rep['rgb_spread'] = spreads
        photo = np.asarray(Image.open(mask_p).convert('L')) < 128
        # вне фото с запасом 4 px (края картинок сглажены)
        outside = erode(~photo, 4)
        # шум дизеринга градиентов: вне фото краски 1–2 из 255 (до 0,8 %) — это не цвет вёрстки (в палитре нет краски
        # меньше 6 %), убираем в 0, чтобы на форме не было микроточек
        noise = (~photo)[..., None] & (cmyk >= 1) & (cmyk <= 2)
        rep['dither_zeroed_px'] = [int(noise[..., i].sum()) for i in range(4)]
        cmyk[noise] = 0
        til = cmyk.astype(np.int32).sum(axis=2) * 100 / 255
        rep['til_max'] = round(float(til.max()), 1)
        rep['til_max_vector'] = round(float(til[outside].max()), 1)
        rep['til_max_photo'] = round(float(til[photo].max()), 1) if photo.any() else 0
        if til.max() > 300.5:
            errors.append(f'{side}: сумма красок до {til.max():.1f} %')
        # ровные участки: в окне 7×7 каждая краска меняется не больше чем на 2 уровня
        flat = outside.copy()
        for i in range(4):
            lo, hi = box_minmax(cmyk[..., i], 3)
            flat &= (hi.astype(np.int16) - lo) <= 2
        rep['flat_share'] = round(float(flat.mean()) * 100, 1)
        tails = {}
        for i, ch in enumerate('CMYK'):
            v = cmyk[..., i]
            t = flat & (v >= 1) & (v <= 12)            # 0,4…4,7 %
            n = int(t.sum())
            if n:
                ys, xs = np.where(t)
                tails[ch] = {'px': n, 'mm2': round(n / (dpi / 25.4) ** 2, 2),
                             'bbox_mm': [round(float(xs.min()) / dpi * 25.4, 1), round(float(ys.min()) / dpi * 25.4, 1), round(float(xs.max()) / dpi * 25.4, 1), round(float(ys.max()) / dpi * 25.4, 1)],
                             'values': sorted(set(int(x) for x in v[t][:2000]))}
        rep['tails'] = tails
        for ch, t in tails.items():
            if t['mm2'] > 0.5:
                errors.append(f'{side}: краска {ch} от 0,5 до 5 % в заливке, {t["mm2"]} мм² в {t["bbox_mm"]}')
        # сводка заливок по 1 %
        q = np.round(cmyk[flat].astype(np.float32) * 100 / 255).astype(np.int16)
        keys, cnt = np.unique(q, axis=0, return_counts=True)
        order = np.argsort(-cnt)
        px_mm2 = (25.4 / dpi) ** 2
        rep['fills'] = [{'cmyk': [int(x) for x in keys[j]], 'mm2': round(float(cnt[j]) * px_mm2, 1)} for j in order[:40]]
        # чёрный текст: K без цвета на бумаге
        paper = flat & (cmyk[..., :3].max(axis=2) == 0)
        ktxt = outside & (cmyk[..., 3] > 128) & (cmyk[..., :3].max(axis=2) == 0)
        rep['k_only_text_px'] = int(ktxt.sum())
        kv = cmyk[outside & (cmyk[..., :3].max(axis=2) == 0) & (cmyk[..., 3] > 0)][:, 3].astype(np.float32)
        lv, lc = np.unique(np.round(kv * 100 / 255).astype(int), return_counts=True)
        rep['k_levels_on_paper'] = {int(l): int(c) for l, c in zip(lv, lc) if c > 2000}
        report[side] = rep

        # страница PDF
        img = pikepdf.Stream(pdf, zlib.compress(cmyk.tobytes(), 6))
        img['/Filter'] = pikepdf.Name.FlateDecode
        img['/Type'] = pikepdf.Name.XObject
        img['/Subtype'] = pikepdf.Name.Image
        img['/Width'] = w
        img['/Height'] = h
        img['/ColorSpace'] = pikepdf.Name.DeviceCMYK
        img['/BitsPerComponent'] = 8
        pw, ph = W * MMPT, H * MMPT
        b = a.bleed * MMPT
        content = pikepdf.Stream(pdf, f'q {pw:.4f} 0 0 {ph:.4f} 0 0 cm /Im0 Do Q'.encode())
        page = pikepdf.Dictionary(Type=pikepdf.Name.Page, MediaBox=[0, 0, pw, ph], BleedBox=[0, 0, pw, ph],
                                  TrimBox=[b, b, pw - b, ph - b], Contents=content,
                                  Resources=pikepdf.Dictionary(XObject=pikepdf.Dictionary(Im0=img)))
        pdf.pages.append(pikepdf.Page(page))

        # цветопроба рядом с RGB
        if a.proof:
            os.makedirs(a.proof, exist_ok=True)
            pr = ImageCms.applyTransform(Image.fromarray(cmyk, 'CMYK'), to_srgb)
            rgb = Image.open(rgb_p).convert('RGB')
            sw_ = 1650
            sh_ = round(sw_ * h / w)
            A = rgb.resize((sw_, sh_), Image.LANCZOS)
            B = pr.resize((sw_, sh_), Image.LANCZOS)
            pad, top = 40, 90
            sheet = Image.new('RGB', (sw_ * 2 + pad * 3, sh_ + top + pad), (233, 236, 242))
            sheet.paste(A, (pad, top))
            sheet.paste(B, (pad * 2 + sw_, top))
            d = ImageDraw.Draw(sheet)
            try:
                f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 30)
            except OSError:
                f = ImageFont.load_default()
            d.text((pad, 30), 'Экран (RGB, цвета сайта)', fill=(12, 20, 36), font=f)
            d.text((pad * 2 + sw_, 30), 'Цветопроба печати: CMYK из PDF -> ISO Coated v2 300 %, бумага = белый', fill=(12, 20, 36), font=f)
            sheet.save(os.path.join(a.proof, f'proba-{side}.png'))
            pr.save(os.path.join(a.proof, f'proba-{side}-polnyj.jpg'), quality=92)

    pdf.save(a.out)

    # линии сгиба: отдельный PDF, те же размеры и TrimBox
    fp = pikepdf.new()
    for side in names[:len(a.pages)]:
        pw, ph = W * MMPT, H * MMPT
        b = a.bleed * MMPT
        ops = ['q 0 0 0 1 K', f'{0.25 * MMPT:.4f} w']
        for x in folds.get(side, []):
            X = (a.bleed + x) * MMPT
            ops.append(f'{X:.4f} 0 m {X:.4f} {ph:.4f} l S')
        ops.append('Q')
        content = pikepdf.Stream(fp, ' '.join(ops).encode())
        page = pikepdf.Dictionary(Type=pikepdf.Name.Page, MediaBox=[0, 0, pw, ph], BleedBox=[0, 0, pw, ph],
                                  TrimBox=[b, b, pw - b, ph - b], Contents=content)
        fp.pages.append(pikepdf.Page(page))
    fold_out = os.path.join(os.path.dirname(a.out), 'buklet-linii-sgiba.pdf')
    fp.save(fold_out)

    rp = os.path.join(a.proof or os.path.dirname(a.out), 'cmyk-zamery.json')
    json.dump(report, open(rp, 'w'), ensure_ascii=False, indent=1)
    for side, r in report.items():
        print(f'  {side}: {r["px"][0]}×{r["px"][1]} px, {r["dpi"]} dpi; сумма красок макс. {r["til_max"]} % (вёрстка {r["til_max_vector"]}, фото {r["til_max_photo"]}); '
              f'ровных заливок {r["flat_share"]} % листа; хвосты 0,5–5 %: {", ".join(f"{k} {v["mm2"]} мм²" for k, v in r["tails"].items()) or "нет"}')
        print('    заливки: ' + '; '.join(f'C{f["cmyk"][0]} M{f["cmyk"][1]} Y{f["cmyk"][2]} K{f["cmyk"][3]} — {f["mm2"]} мм²' for f in r['fills'][:12]))
    print(f'  PDF: {a.out}; линии сгиба: {fold_out}')
    if errors:
        for e in errors:
            print('  ! ' + e)
        sys.exit(2)


if __name__ == '__main__':
    main()
