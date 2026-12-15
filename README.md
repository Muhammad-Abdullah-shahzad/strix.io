# Strix

AI faceless-video engine. Give it a topic, an outline or your own script. It returns a finished vertical short (or a long-form video) with a natural voice, word-by-word captions, motion graphics, music and SFX, plus a thumbnail, three titles, a description with sources, and tags.

Strix has two halves: a **web app** (`apps/web`, Next.js) where you paste a product link or write a prompt, plan a month of videos on a calendar, browse your library and post to YouTube; and the **engine** (`packages/engine`, a Hono server and a CLI) that researches, writes, voices, animates and renders each video in one of seven styles, including cartoon stories with characters drawn entirely in code (2D and 3D). Design decisions are in [docs/decisions/](docs/decisions/), and the original build brief is [SPEC.md](SPEC.md).

```bash
pnpm gen --input examples/short-history.json
```

```text
runs/<jobId>/
  final.mp4         1080×1920, 30 fps, H.264 + AAC
  captions.srt
  thumbnail.png
  script.json  scenes.json  research.json  meta.json  qa-report.json  steps-log.json
```

---

## Setup

You need five things. The commands are given for Windows, macOS and Linux.

| Tool                | Version | Windows                            | macOS                  | Linux                                                |
| ------------------- | ------- | ---------------------------------- | ---------------------- | ---------------------------------------------------- |
| Node.js             | 22.12+  | `winget install OpenJS.NodeJS.LTS` | `brew install node@22` | [nodejs.org](https://nodejs.org) or `nvm install 22` |
| pnpm                | 10      | `npm i -g pnpm@10`                 | `npm i -g pnpm@10`     | `npm i -g pnpm@10`                                   |
| uv (Python manager) | 0.5+    | `winget install astral-sh.uv`      | `brew install uv`      | `curl -LsSf https://astral.sh/uv/install.sh \| sh`   |
| FFmpeg + ffprobe    | 6+      | `winget install Gyan.FFmpeg`       | `brew install ffmpeg`  | `sudo apt install ffmpeg`                            |
| Claude Code CLI     | latest  | see below                          | see below              | see below                                            |

You don't need to install Python yourself: uv downloads Python 3.12 for the audio service.

After installing, open a new terminal so PATH updates apply, then check:

```bash
node -v && pnpm -v && uv --version && ffmpeg -version && claude --version
```

### 1. Install and download models

```bash
pnpm setup
```

This installs the JS packages, creates the audio service's Python environment, and downloads the voice and speech models:

- Kokoro TTS: about 340 MB.
- faster-whisper `base.en`: about 145 MB.

It also generates the royalty-free (CC0) music and SFX library into `assets/`. Expect 2–5 minutes on a first run.

### 2. Configure

```bash
cp .env.example .env
```

On Windows PowerShell: `Copy-Item .env.example .env`.

The defaults work for local development. The settings that matter:

| Variable                                     | Default                         | Meaning                                                                                           |
| -------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------- |
| `LLM_PROVIDER`                               | `claude-code`                   | `claude-code` (local dev), `anthropic` (API key, production), `fixture` (offline, canned example) |
| `LLM_MODEL`                                  | `claude-sonnet-5-5`             | Model for every step; `LLM_MODEL_RESEARCH` / `LLM_MODEL_SCRIPT` override single steps             |
| `CLAUDE_CLI_PATH`                            | empty                           | Full path to `claude` if it isn't on PATH                                                         |
| `RUNS_DIR`                                   | `./runs`                        | Job folders and the cache                                                                         |
| `RENDER_CONCURRENCY`                         | your logical CPU count          | Total browser tabs while rendering, spread over up to 4 browsers                                  |
| `AUDIO_SERVICE_URL`                          | `http://127.0.0.1:8765`         | The engine starts the audio service itself if it isn't running                                    |
| `BETTER_AUTH_SECRET`                         | made into `.strix/auth.secret`  | Signs login cookies (see [Accounts](#accounts))                                                   |
| `STRIX_INTERNAL_KEY`                         | made into `.strix/internal.key` | The key the web app's server sends the engine                                                     |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`   | empty                           | Both set = "Continue with Google" on the log-in and sign-up pages                                 |
| `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` | empty                           | Both set = post to YouTube through Google (see [YouTube posting](#youtube-posting))               |
| `STRIX_YOUTUBE`                              | empty                           | `fake` = a pretend YouTube for building and testing, when the two above are empty                 |
| `STRIX_TOKEN_KEY`                            | made into `.strix/token.key`    | Encrypts YouTube tokens at rest                                                                   |
| `STRIX_PUBLIC_URL`                           | `http://localhost:3200`         | Where Strix is opened; Google's redirect URI is built from it                                     |

### 3. Log in to Claude Code (for `LLM_PROVIDER=claude-code`)

Install Claude Code ([docs](https://code.claude.com/docs/en/setup)), then log in once with your own account:

```bash
claude
```

Inside the CLI, type `/login` and follow the browser prompt, then `/exit`.

Strix runs the official, unmodified `claude` CLI in print mode (`claude -p`) under your own logged-in session. Strix never reads, copies or stores auth tokens.

> **Claude Code provider is for local development by the account owner only.** Never expose it to other people's requests. Production (Phase 6) uses `LLM_PROVIDER=anthropic` with an `ANTHROPIC_API_KEY`.

### 4. Check everything

```bash
pnpm strix doctor
```

To also send one tiny test request through the LLM provider:

```bash
pnpm strix doctor --llm
```

---

## Usage

### Generate

```bash
pnpm gen --input examples/short-history.json
```

The terminal shows each step live. At the end it prints:

- the output files;
- the QA checks;
- a per-step table of time, tokens and cost.

The same numbers are saved to `runs/<jobId>/steps-log.json` and the `job_steps` table.

To run fully offline (no LLM, canned research/script/scenes for the Rome example), use either of these:

```bash
LLM_PROVIDER=fixture pnpm gen --input examples/short-history.json
```

```powershell
$env:LLM_PROVIDER="fixture"; pnpm gen --input examples/short-history.json
```

### Re-run, resume and regenerate one scene

| Command                                  | What happens                                                                                                                                                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm gen --input same.json` again       | Every step is served from the cache (`runs/.cache`), including voice clips, rendered scene segments and the QA report. Only the final concat/mux re-runs (~10 s).                                                                      |
| `pnpm gen --input same.json --fresh`     | A new creative variant: research, script, scenes and meta are generated again. Unchanged voice clips are still reused.                                                                                                                 |
| `pnpm gen --job <jobId>`                 | Resume a job that failed or was stopped, from the first unfinished step.                                                                                                                                                               |
| `pnpm gen --job <jobId> --regen-scene 3` | Scene 3 gets a new visual (one small LLM call). Only scene 3's segment is re-rendered; the voice, timing and all other scenes are reused. The previous video is kept as `final.prev.mp4`. Several scenes at once: `--regen-scene 3,5`. |
| `pnpm gen --input x.json --host owl`     | Adds the animated owl host (see below). `--host none` removes it. Works on an existing job too: `pnpm gen --job <jobId> --host owl` re-renders the scenes and reuses the script, voice and timing.                                     |
| `pnpm gen --input x.json --watermark`    | Burns in the free-tier watermark.                                                                                                                                                                                                      |
| `pnpm strix jobs`                        | Lists recent jobs.                                                                                                                                                                                                                     |
| `pnpm strix accounts:purge-test`         | Deletes every `@strix.test` account (see [Accounts](#accounts)).                                                                                                                                                                       |

### Input

See [examples/](examples/) and SPEC.md §3. Three ready-made inputs:

| File                                   | Shows                                                                                         |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| `examples/short-history.json`          | AI research and script, contrarian hook, fast pacing, deep male voice                         |
| `examples/short-science.json`          | Research from a given source URL, question hook, karaoke captions at the bottom, the owl host |
| `examples/user-script-wayfinding.json` | Your own script, word for word, with a brand-kit colour and handle                            |
| `examples/short-cartoon.json`          | A cartoon story (9:16, 48 s): a cast of characters, sets and shots, all drawn in code         |
| `examples/long-cartoon.json`           | A long cartoon story (16:9, 3 min). Live LLM only: it has no offline fixture set              |

### Host character

Add `"host": { "character": "owl" }` to an input (or pass `--host owl`) and an original cartoon owl presents the video from a perch below the captions. It:

- moves its beak with the narration, using the loudness of each voice clip, frame by frame
- blinks, breathes, sways and glances around, so it never looks frozen
- takes a pose per scene from what is on screen: points at charts, maps and timelines, looks surprised at big numbers, puts a wing to its chin on questions, explains with one wing, and waves on the outro
- wears a bow tie in the video's theme colour and also appears on the thumbnail

In 9:16 the content and captions move up to make room. In 16:9 and 1:1 the owl stands in a column to the right of the content. Without a host, videos look and cache exactly as before. Preview every pose in Studio under **Host**.

Kokoro voices cover English (US and UK), Spanish, French, Hindi, Italian, Japanese, Portuguese and Mandarin. Urdu and Arabic need the ElevenLabs provider (Phase 5).

### Video styles

Set `"style"` in the input. Seven styles are built; the other five in SPEC.md are planned.

| Style               | Look                                                                | Default captions |
| ------------------- | ------------------------------------------------------------------- | ---------------- |
| `kinetic-explainer` | Motion graphics: charts, maps, timelines, big numbers (the default) | `bold-pop`       |
| `cartoon-story`     | Flat 2D cartoon characters in drawn sets                            | `bold-pop`       |
| `stick-story`       | Ink stick figures with flat props                                   | `two-word`       |
| `pixel-story`       | Pixel-art characters and sets                                       | `two-word`       |
| `blocky-3d`         | A 3D world of block characters                                      | `single-word`    |
| `lowpoly-3d`        | Low-poly 3D                                                         | `single-word`    |
| `toon-3d`           | Rounded 3D cartoon                                                  | `bold-pop`       |

Everything in the story styles is drawn in code: characters, animals, sets, props, lighting. There are no images or stock footage. The LLM writes a storyboard (who is on stage, what they do, what they hold, which set), and the camera cuts between wide shots, close-ups, inserts and reactions on the spoken words.

**Story formats.** Two styles have their own narrative format, picked automatically:

- `blocky-3d`, `lowpoly-3d` and `toon-3d`: **town-rule**, a first-person story that opens with "In this town…", then the rule, the hero, "But one night…" and the twist.
- `stick-story`: **what-if-you**, second person and present tense ("You wake up and…").

The other styles rotate through the general templates.

**Captions.** `"captions": { "style": "auto" }` (the default) uses the style's own look. Set it to override: `bold-pop`, `minimal`, `karaoke`, `single-word` (one big word at a time) or `two-word`.

**Offline runs.** With `LLM_PROVIDER=fixture`, the canned research, script, scenes and storyboard are picked by topic. `examples/short-cartoon.json` (the con man) works in every story style: change its `"style"` and run it.

```bash
LLM_PROVIDER=fixture pnpm gen --input examples/short-cartoon.json
```

**Re-staging.** `--regen-scene 3` on a story video asks the LLM to re-stage that scene (new shot, action or set); `--fresh` writes a new storyboard for the whole video.

**3D rendering** uses the GPU through Chrome's ANGLE backend on macOS and Windows (about 10× faster than software). On Linux it uses the default. If 3D renders come out black or the browser crashes, set `RENDER_GL=swiftshader` in `.env` (slow but always works); `RENDER_GL=angle` forces the fast path.

### Engine server

The web app's server talks to a local HTTP server that queues and runs jobs. Start it alone with:

```bash
pnpm engine
```

`pnpm dev` starts it too, together with the web app and the audio service.

- It listens on `http://127.0.0.1:8787` only. Change the port with `STRIX_SERVER_PORT`.
- The browser never calls it. The web app forwards `/api/engine/*` to it with the signed-in person's id (`x-strix-user`) and the internal key (`x-strix-internal`, from `STRIX_INTERNAL_KEY` or `.strix/internal.key`). Without the key every route but `GET /api/health` and `/previews/*` answers 401.
- Every video, file, live stream and channel belongs to one account; anyone else's is a 404. The plan rules (video count, styles, watermark, channels) are checked here and answer 402 with a `paywall` reason.
- Requests from browser origins other than the web app's (`http://localhost:3200`, `http://127.0.0.1:3200`; override with `STRIX_WEB_ORIGIN`, comma-separated) are refused.
- One job runs at a time; the others wait in order. The queue is the `jobs` table, so it survives a restart, and a job that was running is resumed.
- Settings from the web app (AI harness, default voice and style) are saved in `.strix/settings.json`, one set for this computer.
- On start it makes a still (`<style>.jpg`) for each clip in `assets/style-previews/` that has none.

| Endpoints                                                                                                                                                                                                                | What                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `GET /api/status`, `/api/styles`, `/api/voices`, `/api/voices/:id/sample`, `/api/harnesses`                                                                                                                              | System checks and pickers                                                 |
| `GET`/`PUT /api/settings`                                                                                                                                                                                                | AI harness, model, default voice, style and language                      |
| `GET`/`POST /api/videos`, `GET /api/videos/:id`                                                                                                                                                                          | The library, a new video, one video's detail                              |
| `POST /api/videos/:id/duplicate`, `…/scenes/:idx/regenerate`, `…/voice`, `…/cancel`, `…/retry`, `PATCH …/scenes/:idx`                                                                                                    | Changes; each queues a job                                                |
| `GET /api/videos/:id/events`, `GET /api/events`                                                                                                                                                                          | Live progress (server-sent events)                                        |
| `/api/channels`                                                                                                                                                                                                          | Channel presets                                                           |
| `GET /api/youtube`, `…/connect`, `…/callback`, `DELETE /api/youtube/connections/:id`, `POST /api/videos/:id/publish`, `GET /api/videos/:id/publishes`, `GET /api/publishes/:id/events`, `POST /api/publishes/:id/cancel` | YouTube connections and posts (`packages/shared/src/youtube.ts`)          |
| `GET /files/:id/:name`, `GET /previews/:style.mp4` (and `.jpg`)                                                                                                                                                          | Videos (with Range), thumbnails, captions, style preview clips and stills |

The full contract is in [docs/decisions/phase-3.md](docs/decisions/phase-3.md) §2 and `packages/shared/src/api.ts`.

### Accounts

Strix has accounts (email and password, plus Google when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set), kept in the same SQLite database. Sign up at http://localhost:3200/signup.

- The first real account made on this computer becomes its owner and takes over every video and channel made before accounts existed (including `pnpm gen` runs). Later accounts start empty.
- Plans and limits are in `packages/shared/src/plans.ts`. Upgrades use a clearly labelled test checkout that takes no payment.
- Accounts with an `@strix.test` email are for testing: they never become the owner. `pnpm strix accounts:purge-test` deletes all of them with their sessions, videos (and `runs/` folders), channels, subscriptions and events. It refuses while one of their videos is still being made; `--force` deletes anyway (stop `pnpm dev` first).
- Secrets live in `.strix/` (git-ignored): `auth.secret` signs login cookies, `internal.key` lets the web app's server call the engine, `token.key` encrypts YouTube tokens. Delete `auth.secret` to sign everyone out.

### YouTube posting

"Connect YouTube" signs in with Google on Google's own page, and Strix uploads through the official YouTube Data API v3 ([docs/decisions/phase-5.md](docs/decisions/phase-5.md) §7). Strix never drives YouTube's website.

- **Fake mode** (`STRIX_YOUTUBE=fake`, no Google project needed): connecting adds a pretend "Test channel" at once, and posting goes through every step (upload with real byte progress, processing, published or scheduled) without anything leaving this computer.
- **Real Google:** make a Google Cloud project, enable the YouTube Data API v3, set up the OAuth consent screen (External, Testing, yourself as a test user) and create a "Web application" client with the redirect URI `http://localhost:3200/api/engine/api/youtube/callback`. Put `YOUTUBE_CLIENT_ID` and `YOUTUBE_CLIENT_SECRET` in `.env` and restart `pnpm dev`. Open Strix at `http://localhost:3200` (the address in `STRIX_PUBLIC_URL`), not `127.0.0.1`, so Google's redirect finds your login. While the consent screen is in Testing, Google ends the grant after 7 days: Strix then asks you to reconnect.
- Uploads run one at a time in their own queue, separate from video making, and resume after an engine restart. Refresh tokens and upload sessions are encrypted in the database with `STRIX_TOKEN_KEY` (else `.strix/token.key`).
- Free connects one channel and posts right away; Premium connects any number and schedules (YouTube itself publishes at the chosen time).

### Dev tools

```bash
pnpm dev
```

Starts everything the web app needs: the audio service (port 8765), the engine server (port 8787) and the web app at http://localhost:3200. Stop it with Ctrl+C.

```bash
pnpm studio
```

Opens Remotion Studio (port 3005), where you can preview every motion component with sample props.

```bash
pnpm check
```

Runs lint, typecheck and tests across the monorepo.

```bash
pnpm audio
pnpm engine
```

Run the audio service alone, or the engine server alone.

```bash
pnpm --filter @strix/engine stills <compositionId|runs/<jobId>> 30,90,150 [out.png]
```

Renders stills of a Studio composition, or of a job's own video, at the given frames into one contact sheet.

---

## Speed

Measured on a 2018 Intel i9 laptop (6 cores, 12 threads), 50 s target short, offline LLM fixtures:

| Run                    | Time                                   |
| ---------------------- | -------------------------------------- |
| First run, empty cache | 3 m 54 s (render 2 m 28 s at 11.9 fps) |
| Same input again       | ~10 s                                  |
| `--regen-scene 3`      | ~1 min                                 |

A live LLM adds research, script and scene planning, roughly 1–2 minutes. See [docs/decisions/phase-0-1.md](docs/decisions/phase-0-1.md) §11 for the breakdown.

## How it works

```text
input.json → research → script → scenes → voice (Kokoro, per scene) → align (faster-whisper)
          → visuals → compose (+ music/SFX mix) → render (per-scene segments) → QA → package
```

- **Prompts** live in versioned files: [packages/engine/prompts/](packages/engine/prompts/). Every LLM output is validated with Zod. On failure, the problems go back to the model for up to 2 retries.
- **Variety:** the script uses one of 10 narrative templates and never repeats any of the last 5 used for a channel profile. Hook type, theme and transitions are seeded from the job.
- **Rendering:** each scene is rendered as its own segment. Segments are joined without re-encoding, then the mixed soundtrack is added. This is what makes single-scene regeneration and cached re-runs cheap.
- **QA** re-transcribes the final video and checks:
  - caption drift: median under 150 ms;
  - blank or near-empty frames;
  - loudness: −14 LUFS ±1;
  - duration;
  - per-scene visuals.

  A scene that fails is regenerated automatically, up to 2 times. After that the job is marked _needs review_.

- **Music and SFX** are generated procedurally by the audio service (CC0 by construction). Credits go in `assets/*/manifest.json`.

| Folder            | Contents                                                                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`        | The Next.js app: landing page, sign-in, New video, Calendar, Library, Channels, Analytics, Settings. Its server checks the session and forwards calls to the engine |
| `packages/shared` | Types and Zod schemas: input, scene plan, composition props, themes, the web↔engine API contracts                                                                   |
| `packages/engine` | Pipeline, providers (LLM, TTS, alignment, visuals, storage), cache, CLI                                                                                             |
| `packages/video`  | Remotion compositions and the kinetic-explainer component library                                                                                                   |
| `packages/db`     | Drizzle schema (SQLite locally, Postgres later)                                                                                                                     |
| `services/audio`  | Python sidecar: Kokoro TTS, faster-whisper, music/SFX generator                                                                                                     |

## Checks

`pnpm check` runs everything CI runs (`.github/workflows/ci.yml`): Prettier, ESLint, TypeScript in every package, and the unit tests (web, engine, db). The audio service has its own: `cd services/audio && uv run pytest`. The slow product end-to-end test needs FFmpeg and the audio service running: `pnpm --filter @strix/engine test:e2e`.

## Licences

- **Remotion** is free for individuals and companies with up to 3 employees. Larger companies need a [Remotion company licence](https://www.remotion.dev/license) before shipping a paid product. Set `REMOTION_LICENSE_KEY` once you have one.
- **Kokoro-82M** model weights: Apache 2.0.
- **faster-whisper:** MIT. **Whisper weights:** MIT.
- **Fonts:** Inter, Space Grotesk and Anton, all SIL OFL.
- **Icons:** Lucide (ISC).
- **Music and SFX:** generated, CC0.

## Troubleshooting

| Problem                                          | Fix                                                                                                                                                                                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `claude: Not logged in`                          | Run `claude`, then `/login` (step 3).                                                                                                                                                                                                            |
| `claude` not found                               | Install Claude Code, or set `CLAUDE_CLI_PATH` to the full path.                                                                                                                                                                                  |
| Audio service doesn't start                      | `pnpm --filter @strix/audio-service setup`, then `pnpm audio` to see its log.                                                                                                                                                                    |
| `ffmpeg` not found                               | Install FFmpeg (table above) and open a new terminal.                                                                                                                                                                                            |
| Render is slow                                   | Close other heavy apps, and try a different `RENDER_CONCURRENCY` (total tabs; the default is your logical CPU count, split across up to 4 browsers). The first run also downloads a headless Chrome (~100 MB) and bundles the templates (~30 s). |
| 3D video is black, or the render browser crashes | Set `RENDER_GL=swiftshader` in `.env` (software rendering, slower).                                                                                                                                                                              |
| A video comes out shorter or longer than asked   | The script is sized from your voice's measured speed (each voice is measured once, then cached). The QA report shows how far off it is; `--fresh` writes a new script.                                                                           |
| Intel Mac: onnxruntime install fails             | Already handled: the audio service pins onnxruntime 1.23 on x86_64 macOS (the last release with Intel wheels).                                                                                                                                   |
