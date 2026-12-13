"""Model downloads: Kokoro (GitHub release files) and faster-whisper (Hugging Face hub).

Idempotent: files that are already present and verified are skipped. Downloads go to a `.part`
file first (resumed if interrupted) and are renamed only after size and SHA-256 checks pass.
"""

from __future__ import annotations

import hashlib
import os
import ssl
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from . import __version__, config

WHISPER_FILES = ("config.json", "model.bin", "tokenizer.json")


class DownloadError(RuntimeError):
    pass


def _ssl_context() -> ssl.SSLContext:
    try:
        import certifi  # transitive dependency (httpx / huggingface_hub)

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:  # pragma: no cover
        return ssl.create_default_context()


def sha256_of(path: Path, chunk: int = 4 * 1024 * 1024) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        while block := fh.read(chunk):
            digest.update(block)
    return digest.hexdigest()


def _fmt_mb(n: float) -> str:
    return f"{n / 1_048_576:.1f} MB"


class _Progress:
    def __init__(self, label: str, total: int, start: int = 0) -> None:
        self.label = label
        self.total = total
        self.done = start
        self.started = time.monotonic()
        self.start_bytes = start
        self.last_print = 0.0
        self.interactive = sys.stderr.isatty()

    def update(self, n: int) -> None:
        self.done += n
        now = time.monotonic()
        if now - self.last_print < (0.2 if self.interactive else 5.0) and self.done < self.total:
            return
        self.last_print = now
        elapsed = max(now - self.started, 1e-6)
        speed = (self.done - self.start_bytes) / elapsed
        pct = 100.0 * self.done / self.total if self.total else 0.0
        line = f"  {self.label}: {pct:5.1f}%  {_fmt_mb(self.done)} / {_fmt_mb(self.total)}  {_fmt_mb(speed)}/s"
        if self.interactive:
            sys.stderr.write("\r" + line.ljust(78))
        else:
            sys.stderr.write(line + "\n")
        sys.stderr.flush()

    def close(self) -> None:
        if self.interactive:
            sys.stderr.write("\n")
            sys.stderr.flush()


def verify_file(target: Path, remote: config.RemoteFile, check_hash: bool = True) -> str | None:
    """Return None if the file is valid, else a reason."""
    if not target.is_file():
        return "missing"
    size = target.stat().st_size
    if size != remote.size:
        return f"size {size} != expected {remote.size}"
    if check_hash and remote.sha256:
        digest = sha256_of(target)
        if digest != remote.sha256:
            return f"sha256 {digest} != expected {remote.sha256}"
    return None


def download_file(remote: config.RemoteFile, target: Path, retries: int = 3) -> Path:
    target.parent.mkdir(parents=True, exist_ok=True)
    if verify_file(target, remote) is None:
        print(f"  {remote.name}: already present, verified")
        return target

    part = target.with_name(target.name + ".part")
    ctx = _ssl_context()
    attempt = 0
    while True:
        attempt += 1
        have = part.stat().st_size if part.exists() else 0
        if have > remote.size:
            part.unlink()
            have = 0
        headers = {"User-Agent": f"strix-audio/{__version__}"}
        if have:
            headers["Range"] = f"bytes={have}-"
        req = urllib.request.Request(remote.url, headers=headers)
        try:
            with urllib.request.urlopen(req, context=ctx, timeout=60) as resp:
                if have and resp.status != 206:  # server ignored the range: start over
                    have = 0
                mode = "ab" if have else "wb"
                progress = _Progress(remote.name, remote.size, have)
                with part.open(mode) as fh:
                    while chunk := resp.read(1024 * 256):
                        fh.write(chunk)
                        progress.update(len(chunk))
                progress.close()
            break
        except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as exc:
            if attempt >= retries:
                raise DownloadError(f"Failed to download {remote.url}: {exc}") from exc
            print(f"\n  {remote.name}: {exc}; retrying ({attempt}/{retries - 1})", file=sys.stderr)
            time.sleep(2 * attempt)

    reason = verify_file(part, remote)
    if reason is not None:
        part.unlink(missing_ok=True)
        raise DownloadError(f"{remote.name} failed verification ({reason}); deleted, please retry")
    os.replace(part, target)
    print(f"  {remote.name}: downloaded and verified")
    return target


def download_kokoro() -> None:
    print(f"Kokoro v1.0 -> {config.kokoro_dir()}")
    for remote in config.KOKORO_FILES:
        download_file(remote, config.kokoro_dir() / remote.name)


def whisper_repo_id(name: str) -> str:
    from faster_whisper.utils import _MODELS

    if "/" in name:
        return name
    if name not in _MODELS:
        raise DownloadError(f"Unknown faster-whisper model '{name}'. Known: {', '.join(_MODELS)}")
    return _MODELS[name]


def whisper_model_path(name: str, local_only: bool = True) -> Path | None:
    """Local snapshot folder of a faster-whisper model, or None if it is not downloaded."""
    import huggingface_hub

    config.configure_environment()
    try:
        path = huggingface_hub.snapshot_download(
            whisper_repo_id(name),
            cache_dir=str(config.whisper_dir()),
            local_files_only=local_only,
            allow_patterns=["config.json", "preprocessor_config.json", "model.bin", "tokenizer.json", "vocabulary.*"],
        )
    except Exception:  # noqa: BLE001 - LocalEntryNotFoundError and friends
        return None
    folder = Path(path)
    if all((folder / f).is_file() for f in WHISPER_FILES):
        return folder
    return None


def download_whisper(name: str) -> Path:
    import huggingface_hub

    config.configure_environment()
    print(f"faster-whisper '{name}' -> {config.whisper_dir()}")
    existing = whisper_model_path(name, local_only=True)
    if existing is not None:
        print(f"  {name}: already present, verified")
        return existing
    huggingface_hub.snapshot_download(
        whisper_repo_id(name),
        cache_dir=str(config.whisper_dir()),
        allow_patterns=["config.json", "preprocessor_config.json", "model.bin", "tokenizer.json", "vocabulary.*"],
    )
    folder = whisper_model_path(name, local_only=True)
    if folder is None:
        raise DownloadError(f"faster-whisper '{name}' download is incomplete (missing {', '.join(WHISPER_FILES)})")
    size = sum(f.stat().st_size for f in folder.iterdir() if f.is_file())
    print(f"  {name}: downloaded and verified ({_fmt_mb(size)})")
    return folder


def kokoro_ready() -> bool:
    return all(verify_file(config.kokoro_dir() / r.name, r, check_hash=False) is None for r in config.KOKORO_FILES)
