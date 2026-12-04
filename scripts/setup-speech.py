import os
from pathlib import Path
import secrets
import subprocess
import venv


def main():
    root = Path(__file__).resolve().parents[1]
    speech_dir = root / ".generated" / "speech"
    environment = speech_dir / "venv"
    python = environment / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.is_file():
        venv.EnvBuilder(with_pip=True).create(environment)

    subprocess.run(
        [str(python), "-m", "pip", "--disable-pip-version-check", "install",
         "--only-binary=:all:", "supertonic==1.3.1"],
        check=True,
    )
    subprocess.run(
        [str(python), "-c", """
import sys
from huggingface_hub import snapshot_download

snapshot_download(
    repo_id="supertone-oss-archive/supertonic-3",
    revision="aafc6e32416a594460b32413efc49d7fe4ce6d46",
    local_dir=sys.argv[1],
    cache_dir=sys.argv[2],
    allow_patterns=["onnx/*", "voice_styles/M1.json", "LICENSE*"],
    token=False,
    max_workers=3,
)
""", str(speech_dir / "models"), str(speech_dir / "cache")],
        check=True,
    )
    try:
        fd = os.open(speech_dir / "signing-key", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        pass
    else:
        with os.fdopen(fd, "w", encoding="ascii") as key:
            key.write(secrets.token_hex(32))
    print("Local Korean speech is installed.")


if __name__ == "__main__":
    main()
