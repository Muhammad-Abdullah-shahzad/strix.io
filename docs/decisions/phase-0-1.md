# Decision doc: Phase 0 (setup) and Phase 1 (video engine)

Status: **final** · Date: 2026-12-13 · Owner: lead agent

This covers what we build first: the monorepo and a CLI that turns one JSON input into a finished
9:16 `kinetic-explainer` short. Each section lists the options, what works, what doesn't, and the choice.

---

## 1. Monorepo and TypeScript

| Option                             | Works                                 | Doesn't                                       |
| ---------------------------------- | ------------------------------------- | --------------------------------------------- |
| pnpm workspaces + Turborepo (spec) | Fast installs, task caching, standard | Turbo adds little until there are build steps |
| npm/yarn workspaces                | Fewer tools                           | Slower, weaker filtering                      |

**Choice:** pnpm 10 + Turborepo, TypeScript **6.0** in strict mode (not TS 7: `typescript-eslint` only supports `<6.1`).
Packages are consumed **as TypeScript source** (`exports` → `src/index.ts`) and run with `tsx`; there is no build
step in Phases 0–5, so `pnpm gen` always runs the code you see. Remotion's webpack bundler compiles the same
sources. ESM everywhere, `moduleResolution: "Bundler"` (no `.js` suffixes in imports).

`apps/web` is **not** created in Phase 0. The spec puts UI in Phase 3 and says not to start it early; an empty
Next.js app would add ~150 MB of dependencies for nothing. `pnpm dev` in Phases 0–1 runs the audio service plus
Remotion Studio (the component preview pages).

## 2. LLM provider

Interface (spec 4.3) plus two optional fields: `step` (for logging and fixtures) and `model` (per-step override).
Every call returns usage, which the orchestrator writes to `job_steps.tokens_in/tokens_out/cost_usd`.

| Provider      | When                                       | Notes                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `claude-code` | Phases 0–5, local dev by the account owner | Spawns the unmodified `claude` CLI: `claude -p --output-format json --tools "" --strict-mcp-config --no-session-persistence --system-prompt-file <file> --model <LLM_MODEL>`. Prompt goes over **stdin** (Windows has an 8 KB command-line limit). Never touches tokens or credential files. Prints the required warning at startup. CLI path from `CLAUDE_CLI_PATH`, else `claude` on PATH. |
| `anthropic`   | Phase 6                                    | `@anthropic-ai/sdk`, structured outputs via `zodOutputFormat`, cached system prompt (`cache_control`), server-side refusal fallback. Implemented now, untested until a key exists.                                                                                                                                                                                                           |
| `fixture`     | Tests, CI, offline demo                    | Returns hand-written JSON from `examples/fixtures/<set>/<step>.json`. Lets the whole pipeline run with no LLM.                                                                                                                                                                                                                                                                               |

JSON mode for the CLI: the Zod schema is converted to JSON Schema (`z.toJSONSchema`) and placed in the prompt; the
reply is parsed, Zod-validated, and retried up to 2 times with the validation error appended. We don't pass
`--json-schema` on the command line because large schemas break Windows' argument limit.

**Found during setup:** the `claude` binary bundled inside the Claude desktop app is not logged in when run from a
shell. Developers must install the CLI and run `claude` → `/login` once (README covers it).

## 3. Audio: TTS and alignment (Python sidecar)

| Option             | Works                                     | Doesn't                                              |
| ------------------ | ----------------------------------------- | ---------------------------------------------------- |
| `kokoro` (PyTorch) | Reference implementation, timestamps      | PyTorch ~1–2 GB; no Intel-Mac wheels after torch 2.2 |
| **`kokoro-onnx`**  | ~same voice quality, CPU-fast, small deps | Needs `onnxruntime`; Intel-Mac wheels stop at 1.23.2 |
| ElevenLabs         | Best quality, many languages              | Paid; behind the interface, not built in Phase 1     |

| Alignment                          | Works                                           | Doesn't             |
| ---------------------------------- | ----------------------------------------------- | ------------------- |
| **faster-whisper** word timestamps | Any voice, any TTS, pip wheels on Win/mac/Linux | ±50–100 ms per word |
| whisper.cpp                        | No Python                                       | Native build per OS |

**Choice:** a FastAPI sidecar in `services/audio`, managed with **uv** and pinned to **Python 3.12**
(`onnxruntime<1.24` on Intel Macs via a platform marker). Endpoints: `GET /health`, `GET /voices`,
`POST /tts` (writes a WAV to a path), `POST /transcribe` (word timestamps). Files are passed by path, not bytes,
since both processes share the disk. The engine auto-starts the sidecar if it isn't running.

Alignment: each scene is synthesized separately, so scene boundaries are exact. Whisper's words are mapped back
onto the **script's** words (sequence alignment, interpolation for misses), so captions show the correct spelling
with real timings.

Model downloads (named by the spec, so treated as approved): Kokoro v1.0 ONNX (~310 MB) + voices (~27 MB),
faster-whisper `base.en` (~145 MB; multilingual `base` downloads on first non-English job).

**Languages:** Kokoro covers en, es, fr, hi, it, ja, pt, zh. Urdu and Arabic are not supported by Kokoro; the
engine fails fast with a clear message pointing to ElevenLabs (Phase 2+).

## 4. Video: Remotion composition and rendering

**Choice:** Remotion 4. One composition `StrixVideo` takes `{ scenes, words, theme, captions, ... }`; duration and
size come from props via `calculateMetadata`.

Rendering is **per scene**: each scene's frame range is rendered to its own H.264 segment (muted), segments are
concatenated with FFmpeg (`-c copy`), and the audio mix is muxed in. Why:

- "Regenerate scene 3" re-renders only scene 3; every other segment is a cache hit (spec 4.2).
- Each segment is cached by a hash of exactly what is on screen during it.

Consequence: transitions are **entry animations inside the incoming scene** (wipe, zoom-punch, slide, blur-in),
not overlaps of two scenes, so a segment never depends on its neighbour.

Audio never goes through Remotion. FFmpeg builds it: per-scene WAVs placed on the timeline, background music
looped and **side-chain ducked** under the voice, SFX at scene starts, then two-pass `loudnorm` to −14 LUFS.

Fonts are bundled from `@fontsource` (OFL) and loaded with `@remotion/fonts`, so renders work offline.
Icons are Lucide. The world map is `world-atlas` (public domain Natural Earth data) projected with `d3-geo`.

**Look:** dark-first, one accent colour, large type, spring motion, frame-driven versions of React Bits-style
effects (blur-in split text, count-up, gradient/shiny text, aurora background). Components read the frame size,
so 16:9 long-form in Phase 2 is a layout change, not a rewrite.

**License:** Remotion is free for individuals and companies of up to 3 people; beyond that a company license is
required. Flag this before Phase 6.

## 5. Music and SFX

Downloading third-party "royalty-free" packs means checking every licence. **Choice:** the audio service
**generates** the starter library procedurally (pads, pulses, arpeggios per mood; whoosh/pop/hit/riser/click),
so every file is original and CC0 by construction. `assets/music/manifest.json` tags tracks by mood. Real CC0
tracks can be dropped in later with a manifest entry.

## 6. Database and queue

| Option               | Works                                                | Doesn't                                                                   |
| -------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------- |
| `better-sqlite3`     | Fast, popular                                        | Native build; prebuilt binaries lag new Node versions; painful on Windows |
| **`@libsql/client`** | Prebuilt binaries for Win/mac/Linux, Drizzle support | Slightly less common                                                      |

**Choice:** Drizzle ORM + libsql, full spec section 7 schema created now; arrays and JSON stored as JSON text.
Migrations are generated by `drizzle-kit` and applied automatically on startup. Phase 1 runs jobs in-process from
the CLI; the `jobs` table already has the status fields the Phase 3 worker loop will poll.

## 7. Caching and regeneration

Each step's cache key is `sha256(step, stepVersion, canonical JSON of inputs)`. JSON outputs live in
`runs/.cache/<step>/<hash>.json`; files (WAVs, segments) in `runs/.cache/files/` and are hard-linked (copy
fallback on Windows/FAT) into `runs/<jobId>/`. Per-scene steps (voice, align, render) cache per scene.

- Same input again → every step is a cache hit (`--fresh` bypasses LLM caches for a new variant).
- `pnpm gen --job <id> --regen-scene 3` (1-based) asks the LLM for a different visual for scene 3 only, then
  re-renders only that segment, re-concats, re-muxes, re-runs QA.

The variation rule (never reuse the last 5 narrative templates per channel profile) applies whenever a new script
is generated; the chosen template id is stored on the video.

## 8. QA (step 9)

| Check                    | Method                                                                | Pass                                  |
| ------------------------ | --------------------------------------------------------------------- | ------------------------------------- |
| Duration                 | ffprobe                                                               | within ±10% of target                 |
| Caption sync             | re-transcribe the **final mix**, match words to caption words         | median offset < 150 ms (p95 reported) |
| Black/empty frames       | FFmpeg `signalstats` at 4 fps: flat (YMAX−YMIN small) or black frames | no run ≥ 0.5 s                        |
| Loudness                 | FFmpeg `ebur128` on final.mp4                                         | −14 ± 1 LUFS                          |
| Every scene has a visual | validated visual + rendered segment per scene                         | all scenes                            |
| Narration matches script | word error rate of final-audio transcript vs script                   | WER ≤ 15%                             |

Scene-level failures trigger an auto-fix (regenerate that scene's visual, re-render) up to 2 times, then the
report is flagged `needsReview`.

## 9. Originality safeguards in Phase 1

Built now: facts with sources → description; 10 narrative templates + hook styles with rotation; component-mix
rule (≥ 6 distinct components per short, no component three times in a row); sensitive-topic detector that
requires sources and adds a warning; disclosure reminder in `meta.json`; `approved_at` gate stays null (nothing
publishes). Deferred to Phase 2: embedding similarity check (needs an embedding provider decision).

## 10. Work split

- **Lead (agent A's scope):** root tooling, `packages/shared`, `packages/db`, `packages/engine` (orchestrator,
  providers, prompts, steps, QA, CLI), fixtures, integration, README.
- **Sub-agent B:** `services/audio` (Kokoro + faster-whisper + music/SFX generator).
- **Sub-agent C:** `packages/video` (11 components, 3 caption presets, composition, thumbnail, previews).

Contracts between them are the Zod schemas in `packages/shared` and the HTTP API above.

## 11. What changed during the build, and measured results

Measured on the dev machine: Intel i9-8950HK, 6 cores / 12 threads, 32 GB RAM, macOS, no GPU used for rendering.
Example: `examples/short-history.json` with `LLM_PROVIDER=fixture`.

Changes from the plan above, each made because a measurement showed it was needed:

| Change                                                                                                                       | Why                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scenes render in **several browsers at once** (default 3 browsers × 4 tabs on 12 threads, `RENDER_CONCURRENCY` = total tabs) | One Chrome process plateaus at ~7.5 fps however many tabs it gets (its compositor is shared). 3 browsers reach ~11.9 fps. GL backends were slower: `angle` 4.5 fps, `swangle` 0.3 fps. |
| **No Whisper `initial_prompt`** in align or QA                                                                               | A prompt made each scene's transcription 6–8× slower (about 7 s instead of 1 s). The script aligner already maps words onto the script. QA must also hear the audio independently.     |
| The engine starts the sidecar with **`--preload`**, and health checks wait 3 s                                               | The first Kokoro load holds Python's lock for about 1 s and can stall `/health`.                                                                                                       |
| All Remotion calls wait up to **120 s** for the page                                                                         | A newly downloaded browser took about 30 s to launch while macOS scanned it, just over Remotion's 28 s default.                                                                        |
| **QA is cached** by content (segments, mix, words, thresholds), and its 3 measurements run in parallel                       | An unchanged re-run no longer re-transcribes the video.                                                                                                                                |
| The meta step writes `meta-llm.json`                                                                                         | It shared `meta.json` with the packaged result, so resuming a job appended "Sources" again.                                                                                            |
| Fixture sets can **pin a narrative template** (`fixture.json`)                                                               | A canned script is written for one template.                                                                                                                                           |
| IconGrid picks the column count that gives the largest icons                                                                 | 4 items rendered as one thin row in portrait.                                                                                                                                          |

Results, all from the same input:

|                                                                     | Time                 | Notes                                                                                                                                    |
| ------------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Cold run** (empty cache, includes the 27 s first template bundle) | **3 m 54 s**         | voice 32 s · align 11 s · compose 8 s · render 2 m 28 s (1638 frames at 11.9 fps) · QA 31 s · package 2 s                                |
| Same input again                                                    | 42 s, now about 10 s | Every step is a cache hit and only the concat/mux runs. QA was not cached in the 42 s run; it is now.                                    |
| `--regen-scene 3`                                                   | 1 m 8 s              | 1 LLM call (fixture) · 1 segment rendered (116 frames) · other 13 segments byte-identical                                                |
| Live LLM (Claude Code CLI)                                          | not measured         | Needs the account owner's `claude` login. Expect +1–2 min for research, script and scenes (meta runs in parallel with voice and render). |

QA on the output:

- 54.6 s at 1080×1920, 30 fps, H.264 + AAC 48 kHz stereo.
- Caption drift: median 13 ms (p95 173 ms).
- Narration word error: 4.3%.
- Loudness −14.3 LUFS, true peak −1.4 dBTP.
- 10 distinct components, no blank run. The only near-empty frames are the first 2 frames of a fade-in.

Still open:

- **Speaking rate.** WORDS_PER_MINUTE stays at 160. Kokoro `am_michael` at speed 1.05 spoke 139 words in 50.6 s (about 165 wpm), so the word budget holds. The 139-word fixture sits at the top of its range and made a 54.6 s video for a 50 s target, within the ±10% tolerance.
- **Blank-frame threshold.** The edge threshold of 0.6 is calibrated on this render: content frames score about 3.2, and a fade-in's first frame about 0.004.

## 12. Host character (added after Phase 1, at the owner's request)

**Decision:** an optional animated host, `"host": { "character": "owl" }` or `--host owl`. The owl is an original character drawn as SVG in React (`packages/video/src/host/`), not generated art, so it costs nothing, runs offline and renders deterministically like every other component.

| Choice                                                        | Why                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An owl                                                        | Strix is the Latin genus name of an owl. It doubles as the brand mascot. Tawny-owl look: round head, facial disc, amber eyes, no ear tufts, bow tie in the theme accent.                                                                                   |
| Lip sync from the narration's loudness, per frame             | Kokoro gives no visemes. The engine reads each voice clip (`readWavMono`), measures RMS per video frame and normalises against the narration's own loud frames, with a gate for breaths. Falls back to syllable pulses from word timings.                  |
| A pose per scene, picked from what is on screen               | Deterministic and free: point at charts/maps/timelines, surprised at big numbers and hard hits, think on questions, wave on the outro, explain otherwise, never the same pose 3 scenes running. No LLM change, so existing caches and fixtures stay valid. |
| Poses ease in after each cut and back to idle before the next | Segments are rendered and cached per scene. Breathing, sway, blinks and gaze are functions of the absolute frame, and gestures return to idle at every cut, so the owl stays continuous across segment joins.                                              |
| Own layout band                                               | 9:16: content and captions move up and the owl perches below them (its branch may reach into the platform-UI strip). 16:9 and 1:1: a right-hand column. Tests check the host never overlaps content or captions.                                           |
| Host left out of the seed and of the segment keys when absent | Adding a host keeps the same theme, music and variants, and videos without one keep their cached segments.                                                                                                                                                 |
