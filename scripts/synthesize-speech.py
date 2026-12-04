import contextlib
import io
import json
from pathlib import Path
import struct
import sys
import wave

import numpy as np
from supertonic import TTS


def synthesize(model, style, text):
    text = text.strip()
    if not text or len(text) > 2400:
        raise ValueError("Invalid speech text length")

    with contextlib.redirect_stdout(sys.stderr):
        waveform, _ = model.synthesize(
            text,
            voice_style=style,
            lang="ko",
            speed=0.93,
            total_steps=8,
            silence_duration=0.24,
        )

    samples = np.asarray(waveform).reshape(-1)
    pcm = (np.clip(samples * 0.93, -1, 1) * 32767).astype("<i2")
    if not pcm.size:
        raise ValueError("No audio was synthesized")
    audio = io.BytesIO()
    with wave.open(audio, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(model.sample_rate)
        wav.writeframes(pcm.tobytes())
    return audio.getbuffer()


def main():
    with contextlib.redirect_stdout(sys.stderr):
        model = TTS(
            model="supertonic-3",
            model_dir=Path(sys.argv[1]),
            auto_download=False,
            intra_op_num_threads=4,
            inter_op_num_threads=1,
        )
        style = model.get_voice_style("M1")
    out = sys.stdout.buffer
    if "--worker" not in sys.argv[2:]:
        out.write(synthesize(model, style, sys.stdin.buffer.read().decode("utf-8")))
        return

    synthesize(model, style, "안녕하세요.")
    out.write(struct.pack(">I", 0))
    out.flush()
    for line in sys.stdin.buffer:
        try:
            audio = synthesize(model, style, json.loads(line))
        except (TypeError, ValueError, RuntimeError):
            out.write(struct.pack(">I", 0))
        else:
            out.write(struct.pack(">I", len(audio)))
            out.write(audio)
        out.flush()


if __name__ == "__main__":
    main()
