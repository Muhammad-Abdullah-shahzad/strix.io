# Hand-off: Phase 2 (video styles and cartoon stories)

Status: built and tested, offline (`LLM_PROVIDER=fixture`) and live with Claude Code on the owner's login (2026-12-13).

Nothing is committed.

Seven of the twelve styles are built. All six story styles draw everything in code: characters, animals, sets, props and lighting. There are no images, stock footage or downloaded assets. The five "shots" styles (explainer, documentary and reconstruction 3D, flat and tech documentary) are planned; see [decisions/phase-2.md](../decisions/phase-2.md) §8.

---

## 1. What was built

| Area                | What it does                                                                                                                                                                                                                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Storyboard step     | The LLM stages each scene: which cast members are on stage, where, what they do, hold and say in a bubble, the set, time of day and camera. Scenes it can't stage get a rule-based fallback; QA reports how many (the `storyboard` check).                                                   |
| 2D art packs        | `cartoon-story` (flat), `stick-story` (ink stick figures), `pixel-story` (pixel art). Every pack draws people in 5 builds, 4 animals (dog, cat, bird, owl), 20 actions, expressions, 14 held props and 36 scene props, in 18 sets by day and night.                                          |
| 3D kits             | `blocky-3d`, `lowpoly-3d`, `toon-3d`: the same cast, actions and props as real 3D (Three.js) with shadows, lit sets and signs.                                                                                                                                                               |
| Shot coverage       | Each scene is cut into wide, medium, close, insert and low-angle shots on word starts, with punch-ins on emphasis words. Shots are faster in 9:16 (~1.9 s) than in 16:9 (~2.7 s). Tight shots only go to characters standing still, and faces are kept clear of the card, chip and captions. |
| Caption looks       | Two new looks: `single-word` (one big word, blocky default) and `two-word` (stick and pixel default). `"auto"` picks the style's own look.                                                                                                                                                   |
| Story formats       | `town-rule` ("In this town…", first person) for the 3D styles. `what-if-you` (second person, present tense) for stick.                                                                                                                                                                       |
| Voice-sized scripts | Each voice is measured once (cached) and the script's word budget follows its real speed. Before this, a fast voice made a 60 s video 51 s long.                                                                                                                                             |
| Fast 3D rendering   | 3D styles render through the GPU (ANGLE) on macOS and Windows, about 10× faster than software. `RENDER_GL` overrides it.                                                                                                                                                                     |

---

## 2. Acceptance checklist

Measured on this Mac (2018 Intel i9) on 2026-12-13. The six offline videos are `examples/short-cartoon.json` in each style; the two live ones were written by Claude Code on the owner's login.

| Video                         | Shape, length         | QA                  | Notes                                                                    |
| ----------------------------- | --------------------- | ------------------- | ------------------------------------------------------------------------ |
| Flat cartoon (offline)        | 9:16, 46.9 s for 48 s | ✅ first try        | Render 1 m 23 s                                                          |
| Stick (offline)               | 9:16, 46.9 s          | ✅ first try        | Render 1 m 22 s; two-word captions                                       |
| Pixel (offline)               | 9:16, 46.9 s          | ✅ first try        | Render 1 m 12 s; two-word captions                                       |
| Blocky 3D (offline)           | 9:16, 46.9 s          | ✅ first try        | GPU render; single-word captions                                         |
| Low-poly 3D (offline)         | 9:16, 46.9 s          | ✅ first try        | GPU render                                                               |
| 3D cartoon (offline)          | 9:16, 46.9 s          | ✅ first try        | Render 1 m 15 s                                                          |
| Blocky "In this town…" (live) | 9:16, 56.9 s for 60 s | ✅ first try        | Opens "In this town, every lie shrank you…". 4 min end to end.           |
| Stick "What if you…" (live)   | 16:9, 89.7 s for 90 s | ✅ after 1 auto-fix | Second person throughout. QA re-staged scene 3 once (blank-frame check). |

Every video: storyboard 0% fallback; captions within 20 ms median of the voice; narration read back by Whisper at 1.8–10.9% word error; loudness about −14 LUFS; no blank frames.

| Criterion                                              | Status                                                                                                                                 |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Every story style makes a full video from one input    | ✅ six styles, 9:16; stick and flat also 16:9                                                                                          |
| Characters, sets and props drawn only in code          | ✅ no image or footage files are used                                                                                                  |
| Faces never covered by hands, props, cards or captions | ✅ checked by sweep in each pack, and by eye in every sample                                                                           |
| Story formats follow the style                         | ✅ engine test, and both live runs                                                                                                     |
| Video length within 10% of the target                  | ✅ all eight (the live blocky run was 15.5% short before the voice-speed fix)                                                          |
| `pnpm check` passes                                    | ✅ lint, typecheck, tests (engine 67, audio service 38, db 1). The owner's reference code in `docs/references/` is excluded from lint. |

---

## 3. Test it yourself (exact steps)

Setup, checks and the Claude Code login are unchanged from [phase-1.md](phase-1.md) §2, steps 1–3. On Windows PowerShell, replace `LLM_PROVIDER=fixture <cmd>` with `$env:LLM_PROVIDER="fixture"; <cmd>`.

### Step 1: checks

```bash
pnpm check
```

Expect lint, typecheck and tests to pass (engine 67, audio service 38, db 1).

### Step 2: one offline video per style

`examples/short-cartoon.json` (the con man who sold the Eiffel Tower) has offline fixtures for every story style. Run it once as it is (the flat cartoon):

```bash
LLM_PROVIDER=fixture pnpm gen --input examples/short-cartoon.json
```

Then change `"style"` in the file to each of `stick-story`, `pixel-story`, `blocky-3d`, `lowpoly-3d` and `toon-3d`, and run the same command again. Each run takes 2–4 minutes and prints a job id; the video is `runs/<jobId>/final.mp4`.

Look for:

- The same four characters in every style, in the same sets (home, the city, the hotel).
- Cuts between wide shots, close-ups and inserts on the spoken words; faces never under the card or the captions.
- Hats and hair inside the frame in 3D close-ups.
- Single big chartreuse words in blocky and low-poly, two white words in stick and pixel.
- QA `passed` at the end.

### Step 3: live videos (your Claude login)

The two story formats only show with a live script. Make two input files, `my-town.json`:

```json
{
  "topic": "A town where every lie you tell makes you shrink",
  "format": "short",
  "style": "blocky-3d",
  "targetDurationSec": 60,
  "voice": { "provider": "kokoro", "voiceId": "am_adam", "speed": 1.0 }
}
```

and `my-what-if.json`:

```json
{
  "topic": "What if you never needed to sleep again?",
  "format": "long",
  "style": "stick-story",
  "targetDurationSec": 90,
  "voice": { "provider": "kokoro", "voiceId": "am_michael", "speed": 1.0 }
}
```

```bash
pnpm gen --input my-town.json
```

```bash
pnpm gen --input my-what-if.json
```

Check that the first script opens with "In this town" and the second talks to "you". Each takes about 6–8 minutes.

### Step 4: re-stage one scene

```bash
LLM_PROVIDER=fixture pnpm gen --job <jobId> --regen-scene 3
```

Only scene 3 is re-staged and re-rendered; the previous video is kept as `final.prev.mp4`.

### Step 5: browse the art in Studio

```bash
pnpm studio
```

Open http://localhost:3005. Useful compositions:

- `Cartoon-Characters-Actions`, `Cartoon-Stick-Grips`, `Cartoon-Pixel-Actions`: every action in the 2D packs.
- `ThreeD-Chars-Gestures-blocky` (also `-lowpoly`, `-toon`): 3D close-ups facing front, left and right.
- `ThreeD-Story-blocky-9x16` and `ThreeD-Story-toon-16x9`: a full story scene in 3D.
- `Preview-Captions-single-word`, `Preview-Captions-two-word`: the new caption looks.

---

## 4. Known limits

- **Five styles not built yet:** explainer-3d, documentary-3d, reconstruction-3d, flat-documentary, tech-documentary. Asking for one gives a clear error.
- **`examples/long-cartoon.json` is live only.** It has no offline fixture set.
- **Blocky bow:** at the lowest point of a bow, the hat brim hides the top of the face. Eyes and mouth still read.
- **Blank-frame check:** a scene with few edges (a plain wall, a pixel close-up) can fail it on the first try. QA re-stages that scene automatically, and the second try has passed every time so far.
- **Linux 3D:** without a GPU, 3D renders use software and are several times slower.
- **Video length:** the script is sized from each voice's measured speed, but the LLM's word count still varies by a few percent. QA flags anything more than 10% off.
- **Dev-only file:** `packages/video/src/three/stage/dev-entry.tsx` holds two debug compositions and isn't in the main entry. It can be deleted.

## 5. Next

Phase 3: the desktop app, where each user runs on their own AI ([decisions/phase-2.md](../decisions/phase-2.md) §9). It wraps this engine with a style picker that shows a sample of each style.
