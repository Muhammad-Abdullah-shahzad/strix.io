from __future__ import annotations

import re
import subprocess
import time
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np
import pytest
import soundfile as sf
from fastapi.testclient import TestClient

from strix_audio import __version__
from strix_audio.server import create_app
from strix_audio.tts import resolve_lang

TEXT = "The Roman Empire did not fall in a day. It rotted from the inside for two hundred years."


def _words(text: str) -> list[str]:
    text = text.lower().replace("200", "two hundred")
    return re.findall(r"[a-z']+", text)


@pytest.fixture(scope="session")
def tts_wav(client, need_kokoro, tmp_path_factory) -> tuple[Path, dict]:
    out = tmp_path_factory.mktemp("tts") / "nested" / "rome.wav"
    r = client.post("/tts", json={"text": TEXT, "voice": "am_michael", "speed": 1.05, "lang": "en", "out_path": str(out)})
    assert r.status_code == 200, r.text
    return out, r.json()


# ---------------------------------------------------------------- health / voices


def test_health_is_instant_and_models_unloaded():
    with TestClient(create_app()) as c:
        started = time.monotonic()
        r = c.get("/health")
        assert time.monotonic() - started < 0.5
    assert r.status_code == 200
    assert r.json() == {
        "status": "ok",
        "version": __version__,
        "kokoro": {"loaded": False, "model": "kokoro-v1.0.onnx"},
        "whisper": {"loaded": []},
    }


def test_voices(client, need_kokoro):
    r = client.get("/voices")
    assert r.status_code == 200
    voices = {v["id"]: v for v in r.json()["voices"]}
    assert voices["af_heart"] == {"id": "af_heart", "lang": "en-us", "gender": "female", "label": "Heart (US)"}
    assert voices["am_michael"]["gender"] == "male"
    assert voices["bf_emma"]["lang"] == "en-gb"
    assert len(voices) >= 50


# ---------------------------------------------------------------- tts


def test_tts_writes_wav(tts_wav):
    out, body = tts_wav
    assert body["out_path"] == str(out)
    assert body["sample_rate"] == 24000
    assert out.is_file()
    info = sf.info(str(out))
    assert (info.samplerate, info.channels, info.subtype) == (24000, 1, "PCM_16")
    assert body["duration_ms"] > 2000
    assert abs(info.frames * 1000 / info.samplerate - body["duration_ms"]) <= 1
    audio, sr = sf.read(str(out))
    threshold = np.max(np.abs(audio)) * 10 ** (-40 / 20)
    loud = np.flatnonzero(np.abs(audio) > threshold)
    assert loud[0] / sr <= 0.08, "leading silence should be trimmed to ~60 ms"
    assert (audio.size - loud[-1]) / sr <= 0.08, "trailing silence should be trimmed to ~60 ms"


def test_tts_health_reports_loaded(client, tts_wav):
    assert client.get("/health").json()["kokoro"]["loaded"] is True


def test_tts_unsupported_language(client, tmp_path):
    r = client.post("/tts", json={"text": "hi", "voice": "af_heart", "lang": "ur", "out_path": str(tmp_path / "x.wav")})
    assert r.status_code == 400
    assert r.json() == {"detail": "Kokoro does not support language 'ur'. Use TTS_PROVIDER=elevenlabs."}


def test_tts_unknown_voice(client, tmp_path, need_kokoro):
    r = client.post("/tts", json={"text": "hi", "voice": "zz_nobody", "out_path": str(tmp_path / "x.wav")})
    assert r.status_code == 400
    assert "Unknown voice 'zz_nobody'" in r.json()["detail"]
    assert "af_heart" in r.json()["detail"]


def test_tts_bad_input(client, tmp_path):
    assert client.post("/tts", json={"text": "hi", "voice": "af_heart", "out_path": "relative.wav"}).status_code == 400
    r = client.post("/tts", json={"text": "hi", "voice": "af_heart", "speed": 5, "out_path": str(tmp_path / "x.wav")})
    assert r.status_code == 422
    assert "detail" in r.json()
    assert client.post("/tts", json={"voice": "af_heart", "out_path": str(tmp_path / "x.wav")}).status_code == 422


@pytest.mark.parametrize(
    ("code", "expected"),
    [
        ("en", "en-us"), ("en-US", "en-us"), ("en-GB", "en-gb"), ("es", "es"), ("fr", "fr-fr"), ("hi", "hi"),
        ("it", "it"), ("ja", "ja"), ("pt", "pt-br"), ("pt-BR", "pt-br"), ("zh", "cmn"), ("cmn", "cmn"),
        ("fr-fr", "fr-fr"), ("en-us", "en-us"),
    ],
)
def test_lang_mapping(code, expected):
    assert resolve_lang(code) == expected


# ---------------------------------------------------------------- transcribe


def test_transcribe_matches_text(client, tts_wav, need_whisper):
    out, tts = tts_wav
    r = client.post("/transcribe", json={"audio_path": str(out), "language": "en"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["language"] == "en"
    assert abs(body["duration_ms"] - tts["duration_ms"]) <= 5
    words = body["words"]
    got = _words(" ".join(w["word"] for w in words))
    ratio = SequenceMatcher(None, _words(TEXT), got).ratio()
    assert ratio >= 0.85, (got, ratio)
    starts = [w["start_ms"] for w in words]
    assert starts == sorted(starts)
    for w in words:
        assert w["word"] == w["word"].strip() and w["word"]
        assert 0 <= w["start_ms"] <= w["end_ms"] <= body["duration_ms"] + 50
        assert 0.0 <= w["probability"] <= 1.0
    assert client.get("/health").json()["whisper"]["loaded"] == ["base.en"]


def test_transcribe_m4a(client, tts_wav, need_whisper, need_ffmpeg, tmp_path):
    out, _ = tts_wav
    m4a = tmp_path / "rome.m4a"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(out), "-c:a", "aac", "-b:a", "128k", str(m4a)], check=True)
    r = client.post("/transcribe", json={"audio_path": str(m4a), "language": "en-US"})
    assert r.status_code == 200, r.text
    ratio = SequenceMatcher(None, _words(TEXT), _words(r.json()["text"])).ratio()
    assert ratio >= 0.85


def test_transcribe_missing_file(client, tmp_path):
    r = client.post("/transcribe", json={"audio_path": str(tmp_path / "nope.wav")})
    assert r.status_code == 404
    assert "not found" in r.json()["detail"]


def test_transcribe_not_audio(client, tmp_path, need_whisper):
    bad = tmp_path / "bad.wav"
    bad.write_text("this is not audio")
    r = client.post("/transcribe", json={"audio_path": str(bad), "language": "en"})
    assert r.status_code == 400
    assert "decode" in r.json()["detail"]


def test_transcribe_bad_language(client, tts_wav):
    out, _ = tts_wav
    r = client.post("/transcribe", json={"audio_path": str(out), "language": "xx"})
    assert r.status_code == 400
