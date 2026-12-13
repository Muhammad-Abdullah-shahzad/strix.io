"""Kokoro TTS (kokoro-onnx). The model loads lazily on first use and stays in memory."""

from __future__ import annotations

import os
import threading
import uuid
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from . import config

SAMPLE_RATE = 24_000
MAX_EDGE_SILENCE_S = 0.06

# Engine ISO codes (and Kokoro's own espeak codes) -> Kokoro language code.
KOKORO_LANGS = ("en-us", "en-gb", "es", "fr-fr", "hi", "it", "ja", "pt-br", "cmn")
LANG_ALIASES = {
    "en": "en-us",
    "en-us": "en-us",
    "en-gb": "en-gb",
    "en-uk": "en-gb",
    "es": "es",
    "fr": "fr-fr",
    "fr-fr": "fr-fr",
    "hi": "hi",
    "it": "it",
    "ja": "ja",
    "pt": "pt-br",
    "pt-br": "pt-br",
    "zh": "cmn",
    "cmn": "cmn",
}

# Voice id prefix letter -> (Kokoro language, label suffix)
VOICE_LANGS = {
    "a": ("en-us", "US"),
    "b": ("en-gb", "UK"),
    "e": ("es", "Spanish"),
    "f": ("fr-fr", "French"),
    "h": ("hi", "Hindi"),
    "i": ("it", "Italian"),
    "j": ("ja", "Japanese"),
    "p": ("pt-br", "Brazilian Portuguese"),
    "z": ("cmn", "Mandarin"),
}
VOICE_GENDERS = {"f": "female", "m": "male"}
PREFERRED_EXAMPLES = ("af_heart", "af_bella", "am_michael", "am_fenrir", "bf_emma", "bm_george")


class TTSError(Exception):
    """Bad request (HTTP 400)."""


class ModelsMissingError(Exception):
    """Model files are not downloaded (HTTP 503)."""


def resolve_lang(lang: str | None) -> str:
    raw = (lang or "en").strip()
    key = raw.lower().replace("_", "-")
    if key in LANG_ALIASES:
        return LANG_ALIASES[key]
    primary = key.split("-", 1)[0]
    if primary in LANG_ALIASES:
        return LANG_ALIASES[primary]
    raise TTSError(f"Kokoro does not support language '{raw}'. Use TTS_PROVIDER=elevenlabs.")


def describe_voice(voice_id: str) -> dict:
    prefix = voice_id[:2]
    lang, region = VOICE_LANGS.get(prefix[:1], ("en-us", "US"))
    gender = VOICE_GENDERS.get(prefix[1:2], "unknown")
    name = voice_id.split("_", 1)[1] if "_" in voice_id else voice_id
    label = f"{name.replace('_', ' ').title()} ({region})"
    return {"id": voice_id, "lang": lang, "gender": gender, "label": label}


def trim_edges(audio: np.ndarray, sr: int, keep_s: float = MAX_EDGE_SILENCE_S) -> np.ndarray:
    """Cut leading/trailing silence down to at most `keep_s` per side. Internal pauses are untouched."""
    if audio.size == 0:
        return audio
    frame = max(1, int(sr * 0.005))  # 5 ms frames
    n = audio.size // frame
    if n == 0:
        return audio
    frames = audio[: n * frame].reshape(n, frame).astype(np.float64)
    rms = np.sqrt(np.mean(frames**2, axis=1))
    peak = float(np.max(np.abs(audio)))
    if peak <= 0:
        return audio[:0]
    # "Silent" = frame RMS more than 45 dB below the peak, with a -65 dBFS floor for very quiet input.
    threshold = max(peak * 10 ** (-45 / 20), 10 ** (-65 / 20))
    voiced = np.flatnonzero(rms > threshold)
    if voiced.size == 0:
        return audio
    keep = int(round(keep_s * sr))
    start = max(0, voiced[0] * frame - keep)
    end = min(audio.size, (voiced[-1] + 1) * frame + keep)
    out = audio[start:end].copy()
    # 3 ms fades so a hard cut never clicks.
    fade = min(int(sr * 0.003), out.size // 2)
    if fade > 0:
        ramp = np.linspace(0.0, 1.0, fade, dtype=out.dtype)
        out[:fade] *= ramp
        out[-fade:] *= ramp[::-1]
    return out


def write_wav_atomic(path: Path, audio: np.ndarray, sr: int) -> None:
    import soundfile as sf

    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.{os.getpid()}-{uuid.uuid4().hex[:8]}.tmp")
    try:
        sf.write(str(tmp), audio, sr, subtype="PCM_16", format="WAV")
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


@dataclass
class TTSResult:
    out_path: str
    duration_ms: int
    sample_rate: int


class KokoroEngine:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._kokoro = None
        self._voice_ids: list[str] | None = None

    @property
    def loaded(self) -> bool:
        return self._kokoro is not None

    @property
    def model_name(self) -> str:
        return config.KOKORO_MODEL.name

    def _require_files(self) -> tuple[Path, Path]:
        model, voices = config.kokoro_model_path(), config.kokoro_voices_path()
        missing = [p.name for p in (model, voices) if not p.is_file()]
        if missing:
            raise ModelsMissingError(
                f"Kokoro model files missing in {model.parent} ({', '.join(missing)}). "
                "Run `uv run strix-audio download-models` in services/audio."
            )
        return model, voices

    def voice_ids(self) -> list[str]:
        """Voice ids from the voices file (does not need the ONNX model to be loaded)."""
        if self._voice_ids is None:
            _, voices = self._require_files()
            with np.load(voices) as npz:
                self._voice_ids = sorted(npz.files)
        return self._voice_ids

    def voices(self) -> list[dict]:
        return [describe_voice(v) for v in self.voice_ids()]

    def _load(self):
        if self._kokoro is None:
            from kokoro_onnx import Kokoro

            model, voices = self._require_files()
            threads = int(os.environ.get("KOKORO_THREADS", "0") or 0)
            if threads > 0:  # optional override of onnxruntime's default (one thread per physical core)
                import onnxruntime as rt

                opts = rt.SessionOptions()
                opts.intra_op_num_threads = threads
                session = rt.InferenceSession(str(model), sess_options=opts, providers=["CPUExecutionProvider"])
                self._kokoro = Kokoro.from_session(session, str(voices))
            else:
                self._kokoro = Kokoro(str(model), str(voices))
        return self._kokoro

    def warm(self) -> None:
        with self._lock:
            self._load()

    def synthesize(self, text: str, voice: str, speed: float = 1.0, lang: str = "en") -> tuple[np.ndarray, int]:
        text = (text or "").strip()
        if not text:
            raise TTSError("text is empty")
        kokoro_lang = resolve_lang(lang)
        ids = self.voice_ids()
        if voice not in ids:
            examples = [v for v in PREFERRED_EXAMPLES if v in ids] or ids[:6]
            raise TTSError(
                f"Unknown voice '{voice}'. Valid voices include: {', '.join(examples)} "
                f"({len(ids)} total, see GET /voices)."
            )
        if not 0.5 <= speed <= 2.0:
            raise TTSError(f"speed must be between 0.5 and 2.0, got {speed}")
        with self._lock:
            kokoro = self._load()
            try:
                audio, sr = kokoro.create(text, voice=voice, speed=float(speed), lang=kokoro_lang)
            except ValueError as exc:  # e.g. text produced no phonemes
                raise TTSError(str(exc)) from exc
        audio = np.asarray(audio, dtype=np.float32).reshape(-1)
        audio = trim_edges(audio, sr)
        if audio.size == 0:
            raise TTSError("Kokoro produced no audio for this text")
        peak = float(np.max(np.abs(audio)))
        if peak > 0.999:  # never clip when converting to 16-bit
            audio = audio * (0.999 / peak)
        return audio, sr

    def to_file(self, text: str, voice: str, speed: float, lang: str, out_path: Path) -> TTSResult:
        audio, sr = self.synthesize(text, voice, speed, lang)
        write_wav_atomic(out_path, audio, sr)
        return TTSResult(out_path=str(out_path), duration_ms=int(round(audio.size * 1000 / sr)), sample_rate=sr)
