# Hand-off: Phases 0 and 1 (video engine)

Status: built and tested, offline (`LLM_PROVIDER=fixture`) and live with Claude Code (2026-12-13, after the owner logged in).

Nothing is committed yet. The repo is `git init`-ed on `main` with all files unstaged.

---

## 1. Acceptance checklist (Phase 1)

| Criterion                                                                                                                                                                              | Status                      | Evidence                                                                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm gen --input examples/short-history.json` runs the full pipeline                                                                                                                  | ✅ offline · ✅ live        | Both exit 0. Live: Claude wrote research, script, scene plan and meta.                                                                                                                                                                                                         |
| `runs/<jobId>/` has `final.mp4` (1080×1920, 30 fps, H.264/AAC), `captions.srt`, `script.json`, `scenes.json`, `qa-report.json`, `meta.json` (3 titles, description with sources, tags) | ✅                          | ffprobe: h264 1080×1920 30/1 + aac 48 kHz stereo, 54.6 s. Also `thumbnail.png`, `steps-log.json`.                                                                                                                                                                              |
| Natural Kokoro voice                                                                                                                                                                   | ✅ (listen yourself)        | Kokoro v1.0 `am_michael` @ 1.05. Whisper reads it back at 4.3% word error.                                                                                                                                                                                                     |
| Word-by-word captions, drift < 150 ms                                                                                                                                                  | ✅                          | QA re-transcribes the final MP4: median drift **13 ms**, p95 173 ms.                                                                                                                                                                                                           |
| ≥ 6 kinetic-explainer components, no blank scene                                                                                                                                       | ✅                          | 10 distinct of 11 in the example. Blank-frame scan: no run ≥ 0.5 s.                                                                                                                                                                                                            |
| Re-running the same input uses the cache                                                                                                                                               | ✅                          | Every step is a cache hit; only the concat/mux re-runs.                                                                                                                                                                                                                        |
| `--regen-scene 3` re-renders only scene 3                                                                                                                                              | ✅                          | Only `segments/scene-03.mp4` changes (md5 checked); the previous video is kept as `final.prev.mp4`.                                                                                                                                                                            |
| Tokens and time logged per step                                                                                                                                                        | ✅                          | CLI table, `runs/<id>/steps-log.json`, and the `job_steps` table. Tokens are 0 with fixtures and real with a live LLM.                                                                                                                                                         |
| A 45–60 s short renders in under 5 minutes                                                                                                                                             | ✅ offline · ✅ live (just) | Offline cold run: **3 m 54 s**. Live, with the owl host: **4 m 47 s** for a 52 s short (research reused from the previous run; a fully fresh live run adds its 15 s, about 5 min 02 s). LLM steps took 15 s (research), 28 s (script), 33 s (scenes), 5 s (meta, in parallel). |
| README covers setup (Node, pnpm, Python + uv, FFmpeg, `claude` login)                                                                                                                  | ✅                          | [README.md](../../README.md), with Windows/macOS/Linux commands.                                                                                                                                                                                                               |
| Hand-off note with exact commands and 3 example inputs                                                                                                                                 | ✅                          | This file.                                                                                                                                                                                                                                                                     |

Phase 0 done-criteria:

- `pnpm lint` ✅, `pnpm typecheck` ✅, `pnpm test` ✅ (db 1, engine 13, audio service 38).
- `pnpm dev` starts the audio service (:8765) and Remotion Studio (:3005) ✅.

---

## 2. Test it yourself (exact steps)

The commands below are for macOS/Linux. On Windows PowerShell, replace `LLM_PROVIDER=fixture <cmd>` with `$env:LLM_PROVIDER="fixture"; <cmd>`. Run `Remove-Item Env:LLM_PROVIDER` afterwards.

### Step 1: setup

Already done on this Mac; on a new machine it takes ~5 minutes.

```bash
pnpm setup
cp .env.example .env
```

### Step 2: checks

```bash
pnpm check
pnpm strix doctor
```

### Step 3: log in to Claude Code (account owner only)

Install Claude Code and make sure `claude --version` works in a terminal. If it isn't on PATH, set `CLAUDE_CLI_PATH` in `.env`. Then:

```bash
claude
```

Type `/login`, finish in the browser, then `/exit`. Confirm with:

```bash
pnpm strix doctor --llm
```

You should see `✓ claude login`.

### Step 4: offline run (no LLM)

```bash
LLM_PROVIDER=fixture pnpm gen --input examples/short-history.json
```

Open `runs/<jobId>/final.mp4`. The job id is printed at the end.

### Step 5: live run (your Claude login)

```bash
pnpm gen --input examples/short-history.json
```

Then:

- note the total time in the summary;
- check the per-step tokens and cost columns;
- read `runs/<jobId>/script.json` to judge the writing.

### Step 6: cache

Run the same command again. Every step should show `cached` and finish in about 10 s.

### Step 7: regenerate one scene

```bash
pnpm gen --job <jobId> --regen-scene 3
```

Only scene 3's visual and segment change. Compare `final.mp4` with `final.prev.mp4`.

### Step 8: the other two examples

```bash
pnpm gen --input examples/short-science.json
pnpm gen --input examples/user-script-wayfinding.json
```

### Step 9: preview the components in Remotion Studio

```bash
pnpm dev
```

Then open http://localhost:3005.

## 3. The three example inputs

| File                                                                               | What it exercises                                                                                                                                                                  |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [examples/short-history.json](../../examples/short-history.json)                   | The spec's example. AI research and script, contrarian hook, fast pacing, `am_michael` voice, "epic-dark" music. Has an offline fixture set in `examples/fixtures/short-history/`. |
| [examples/short-science.json](../../examples/short-science.json)                   | Research from a given source URL (fetched and cited), question hook, medium pacing, karaoke captions at the bottom, `af_heart` voice, `include` term, the owl host.                |
| [examples/user-script-wayfinding.json](../../examples/user-script-wayfinding.json) | `scriptMode: "user-script"`: your words are spoken exactly; research is skipped. Slow pacing, minimal captions, British voice `bf_emma`, brand-kit accent colour and handle.       |

## 4. Measured on this machine

i9-8950HK, 12 threads, 32 GB. Full table in [docs/decisions/phase-0-1.md §11](../decisions/phase-0-1.md).

- **Cold:** 3 m 54 s.
  - Voice: 32 s, including the Kokoro model load.
  - Align: 11 s.
  - Render: 2 m 28 s at 11.9 fps, including the 27 s first template bundle.
  - QA: 31 s.
- **Cached re-run:** about 10 s.
- **Single-scene regeneration:** about 1 minute.
- **Live (Claude Code, Sonnet 5.5), 52 s short with the owl host:** 4 m 47 s. Research 15 s · script 28 s · scenes 33 s · meta 5 s · voice 25 s · align 13 s · render 2 m 33 s (10.4 fps) · QA 27 s.

The first live run found two bugs the fixture script never hit, both fixed:

- **Too long (64 s for a 50 s target):** the script budget counted "476" as one word; a voice says four. Scripts are now budgeted in spoken words and Claude is told why when it runs long.
- **Big numbers one short (977 → 976):** the count-up easing ended at 99.9%. Fixed for every value.

## 5. Things to know

- **Large downloads:** the Kokoro model (~340 MB), Whisper `base.en` (~145 MB) and Remotion's Chrome Headless Shell (~100 MB). All three come from tools the spec names. No paid service was added.
- **Extra Chrome copies:** Remotion downloads Chrome per working folder. Testing left two extra copies (~220 MB each) in `packages/engine/node_modules/.remotion` and `packages/video/node_modules/.remotion`. You can delete them; Studio re-downloads its own when needed.
- **How tools were installed on this Mac:**
  - Homebrew couldn't install `uv` (no Intel bottle; it tried to compile LLVM). uv was installed from PyPI into `~/.local/share/uv-pip-venv` and symlinked to `/usr/local/bin/uv` and `uvx`.
  - pnpm was installed with `npm i -g pnpm@10`.
- **Intel Macs:** onnxruntime is pinned below 1.24, the last version with x86_64 macOS wheels. Other platforms are unaffected.
- **Languages:** Kokoro covers en, es, fr, hi, it, ja, pt and zh. Urdu and Arabic fail early with a clear message; they need ElevenLabs (stubbed until Phase 5).
- **The Claude Code provider is for local development by the account owner only.** It runs the unmodified `claude -p` with no tools, no MCP servers and no session persistence, in a neutral temp folder. It never reads or stores tokens. Phase 6 switches to `LLM_PROVIDER=anthropic` with an API key.
- **Remotion licence:** free for individuals and companies of up to 3 people. Beyond that, buy a company licence before charging customers.
- **UI direction (your point 5):** React Bits components plus Impeccable-style polish. It's recorded in SPEC.md §9 for the web app in Phases 3–4. The video templates already use frame-driven versions of React Bits-style effects (blur-in split text, count-up, aurora background, spotlight).

## 6. Suggested next step

Phase 1 is done. Phase 2 (stock-footage and illustrated styles, long-form 16:9) is in progress: see [docs/decisions/phase-2.md](../decisions/phase-2.md).
