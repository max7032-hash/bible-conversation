import contextlib
import io
from pathlib import Path
import sys
import wave

import numpy as np
from supertonic import TTS


def main():
    text = sys.stdin.buffer.read().decode("utf-8").strip()
    if not text or len(text) > 2400:
        raise ValueError("Invalid speech text length")

    with contextlib.redirect_stdout(sys.stderr):
        model = TTS(
            model="supertonic-3",
            model_dir=Path(sys.argv[1]),
            auto_download=False,
            intra_op_num_threads=4,
            inter_op_num_threads=1,
        )
        waveform, _ = model.synthesize(
            text,
            voice_style=model.get_voice_style("M1"),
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
    sys.stdout.buffer.write(audio.getbuffer())


if __name__ == "__main__":
    main()
