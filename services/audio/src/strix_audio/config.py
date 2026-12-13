"""Paths, environment settings and model file metadata.

Everything is resolved relative to this package (never the current working directory), so the
service behaves the same whether it is started by `pnpm`, by the engine, or from a terminal.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

PACKAGE_DIR = Path(__file__).resolve().parent

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8765


def service_dir() -> Path:
    """`services/audio` when running from the repo (uv installs the project in editable mode)."""
    candidate = PACKAGE_DIR.parents[1]  # src/strix_audio -> src -> services/audio
    if candidate.name == "src":
        candidate = candidate.parent
    if (candidate / "pyproject.toml").is_file():
        return candidate
    # Installed as a regular wheel somewhere else: fall back to a per-user cache directory.
    return Path.home() / ".cache" / "strix-audio"


def models_dir() -> Path:
    env = os.environ.get("STRIX_MODELS_DIR", "").strip()
    if env:
        return Path(env).expanduser().resolve()
    return service_dir() / ".models"


def kokoro_dir() -> Path:
    return models_dir() / "kokoro"


def whisper_dir() -> Path:
    return models_dir() / "whisper"


def find_repo_root(start: Path | None = None) -> Path | None:
    """Walk up from `start` (default: this package, then the cwd) to the folder holding pnpm-workspace.yaml."""
    starts = [start] if start is not None else [PACKAGE_DIR, Path.cwd()]
    for origin in starts:
        for folder in [origin.resolve(), *origin.resolve().parents]:
            if (folder / "pnpm-workspace.yaml").is_file():
                return folder
    return None


def whisper_model_for(language: str | None) -> str:
    """English (or en-*) uses WHISPER_MODEL_EN; anything else, including auto-detect, uses WHISPER_MODEL."""
    lang = (language or "").strip().lower().replace("_", "-")
    if lang == "en" or lang.startswith("en-"):
        return os.environ.get("WHISPER_MODEL_EN", "").strip() or "base.en"
    return os.environ.get("WHISPER_MODEL", "").strip() or "base"


@dataclass(frozen=True)
class RemoteFile:
    name: str
    url: str
    size: int
    sha256: str


KOKORO_RELEASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"

KOKORO_MODEL = RemoteFile(
    name="kokoro-v1.0.onnx",
    url=f"{KOKORO_RELEASE}/kokoro-v1.0.onnx",
    size=325_532_387,
    sha256="7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5",
)
KOKORO_VOICES = RemoteFile(
    name="voices-v1.0.bin",
    url=f"{KOKORO_RELEASE}/voices-v1.0.bin",
    size=28_214_398,
    sha256="bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
)
KOKORO_FILES = (KOKORO_MODEL, KOKORO_VOICES)


def kokoro_model_path() -> Path:
    return kokoro_dir() / KOKORO_MODEL.name


def kokoro_voices_path() -> Path:
    return kokoro_dir() / KOKORO_VOICES.name


def configure_environment() -> None:
    """Quiet, private defaults for the Hugging Face hub used by faster-whisper downloads."""
    os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")  # Windows without developer mode
    os.environ.setdefault("HF_HUB_DISABLE_IMPLICIT_TOKEN", "1")
