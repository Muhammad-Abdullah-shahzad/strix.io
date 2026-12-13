"""faster-whisper transcription with word timestamps. Models load lazily and stay in memory."""

from __future__ import annotations

import os
import threading
from dataclasses import dataclass, field
from pathlib import Path

from . import config


class TranscribeError(Exception):
    """Bad request (HTTP 400)."""


LANG_FIXUPS = {"cmn": "zh", "iw": "he", "jw": "jv"}
WHISPER_SR = 16_000


def decode_audio(path: Path, sampling_rate: int = WHISPER_SR):
    """Decode any audio PyAV/FFmpeg can read (WAV, MP3, MP4/M4A with AAC, ...) to mono float32 at 16 kHz.

    faster-whisper ships its own decoder, but 1.2.1 passes `metadata_errors=` to `av.open`, which
    PyAV >= 15 removed. Doing it here keeps us working on any PyAV version.
    """
    import gc

    import av
    import numpy as np

    try:
        container = av.open(str(path), mode="r", metadata_errors="ignore")
    except TypeError:
        container = av.open(str(path), mode="r")
    resampler = av.audio.resampler.AudioResampler(format="s16", layout="mono", rate=sampling_rate)
    chunks = []
    try:
        if not container.streams.audio:
            raise TranscribeError(f"'{path}' has no audio stream")
        stream = container.streams.audio[0]
        frames = container.decode(stream)
        while True:
            try:
                frame = next(frames)
            except StopIteration:
                break
            except av.error.InvalidDataError:
                continue
            frame.pts = None
            for out in resampler.resample(frame):
                chunks.append(out.to_ndarray().reshape(-1))
        for out in resampler.resample(None):  # flush
            chunks.append(out.to_ndarray().reshape(-1))
    finally:
        container.close()
        del resampler
        gc.collect()
    if not chunks:
        raise TranscribeError(f"'{path}' contains no decodable audio")
    return np.concatenate(chunks).astype(np.float32) / 32768.0


def whisper_language(language: str | None) -> str | None:
    """`en-US` -> `en`, `cmn` -> `zh`, empty -> None (auto-detect)."""
    if language is None or not language.strip():
        return None
    primary = language.strip().lower().replace("_", "-").split("-", 1)[0]
    primary = LANG_FIXUPS.get(primary, primary)
    from faster_whisper.tokenizer import _LANGUAGE_CODES

    if primary not in _LANGUAGE_CODES:
        raise TranscribeError(f"Whisper does not support language '{language}'")
    return primary


@dataclass
class _Slot:
    lock: threading.Lock = field(default_factory=threading.Lock)
    model: object | None = None


class WhisperEngine:
    def __init__(self) -> None:
        self._slots: dict[str, _Slot] = {}
        self._slots_lock = threading.Lock()

    def loaded(self) -> list[str]:
        return sorted(name for name, slot in list(self._slots.items()) if slot.model is not None)

    def _slot(self, name: str) -> _Slot:
        with self._slots_lock:
            if name not in self._slots:
                self._slots[name] = _Slot()
            return self._slots[name]

    def _load(self, name: str, slot: _Slot):
        if slot.model is None:
            from faster_whisper import WhisperModel

            config.configure_environment()
            threads = int(os.environ.get("WHISPER_CPU_THREADS", "0") or 0)
            slot.model = WhisperModel(
                name,
                device="cpu",
                compute_type="int8",
                cpu_threads=threads,
                download_root=str(config.whisper_dir()),
            )
        return slot.model

    def warm(self, name: str) -> None:
        slot = self._slot(name)
        with slot.lock:
            self._load(name, slot)

    def transcribe(self, audio_path: Path, language: str | None = None, initial_prompt: str | None = None) -> dict:
        lang = whisper_language(language)
        name = config.whisper_model_for(language)
        if name.endswith(".en"):
            if lang not in (None, "en"):
                raise TranscribeError(f"Model '{name}' is English-only but language '{language}' was requested")
            lang = "en"
        try:
            audio = decode_audio(audio_path)
        except TranscribeError:
            raise
        except Exception as exc:  # PyAV/FFmpeg errors for unreadable or non-media files
            raise TranscribeError(f"Could not decode audio '{audio_path}': {exc}") from exc
        slot = self._slot(name)
        prompt = (initial_prompt or "").strip() or None
        with slot.lock:
            model = self._load(name, slot)
            segments, info = model.transcribe(
                audio,
                language=lang,
                initial_prompt=prompt,
                word_timestamps=True,
                vad_filter=False,
                beam_size=5,
                condition_on_previous_text=False,
            )
            segments = list(segments)  # the generator does the actual decoding

        words = []
        texts = []
        for seg in segments:
            if seg.text.strip():
                texts.append(seg.text.strip())
            for w in seg.words or []:
                token = w.word.strip()
                if not token:
                    continue
                start_ms = int(round(w.start * 1000))
                end_ms = max(start_ms, int(round(w.end * 1000)))
                words.append(
                    {"word": token, "start_ms": start_ms, "end_ms": end_ms, "probability": round(float(w.probability), 4)}
                )
        return {
            "language": info.language,
            "duration_ms": int(round(info.duration * 1000)),
            "text": " ".join(texts),
            "words": words,
        }

