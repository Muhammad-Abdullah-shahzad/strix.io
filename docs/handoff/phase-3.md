# Hand-off: Phase 3 (the local web app)

Status: built and tested on this Mac (2018 Intel i9), live with Claude Code on the owner's login (2026-12-13).

Nothing is committed.

Strix now runs as a web app on your own computer. You type a topic, pick one of the seven built styles, and watch the video being made; then you edit scenes, swap the voice or make another take without leaving the page. Each person runs it on their own AI login: Claude Code, Codex CLI or Gemini CLI. The Anthropic API arrives in Phase 6. The five "shots" styles are still to come, as the owner decided.

---

## 1. What was built

| Area          | What it does                                                                                                                                                                                                                                                                 |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engine server | `packages/engine/src/server`: a small local HTTP server (Hono) on `127.0.0.1:8787`. It makes, edits and serves videos, one job at a time from a queue in the database, and streams live progress (SSE). Only the web app's own addresses may call it.                        |
| Web app       | `apps/web`: Next.js on `127.0.0.1:3200`. Screens: Make, Progress, the Video page (player, scenes, voice, publish, quality), Library, Channels and Settings.                                                                                                                  |
| AI harnesses  | Claude Code, Codex CLI and Gemini CLI, each through the CLI the person is logged in to. Strix never reads, copies or stores their tokens. Settings shows which are installed and logged in and how to set up the others. The Anthropic API is listed as "Coming in Phase 6". |
| Editing       | Edit a scene's narration or on-screen text, re-stage a scene, swap the voice, duplicate as a new take (also in another style), cancel, and try again after a failure. Only the scenes that change are redone.                                                                |
| Channels      | Presets for a channel: niche, handle, accent colour, default style, voice, language and topics. "New video" from a channel fills the Make screen.                                                                                                                            |
| Style samples | Each style has a short clip and a still, cut from real Strix videos (`assets/style-previews`).                                                                                                                                                                               |
| One command   | `pnpm dev` starts the voice service, the engine and the web app together.                                                                                                                                                                                                    |
| Design        | Dark + ember, approved by the owner. See §5.                                                                                                                                                                                                                                 |

---

## 2. Acceptance checklist

Measured on 2026-12-13.

| Criterion                                    | Status                                                                                                                                        |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Make a video from the web app with a live AI | ✅ "Why cats almost always land on their feet", 3D cartoon, 9:16, 43.9 s for 45 s, QA passed first try. 4 min 33 s end to end on Claude Code. |
| Live progress while it's made                | ✅ steps, percentage and log update live, also after a reload or from another tab                                                             |
| Edit a scene's on-screen text                | ✅ 47 s; only that scene was redone; the new title shows in the video                                                                         |
| Swap the voice                               | ✅ 3 min 1 s (the whole narration is re-voiced and re-timed); 41.2 s, QA passed                                                               |
| Re-stage one scene                           | ✅ 64 s; QA passed                                                                                                                            |
| Cancel and try again                         | ✅ tested by the engine builder                                                                                                               |
| Settings show the real harness state         | ✅ Claude Code 2.1.346 detected and logged in; Codex and Gemini shown as not installed, with setup commands                                   |
| Runs on Windows, macOS and Linux             | ✅ by design (no shell-only commands; paths through Node); tested on macOS only                                                               |
| `pnpm check` passes                          | see §6                                                                                                                                        |

---

## 3. Test it yourself (exact steps)

Setup, checks and the Claude Code login are unchanged from [phase-1.md](phase-1.md) §2, steps 1–3.

### Step 1: start everything

```bash
pnpm dev
```

This starts the voice service (port 8765), the engine (8787) and the web app (3200). Wait for "Strix engine server on http://127.0.0.1:8787", then open http://localhost:3200.

The dock at the bottom should say "Ready on Claude Code". If it says "Engine offline", the engine didn't start: check the terminal.

### Step 2: make a video

1. On Make, type a topic straight onto the page, for example "Why do cats always land on their feet?", or click one of the "Or try" examples.
2. The settings read as a sentence: "Make a short … video, about 45 seconds long, told by Michael in English." Click the underlined style word and pick 3D cartoon; the wall behind and the stage on the right switch to it. Click the voice word to play samples and pick one. "More options" holds captions, music, tone and the rest.
3. Click **Make the video**.

You go straight to the video's page and watch it being made: a big percentage, the fire bar, and the steps burning along the fuse at the bottom. A 45-second video takes about 4–6 minutes. When it's done, "Your video is ready" shows for a moment and then the player appears.

### Step 3: edit it

On the video's page:

1. Pick a scene in the timeline, choose **Edit**, change the on-screen text, and save. Only that scene is redone (about a minute); the player reloads with the new version.
2. Choose **Re-stage** on another scene. The AI stages it again (about a minute).
3. In **Voice**, pick another voice and swap. The whole narration is re-voiced (about 3 minutes).
4. In **Publish**, copy a title, the description and the tags.
5. Use **Duplicate** › "In another style…" to make a new take of the same script.

### Step 4: library and channels

1. Open **Library**. Your video is there; hover it to play. Try search and the filters.
2. Open **Channels**, create a channel with a style and voice, then click **New video** on it. Make opens with the channel's settings filled in.

### Step 5: settings

Open **Settings**. Claude Code should show as installed and logged in. Click **Check login** to test it again. If Codex CLI or Gemini CLI are installed and logged in, you can switch to them here; new videos then use that AI.

### Offline check

```bash
LLM_PROVIDER=fixture pnpm dev
```

Runs without any AI login, using the saved example answers. Only the example topics work in this mode.

---

## 4. Known limits

- **Five "shots" styles not built yet**, as decided. Make says "Five more styles are on the way."
- **Gemini CLI** now needs a Gemini Code Assist licence or an API key; free personal accounts moved to Google's Antigravity CLI. Strix detects this and says so in Settings.
- **One video at a time.** Others wait in line and show their place.
- **Stopping a job on a timeout** ends the AI CLI, but a helper process it started can keep running until it finishes on its own.
- **Test videos from building** remain in `runs/` and the library: con-man duplicates (including five quick offline runs from the final check), cancelled and failed runs. The app has no delete button yet, and nothing was deleted without your say.
- **Downloading** from the Video page was checked in code, not clicked through.
- **Many browser tabs:** browsers allow six open connections to one server, and each visible Strix tab keeps one or two live. Tabs in the background drop theirs, so this only shows with several Strix windows side by side.
- **Not built from the design brief:** the library tile growing into the player when you open a video. It needs the View Transitions API, which Next.js 16 still marks experimental.
- **Reduced motion** is handled in code (fades instead of movement) but was not emulated in a browser.

## 5. Design

Dark + ember, approved by the owner on 2026-12-13, with more ember than the first sample and no spark dots. The rules and the screen structures are in [decisions/phase-3.md](../decisions/phase-3.md) §4: no toasts, no decorative icons or emojis, everything animated, and no common layout.

| Screen       | Structure                                                                                                                                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every screen | No sidebar. A floating dock at the bottom (Make, Library, Channels, Settings, and the engine's live state), and an ember glow rising from the bottom edge that brightens while a video is being made. Titles are fire-lit; main buttons are fire. |
| Make         | The prompt typed straight onto the page over a drifting wall of the style clips; the settings read as one sentence whose words open their pickers; a stage on the right shows the chosen style at the chosen shape.                               |
| Progress     | A huge live percentage, a fire bar, and the eleven steps as an ember fuse; messages in plain words; "Your video is ready" holds for a moment before the editor.                                                                                   |
| Video page   | The player on an ember-edged stage, a filmstrip timeline with a glowing playhead, and a side panel that follows the scene (Scene, Voice, Publish, Quality).                                                                                       |
| Library      | One counting sentence, then a wall of videos by day at their real shapes; hover plays; videos being made burn an ember line.                                                                                                                      |
| Channels     | Each channel is a wide banner tinted by its accent colour; edit and delete happen inside it.                                                                                                                                                      |
| Settings     | One calm column; the AI in use carries an ember halo.                                                                                                                                                                                             |

## 6. Checks

Run on 2026-12-13 after the design pass:

```bash
pnpm check
```

Lint, typecheck and every test pass: engine 107, voice service 38, database 1. One "claude: Not logged in" line in the output comes from a test of the failure path.

Each screen was also checked by hand in the browser at 1440×900: Make (validation, every picker, voice samples, a channel preset, more options, the offline panel, a real submission), Progress (live run, cancel and keep going, failed state, waiting in line, the ready moment), the Video page (playback and timeline, scene edit, publish, quality), Library (filters, hover play, live tiles), Channels (create, edit, delete) and Settings (check login, switching the AI and back, defaults).

## 7. Next

- The five "shots" styles (Phase 2 §8).
- Phase 4 onward, per SPEC.md.
- Phase 6: the Anthropic API with an API key, so other people's requests never run on the owner's subscription.
