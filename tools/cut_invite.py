#!/usr/bin/env python3
"""Черновой монтаж видео-приглашения (v0): склейка дублей, смена крупности на стыках,
обработка голоса, аутро «Три волны».  python3 tools/cut_invite.py RAW.mp4 OUTRO.mp4 OUT.mp4"""
import subprocess, sys
raw, outro, out = sys.argv[1:4]

# (начало, конец, крупность) по сырому видео IMG_5341.mp4; границы по silencedetect -45 дБ
CLIPS = [
    (1.12, 8.35, "wide"),   # Друзья, добрый день ... обслуживаем бассейны.
    (9.12, 20.50, "mcu"),   # Где-то порядка 10 лет назад ... на своих удалённых объектах.
    (21.50, 24.30, "wide"), # Несколько лет мы доводили её до ума.
    (28.25, 38.25, "mcu"),  # В 2020 году ... по России.
    (44.33, 51.95, "wide"), # Все это время ... на выставке ПУЛ-М в январе.
    (68.15, 74.25, "mcu"),  # Мы сделали интерактивный стенд ... как она работает.  (второй дубль)
    (83.22, 84.50, "wide"), # Углубиться
    (85.12, 91.05, "mcu"),  # в меню, задать определённые условия ... аварийные ситуации.
    (94.75, 98.10, "wide"), # Приходите, мы будем рады видеть вас на нашем стенде.
]
FRAME = {
    "wide": "scale=1920:1080,setsar=1",
    "mcu":  "crop=1440:810:40:40,scale=1920:1080:flags=lanczos,setsar=1",  # отец + стенд
}
VOICE = ("highpass=f=80,equalizer=f=250:t=q:w=1.2:g=-3,equalizer=f=3200:t=q:w=1.5:g=3,"
         "acompressor=threshold=-28dB:ratio=3:attack=8:release=160:makeup=6,"
         "loudnorm=I=-16:TP=-1.5:LRA=7")
F = 0.015  # микрофейд на стыках, чтобы не щёлкало
import os, tempfile
tmp = tempfile.mkdtemp(prefix="cut_")
parts = []
for i, (a, b, fr) in enumerate(CLIPS):
    d = b - a
    p = os.path.join(tmp, f"c{i}.mkv"); parts.append(p)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{a}", "-t", f"{d:.3f}", "-i", raw,
        "-vf", f"fps=30,{FRAME[fr]},format=yuv420p",
        "-af", f"pan=mono|c0=c0,aresample=48000,afade=t=in:d={F},afade=t=out:st={d-F:.3f}:d={F}",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-c:a", "pcm_s16le", p], check=True)
lst = os.path.join(tmp, "list.txt")
open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
joined = os.path.join(tmp, "joined.mkv")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", joined], check=True)
total = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", joined]))
XF = 0.6
fc = [f"[0:a]{VOICE},aformat=sample_rates=48000:channel_layouts=stereo,apad=pad_dur=4.2,afade=t=out:st={total-0.3:.3f}:d=0.3[a]",
      "[0:v]fps=30,settb=AVTB[vm]",
      "[1:v]fps=30,scale=1920:1080,setsar=1,format=yuv420p,settb=AVTB[vo]",
      f"[vm][vo]xfade=transition=fadewhite:duration={XF}:offset={total-XF:.3f}[v]"]
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", joined, "-i", outro, "-filter_complex", ";".join(fc),
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out], check=True)
print(f"OK: {out}, речь {total:.1f} c + аутро")
