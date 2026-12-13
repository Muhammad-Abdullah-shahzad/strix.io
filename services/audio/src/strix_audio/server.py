"""FastAPI app. Blocking work runs in plain `def` handlers, i.e. in Starlette's thread pool, so
`/health` answers in milliseconds while speech is synthesized or transcribed (onnxruntime and
CTranslate2 release the GIL during inference). One caveat: onnxruntime holds the GIL for about a second
while it first loads the Kokoro model, so a /health call that races the very first /tts can take that
long. `serve --preload` moves that one-time load to startup."""

from __future__ import annotations

import logging
import threading
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import __version__
from .stt import TranscribeError, WhisperEngine
from .tts import KokoroEngine, ModelsMissingError, TTSError

log = logging.getLogger("strix_audio")


class TTSRequest(BaseModel):
    text: str = Field(min_length=1)
    voice: str = Field(min_length=1)
    speed: float = Field(default=1.0, ge=0.5, le=2.0)
    lang: str = "en"
    out_path: str = Field(min_length=1)


class TTSResponse(BaseModel):
    out_path: str
    duration_ms: int
    sample_rate: int


class TranscribeRequest(BaseModel):
    audio_path: str = Field(min_length=1)
    language: str | None = None
    initial_prompt: str | None = None


class Word(BaseModel):
    word: str
    start_ms: int
    end_ms: int
    probability: float


class TranscribeResponse(BaseModel):
    language: str
    duration_ms: int
    text: str
    words: list[Word]


def _preload(kokoro: KokoroEngine, whisper: WhisperEngine) -> None:
    """Warm both models in the background (opt-in). Loading Kokoro holds the GIL inside onnxruntime for
    about a second, so doing it at startup keeps that pause out of the first real request."""
    from . import config
    from .download import whisper_model_path

    started = time.monotonic()
    try:
        kokoro.warm()
        kokoro.synthesize("Ready.", "af_heart" if "af_heart" in kokoro.voice_ids() else kokoro.voice_ids()[0])
        name = config.whisper_model_for("en")
        if whisper_model_path(name) is not None:
            whisper.warm(name)
        log.info("Preloaded models in %.1fs", time.monotonic() - started)
    except Exception as exc:  # noqa: BLE001 - never kill the server over a warm-up
        log.warning("Preload skipped: %s", exc)


def create_app(kokoro: KokoroEngine | None = None, whisper: WhisperEngine | None = None, preload: bool = False) -> FastAPI:
    engines = {"kokoro": kokoro or KokoroEngine(), "whisper": whisper or WhisperEngine()}

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        if preload:
            threading.Thread(target=_preload, args=(engines["kokoro"], engines["whisper"]), daemon=True).start()
        yield

    app = FastAPI(title="Strix audio service", version=__version__, lifespan=lifespan)
    app.state.kokoro = engines["kokoro"]
    app.state.whisper = engines["whisper"]

    @app.exception_handler(ModelsMissingError)
    async def _models_missing(_: Request, exc: ModelsMissingError) -> JSONResponse:
        return JSONResponse(status_code=503, content={"detail": str(exc)})

    @app.exception_handler(Exception)
    async def _unexpected(_: Request, exc: Exception) -> JSONResponse:
        log.exception("Unhandled error")
        return JSONResponse(status_code=500, content={"detail": f"{type(exc).__name__}: {exc}"})

    @app.get("/health")
    def health() -> dict:
        k: KokoroEngine = app.state.kokoro
        w: WhisperEngine = app.state.whisper
        return {
            "status": "ok",
            "version": __version__,
            "kokoro": {"loaded": k.loaded, "model": k.model_name},
            "whisper": {"loaded": w.loaded()},
        }

    @app.get("/voices")
    def voices() -> dict:
        return {"voices": app.state.kokoro.voices()}

    @app.post("/tts", response_model=TTSResponse)
    def tts(req: TTSRequest) -> TTSResponse:
        out = Path(req.out_path).expanduser()
        if not out.is_absolute():
            raise HTTPException(400, f"out_path must be absolute, got '{req.out_path}'")
        if out.is_dir():
            raise HTTPException(400, f"out_path is a directory: '{req.out_path}'")
        try:
            result = app.state.kokoro.to_file(req.text, req.voice, req.speed, req.lang, out)
        except TTSError as exc:
            raise HTTPException(400, str(exc)) from exc
        except OSError as exc:
            raise HTTPException(400, f"Could not write '{out}': {exc}") from exc
        return TTSResponse(out_path=result.out_path, duration_ms=result.duration_ms, sample_rate=result.sample_rate)

    @app.post("/transcribe", response_model=TranscribeResponse)
    def transcribe(req: TranscribeRequest) -> dict:
        path = Path(req.audio_path).expanduser()
        if not path.is_file():
            raise HTTPException(404, f"Audio file not found: '{req.audio_path}'")
        try:
            return app.state.whisper.transcribe(path.resolve(), req.language, req.initial_prompt)
        except TranscribeError as exc:
            raise HTTPException(400, str(exc)) from exc

    return app


def serve(host: str, port: int, preload: bool = False) -> None:
    import uvicorn

    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    uvicorn.run(create_app(preload=preload), host=host, port=port, log_level="info")
