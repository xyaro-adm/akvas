#!/usr/bin/env python3
"""Монтаж видео-приглашения на выставку (v1).

Видео режем из исходника с телефона, звук берём из обработанного в Auphonic файла.
В начале файла Auphonic стоит их голосовая метка, поэтому его дорожка сдвинута
относительно видео на OFFSET секунд (найдено кросс-корреляцией огибающих, 0,89).

    python3 tools/cut_invite.py RAW.mp4 VOICE.mp3 OUTRO.mp4 WORDS.json OUT.mp4

WORDS.json — слова исходника с таймкодами [[start, end, "слово"], ...] (faster-whisper).
"""
import json, os, re, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO = os.path.join(ROOT, "context/media/logo-aquaservice.png")
FONT_DIR = "/usr/share/fonts/opentype/inter"
NAVY = (16, 42, 131)
OFFSET = 7.454         # время в файле Auphonic = время в исходнике + OFFSET
XFADE = 0.6            # белая шторка в аутро

# (начало, конец, крупность) во времени исходника
CLIPS = [
    (1.12, 8.35, "wide"),   # Друзья, добрый день … бассейны.
    (9.12, 20.50, "mcu"),   # Где-то порядка 10 лет назад … объектах.
    (21.50, 24.30, "wide"), # Несколько лет мы доводили её до ума.
    (28.25, 36.75, "mcu"),  # В 2020 году … частных и муниципальных. («по России» вырезано)
    (47.18, 51.95, "wide"), # Будем представлять её на выставке PoolM в январе.
    (68.15, 74.25, "mcu"),  # Мы сделали интерактивный стенд … как она работает.
    (85.12, 91.05, "wide"), # Углубиться в меню … аварийные ситуации. (первое «углубиться» вырезано)
    (94.75, 98.10, "mcu"),  # Приходите, мы будем рады видеть вас на нашем стенде.
]
FRAME = {
    "wide": "scale=1920:1080,setsar=1",
    "mcu": "crop=1440:810:40:40,scale=1920:1080:flags=lanczos,setsar=1",
}
# whisper ставит границы слов неточно: ручные поправки по времени начала слова
FORCE_OUT = {46.92, 36.6, 97.94, 99.58}  # «и» перед «будем», «по» (России), галлюцинация whisper в конце
FIX = {"ее": "её", "удаленных": "удалённых", "определенные": "определённые"}
PLATE = (1.6, 6.4)      # плашка «Аквасервис», секунды готового ролика


def run(cmd):
    subprocess.run(cmd, check=True)


def probe_dur(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", path], capture_output=True, text=True, check=True)
    return float(out.stdout)


def loudness(path):
    err = subprocess.run(["ffmpeg", "-nostats", "-i", path, "-af", "ebur128", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", err)[-1])


# ---------- субтитры ----------
def words_for_cut(words):
    """Слова, попавшие в монтаж, со временем готового ролика."""
    merged = []
    for s, e, w in words:                       # «Где» + «-то» → «Где-то», «ПУЛ» + «-М» → «PoolM»
        if w.startswith("-") and merged:
            merged[-1][1] = e
            merged[-1][2] += w
        else:
            merged.append([s, e, w])
    out, t0 = [], 0.0
    for a, b, _ in CLIPS:
        first = True
        for s, e, w in merged:
            if round(s, 2) in FORCE_OUT:
                continue
            if not (e > a + 0.05 and s < b - 0.05):
                continue
            w = w.replace("ПУЛ-М", "PoolM")
            core = w.rstrip(".,!?")
            w = FIX.get(core.lower(), core) + w[len(core):]
            if first:
                w = w[0].upper() + w[1:]
                first = False
            out.append((t0 + max(s, a) - a, t0 + min(e, b) - a, w))
        if out and out[-1][2][-1] not in ".,!?":     # клип кончается на конце фразы
            out[-1] = out[-1][:2] + (out[-1][2] + ".",)
        t0 += b - a
    return out


def pages(words, max_chars=34, gap=0.45):
    res, cur = [], []
    for i, (s, e, w) in enumerate(words):
        if cur:
            text = " ".join(x[2] for x in cur)
            prev = cur[-1]
            tail = w[-1] in ".!?" and len(text) + 1 + len(w) <= max_chars + 8   # не оставлять «ума.» одно
            if ((len(text) + 1 + len(w) > max_chars and not tail) or s - prev[1] > gap
                    or prev[2][-1] in ".!?" or (prev[2][-1] == "," and len(text) >= 16)):
                res.append(cur)
                cur = []
        cur.append((s, e, w))
    if cur:
        res.append(cur)
    return res


def ass_time(t):
    cs = int(round(t * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def write_ass(words, path):
    pg = pages(words)
    lines = []
    for i, p in enumerate(pg):
        start = max(0.0, p[0][0] - 0.05)
        end = p[-1][1] + 0.35
        if i + 1 < len(pg):
            end = min(end, pg[i + 1][0][0] - 0.05)
        end = max(end, start + 0.6)
        text = " ".join(x[2] for x in p)
        lines.append(f"Dialogue: 0,{ass_time(start)},{ass_time(end)},Sub,,0,0,0,,{text}")
    head = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Inter SemiBold,56,&H00FFFFFF,&H00FFFFFF,&H00101010,&H90000000,0,0,0,0,100,100,0,0,1,2.6,2,2,120,120,64,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(head + "\n".join(lines) + "\n")
    return len(pg)


# ---------- плашка ----------
def make_plate(path):
    img = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    h, x, y = 124, 84, 736
    logo = Image.open(LOGO).convert("RGBA").resize((round(h * 600 / 580), h), Image.LANCZOS)
    big = ImageFont.truetype(f"{FONT_DIR}/Inter-Bold.otf", 50)
    small = ImageFont.truetype(f"{FONT_DIR}/Inter-Medium.otf", 25)
    t1, t2 = "Аквасервис", "строительство и обслуживание бассейнов"
    d = ImageDraw.Draw(img)
    w = max(d.textlength(t1, font=big), d.textlength(t2, font=small)) + 64
    bx = x + logo.width
    d.rectangle([bx, y, bx + w, y + h - 1], fill=NAVY + (255,))
    d.text((bx + 32, y + 18), t1, font=big, fill=(255, 255, 255, 255))
    d.text((bx + 32, y + 78), t2, font=small, fill=(255, 255, 255, 225))
    img.paste(logo, (x, y))
    img.save(path)


def main(raw, voice, outro, words_json, out):
    tmp = tempfile.mkdtemp(prefix="invite_")
    parts = []
    for i, (a, b, shot) in enumerate(CLIPS):
        d = b - a
        p = os.path.join(tmp, f"c{i:02d}.mkv")
        run(["ffmpeg", "-v", "error", "-y",
             "-ss", f"{a:.3f}", "-t", f"{d:.3f}", "-i", raw,
             "-ss", f"{a + OFFSET:.3f}", "-t", f"{d:.3f}", "-i", voice,
             "-map", "0:v", "-map", "1:a",
             "-vf", f"fps=30,{FRAME[shot]},format=yuv420p",
             "-af", f"aresample=48000,afade=t=in:d=0.015,afade=t=out:st={d - 0.015:.3f}:d=0.015",
             "-c:v", "libx264", "-preset", "fast", "-crf", "14", "-c:a", "pcm_s16le", p])
        parts.append(p)
    lst = os.path.join(tmp, "list.txt")
    with open(lst, "w") as f:
        f.writelines(f"file '{p}'\n" for p in parts)
    joined = os.path.join(tmp, "joined.mkv")
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", joined])

    total = probe_dur(joined)
    gain = -16.0 - loudness(joined)
    ass = os.path.join(tmp, "subs.ass")
    n = write_ass(words_for_cut(json.load(open(words_json))), ass)
    plate = os.path.join(tmp, "plate.png")
    make_plate(plate)
    outro_d = probe_dur(outro)
    final = total + outro_d - XFADE
    p0, p1 = PLATE
    fc = (f"[0:v]fps=30,settb=AVTB,subtitles={ass}:fontsdir={FONT_DIR}[sv];"
          f"[2:v]format=rgba,fade=t=in:st={p0}:d=0.35:alpha=1,fade=t=out:st={p1 - 0.35}:d=0.35:alpha=1[pl];"
          f"[sv][pl]overlay=0:0:enable='between(t,{p0},{p1})',format=yuv420p,settb=AVTB[v0];"
          f"[1:v]fps=30,scale=1920:1080,setsar=1,format=yuv420p,settb=AVTB[v1];"
          f"[v0][v1]xfade=transition=fadewhite:duration={XFADE}:offset={total - XFADE:.3f}[v];"
          f"[0:a]volume={gain:.2f}dB,alimiter=limit=0.84:level=false,aformat=channel_layouts=stereo,"
          f"apad=pad_dur={outro_d},afade=t=out:st={total - 0.3:.3f}:d=0.3[a]")
    run(["ffmpeg", "-v", "error", "-y", "-i", joined, "-i", outro,
         "-loop", "1", "-framerate", "30", "-t", f"{total:.3f}", "-i", plate,
         "-filter_complex", fc, "-map", "[v]", "-map", "[a]", "-t", f"{final:.3f}",
         "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-c:a", "aac", "-b:a", "192k",
         "-movflags", "+faststart", out])
    print(f"готово: {out}  {final:.2f} c, страниц субтитров: {n}, временные файлы: {tmp}")


if __name__ == "__main__":
    main(*sys.argv[1:6])
