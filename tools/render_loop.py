#!/usr/bin/env python3
"""Склейка кадров render_loop.cjs с фоном страницы и кодирование ролика.

python3 tools/render_loop.py <outdir> <dest.mp4> <poster.webp> [width] [fps]
Кадры <outdir>/frames/f*.png (прозрачные) кладутся на <outdir>/bg.png,
ролик кодируется в H.264 без звука, постер — первый кадр.
"""
import glob
import os
import subprocess
import sys

from PIL import Image

out, dest, poster = sys.argv[1:4]
width = int(sys.argv[4]) if len(sys.argv) > 4 else 1100
fps = int(sys.argv[5]) if len(sys.argv) > 5 else 30

bg = Image.open(os.path.join(out, 'bg.png')).convert('RGBA')
comp = os.path.join(out, 'comp')
os.makedirs(comp, exist_ok=True)
frames = sorted(glob.glob(os.path.join(out, 'frames', 'f*.png')))
height = round(bg.height * width / bg.width / 2) * 2
for f in frames:
    fr = Image.open(f).convert('RGBA')
    if fr.size != bg.size:
        fr = fr.resize(bg.size, Image.LANCZOS)
    im = Image.alpha_composite(bg, fr).convert('RGB').resize((width, height), Image.LANCZOS)
    im.save(os.path.join(comp, os.path.basename(f)))
first = Image.open(os.path.join(comp, os.path.basename(frames[0])))
first.save(poster, 'WEBP', quality=82, method=6)
subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-framerate', str(fps),
                '-i', os.path.join(comp, 'f%04d.png'), '-c:v', 'libx264', '-preset', 'slow',
                '-crf', os.environ.get('CRF', '20'), '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                '-an', dest], check=True)
print(dest, os.path.getsize(dest), 'bytes', first.size)
