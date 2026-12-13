from __future__ import annotations

import shutil

import pytest
from fastapi.testclient import TestClient

from strix_audio import config
from strix_audio.download import whisper_model_path
from strix_audio.server import create_app

SKIP_KOKORO = "Kokoro model not downloaded: run `uv run strix-audio download-models`"
SKIP_WHISPER = "faster-whisper model not downloaded: run `uv run strix-audio download-models`"


def kokoro_available() -> bool:
    return config.kokoro_model_path().is_file() and config.kokoro_voices_path().is_file()


def whisper_available() -> bool:
    return whisper_model_path(config.whisper_model_for("en")) is not None


@pytest.fixture(scope="session")
def client():
    """One app for the whole session so models load once."""
    with TestClient(create_app()) as c:
        yield c


@pytest.fixture(scope="session")
def need_kokoro():
    if not kokoro_available():
        pytest.skip(SKIP_KOKORO)


@pytest.fixture(scope="session")
def need_whisper():
    if not whisper_available():
        pytest.skip(SKIP_WHISPER)


@pytest.fixture(scope="session")
def need_ffmpeg():
    if not shutil.which("ffmpeg"):
        pytest.skip("ffmpeg not on PATH")
