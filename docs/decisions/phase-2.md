# Decision doc: Phase 2 (engine depth)

Status: **final** · Date: 2026-12-13 · Owner: lead agent

## Owner decision (2026-12-13): everything is drawn in code

> "we need to generate videos from code like characters and everything from code, no need for images
> and other assets"

So Strix uses **no stock footage, no generated images and no image files**. SPEC §5's
`documentary-broll` (Pexels) and `ai-illustrated` (image API) styles are dropped, along with their
providers and API keys. In their place comes **`cartoon-story`**: characters drawn in code act out each
scene in places drawn in code. The owner chose it over a whiteboard-doodle style and an illustrated-scenery
style (2026-12-13).

Phase 2 is done when **both styles (`kinetic-explainer`, `cartoon-story`) render in 9:16 and 16:9 and
every run writes a QA report**. QA, titles, descriptions and thumbnails already exist from Phase 1.

---

## 1. How a cartoon video is made

```
research → script → scenes → storyboard ─┐
                          └→ voice → align ┴→ compose → render → QA → package
```

The `scenes` step is unchanged: narration split, kinetic visual per scene. A new LLM step,
**storyboard** (cartoon-story only), then writes:

- **cast**: 1–6 recurring characters, each described by fixed traits (kind, build, skin, hair, outfit,
  colour, headwear, facial hair, accessory), so a character looks the same in every scene;
- **a stage per scene**: set (place), time of day, camera move, 0–3 actors (who, where, action,
  expression, what they hold, whether they speak, an optional 1–5 word bubble), 0–4 props, and whether the
  scene's number or chart appears as an overlay card.

| Option                         | Works                                                                                             | Doesn't                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Stage inside the scenes prompt | One LLM call                                                                                      | Changes the kinetic prompt and its cache; much longer output; slower         |
| **Separate storyboard step**   | Kinetic prompt untouched; a focused prompt; runs while the voice is made, so it adds no wall time | One more prompt file                                                         |
| The LLM writes TSX per scene   | Unlimited visuals                                                                                 | That is SPEC's later `ai-coded-scene`; needs a sandbox; can break the render |

**Choice:** a separate step, choosing from a **fixed library** (shared contract in
`packages/shared/src/cartoon.ts`): 18 sets, 3 times of day, 20 actions, 7 expressions, 36 scene props,
14 held props, 5 character kinds. Every combination renders, so a storyboard can't break a video. If the
storyboard fails validation twice, a rule-based storyboard (keywords → set, actions from the scene's
component and sfx) keeps the run going, with a warning.

`--host owl` in this style: the floating host layer isn't drawn; the owl joins the cast as the narrator.

## 2. Look

One art direction for every part, so characters, props and sets drawn by different agents match:

| Rule    | Value                                                                                                                                                           |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Style   | Flat vector "explainer cartoon": bold simple shapes, rounded joints, big readable silhouettes                                                                   |
| Outline | Ink `#2B2233`, 4 stage units on characters and props; sets outline only the nearest layer                                                                       |
| Shading | Flat base + one shadow tone (base mixed 18% toward ink) on the side away from the light, + one small highlight. Light from the upper left                       |
| Colour  | Natural colours for skin, hair and outfits; sets use time-of-day palettes; the channel's theme accent appears in small details (bubbles, flags, banners, signs) |
| Ground  | Every actor and prop stands on the ground line with a soft contact shadow (drawn by the stage)                                                                  |
| Motion  | From frame numbers only; eased; idle breathing and blinking on every character; ambient motion in every set (clouds, water, smoke, stars, birds)                |

- **Characters**: a rig (head, torso, two-part arms and legs, hands) with keyframed actions, expressions
  (brows, eyes, mouth), blinking, lip sync from the voice, facing left/right/front. People plus dog, cat,
  bird; the owl reuses the host owl.
- **Sets**: parallax layers (sky, far, middle, ground) for any frame shape, in three times of day.
- **Camera**: static, zoom in/out, pan left/right, or focus on the speaker; slow and eased.
- **Bubbles**: say/think bubbles that pop in near the speaker's head.
- **Overlay**: when a number or comparison matters, the kinetic visual appears as a card (9:16: upper part;
  16:9: a side panel).
- **Captions** stay; characters never stand under them.
- **Continuity**: consecutive scenes on the same set continue the set's ambient motion; a change of set
  uses the scene's transition.

## 3. Rendering and cache

- Each scene is still rendered and cached on its own. The segment hash includes the stage and the cast
  **only when present**, so kinetic segments keep their cache keys (tested).
- Target render speed: at least 8 fps for a 9:16 cartoon scene on this machine (kinetic: 10–12 fps).

## 4. Long-form 16:9

Both styles are tested with 3-minute 16:9 videos (`format: "long"`). The stage uses the extra width: the
five stage positions spread out, and sets extend sideways.

## 5. QA

New check **`storyboard`** (cartoon-story only): every scene has a stage, every actor is in the cast, no
two actors share a position, and the rule-based fallback covers under 20% of scenes.

## 6. Work split

The lead wrote the contract first (`packages/shared/src/cartoon.ts`, `packages/video/src/cartoon/types.ts`,
stubs in each folder). Then five agents work in parallel, each in its own folder:

| Agent      | Owns                                                                              | Builds                                                                          |
| ---------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Characters | `packages/video/src/cartoon/characters/`                                          | The person rig, animals, actions, expressions, lip sync                         |
| Props      | `packages/video/src/cartoon/props/`                                               | 36 scene props and 14 held props                                                |
| Sets       | `packages/video/src/cartoon/sets/`                                                | 18 sets × 3 times of day with parallax and ambient motion                       |
| Stage      | `packages/video/src/cartoon/stage/`, the `StrixVideo`/thumbnail hook-up, fixtures | Composing a scene, camera, bubbles, overlay, layout, thumbnail, Studio previews |
| Engine     | `packages/engine`                                                                 | Storyboard step and prompt, fallback, compose, cache keys, regen, QA, tests     |

## 7. Removed from the plan

- The Pexels/Pixabay stock-footage provider, the image provider and the media server (partly started,
  then deleted the same day).
- `PEXELS_API_KEY` stays in `.env.example` but nothing uses it.

---

## 8. Extension (owner decision, 2026-12-13): twelve styles, like Creatorize

The owner wants Strix to cover the range of creatorize.io (12 styles, shorts and long videos), built in
parallel, 2D and 3D at once. Strix uses its own style names and its own art: no game, show or creator
names or characters (no "Roblox", no named YouTuber's style, no game characters), no copied text or branding.

| Strix style         | Family  | Draws with       | Like Creatorize's            |
| ------------------- | ------- | ---------------- | ---------------------------- |
| `kinetic-explainer` | kinetic | 2D (done)        | Flat and Vox (partly)        |
| `cartoon-story`     | story   | 2D flat pack     | (2D cartoon)                 |
| `stick-story`       | story   | 2D stick pack    | Stick stories                |
| `pixel-story`       | story   | 2D pixel pack    | Pixel art                    |
| `blocky-3d`         | story   | 3D, blocky kit   | Roblox Complex / Lightweight |
| `lowpoly-3d`        | story   | 3D, low-poly kit | Low poly shorts              |
| `toon-3d`           | story   | 3D, toon kit     | 3D Cartoon Shorts            |
| `explainer-3d`      | shots   | 3D shot list     | 3D Explainer                 |
| `documentary-3d`    | shots   | 3D shot list     | 3D Documentary               |
| `reconstruction-3d` | shots   | 3D shot list     | 3D reconstruction            |
| `flat-documentary`  | shots   | 2D shot list     | Flat and Vox                 |
| `tech-documentary`  | shots   | 2D/3D shot list  | Tech Documentary             |

**One storyboard, many looks.** The six story styles share the storyboard step and the stage language
(cast, set, actions, props, camera, bubbles). Only the art differs: 2D art packs
(`packages/video/src/cartoon/packs`, contract `ArtPack`) and 3D kits (`packages/video/src/three`, contract
`Kit3D`). `STYLE_INFO` in `packages/shared/src/input.ts` maps each style to its family and look; the engine
sets `VideoProps.storyLook`.

**3D:** `@remotion/three` + `three` + `@react-three/fiber` (~24 MB, owner approved). Every model is built
from code (three.js primitives and generated geometry), no model or texture files. Smoke test: a lit 3D
scene renders in headless Chrome on this Mac with default GL settings.

**Shot styles** (explainer-3d and the documentaries) need a different scene language (objects at true
scale, one continuous camera move, maps, vehicles, timelines). They come in the next wave, on top of the 3D
world built now.

Work added in parallel: 3D world + stage, 3D characters + props, 2D stick pack, 2D pixel pack.

## 9. App type (owner decision, 2026-12-13): desktop app on the user's own AI

Like Creatorize, Strix becomes a **desktop app for Windows and Mac**. Each customer signs in to their own,
unmodified Claude Code (later also Gemini or Codex, behind the same LLM interface) on their own computer,
and renders there. Strix never sees, copies or stores anyone's login or tokens, and never runs one person's
requests on another person's plan. The Anthropic API-key provider stays as an option. This changes SPEC
Phases 3–6 (desktop shell instead of hosted web app and render workers); the shell (Electron or Tauri) is
decided at the start of Phase 3, and asked first if it adds more than ~50 MB.

## 10. Owner references (2026-12-13)

The owner gave two of their earlier projects as references (copies in `docs/references/`, see its README):
`blocky-town` (three.js + Remotion blocky-avatar "In this town" rule stories, 9:16, ~2 min) for `blocky-3d`,
and `stick-what-if` (cinematic stick figures, "What If You…" long-form, 16:9, 8–10 min) for `stick-story`.

What changed because of them:

- **Stick look:** cinematic stick figures (black round heads with simple white faces, rim light, coloured
  hoodies, moody dusk/night 2.5D sets, giant face close-ups), not paper doodles.
- **Blocky look:** matched to the reference frames (saturated toy worlds, decal faces with a big face
  library, glow, dust particles, in-world screens with bold text).
- **Shot coverage:** both references cut every ~2 s (shorts) / ~3 s (long) on word starts, punch in on key
  words and never hold a still camera. `packages/video/src/cartoon/shots.ts` plans wide / medium / close /
  insert / low shots inside each storyboard scene, for the 2D and 3D stages alike.

- **Captions:** two new looks, `single-word` (one word at a time, chartreuse #E2FD20, thick black
  outline, key words ~1.4× bigger, lowercase except names; blocky/lowpoly default) and `two-word` (two
  words, uppercase, white with key words in yellow; stick/pixel default). `captions.style` now defaults to
  `auto`, which picks the style's own look (`STYLE_INFO[style].captions`, resolved in compose); the
  renderer only ever sees a resolved look.

- **Story formats:** two new narrative templates in `prompts/narrative-templates.v1.json`, each limited to
  its styles (`styles` field; a style with its own formats only uses those, all other styles never see them),
  with a `voice` block the script prompt adds after the beats:
  - `town-rule` ("In this town…", blocky-3d / lowpoly-3d / toon-3d): first-person invented story, rule →
    world tour with exact numbers → named hero → "But one night…" → escalation on time markers → "Then I
    noticed something strange" → one physical action → clean win or one-line twist. The script validator
    checks the hook starts with "In this town". The story is fiction; real-world claims still come from the
    research facts.
  - `what-if-you` ("What if you…", stick-story): second person, present tense, one change pushed further
    stage by stage, real science from the facts, cold open, "..." pauses and questions to the viewer. The
    validator checks the hook speaks to "you".
- Pacing: the defaults already match (~160 wpm, no dead air). Stick-story's 8–10 min long-form is just
  `targetDurationSec` 480–600 in the input.
