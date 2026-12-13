"""`strix-audio` command line: serve, download-models, tts, transcribe, voices, gen-assets."""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

from . import __version__, config


def _env_port() -> int:
    raw = os.environ.get("STRIX_AUDIO_PORT", "").strip()
    try:
        return int(raw) if raw else config.DEFAULT_PORT
    except ValueError:
        return config.DEFAULT_PORT


def cmd_serve(args: argparse.Namespace) -> int:
    from .server import serve

    host = args.host or os.environ.get("STRIX_AUDIO_HOST", "").strip() or config.DEFAULT_HOST
    port = args.port or _env_port()
    preload = args.preload or os.environ.get("STRIX_AUDIO_PRELOAD", "").strip().lower() in ("1", "true", "yes")
    print(f"strix-audio {__version__} on http://{host}:{port}  (models: {config.models_dir()})", flush=True)
    serve(host, port, preload)
    return 0


def cmd_download(args: argparse.Namespace) -> int:
    from .download import DownloadError, download_kokoro, download_whisper

    names = [n.strip() for n in args.whisper.split(",") if n.strip()]
    try:
        if not args.skip_kokoro:
            download_kokoro()
        for name in names:
            download_whisper(name)
    except DownloadError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    print(f"Models ready in {config.models_dir()}")
    return 0


def cmd_tts(args: argparse.Namespace) -> int:
    from .tts import KokoroEngine, ModelsMissingError, TTSError

    out = Path(args.out).expanduser().resolve()
    engine = KokoroEngine()
    started = time.monotonic()
    try:
        result = engine.to_file(args.text, args.voice, args.speed, args.lang, out)
    except (TTSError, ModelsMissingError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    elapsed = time.monotonic() - started
    print(json.dumps({**result.__dict__, "elapsed_s": round(elapsed, 2)}, indent=2))
    return 0


def cmd_transcribe(args: argparse.Namespace) -> int:
    from .stt import TranscribeError, WhisperEngine

    path = Path(args.path).expanduser()
    if not path.is_file():
        print(f"error: file not found: {path}", file=sys.stderr)
        return 2
    try:
        result = WhisperEngine().transcribe(path.resolve(), args.language, args.initial_prompt)
    except TranscribeError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


def cmd_voices(args: argparse.Namespace) -> int:
    from .tts import KokoroEngine, ModelsMissingError

    try:
        voices = KokoroEngine().voices()
    except ModelsMissingError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps({"voices": voices}, indent=2))
    else:
        for v in voices:
            print(f"{v['id']:14s} {v['lang']:6s} {v['gender']:7s} {v['label']}")
    return 0


def cmd_gen_assets(args: argparse.Namespace) -> int:
    from .assets import AssetError, gen_assets

    tracks = [t.strip() for t in args.tracks.split(",")] if args.tracks else None
    try:
        gen_assets(args.only, Path(args.assets_dir).resolve() if args.assets_dir else None, tracks, args.jobs)
    except AssetError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="strix-audio", description="Strix audio sidecar (Kokoro TTS, faster-whisper, CC0 music/SFX)")
    p.add_argument("--version", action="version", version=f"strix-audio {__version__}")
    sub = p.add_subparsers(dest="command", required=True)

    s = sub.add_parser("serve", help="run the HTTP API (default 127.0.0.1:8765)")
    s.add_argument("--host", help="bind address (env STRIX_AUDIO_HOST, default 127.0.0.1)")
    s.add_argument("--port", type=int, help="port (env STRIX_AUDIO_PORT, default 8765)")
    s.add_argument("--preload", action="store_true", help="warm Kokoro + whisper in the background at startup (env STRIX_AUDIO_PRELOAD=1)")
    s.set_defaults(func=cmd_serve)

    s = sub.add_parser("download-models", help="download Kokoro v1.0 and faster-whisper models (idempotent)")
    s.add_argument("--whisper", default="base.en", help="comma-separated faster-whisper models (default: base.en)")
    s.add_argument("--skip-kokoro", action="store_true", help="only download the whisper models")
    s.set_defaults(func=cmd_download)

    s = sub.add_parser("tts", help="synthesize speech to a WAV file")
    s.add_argument("--text", required=True)
    s.add_argument("--voice", required=True, help="e.g. af_heart, am_michael (see `voices`)")
    s.add_argument("--speed", type=float, default=1.0)
    s.add_argument("--lang", default="en", help="en, en-GB, es, fr, hi, it, ja, pt, zh (or Kokoro codes)")
    s.add_argument("--out", required=True, help="output .wav path")
    s.set_defaults(func=cmd_tts)

    s = sub.add_parser("transcribe", help="word-level transcription of any audio/video file (JSON)")
    s.add_argument("path")
    s.add_argument("--language", default=None, help="e.g. en; omit to auto-detect (uses the multilingual model)")
    s.add_argument("--initial-prompt", default=None)
    s.set_defaults(func=cmd_transcribe)

    s = sub.add_parser("voices", help="list Kokoro voices")
    s.add_argument("--json", action="store_true")
    s.set_defaults(func=cmd_voices)

    s = sub.add_parser("gen-assets", help="generate the CC0 music beds and SFX into assets/")
    s.add_argument("--only", choices=["music", "sfx"], default=None)
    s.add_argument("--tracks", default=None, help="comma-separated moods to re-render (default: all)")
    s.add_argument("--assets-dir", default=None, help="override the output folder (default: <repo>/assets)")
    s.add_argument("--jobs", type=int, default=None, help="tracks rendered in parallel (default: min(4, cores / 2))")
    s.set_defaults(func=cmd_gen_assets)
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return int(args.func(args) or 0)
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    sys.exit(main())
