# Decision doc: Phase 3 (the web app)

Status: building (2026-12-13).

## Owner decisions (2026-12-13)

- **The last five styles wait.** Phase 3 ships with the seven built styles: kinetic-explainer, cartoon, stick, pixel, blocky 3D, low-poly 3D and 3D cartoon. The five "shots" styles are listed as "coming soon" in the style picker.
- **Web app first, the API later.** Strix is a web app that runs on the owner's computer and opens in the browser. The AI runs through the CLI the owner is logged in to (Claude Code today; Codex and Gemini CLI added in this phase). In Phase 6 it switches to API keys and can be hosted for customers. Until then, nobody else's requests run on the owner's login (SPEC §2).
- **A desktop app is still possible later.** The screens are a normal web app and the engine is a separate local server, so wrapping both in a desktop shell later needs no rewrite.

## 1. Shape

```text
browser ──► apps/web (Next.js, :3200)         screens only, no engine code
   │
   └─────► engine server (packages/engine, :8787)
              REST + SSE + video files; one job queue; runs generate()
              ├─ audio service (:8765)  Kokoro voice, Whisper alignment
              ├─ the LLM harness: Claude Code CLI | Codex CLI | Gemini CLI | offline fixtures
              └─ runs/<id>/  input, script, scenes, storyboard, final.mp4, thumbnail, captions
```

**Why a separate engine server, not Next.js API routes:**

- A render takes minutes and uses every CPU core. Next.js dev reloads would kill it mid-render.
- Next's bundler and Remotion's renderer (headless Chrome, native compositor, webpack) don't mix well in one process.
- A long-lived local server is also what a desktop shell, or a hosted render worker in Phase 6, needs.

**The browser talks to the engine server directly.** CORS is allowed only from the web app's own origin (`http://localhost:3200` and `http://127.0.0.1:3200`). The server listens on 127.0.0.1 only, so nothing on the network can reach it. SSE goes straight to it, which avoids proxies buffering the stream.

**One job at a time.** Rendering saturates the machine, so queued jobs wait in order. The queue lives in the `jobs` table (`status = queued`), so it survives a restart; on start-up the server re-queues any job left `running`.

## 2. The contract

`packages/shared/src/api.ts` holds every request and response type and its Zod schema. The server validates with them; the web app's client is typed from them. Endpoints:

| Method and path                               | What it does                                                                                      |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `GET /api/status`                             | ffmpeg, audio service, active AI harness (installed? logged in?), queue length                    |
| `GET /api/styles`                             | The 12 styles: label, family, look, built or coming soon, default captions, preview clip URL      |
| `GET /api/voices`                             | Kokoro voices (id, language, gender, label)                                                       |
| `GET /api/voices/:id/sample`                  | A short spoken sample (WAV), cached                                                               |
| `GET`/`PUT /api/settings`                     | AI harness, default voice and style                                                               |
| `GET /api/harnesses`                          | Each harness: installed, version, logged in (detected without reading any token)                  |
| `GET /api/videos`                             | The library: summaries, newest first                                                              |
| `POST /api/videos`                            | Validate an input, create the run, queue it. Returns its id                                       |
| `GET /api/videos/:id`                         | Full detail: input, script, scenes with timings and visuals, meta, QA, step log, files, job state |
| `GET /api/videos/:id/events`                  | SSE: a snapshot, then live progress events until the job ends                                     |
| `GET /api/events`                             | SSE: job status changes for the library and queue badge                                           |
| `POST /api/videos/:id/duplicate`              | Same input as a new video (optionally a fresh creative variant)                                   |
| `POST /api/videos/:id/scenes/:idx/regenerate` | Re-stage one scene's visual                                                                       |
| `PATCH /api/videos/:id/scenes/:idx`           | Edit one scene's narration and/or on-screen text, then re-voice and re-render only what changed   |
| `POST /api/videos/:id/voice`                  | Swap the voice; keeps the script, re-voices and re-renders                                        |
| `POST /api/videos/:id/cancel`                 | Cancel a queued or running job                                                                    |
| `POST /api/videos/:id/retry`                  | Resume a failed or cancelled job from its first unfinished step                                   |
| `GET`, `POST`, `PUT`, `DELETE /api/channels`  | Channel profiles (presets that prefill the New Video form)                                        |
| `GET /files/:id/:name`                        | `final.mp4` (with Range, so the player can seek), `thumbnail.png`, `captions.srt`                 |
| `GET /previews/:style.mp4`                    | The style's preview clip                                                                          |

## 3. Screens (SPEC §9, Phase 3)

| Screen    | Contents                                                                                                                                                                                                                                                                                     |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New Video | Topic, or your own script. Short/long toggle. Style cards that play their preview clip on hover. Language. Voice picker with play buttons. Channel preset. An "Advanced" section with audience, tone, hook, captions, music, CTA and sources. Live checks against the input schema           |
| Progress  | The 11 steps as a timeline (waiting, running with %, cached, done, failed), live log lines, elapsed time and queue position                                                                                                                                                                  |
| Editor    | The rendered video with scene markers, and the scene list (time, narration, visual). Per scene: edit narration or on-screen text, then regenerate it; re-stage the visual. Swap the voice. Titles, description and tags with copy buttons. Downloads (MP4, SRT, thumbnail) and the QA report |
| Library   | Grid of past videos: thumbnail, title, style, length, status. Open, download, duplicate. Live status for queued and running jobs                                                                                                                                                             |
| Channels  | Create and edit presets: name, niche, audience, tone, language, voice, default style, brand colour and handle, banned topics                                                                                                                                                                 |
| Settings  | Choose the AI harness, with install and login status and the exact command to log in. System checks. Default voice and style                                                                                                                                                                 |

The preview uses the rendered MP4, not Remotion Player. The MP4 is exactly what you download, and a live 3D player in the browser would be heavy. Remotion Player for instant edit previews is a Phase 4 option.

## 4. Web stack

- **Framework:** Next.js 16 (App Router) and React 19. SPEC §5 names Next.js; it is about 200 MB installed, accepted as part of the spec's stack.
- **Styling and components:** Tailwind CSS 4 and shadcn/ui (Radix), restyled to the tokens below. lucide-react icons are used only where the icon is the control. Sonner was removed (see the owner's rules).
- **Motion:** `motion` (Framer Motion) and React Bits components. React Bits components are copied in through the shadcn registry; we copy source, not a package.
- **Data:** TanStack Query for server data. Native `EventSource` for SSE.
- **Fonts:** Bricolage Grotesque and Figtree through `next/font` (they replaced Geist).

**Design direction.** Owner feedback on 2026-12-13: the first pass "doesn't stand out". The direction was revised with Anthropic's frontend-design skill and the owner's rules below. Tokens live in `apps/web/src/app/globals.css`.

The first pass was a near-black background, one acid-green accent, a sidebar and identical rounded cards: the most common generated look, which says nothing about Strix. The revision grounds every choice in the product:

- **Strix** is the owl genus.
- **The audience** is faceless-video creators who want a story turned into a video fast.
- **The product** draws cartoon worlds in code.

**Owner's rules** (2026-12-13; these override anything else in this section):

- **Nothing that reads as AI-made.**
  - No toast notifications. Feedback happens in place: a button turns into "Copied" or "Saved", a card shows its own error, a deleted item animates out.
  - No decorative icons and no emojis. An icon stays only when it is the control itself (play, close, drag).
- **Fully animated.**
  - Layout changes, screen-to-screen transitions (shared elements: a style card becomes the video's stage, a library tile becomes the player), list reorders, state changes and progress all move.
  - Motion is quick (150–350 ms, spring or ease-out) and every move shows what changed.
  - Reduced motion swaps it all for cross-fades.
- **No common layout.**
  - No standard sidebar plus header plus card grid.
  - Each screen gets a structure that fits its job (decided in the design pass):
    - New Video: a stage.
    - Library: a wall or filmstrip.
    - Editor: a timeline-led workspace.
    - Settings: a single calm column.
  - Navigation becomes a compact floating dock instead of a sidebar.

**Screens as built** (design pass, 2026-12-13; the owner approved the New Video sample and asked for more ember than it had):

- **Dock:** floating at the bottom centre: the owl, Make, Library, Channels, Settings, and the engine's live state ("Ready on Claude Code", "Making a video"). An ember underline slides to the current screen.
- **Make (`/new`):** the prompt is typed straight onto the page in big fire-lit type over the worlds wall. Settings read as a sentence ("Make a short cartoon story video, about 45 seconds long, told by Michael in English."); each underlined word opens its picker in place. The stage frame on the right morphs between 9:16 and 16:9 and plays the chosen style. "Make the video" morphs into the sending panel.
- **Progress:** the title and a huge live percentage, a thick fire bar, and the eleven steps as an ember fuse that burns along as they finish. Step messages are plain words ("Drawing scene 2 of 11"). When it finishes, "Your video is ready" holds for a moment before the editor appears.
- **Video page:** the player at its real shape on an ember-edged stage, with a full-width filmstrip of scenes under it and a glowing playhead. The side panel follows the playhead (Scene) and switches to Voice, Publish and Quality. While an edit runs, a fire-lined banner shows its progress and the scene being redone glows.
- **Library:** one display sentence with counting numbers ("26 finished videos, 22 minutes of film, 7 styles."), then a contact-sheet wall grouped by day, every tile at its real shape. Hover plays. A video being made burns an ember line along its tile.
- **Channels:** each channel is a wide banner with its accent colour glowing on the left edge and its style's still fading in on the right. Edit and delete happen inside the banner.
- **Settings:** one calm column. The AI in use carries an ember halo that slides between rows; setup commands sit under the AI that needs them.
- **Not built:** the shared-element move from a library tile into the player. It needs the View Transitions API, which Next.js 16 still marks experimental.

**Palette.** Dark and ember (owner's choice, 2026-12-13, replacing an indigo and amber draft): warm soot black with glowing embers.

- **Soot** `#120D0B`: the background, a warm brown-black.
- **Ash** `#1C1512`: panels.
- **Char** `#2A1F1A`: raised surfaces; lines are `#FFB48C` at 10–16%.
- **Bone** `#F7EDE6`: text. Muted text is `#B8A79C`.
- **Fire**, the only action colours:
  - **Ember** `#FF4D1A`: main buttons and the active nav marker.
  - **Flame** `#FF8A2B`: hover and progress.
  - **Glow** `#FFC24B`: live state and focus rings.
  - **Coal** `#B3200F`: the deep end of the ember gradient. Progress bars run coal to glow; the main button is a flame-to-ember gradient with dark text `#2A0A00`.
- **Ember light:** an ember glow rises from the bottom of every screen and brightens while a video is being made. Glow only: no spark or particle dots (owner's call).
- **World colours:** one per style, shown only as a small dot on that style's tag, so the fire stays the one loud colour:
  - kinetic `#5CC8FF`
  - cartoon `#FF7A59`
  - stick `#F7EDE6`
  - pixel `#FF7AC6`
  - blocky `#8BD450`
  - low-poly `#4FE0A5`
  - 3D cartoon `#B79CFF`
- **Destructive red** must stay distinct from ember: use `#FF3B5C` (a pinker red) for errors and delete.

**Type:**

- Bricolage Grotesque (variable, 600–800, tight tracking) for page titles, the hero prompt and big numbers.
- Figtree for everything else.
- No monospace labels (setup commands are real code and stay monospace), no all-caps eyebrows, no middle-dot meta strings, no "→" on buttons.

**Shape.** Radius follows hierarchy: 10 px on controls, 16 px on cards, 28 px on the big stage panels, full pills for tags.

**The one bold moment:** New Video opens on the **worlds wall**, a slowly drifting, slightly tilted mosaic of the real style clips. The story prompt sits on it as the stage. Choosing a style brings that world forward.

**Motion detail:**

- Besides the worlds wall, the owl mark's ember eyes blink now and then.
- Animation answers the user or shows progress; nothing loops for decoration.

**Copy:**

- Plain verbs in sentence case.
- Buttons say what happens ("Make the video", "Re-record this scene").
- Errors say what to do, in place, next to what failed.

**React Bits.** Six components are vendored in `apps/web/src/components/reactbits` (copied source, not a package). In use: ShinyText runs an ember shine through the dock's "Making a video" status while a video is being made (live state, not decoration). The screens use `motion` directly for counting numbers and highlights, because it follows the owner's motion rules more closely; the other copies are kept for later use. No ambient Aurora wash.

## 5. AI harnesses

All run on the user's own login, on their own machine. Strix never reads, copies or stores any login or token. "Logged in" is detected only by asking the CLI itself (a status command or a tiny test prompt), as `strix doctor --llm` already does. Each harness prints the same warning at start-up as the Claude Code provider: it is for the account owner's own use.

| Harness                               | How it is called                                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Claude Code (existing)                | `claude -p` with JSON output                                                                         |
| Codex CLI (new)                       | Its non-interactive exec mode with JSON output (flags checked against its current docs when built)   |
| Gemini CLI (new)                      | Its non-interactive prompt mode with JSON output (flags checked against its current docs when built) |
| Offline fixtures (existing)           | For demos and tests                                                                                  |
| Anthropic API key (existing provider) | Phase 6; shown in Settings as "later"                                                                |

Prompts stay in `packages/engine/prompts/*.md`. Every harness gets the same prompt text and returns text the existing parsers validate.

## 6. Commands

- `pnpm dev`: the audio service, the engine server and the web app. Open http://localhost:3200.
- `pnpm engine`: the engine server alone. (Not `pnpm server`: that name is pnpm's own built-in command.)
- `pnpm studio`: Remotion Studio, unchanged.
- `pnpm gen`: the CLI keeps working, alongside the app.

## 7. Work split

| Who                          | What                                                                                        | Files                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Lead                         | This doc, the contract, the web foundation (tokens, shell, API client), style preview clips | `packages/shared/src/api.ts`, `apps/web` foundation, `assets/style-previews` |
| Agent: engine server         | HTTP server, queue, SSE, files, scene edits, voice swap, channels, settings                 | `packages/engine/src/server/**` and small hooks in the orchestrator          |
| Agent: harnesses             | Codex CLI and Gemini CLI providers, and harness detection                                   | `packages/engine/src/providers/llm/**`                                       |
| Agent: create flow           | New Video and Progress screens                                                              | `apps/web/src/app/(app)/new`, `…/videos/[id]/progress`                       |
| Agent: editor and library    | Editor and Library screens                                                                  | `apps/web/src/app/(app)/videos/**`, `…/library`                              |
| Agent: channels and settings | Channels and Settings screens                                                               | `apps/web/src/app/(app)/channels`, `…/settings`                              |
| Lead, last                   | Polish review across all screens (frontend-design skill), end-to-end test, hand-off         |                                                                              |

## 8. Out of scope for Phase 3

- Accounts and sign-in, credits and payments (Phase 6).
- Remotion Player live preview (Phase 4 option).
- Mobile layouts (Phase 4).
- YouTube upload.
- The five "shots" styles.
