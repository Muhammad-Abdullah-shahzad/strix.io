# Build Prompt: Strix (strix.io), AI Faceless Video Platform

> Paste this whole file to your lead coding agent (Claude Code), or save it in the repo as `SPEC.md` and tell the agent: "Read SPEC.md and start Phase 0." The product is called **Strix** (domain: strix.io). Keep the name as a single config value (`APP_NAME`) so a rename later is one change.

---

## 0. How you (the agent) should work

- You are the **lead agent**. Plan each phase first, then split independent modules across **parallel sub-agents** (for example, TTS module, render templates and script engine at the same time). Merge and integrate their work yourself.
- For every phase, follow this loop:
  1. **Write a short decision doc** in `/docs/decisions/` covering options, what works, what doesn't, and the choice made.
  2. **Finalize the decision.**
  3. **Build.**
  4. **Test it yourself** (run the pipeline, check the outputs).
  5. **Hand over to the human** with exact steps to test.
- Build **only the current phase**. Don't start UI polish or the landing page until the engine works end to end.
- The dev machine is **Windows**. Everything must run on Windows (paths, FFmpeg, Python), and also on macOS and Linux.
- Ask before adding any paid service, or any dependency over ~50 MB.
- Prefer boring, well-documented libraries. Every external service sits behind an interface so it can be swapped.

---

## 1. Problem statement

People want to run YouTube, TikTok and Instagram channels without showing their face. Making one good faceless video by hand takes 4–10 hours: research, script, voiceover, visuals, editing, captions, thumbnail. Hiring editors costs $30–150 per video.

Existing AI tools fall into two camps:
- **Cheap generic tools** whose output looks templated and mass-produced. YouTube's monetization rules now treat generic, repetitive or template-based content as non-monetizable, and they judge the whole channel.
- **Expensive bundles** that cost $97+/month and depend on the user's own AI subscription.

**Strix solves this by:**
- Turning a topic into a finished, **original-feeling** video (researched script, natural voice, synced captions, styled visuals) in minutes.
- Building in **originality safeguards** (research with sources, variation, a human approval step), so creators stay monetizable.

**Primary users:**
- Aspiring and early faceless creators (18–35) building a side income.

**Secondary users, later:**
- Small businesses, educators and course creators who need explainer videos.

---

## 2. What we're building, by phase

| Phase | Goal | Done when |
|---|---|---|
| **0. Setup** | Monorepo, tooling, env, provider interfaces | `pnpm dev` runs, lint and tests pass |
| **1. Video engine (core)** | Input JSON → finished MP4 via CLI, **one style** end to end | `pnpm gen --input examples/short-history.json` outputs a correct MP4 |
| **2. Engine depth** | 3 styles, long-form 16:9, QA checks, title/description/thumbnail output | All 3 styles render in both formats; QA report generated |
| **3. Tool UI** | Local web app: create video form, live progress, preview, re-generate a scene | Human can make a video without the CLI |
| **4. UI refinement** | Design system, polish, onboarding flow | Matches the design spec in section 9 |
| **5. Landing page** | Marketing site with real output examples | Live preview locally, Lighthouse 90+ |
| **6. Production** | Auth, payments, API-key AI provider, hosted workers, retention and conversion features | Real users can pay and generate |

> **Owner decision, 2026-12-13:** Strix is a **desktop app (Windows and Mac)** that runs on each customer's
> own AI plan (their own Claude Code; later Gemini or Codex), like creatorize.io, and has **12 styles**
> drawn in code. Phases 3–6 change accordingly; see docs/decisions/phase-2.md §8–9.

**AI usage by phase:**
- **Phases 0–5:** AI runs through the **Claude Code CLI on the developer's own Claude Max subscription**. This is for **local development and demo recording only**.
- **Phase 6:** switch to the **Anthropic API with an API key**. Never extract, copy or store OAuth or session tokens. Never let other people's requests run on the subscription.

---

## 3. Tool input: what the user gives to generate a video

### 3.1 Required inputs
| Field | Type | Example | Notes |
|---|---|---|---|
| `topic` | string | "Why the Roman Empire really fell" | Or use `script` or `sourceUrl` instead (see 3.3) |
| `format` | enum | `short` (9:16, 30–60s) / `long` (16:9, 3–15 min) | Drives resolution, pacing and length |
| `style` | enum | `kinetic-explainer`, `cartoon-story` | See section 5 |
| `language` | string | `en`, `ur`, `hi`, `ar`, `es`… | Applies to script, voice and captions |

### 3.2 Optional inputs (sensible defaults)
| Field | Default | Purpose |
|---|---|---|
| `targetDurationSec` | 45 (short) / 480 (long) | Length target (±10%) |
| `channelProfileId` | none | Saved preset: niche, audience, tone, voice, brand kit, banned topics |
| `audience` | "general, 18–35" | Who the video is for |
| `tone` | "curious, energetic" | Script voice |
| `hookStyle` | `auto` | `question`, `shocking-fact`, `story`, `contrarian` |
| `scriptMode` | `ai-full` | `ai-full` / `ai-from-outline` / `user-script` |
| `sources` | [] | URLs the research step must use and cite |
| `voice` | `{ provider: "kokoro", voiceId: "af_heart", speed: 1.0 }` | TTS settings |
| `captions` | `{ style: "auto", position: "center", highlightWords: true }` | Caption look (`auto` = the style's own look) |
| `music` | `{ mood: "mysterious", volume: 0.12 }` | Background track |
| `brandKit` | none | Colors, font, logo, intro/outro |
| `pacing` | `medium` | Scene length: `fast` ≈2–3s, `medium` ≈4–6s, `slow` ≈7–10s |
| `cta` | "Follow for part 2" | Ending call to action |
| `include` / `avoid` | [] | Must-cover points and things to avoid |
| `outputs` | `["video","title","description","tags","thumbnail"]` | Extra assets to generate |

### 3.3 Input modes
1. **Topic only.** AI researches, writes, plans scenes and produces everything.
2. **Outline.** The user gives bullet points, and AI expands them into a script.
3. **Full script.** The user pastes a script. AI only plans scenes and produces.
4. **Source URL.** An article or blog link. AI summarizes it into an original script and cites the source.

### 3.4 Example input file (`examples/short-history.json`)
```json
{
  "topic": "Why the Roman Empire really fell",
  "format": "short",
  "style": "kinetic-explainer",
  "language": "en",
  "targetDurationSec": 50,
  "audience": "history-curious teens and adults",
  "tone": "dramatic but factual",
  "hookStyle": "contrarian",
  "scriptMode": "ai-full",
  "sources": [],
  "voice": { "provider": "kokoro", "voiceId": "am_michael", "speed": 1.05 },
  "captions": { "style": "bold-pop", "position": "center", "highlightWords": true },
  "music": { "mood": "epic-dark", "volume": 0.1 },
  "pacing": "fast",
  "cta": "Follow for the part nobody talks about",
  "outputs": ["video", "title", "description", "tags", "thumbnail"]
}
```

Validate every input with **Zod**. Reject invalid input with clear messages.

---

## 4. System architecture

```
┌──────────────────────────── apps/web (Next.js) ────────────────────────────┐
│  Create form → Job progress (SSE) → Preview/edit scenes → Export/Download   │
└───────────────┬────────────────────────────────────────────▲───────────────┘
                │ REST/tRPC                                  │ SSE progress
┌───────────────▼────────────────────── packages/engine ────────────────────┐
│ Orchestrator (job state machine; every step resumable and cached by hash)  │
│                                                                            │
│ 1 Research ─► 2 Script ─► 3 Scene plan ─► 4 Voice ─► 5 Align ─► 6 Visuals  │
│      (LLM)      (LLM)       (LLM→JSON)     (TTS)    (Whisper)   (per scene)│
│                                                          │                 │
│ 7 Compose (Remotion) ─► 8 Render (FFmpeg) ─► 9 QA checks ─► 10 Package     │
│                                              (auto-fix loop)  (mp4, srt,   │
│                                                                title, desc,│
│                                                                thumbnail)  │
└──────┬───────────────┬──────────────┬───────────────┬─────────────────────┘
       │               │              │               │
 LLMProvider     TTSProvider    VisualProvider   StorageProvider
 ├ ClaudeCodeCLI ├ Kokoro(local)├ Templates      ├ LocalFS (dev)
 │ (dev only)    ├ ElevenLabs   ├ Pexels stock   └ S3/R2 (prod)
 └ AnthropicAPI  └ (more later) ├ ImageGen (opt)
   (prod)                       └ AI-coded scene (later)
```

### 4.1 Pipeline steps (each step writes its output to `/runs/<jobId>/<step>.json`)
1. **Research**
   - The LLM gathers key facts. If `sources` are given, it uses only those.
   - Output: `facts[]`, each with a `claim`, a `source`, and a `confidence` level.
2. **Script**
   - Hook (first 3s), body, payoff and CTA, written to fit the duration (≈150 words/min).
   - The prompt must vary the structure: pick from 8+ narrative templates, and never reuse the last 5 templates used for the same channel profile.
3. **Scene plan**
   - The LLM outputs strict JSON: `scenes[]`, each with `id`, `narration`, `durationHint`, `visualType`, `visualPrompt`, `onScreenText`, `emphasisWords[]`, `transition` and `sfx`.
   - Validate with Zod and retry up to 2 times with the error message.
4. **Voice**
   - TTS for each scene, or for the full script, saved as WAV.
5. **Align**
   - Get word-level timestamps with faster-whisper or whisper.cpp alignment. This works for any TTS.
   - Snap scene durations to the real audio.
6. **Visuals**: build an asset for each scene from its style:
   - Template props
   - Stock clip search (Pexels API, free)
   - Or a generated image
7. **Compose**
   - A Remotion composition per style takes `{ scenes, words, assets, brandKit, captions, music }`.
8. **Render**
   - Remotion render to MP4 (H.264, AAC). Short: 1080×1920 @30fps. Long: 1920×1080 @30fps.
9. **QA checks**, which produce `qa-report.json`:
   - Duration within target
   - Caption/audio sync drift under 150 ms
   - No black or empty frames over 0.5 s
   - Audio loudness about -14 LUFS
   - Every scene has a visual
   - Narration matches the script (word diff)
   - On failure: auto-fix (re-render the scene) up to 2 times, then flag for review.
10. **Package**
    - Final MP4, `.srt` file, 3 title options, description with sources, tags, and a thumbnail (a frame plus a text overlay rendered with Remotion `renderStill`).

### 4.2 Job orchestration
- **Phases 1–5:** a simple local queue (SQLite table plus a worker loop). No Redis needed locally.
- **Phase 6:** BullMQ + Redis (or a hosted queue) with separate render workers.
- Each step is **idempotent and cached** by a hash of its inputs. "Regenerate scene 4" re-runs only steps 6–8 for that scene.
- Progress events stream to the UI via Server-Sent Events: step name, % done, logs.

### 4.3 LLM provider (important)
```ts
interface LLMProvider {
  generateJSON<T>(opts: { system: string; prompt: string; schema: ZodSchema<T>; maxRetries?: number }): Promise<T>;
  generateText(opts: { system: string; prompt: string }): Promise<string>;
}
```

**`ClaudeCodeCLIProvider`** (dev and demo only, `LLM_PROVIDER=claude-code`):
- Spawns the official, unmodified `claude` CLI in non-interactive print mode (`claude -p`) with JSON output. Check `claude --help` for the exact flags on the installed version.
- System prompts come from files in `/packages/engine/prompts/`.
- Parse the output, validate with Zod, and retry on failure.
- Uses the developer's own logged-in session. **Never read, copy or store auth tokens.** Add a startup warning: "Claude Code provider is for local development by the account owner only."

**`AnthropicAPIProvider`** (production, `LLM_PROVIDER=anthropic`):
- Uses `@anthropic-ai/sdk` with `ANTHROPIC_API_KEY`.
- Model from env (`LLM_MODEL`, default `claude-sonnet-5-5`; use `claude-opus-5-5` for research and script if quality needs it).
- Use **prompt caching** for the long, static system prompts.
- Log token usage per step to `job_steps.tokens_in` and `job_steps.tokens_out`, so we know the **real cost per video** before pricing.

**Rules:**
- All prompts live in versioned files (`prompts/script.v1.md`, etc.), never inline in code.

---

## 5. Video styles

> **Owner decision, 2026-12-13:** every style is drawn entirely in code: no stock footage, no generated
> images, no image files. `documentary-broll` and `ai-illustrated` were replaced by `cartoon-story`, and
> the list grew to 12 styles (2D and 3D). The full list is in docs/decisions/phase-2.md §8.

| Style | Build in | How it works | External cost |
|---|---|---|---|
| `kinetic-explainer` | **Phase 1** | Remotion React components: animated text, icons (Lucide), shapes, simple charts, maps, counters. The LLM picks a component and props for each scene. | $0 |
| `cartoon-story` | Phase 2 | Characters and places drawn in code act out each scene: a storyboard step picks a recurring cast and, per scene, a set, actors, actions, expressions, props, bubbles and a camera move. | $0 |
| `ai-coded-scene` | Later | The agent writes a custom Remotion TSX component per scene for unique 2D/3D animations, rendered in a sandbox | LLM tokens |

**Kinetic-explainer component library (Phase 1)**, each with typed props and a Storybook-style preview page:
- `TitleCard`
- `BigNumber`
- `BulletReveal`
- `QuoteCard`
- `Comparison` (A vs B)
- `Timeline`
- `MapPin` (static SVG world map)
- `BarChart`
- `IconGrid`
- `ImageFrame`
- `Outro` (with CTA)

**Captions:** word-by-word highlight with five presets: `bold-pop`, `minimal`, `karaoke`, `single-word`, `two-word` (Phase 2 owner references; `auto` picks the style's default).

**Music:** a small bundled royalty-free library (CC0), tagged by mood. Auto-duck under voice.

---

## 6. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Monorepo | **pnpm + Turborepo**, TypeScript strict | One repo for web, engine, landing page |
| Web app | **Next.js (App Router) + Tailwind + shadcn/ui** | Fast UI, also hosts the landing page |
| Video composition | **Remotion** | React-based, programmatic video, local render. **Check Remotion's license**: free for individuals and small teams, a company license is needed beyond that. |
| Encoding | **FFmpeg** (bundled via Remotion; system FFmpeg for extra ops) | Standard |
| Validation | **Zod** | Schemas for input, scene plan, LLM outputs |
| DB | **SQLite + Drizzle ORM** (Phases 1–5) → **Postgres (Supabase/Neon)** in Phase 6 | Same ORM, easy switch |
| Queue | SQLite job table → **BullMQ + Redis** in Phase 6 | Simple locally |
| TTS | **Kokoro** (local, free, Python) default; **ElevenLabs** optional | $0 during dev |
| Alignment | **faster-whisper** (Python) | Word timestamps for any voice |
| Python bridge | Small **FastAPI sidecar** (`services/audio`) or CLI calls via `uv` | Keeps the Python parts isolated |
| Stock media | **Pexels API** | Free |
| Image gen (opt) | Replicate or fal (Flux) behind `ImageProvider` | Swappable |
| LLM | Claude Code CLI (dev) / **Anthropic API** (prod) | See 4.3 |
| Storage | Local `/runs` → **Cloudflare R2** in Phase 6 | Cheap egress |
| Auth (P6) | **Supabase Auth** or Clerk | Email + Google |
| Payments (P6) | **Lemon Squeezy** or **Paddle** (merchant of record; works for a Pakistan-based founder), Stripe via a US LLC as an alternative | Global tax handled |
| Analytics (P6) | **PostHog** | Funnels, retention cohorts, feature flags |
| Email (P6) | **Resend** + React Email | Lifecycle emails |
| YouTube (P6) | **YouTube Data API v3** (upload, scheduling) + **YouTube Analytics API** | Publishing + performance digest |
| Hosting (P6) | Vercel (web) + GPU/CPU render workers on a VPS or Fly.io/Railway | Rendering stays off serverless |

---

## 7. Data model (create now; many fields are used in Phase 6)

```
users(id, email, created_at, plan, credits_balance, onboarding_step, referred_by)
channel_profiles(id, user_id, name, niche, audience, tone, language, voice_json,
                 brand_kit_json, default_style, banned_topics[], youtube_channel_id)
projects(id, user_id, channel_profile_id, title, created_at)
videos(id, project_id, input_json, status, format, style, duration_sec,
       output_url, srt_url, thumbnail_url, title_options[], description, tags[],
       watermark BOOLEAN, resolution, narrative_template_id, content_hash,
       approved_at, published_at, youtube_video_id)
jobs(id, video_id, status, current_step, progress, error, started_at, finished_at)
job_steps(id, job_id, step, status, input_hash, output_path, tokens_in, tokens_out,
          cost_usd, duration_ms, attempt)
scenes(id, video_id, idx, narration, start_ms, end_ms, visual_type, visual_props_json,
       asset_path, regenerated_count)
credits_ledger(id, user_id, delta, reason, video_id, created_at)
subscriptions(id, user_id, provider, provider_sub_id, plan, status, period_end)
events(id, user_id, name, props_json, created_at)   -- mirror of key PostHog events
video_metrics(id, video_id, date, views, avg_view_pct, likes, comments, subs_gained)
```

---

## 8. Originality and policy safeguards (build into the engine)

Faceless channels get demonetized for **generic, repetitive or template-based** content. The engine must actively avoid that:

1. **Research with citations.** Scripts are built from `facts[]` with sources. Show sources in the description.
2. **Variation engine.** Rotate narrative templates, hook types, scene component mix and music per channel profile. Store the `narrative_template_id` and never repeat it within the last 5 videos.
3. **Similarity check.** Embed each new script and compare it against the channel's previous scripts. If cosine similarity is above 0.85, regenerate with a "make it meaningfully different" instruction.
4. **Human approval gate.** Nothing publishes without the user approving it (`approved_at`). Scheduled runs create drafts, not posts.
5. **Sensitive topics.** If a topic is health, finance, legal or news, require sources and show a warning. Don't generate fake personas presenting such topics.
6. **Disclosure helper.** Remind users to tick YouTube's "altered or synthetic content" setting where it applies.

---

## 9. UI (Phases 3–4)

**Phase 3, functional:**
- **New Video form:** topic, format toggle, style cards with preview GIFs, language, voice picker with play sample, and an "Advanced" accordion for the optional inputs.
- **Progress screen:** step timeline with live logs (SSE).
- **Editor:**
  - Video preview with Remotion Player, plus a scene list.
  - Edit narration or on-screen text for one scene, then "regenerate this scene".
  - Swap the visual or the voice.
- **Library:** past videos, status, download, duplicate.
- **Channel profiles:** create and edit presets.

**Phase 4, refinement:**
- Design system: dark-first, one accent color, Inter or Geist font, 8px spacing grid, shadcn components, Framer Motion micro-interactions.
- Empty states, skeleton loaders, error states with retry, keyboard shortcuts.
- Mobile-responsive library and preview. Creation can stay desktop-first.

**UI direction (added by the founder):**
- The UI must be **modern, interactive and animated**. Use **React Bits** components (reactbits.dev) for animated text, backgrounds and interactive elements, layered on shadcn/ui.
- Use design-polish skills such as **Impeccable** to review and polish the UI (spacing, type, color, motion, states) before a phase is called done.
- The same motion language should carry into the video templates: kinetic-explainer text and background effects are frame-driven Remotion re-implementations of React Bits-style effects (blur-in split text, count-up, shiny/gradient text, aurora backgrounds), since CSS/time-based animations don't render deterministically.

---

## 10. Retention: how the app keeps users (design now, build in Phase 6)

**Main point:** users in this market cancel when their channel doesn't grow. Retention comes from **results and habit**, not feature count.

| Mechanism | How it works | Metric |
|---|---|---|
| **Fast first win** | Onboarding: pick niche → app suggests 5 topic ideas → first video in under 10 minutes | Time-to-first-video (target < 10 min), D1 activation |
| **Channel profiles** | Saved niche, voice and brand. Each new video is one click and stays consistent | Videos per active user per week |
| **Content calendar + routines** | User sets a cadence (e.g. 3 shorts/week). A scheduled job makes **drafts** and notifies the user to review | % of users with an active schedule |
| **Performance digest** | Weekly email and in-app card built from YouTube Analytics: views, retention %, best video, and "make 3 more like this" | Email open rate, D30 retention |
| **Idea engine** | The next topic suggestions learn from what performed (high average view % → similar angles) | Ideas used per week |
| **Progress milestones** | Track progress toward 1K subs / 4K watch hours / 10M Shorts views for monetization eligibility | Milestone views |
| **Win-back automation** | No video in 7 days → email with 3 fresh ideas. Payment failed → dunning. Before cancelling → offer pause or a downgrade | Churn rate (target < 8%/month) |
| **Annual plan** | Two months free on annual billing | % annual |

**Track as PostHog events:**
- `signup`
- `onboarding_step_completed`
- `video_generated`
- `video_approved`
- `video_downloaded`
- `schedule_created`
- `digest_opened`
- `paywall_viewed`
- `checkout_started`
- `subscription_started`
- `subscription_cancelled` (with reason)

---

## 11. Conversion: free → paid (design now, build in Phase 6)

**Free tier:**
- 3 videos total, 720p, watermark, `kinetic-explainer` style only, no scheduling.
- The cap is per video, not per day, so users reach the "wow" moment before they hit the paywall.

**Paid tiers** (placeholder prices; confirm after measuring the real cost per video):

| Plan | Price | Includes |
|---|---|---|
| Starter | $19/mo | 15 videos/mo, 1080p, no watermark, all styles, 1 channel profile |
| Creator | $49/mo | 60 videos/mo, 4K, scheduling + routines, 3 profiles, performance digest |
| Pro | $99/mo | 200 videos/mo, unlimited profiles, priority rendering, AI-coded scenes, community + playbooks |

**Credits:**
- Long-form videos cost more credits than shorts.
- Overage packs are available.

**Paywall triggers in the app** (show the upgrade modal at these moments):
- Exporting without a watermark
- Picking a locked style or 1080p/4K
- Creating a schedule
- The 4th video

**Checkout:** Lemon Squeezy or Paddle overlay, with an annual toggle shown by default.

**Referral:** each user gets a link. Both sides get bonus credits, plus a 30% recurring affiliate commission for creators.

**Funnel targets:**
- Landing → signup: 5–10%
- Signup → first video: 60%+
- First video → paid: 5–8%

**Experiments:** use PostHog feature flags for paywall copy, trial size and price points.

---

## 12. Landing page (Phase 5)

Sections, in order:
1. **Hero:** headline about outcomes, e.g. "Faceless videos that look original, made in minutes". Autoplaying real output clips (9:16 + 16:9). CTA: "Make your first video free".
2. **How it works:** Topic → Script → Voice → Video, in 3 steps with short clips.
3. **Style gallery:** real outputs for each style (all generated by the tool).
4. **Originality section:** research with sources, variation, human approval. "Built to stay monetizable."
5. **Results:** demo channel stats from our own channel built with the tool. Real numbers only.
6. **Pricing:** 3 tiers plus free, annual toggle.
7. **FAQ:** "Will my channel get demonetized?", "Do I own the videos?", languages, cancellation.
8. **Final CTA.**

**Tech:** Next.js route group `(marketing)`, static, OG images, SEO metadata, PostHog page analytics. Same modern, animated direction as section 9 (React Bits + Impeccable polish).

---

## 13. Repo structure

```
/apps
  /web                # Next.js app + (marketing) landing pages
/packages
  /engine             # orchestrator, steps, providers, prompts, QA
    /prompts          # versioned prompt files
    /providers        # llm/, tts/, visuals/, storage/
    /steps            # research.ts, script.ts, scenes.ts, voice.ts, align.ts, visuals.ts, render.ts, qa.ts, package.ts
  /video              # Remotion compositions + component library + caption presets
  /db                 # Drizzle schema + migrations
  /shared             # Zod schemas, types, constants (APP_NAME lives here)
/services
  /audio              # Python: Kokoro TTS + faster-whisper alignment (FastAPI or CLI)
/assets
  /music /sfx /fonts  # CC0 / properly licensed only
/examples             # input JSON files
/runs                 # local outputs (gitignored)
/docs/decisions       # decision docs per phase
```

---

## 14. Environment variables (`.env.example`)
```
APP_NAME=Strix
LLM_PROVIDER=claude-code          # claude-code (local dev only) | anthropic
LLM_MODEL=claude-sonnet-5-5
ANTHROPIC_API_KEY=                # production only
TTS_PROVIDER=kokoro               # kokoro | elevenlabs
ELEVENLABS_API_KEY=
PEXELS_API_KEY=
IMAGE_PROVIDER=none               # none | replicate | fal
REPLICATE_API_TOKEN=
STORAGE_PROVIDER=local            # local | r2
DATABASE_URL=file:./dev.db
AUDIO_SERVICE_URL=http://127.0.0.1:8765
```

---

## 15. Phase 1 acceptance criteria (start here)

- [ ] `pnpm gen --input examples/short-history.json` runs the full pipeline locally on Windows.
- [ ] Output in `/runs/<jobId>/`:
  - `final.mp4` (1080×1920, 30fps, H.264/AAC)
  - `captions.srt`
  - `script.json`, `scenes.json`, `qa-report.json`
  - `meta.json` (3 titles, description with sources, tags)
- [ ] Voice is natural (Kokoro), and captions highlight word by word with under 150 ms drift.
- [ ] At least 6 different `kinetic-explainer` components are used. No scene is blank.
- [ ] Re-running with the same input uses the cache. `pnpm gen --job <id> --regen-scene 3` re-renders only scene 3.
- [ ] Token usage and time are logged per step.
- [ ] A 45–60s short renders in under 5 minutes on a mid-range laptop. Report the actual time.
- [ ] README explains setup: Node, pnpm, Python + `uv`, FFmpeg, `claude` CLI login.
- [ ] Hand-off note to the human: exact commands to run and 3 example inputs to try.

**Start now:**
1. Write `/docs/decisions/phase-0-1.md`.
2. Scaffold the repo.
3. Split the work across parallel sub-agents:
   - **A:** shared schemas + engine orchestrator + LLM providers + prompts
   - **B:** Python audio service (Kokoro + faster-whisper)
   - **C:** Remotion component library + kinetic-explainer composition + captions
4. Integrate, run the example, fix and test until every Phase 1 box is checked.
