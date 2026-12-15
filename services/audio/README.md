# strix-audio

The Python sidecar behind Strix's audio steps:

- **TTS:** [Kokoro v1.0](https://github.com/thewh1teagle/kokoro-onnx) via `kokoro-onnx` (local, free, CPU).
- **Alignment:** [faster-whisper](https://github.com/SYSTRAN/faster-whisper) word timestamps for any audio or video file.
- **Music and SFX:** a generator that synthesizes the starter library in `assets/music` and `assets/sfx`.
  Every file is original and CC0.

It is a small FastAPI app on `127.0.0.1:8765`. The engine (`packages/engine`) starts it automatically
when it isn't already running. Files are passed **by path**, not as bytes, because both processes share
the disk.

## Setup

You need [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 for you) and FFmpeg on `PATH`.
FFmpeg is only used here to encode the generated music to MP3, but the engine needs it anyway.

| OS                   | uv                                                                                                                             | FFmpeg                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| Windows (PowerShell) | `winget install --id=astral-sh.uv -e` or `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 \| iex"` | `winget install Gyan.FFmpeg`                         |
| macOS                | `brew install uv` or `curl -LsSf https://astral.sh/uv/install.sh \| sh`                                                        | `brew install ffmpeg`                                |
| Linux                | `curl -LsSf https://astral.sh/uv/install.sh \| sh`                                                                             | `sudo apt install ffmpeg` (or your distro's package) |

Then, from the repo root:

```sh
pnpm setup          # pnpm install + the three uv commands below
```

Or run the uv commands yourself in `services/audio`:

```sh
uv sync                              # creates .venv with Python 3.12 and all dependencies
uv run strix-audio download-models   # Kokoro (~310 MB + 27 MB) and faster-whisper base.en (~145 MB)
uv run strix-audio gen-assets        # optional: the generated music/SFX are already committed
```

Models go to `services/audio/.models/` (gitignored). `download-models` is idempotent. It skips files
that are already present and verified. Kokoro files are checked against pinned sizes and SHA-256
hashes. Interrupted downloads resume. The multilingual whisper `base` model (~145 MB) is only
downloaded the first time you transcribe non-English audio, or when you ask for it with
`download-models --whisper base.en,base`.

**Intel Macs:** onnxruntime's last macOS x86_64 wheels are 1.23.2, so `pyproject.toml` caps
onnxruntime below 1.24 on that platform only, using an environment marker. The lockfile currently
resolves 1.23.2 everywhere.

## Commands

| Command                                                                                                 | What it does                                                                                                               |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `uv run strix-audio serve [--host H] [--port P] [--preload]`                                            | Run the HTTP API. Also available as `pnpm dev` / `pnpm audio`. `--preload` warms both models in the background at startup. |
| `uv run strix-audio download-models [--whisper base.en,base] [--skip-kokoro]`                           | Download and verify models.                                                                                                |
| `uv run strix-audio tts --text "..." --voice am_michael [--speed 1.05] [--lang en] --out out.wav`       | Synthesize one WAV file.                                                                                                   |
| `uv run strix-audio transcribe <file> [--language en] [--initial-prompt "..."]`                         | Print word timestamps as JSON.                                                                                             |
| `uv run strix-audio voices [--json]`                                                                    | List the 54 Kokoro voices.                                                                                                 |
| `uv run strix-audio gen-assets [--only music\|sfx] [--tracks calm,tense] [--jobs N] [--assets-dir DIR]` | Regenerate the music/SFX library. It takes about 1 minute with 4 parallel jobs, and output is byte-identical on every run. |
| `uv run pytest -q`                                                                                      | Run the tests. TTS/transcription tests skip with a reason if models are missing.                                           |

## Environment variables

| Variable              | Default                   | Meaning                                                                                     |
| --------------------- | ------------------------- | ------------------------------------------------------------------------------------------- |
| `STRIX_AUDIO_HOST`    | `127.0.0.1`               | Bind address (`--host` overrides).                                                          |
| `STRIX_AUDIO_PORT`    | `8765`                    | Port (`--port` overrides). The engine reads `AUDIO_SERVICE_URL`.                            |
| `STRIX_AUDIO_PRELOAD` | unset                     | Set to `1` to do what `--preload` does.                                                     |
| `STRIX_MODELS_DIR`    | `services/audio/.models`  | Model folder. Resolved relative to the package, not the cwd.                                |
| `WHISPER_MODEL_EN`    | `base.en`                 | Model for `language` `en` / `en-*`.                                                         |
| `WHISPER_MODEL`       | `base`                    | Model for every other language, and for auto-detect (`language: null`).                     |
| `WHISPER_CPU_THREADS` | `0` (CTranslate2 default) | CPU threads for faster-whisper.                                                             |
| `KOKORO_THREADS`      | `0` (onnxruntime default) | Intra-op threads for Kokoro.                                                                |
| `ONNX_PROVIDER`       | unset                     | kokoro-onnx's own override, e.g. `CUDAExecutionProvider` if `onnxruntime-gpu` is installed. |
| `FFMPEG_PATH`         | `ffmpeg` on `PATH`        | FFmpeg binary used by `gen-assets`.                                                         |

## HTTP API

All errors are JSON: `{"detail": ...}`.

| Status | When                                                                                         |
| ------ | -------------------------------------------------------------------------------------------- |
| 400    | Bad input: unsupported language, unknown voice, relative `out_path`, or an undecodable file. |
| 404    | `audio_path` does not exist.                                                                 |
| 422    | Schema validation failed, e.g. a missing field or `speed` outside 0.5–2.0.                   |
| 503    | Models are not downloaded.                                                                   |

Models load lazily on first use and stay in memory. Each model is guarded by its own lock. Handlers run
in a thread pool, so `/health` answers in a few milliseconds even while speech is being synthesized or
transcribed.

There is one exception. onnxruntime holds Python's GIL for about a second while it first loads the
Kokoro model. A `/health` call that races the very first `/tts` can therefore take 1–2 s. Use a health
timeout of 3 s or more, or start with `--preload` so the load happens at startup.

### `GET /health`

```json
{
  "status": "ok",
  "version": "0.1.0",
  "kokoro": { "loaded": false, "model": "kokoro-v1.0.onnx" },
  "whisper": { "loaded": [] }
}
```

### `GET /voices`

```json
{"voices": [{"id": "af_heart", "lang": "en-us", "gender": "female", "label": "Heart (US)"}, ...]}
```

Voice ids encode language and gender in their prefix: the first letter is the language, the second is
`f` (female) or `m` (male).

| Letter | Language             |
| ------ | -------------------- |
| `a`    | US English           |
| `b`    | UK English           |
| `e`    | Spanish              |
| `f`    | French               |
| `h`    | Hindi                |
| `i`    | Italian              |
| `j`    | Japanese             |
| `p`    | Brazilian Portuguese |
| `z`    | Mandarin             |

### `POST /tts`

```json
{
  "text": "The Roman Empire did not fall in a day.",
  "voice": "am_michael",
  "speed": 1.05,
  "lang": "en",
  "out_path": "/abs/path/scene-1.wav"
}
```

The response is `{"out_path": "...", "duration_ms": 2410, "sample_rate": 24000}`.

- Output is a 16-bit PCM mono WAV at Kokoro's native 24 kHz. Parent folders are created, and the file
  is written atomically (temp file, then rename).
- Leading and trailing silence is trimmed to at most 60 ms per side, so scene timing is tight.
  Pauses inside the text are kept.
- `speed` must be between 0.5 and 2.0. `out_path` must be absolute.
- Languages map from the engine's ISO codes. Kokoro's own codes are also accepted as-is.

| Engine code   | Kokoro code |
| ------------- | ----------- |
| `en`, `en-US` | `en-us`     |
| `en-GB`       | `en-gb`     |
| `es`          | `es`        |
| `fr`          | `fr-fr`     |
| `hi`          | `hi`        |
| `it`          | `it`        |
| `ja`          | `ja`        |
| `pt`          | `pt-br`     |
| `zh`          | `cmn`       |

- Anything else returns 400, for example
  `{"detail": "Kokoro does not support language 'ur'. Use TTS_PROVIDER=elevenlabs."}`.

### `POST /transcribe`

```json
{ "audio_path": "/abs/path/final.mp4", "language": "en", "initial_prompt": null }
```

The response:

```json
{"language": "en", "duration_ms": 5680, "text": "The Roman Empire did not fall in a day. ...",
 "words": [{"word": "The", "start_ms": 0, "end_ms": 80, "probability": 0.82}, ...]}
```

- Reads anything FFmpeg/PyAV can decode: WAV, MP3, MP4/M4A with AAC, and so on. Video files work; the
  first audio stream is used.
- Settings: faster-whisper on CPU with `int8`, `word_timestamps=True`, `vad_filter=False`,
  `beam_size=5`, `condition_on_previous_text=False`. Words are whitespace-stripped.
- `language` `en` or `en-*` uses `WHISPER_MODEL_EN`. Any other language, or `null` (auto-detect), uses
  `WHISPER_MODEL`.
- Whisper writes numbers as digits: "two hundred" comes back as the single word `200`. Map words back
  onto the script with sequence alignment rather than expecting 1:1 tokens.
- We decode audio ourselves instead of using faster-whisper's decoder. faster-whisper 1.2.1 calls
  `av.open(..., metadata_errors=...)`, which PyAV ≥ 15 removed.

## Generated music and SFX

`gen-assets` writes to `<repo>/assets/{music,sfx}`. It finds the repo root by walking up to
`pnpm-workspace.yaml`. Everything is pure numpy synthesis with fixed seeds, so output is deterministic.
Each manifest is rewritten for the generated entries. Hand-added entries, such as a real CC0 track you
drop in later, are kept.

**Music:** one bed per mood, 64–85 s, 44.1 kHz stereo, MP3 160 kbps, about −20 LUFS integrated with
true peak ≤ −4 dBTP. The engine sets the final level and ducks it under the voice.

Each track is a **seamless loop**. The song buffer is circular: notes, echoes and reverb tails that run
past the end wrap to the start, and every LFO completes a whole number of cycles. For example,
`-stream_loop -1` in FFmpeg loops cleanly. MP3 encoder delay is handled by the LAME gapless header,
which FFmpeg honours.

The sound palette:

- Detuned band-limited wavetable pads with slow filter movement.
- Sine sub-bass.
- Decaying-partial instruments: felt piano, bell, marimba, harp and pizzicato.
- Filtered-noise shakers and hats; pitch-swept toms and kick.
- Reverse swells into sections.
- A generated stereo reverb with highs decaying faster than lows.

The master gets a gentle −3 dB dip around 2.8 kHz to leave room for speech.

Loudness and true peak are measured by `ffmpeg -af ebur128=peak=true` on the MP3s.

| File             | Title           | BPM | Length | LUFS  | dBTP | Feel                                                                     |
| ---------------- | --------------- | --- | ------ | ----- | ---- | ------------------------------------------------------------------------ |
| `mysterious.mp3` | Hidden Chambers | 72  | 80.0 s | −20.4 | −8.0 | D minor pads, sparse bells with dotted echo, distant toms                |
| `epic-dark.mp3`  | Iron Requiem    | 90  | 85.3 s | −20.5 | −5.1 | C minor saw pads, cello-style ostinato, taiko pattern, choir from bar 17 |
| `uplifting.mp3`  | Bright Horizon  | 110 | 69.8 s | −20.4 | −8.6 | G major I–V–vi–IV, harp arpeggios, pumping pad, four-on-the-floor        |
| `calm.mp3`       | Still Water     | 64  | 75.0 s | −20.4 | −8.3 | F major felt piano over a warm pad, bells late                           |
| `tense.mp3`      | Countdown       | 100 | 76.8 s | −20.5 | −7.5 | E pedal 16th bass, clock ticks, heartbeat, high strings                  |
| `playful.mp3`    | Paper Kites     | 120 | 72.0 s | −20.4 | −6.4 | C major marimba motif, pizzicato bass, swing shaker, snaps               |
| `inspiring.mp3`  | First Light     | 96  | 80.0 s | −20.5 | −8.0 | D major piano 8ths, strings from bar 17, bells late                      |
| `dramatic.mp3`   | Fallen Empire   | 80  | 72.0 s | −20.4 | −6.6 | A minor strings, low piano, ostinato, toms and booms                     |

Loop lengths are snapped to an FFT-friendly sample count, which changes tempo by less than 0.1%.
`uplifting` actually runs at 109.989 BPM. Decoded MP3 lengths match the render sample-for-sample.

`manifest.json` tags each track with several synonyms (`epic-dark`, `epic`, `dark`, `cinematic`,
`war`, and so on), so free-text moods match.

**SFX:** 44.1 kHz stereo 16-bit WAV, peak −6 dBFS.

| Name     | Length  | Description                                                                                                                                   |
| -------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `whoosh` | 600 ms  | Pink noise through a sweeping band-pass, panning left to right.                                                                               |
| `pop`    | 120 ms  | Soft bubble pop.                                                                                                                              |
| `hit`    | 1200 ms | Cinematic boom with a short room tail.                                                                                                        |
| `riser`  | 1500 ms | Noise and tone sweep up with an accelerating tremolo. It ends at its peak; `alignEnd: true` means the engine puts its end on the scene start. |
| `click`  | 50 ms   | Crisp UI click.                                                                                                                               |

## Performance

Measured on an Intel Core i9-8950HK (6 cores, macOS 15), CPU only, warm models, with other heavy work
running on the machine:

| Step                            | Measurement                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------- |
| Kokoro TTS                      | RTF ≈ 0.40–0.45. A 5.7 s sentence takes ~2.3–2.5 s. Cold start adds ~3 s of model load. |
| faster-whisper `base.en` (int8) | ~0.75 s for 5.7 s of audio. Cold start adds ~2 s.                                       |
| `gen-assets`                    | ~55 s for all 8 tracks with 4 jobs, plus ~1 s for the SFX.                              |
| `pytest -q`                     | ~40 s.                                                                                  |

## Layout

```
src/strix_audio/
  cli.py          argparse entry point (strix-audio)
  server.py       FastAPI app
  tts.py          Kokoro engine, language/voice mapping, silence trim
  stt.py          faster-whisper engine, PyAV decoding
  download.py     model downloads + verification
  config.py       paths, env vars, model metadata
  dsp.py          oscillators, FFT filters, reverb, BS.1770 loudness, limiter
  instruments.py  plucks, drums, booms, swells
  music.py        per-mood arrangements + mastering
  sfx.py          whoosh / pop / hit / riser / click
  assets.py       gen-assets: WAV/MP3 writing, manifests, ffmpeg loudness check
tests/            pytest (API, language mapping, music determinism/loudness/loop, SFX)
```
