#!/usr/bin/env python3
"""Расшифровка голосовых и видео в текст (faster-whisper, локально, русский).

Использование:
    python3 tools/transcribe.py файл1.ogg файл2.mp4 ... > расшифровка.md

Нужны: ffmpeg, `pip install faster-whisper`, доступ к huggingface.co и us.aws.cdn.hf.co
(модель ~1.6 ГБ скачивается при первом запуске). Если загрузка идёт через xethub и падает,
запускать с HF_HUB_DISABLE_XET=1.
"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np
from faster_whisper import WhisperModel

PROMPT = ("Бассейн, контроллер Аквасервис, ОВЕН ПР200, СП307, ПМ210, OWEN Cloud, pH, Redox, хлор, "
          "дозация, фильтровальный насос, аттракцион, пьезокнопка, долив, монтажник.")
# типовые галлюцинации Whisper на тишине в конце записи
JUNK = {"Спасибо.", "Продолжение следует...", "Субтитры сделал DimaTorzok"}


def load_audio(path: str) -> np.ndarray:
    """ffmpeg -> 16 кГц моно WAV -> float32 (обходим несовместимость PyAV)."""
    with tempfile.TemporaryDirectory() as tmp:
        wav_path = os.path.join(tmp, "a.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-vn", "-ac", "1", "-ar", "16000", wav_path],
                       check=True)
        with wave.open(wav_path) as w:
            raw = w.readframes(w.getnframes())
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def main() -> None:
    files = sys.argv[1:]
    if not files:
        sys.exit(__doc__)
    model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=os.cpu_count())
    for path in files:
        segments, _ = model.transcribe(load_audio(path), language="ru", beam_size=5, vad_filter=True,
                                       initial_prompt=PROMPT)
        print(f"## {os.path.basename(path)}\n\n```")
        for s in segments:
            text = s.text.strip()
            if text in JUNK:
                continue
            print(f"[{int(s.start // 60):02d}:{int(s.start % 60):02d}] {text}")
        print("```\n", flush=True)


if __name__ == "__main__":
    main()
