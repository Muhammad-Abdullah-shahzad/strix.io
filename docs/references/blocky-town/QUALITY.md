# roblox_town — quality bar and build guide

Read this before touching `remotion/`. It exists so that ANY Claude model, including a smaller or faster one,
produces the same quality as `testing/look_test_v3.mp4`. Follow it literally. Do not redesign what already works.

## 0. Four rules that keep the quality up
1. **Never judge a render on its own.** Every render is compared side by side with reference frames
   (`reference_videos/*/frames`) and with the golden frames (`remotion/golden/`) before it is sent. If they disagree with your taste, the reference wins.
2. **Use the kit, do not re-invent it.** New videos change words, shots, sets and props. They do not change scale, light, grade, avatar proportions or captions.
   **Every new video = a NEW TOWN (user 2026-11-14)**: new street layout, new landmark (not the Body Bank / wheel tower), new building shapes, shop signs,
   palette and sky (DNA §5: pastel city, neon night, golden desert, snowy lilac…). buildCity() builds video 1–2's town only: give it a town option or write a
   new builder per video. Keep the grid scale (ROAD 36, WALK 12) and the avatars. Never reuse the previous video's streets, tower or shops on screen.
3. **Measure, do not guess.** Colour is checked with `tools/qa.sh`. Never edit its targets to make a check pass. If you cannot reach the bar, tell the user what is short.
4. **The action a sentence names must be readable in its shot.** "I touched his arm" = a hand visibly on the arm. "Smashing cars" = a car gets smashed.
   "Everyone cheered" = a crowd in the frame. If a viewer with the sound off cannot tell what happened, restage the shot (see §3 Staging).

## 1. What each file owns
| File | Owns | Change it? |
|---|---|---|
| `src/look.ts` | `MOODS` (light, fog, bloom, colour grade per mood: day / night / indoor) | Only with a side-by-side + `qa.sh` numbers |
| `src/City.ts` | World scale, city builder (instanced buildings, shops, props), tower + screen, sky textures, `setNight` | Add things; never change the scale constants |
| `src/Town.tsx` | `City`, `Sky`, `Car`, `getCity()` | Rarely |
| `src/Room.tsx` | Bedroom set (template for every interior) | Copy it for new rooms |
| `src/Avatar.tsx` | Avatar body, faces, hair (one sculpted shell per style), clothes, `HERO` base, `crowdLooks` | Add faces / tops / hair styles via `SPEC`; never change proportions or `HERO` |
| `src/HairLab.tsx` | Hair check stills (6 views) | Run after any hair change |
| `src/Captions.tsx` | One-word DNA captions | No |
| `src/Test.tsx` | The reference composition: `WORDS`, `SHOTS`, `Rig` (camera + lights + effects), crowd | Copy to `src/<Slug>.tsx` for a new video |
| `src/Rig.tsx` | Shared `Rig` (camera, lights, fog, DOF, bloom, grade per shot), `Dust`, `Shot` type, `shotAt`, `ease`, `add` | Use it in every new composition instead of copying the rig |
| `src/Props.tsx` | Power `Wheel` (100 slots, `slotAngle(i)`, hidden slot-0 screen, lever, stage), `Bus`, `PoliceCar`, `WreckedCar`, `Pigeon`, `Flower`, `Ball`, `Letters` | Add props here |
| `src/FX.tsx` | `Fire`, `Smoke`, `Rain`, `StormCloud`, `Pulse` (power-off ring), `SpeedLines`, `Impact` — all driven by time `t` | Add effects here |
| `src/School.tsx` | `SchoolFront` (stairs `STEP`), `Classroom` (`DESKS`), `Gym` | Template for more sets |
| `src/cast.ts` | Video 1 characters (MAX = HERO + outfit, mailman, teacher, …) | One cast file per video |
| `src/BodyProps.tsx` | Video 2 kit: `Dog` (walk, bark, wag, paw, tie, badge, briefcase), `Hamster`, `Teacup`, `Teddy`, `Mic`, `TVCamera`, `Sign`, `Cupcake` (number flag), `BusStop`, `Door`, `Bathroom` with a mirror (reflection = a mirrored room behind the glass), `BodyBankHall` (glass tubes with sleepers, gold tube, turning mirrors), `Beams`, `DreamStage` | Reuse for later videos |
| `src/NewBody.tsx` | Video 2 composition | Template for the next video |
| `src/SetLab.tsx` | 12 check frames of the video-1 sets / props / effects → `golden/sets/` | Run after changing any set |
| `audio/` | `test_audio.py` template, instruments, limiter, `mixlib.py` (voice + music + SFX mix rules), `music/` (background track, 1.5x copy) | Copy the template per video; mix with `mixlib.mix` |
| `tools/review.py` | `big` = one LARGE frame per shot (8 per sheet); `motion` = 6 frames across named shots | Run both on every render (§4) |
| `tools/voice.py` | Voice-over processing to the pace rule; writes voice.wav, words.json (script words + times), report.txt with PASS/FAIL | Run on every recording |
| `tools/` | `qa.sh`, `sheet.sh`, `compare.sh`, `golden.sh`, `flicker.sh`, `shotcheck.sh`, `review.py`, `voice.py`, `pitch.py`, `voice_only.py` | No |
| `golden/` | 9 approved frames, one per shot of the test (v4) + `golden/hair/` (hero head front / 3-4 / side, all styles) | Replace only after the user approves a new look |

Everything is built in code. No outside models, textures or downloaded assets. Sound effects are real recordings from `EDITING/assets/sound-effects`.

## 2. Fixed numbers
**World scale** (1 unit = 1 stud): avatar 5.2 tall (head 1.3 × 1.25, torso 2 × 2, limbs 1 × 2) · floor 11 · shopfront 13 · road 36 (4 lanes) ·
sidewalk 12 · tree ≈ 15 · lamp 17 · car 7.4 × 15 × 6.4 · window 4.4 × 6. A shopfront is 2.5 avatars tall. If an avatar looks big, the set is too small, not the avatar.

**Depth / flicker**: camera `near` = 1.5 (never smaller in city scenes). A big face on a solid (the wheel face on its rim) needs ≥ 0.2 even at 100–600 units. Two parallel surfaces must be ≥ 0.5 apart if the camera can see them from 300+ units
(the tower screen is 0.7 in front of its panel), ≥ 0.1 apart at street distance. Closer than that they flicker through each other (z-fighting).
Decals that must lie flat on a surface (zebra crossings) use `polygonOffset` instead.

**Framing** (1080 × 1920, 30 fps)
- Hero name shot: full body, about 50% of frame height (fov 38, camera ≈ 13.5 units away, 3 units high).
- Shock / emotion close-up: head about 80% of frame width, hair fully visible (fov 30, camera 6.2–6.9 units away).
- People in a street shot: 15–45% of frame height. Opening shot: wide or aerial, horizon near the middle, the landmark visible.
- The subject sits above the caption line when possible. Captions may cross legs or chest, never eyes.
- Every shot moves: slow push-in by default (camera travels 5–15% of its distance to the subject).

**Captions**: one word at a time, on the word · lowercase except names and "I" · fill `#E2FD20`, black outline 14 px, soft dark glow ·
Avenir Next Heavy · centre at 71.5% of height · emphasis 1.4× bigger ONLY on ~5–8 rare punch words per video (suddenly, never, a shock noun).
  Never pick the last word of each sentence — the user saw "the last word is always bigger" as a bug (2026-11-14). Repeated words all get it (the set matches text).

**Pace = the reference videos (user 2026-11-14: "ours is too fast" — the old 258 wpm rule is dead)**: process every voice-over with `tools/voice.py`
(no speed-up, pauses 0.12 s in sentences / 0.35 s between, cap 0.6 s, retempo to 162 wpm). Targets it must report: 150–176 wpm · 38–48 words in the first 15 s ·
first word at 0.00 s · under 4 pauses over 0.5 s · none over 0.75 s. A 390-word script ≈ 2:24 (reference length 1:48–2:29).
**Cut pace = the reference**: average shot 1.8–2.0 s (~5 cuts per 10 s, references 1.57–2.04 s). Video 2 averaged 1.40 s — too fast. Shots per video ≈ length ÷ 1.95.
No pitch shift: the user keeps their natural voice (tested +3 / +4.5 / +5.5 semitones on 2026-11-13, declined).
**Rhythm**: cuts on sentence starts, about 1.3 shots per sentence (a second shot on the key noun) → average shot ≈ 1.2 s at this pace.

**Colour targets** (what `tools/qa.sh` checks; measured on the references, 0–255)
| Mood | low | average | high | saturation |
|---|---|---|---|---|
| day | 99 | 170 | 242 | 25 |
| night (navy and bright, never black) | 55 | 105 | 171 | 17 |
| indoor | 52 | 115 | 178 | 32 |

Day look = bright, pale walls with strong colour accents, only slightly lifted bluish shadows. Bright is right (the references are high-key);
**milky is wrong**: too much shadow lift + low saturation reads as "too bright" (user, 2026-11-13; v4 aerial sat 22 vs reference aerials 29–51). Check aerial and wide shots separately: saturation ≥ 28. One story colour (here: red) may break the saturation target on purpose; say so in the log.

**Sound**: mix ≈ −18 LUFS, peak under −1 dBTP · music = `audio/music/background_music.m4a` ("Numbers", TEMPOREX) sped up 1.5x same pitch, never stops, about 14 dB under the voice, dips a further 4 dB under words ·
a real SFX on every story hit (cut whoosh, impact on reveals, ambience bed per location).

## 3. Recipes
**New video**
1. Script approved by the user → `scripts/<slug>_v1.txt`. User records the voice. Process it:
   `../../tools/inpaint_env/bin/python tools/voice.py <recording> out/<slug>_voice --script ../scripts/<slug>_v1.txt` → every target PASS (or tell the user which one misses and why).
   No recording yet? Test with a stand-in: `say -v Daniel -r 170 -o standin.aiff -f ../scripts/<slug>_v1.txt`.
2. Copy `src/Test.tsx` to `src/<Slug>.tsx`, register it in `src/index.tsx`. Fill `WORDS` from the word times.
3. Write `SHOTS`: one shot per sentence (a second shot on the key noun for long sentences). Each shot: `t0, t1, mood, from, to, look, fov, focus, ap, sc, sr`.
   `sc` / `sr` = centre and half-size of the shadow area: put `sc` on the subject, `sr` 30–60 for close shots, 110–180 for street shots, ~470 for aerials.
4. Put people and props in `Scene`. Build new sets as their own file (copy `Room.tsx` or add to `City.ts`).
5. Copy `audio/test_audio.py`, set the cues to the picture events, write a NEW tune (never reuse one).
   Run it with `../../tools/inpaint_env/bin/python audio/<slug>_audio.py out/<slug>.wav` (that Python has numpy + scipy), then mux with ffmpeg (`-c:v copy -c:a aac -b:a 256k`).
6. Run the quality gate (section 4). Send only after it passes.

**Camera paths**: before fixing a path, list what stands on it. Trees stand every 44 units at |x| = 20.6, lamps between them at |x| = 19.3,
banner posts at z = 115 and −150 (|x| = 19), planters / benches / bins at |x| ≈ 28.5. Keep the nearest walker at least 12 units ahead at the end of the shot.
Sidewalk shots: camera at |x| ≈ 25.6, 3.2–3.4 high. Nothing may stand directly behind the hero's head.

**The hero**: ONE fixed base in every video — `HERO` in `src/Avatar.tsx` (skin `#f3d3b1`, hair `tufts`, hair colour `#7b4a30`, same face).
Per story only the outfit (`shirt, pants, top`) and the name change: `const HERO_LOOK: Look = {...HERO, id: 'name', shirt, pants, top}`. Never change `HERO`.
The hero keeps one outfit for the whole video.

**Staging (learned on video 1, v1 → v2)**
- One idea per shot, and the subject big enough to read: a face, a hand on a thing, a thing hitting a thing.
- A touch, a grab, a pull: show BOTH the hand and the thing, from the side. Use `armL / armR` computed toward the target (see `LeverActor` in PowerWheel.tsx).
- Never put a prop between the lens and a face. Put the camera 3/4 in front, the prop beside the actor.
- "Everyone did X" = the hero's point of view of the crowd (faces toward the lens), not the hero's back.
- Falls: hang ~0.13 s, then accelerate (`Faller`), streaks above (`SpeedLines rot=[PI/2,0,0]`), land SITTING on the ground (never sunk into it), dust puff, camera jolt (`impacts`).
- Giant: always share the frame with a normal-size person, car or bus. Villain = `angry` face, never a smile.
- Reveals get a camera move: `curve: 'crash'` + `fov2` (snap zoom). Hits get `impacts: [[seconds, strength]]`. Rumbles get `shake`.
- No shot under 0.5 s. A word index further along the sentence makes a later cut.
- Text the story needs (screen, sign) must be fully inside the frame and clear of the caption line while its words are spoken.
- Glow at night: screens ≤ 0.75 colour, `bloom: 0.45–0.7` on close shots, point lights 12–50. In daylight do not use `aura` at all (it whitens the picture).
- Each video sets its own banner text: `<City banner="...">`. Nothing from another video's story may be visible.
- Nobody but the hero has his hair or his outfit colour: `crowdLooks(n, seed, [hero shirt colours])` ('tufts' and hero-brown are already excluded).
- Wrap the scene in `<AvatarClock.Provider value={t}>`: everyone blinks, breathes and sways. Give crowds `phase={i}`.

**Avatar extras (video 2)**: faces `sleep`, `cry`, `scream`; Look `beard` (colour), `glasses`, `badge` (name text), `tie`, `metal` (robot skin), hats `fire` and `robot`.
Camera rule learned: inside a room set, keep the camera INSIDE the walls (room x ±13, z ±11; bathroom x ±9, z ±8) — a camera past the wall shows a flat blue frame.
A mirror = a mirrored copy of the room behind an open frame; put the reflected avatar at z = −16 − z_real (Bathroom) or inside the mirror frame (BodyBankHall mirrorFill).

**Avatar options**: poses `walk + stride` (run = 1.0), `wave`, `lift` (arms up holding something), `cheer`, `point`, `fly` (superhero: leans forward, right fist out),
`sit`, `armL / armR` overrides, `lean`; props `rotX/rotZ` (falling), `scale` (giant), `opacity` (invisible), `aura` (glow, use at night or on dark backgrounds — it washes out on white walls),
`children` (attach fire, flowers, a ball to the body). Look accessories: `hat` ('mail' | 'police'), `cape`, `bag`.

**Other characters**: a `Look` object (`shirt, pants, skin, hair, hairCol, top`) or `crowdLooks(n, seed)`. Faces: `smile, neutral, grin, worried, shock, laugh, angry, determined` (+ `sweat`, one drop only). Skin stays pale and warm.

**Hair** (`hairGeo` / `shellGeo` in `src/Avatar.tsx`): ONE sculpted shell per head — a rounded box a little bigger than the head, its lower edge cut into a
fairly straight fringe of rounded rolls just above the brows, shallow dark creases between the rolls, small peaks only along the front top edge, sides to the temples.
Styles: `tufts` (hero), `spiky`, `volume`, `swoop`, `flat`, `bob`, `ponytail`, `bun`, `cap` — tune them only through the `SPEC` table.
NEVER build hair from spheres, bumps or cones stuck on a head (that read as bread rolls, a crown of thorns, and then as boobs). Crease width must stay ≥ 0.03 head units or it vanishes in the mesh.
Check: `npx remotion render src/index.tsx HairLab out/hairlab --sequence --frames=0-5 --image-format=jpeg --gl=angle` and compare with `golden/hair/` and the reference crop `reference_videos/08_watching_in_this_town_videos/frames/shot003_004.94.jpg`.

**New set or world**
1. Find 3–5 reference frames of the same kind of place (`reference_videos/*/sheet_*.jpg`). Note palette, props, light.
2. Build at world scale from boxes, cylinders and rounded boxes. Give big surfaces a `canvasTex` texture (planks, tiles, wallpaper, panels) — no flat untextured walls.
3. Add depth: frames, sills, trims, props on tables and shelves, something on every wall. Add in-world screens or signs for story text (few words, huge letters).
4. Pick or add a mood in `look.ts`. Practical lights (lamps, screens) are bright `MeshBasicMaterial` shapes plus a `pointLight`; keep colours at or under 1.0 if they must stay saturated (above 1 they wash out to white or pink).
5. Render a still, run `tools/compare.sh` against the reference frame, then `tools/qa.sh`. Fix until both agree. Add a golden frame.

**Night**: `mood: 'night'` and `<City night>`; windows, shops and lamps glow by themselves. Hide day traffic. Night is navy and readable, never black.

## 4. Quality gate — run all of it, in this order, before sending anything
Run from `remotion/`.
**Short list of every mistake the user had to point out (videos 3-4) — check each one yourself before the user sees the video:**
- [ ] Voice 1.1x, gaps cut (voice.py flags in CLAUDE.md); after any voice change, re-run shotcheck (shots get shorter).
- [ ] One base colour + ONE accent; no rainbow props, crowds or creatures (TOWNS.md).
- [ ] New town built from real Roblox town references, with structures behind every wide shot (no big bare lawn); street furniture + background people.
- [ ] Every room fully dressed; every prop looks like the real thing (textured details), creature parts built in the creature's style.
- [ ] No flicker: nothing coplanar, ground layers apart + polygonOffset, near plane follows focus (Rig.tsx).
- [ ] Per-shot brightness: interiors 100-150, day 120-165, nothing over ~170 ('town' / 'room' moods).
- [ ] Motion sheets on EVERY moving shot: nothing through walls/roofs/people, walkers move at leg speed, no arms merging, arrivals come down from the sky, climbs go around the body, eggs/objects vanish when they should.
- [ ] Cones/claws/arrows point the right way (ConeGeometry tip = +y); no joke sounds on serious beats; music at 1x.
0. `tools/shotcheck.sh <Comp>` → must print `shot check: clean`. It flags: a camera outside a set's walls (or inside a set looking out), a screen that will be cut off
   (too close for its fov), and shots under 0.5 s. Every composition calls `checkShots(SHOTS, '<Comp>')` and pushes its screens into `SCREENS`; every new interior set is added to `SETS` in Rig.tsx.
1. `npx remotion render src/index.tsx <Comp> out/<slug>.mp4 --gl=angle --timeout=240000 --concurrency=3 --crf=16 --overwrite` (20 s ≈ 35 s to render).
2. `../../tools/inpaint_env/bin/python tools/review.py big src/<Slug>.tsx src/data/<slug>_words.json out/<slug>.mp4 out/rev/a` → one LARGE frame per shot, 8 per sheet. Look at EVERY sheet.
   Then `tools/review.py motion … out/rev/m1.jpg shotA shotB shotC shotD` for EVERY shot where something moves, falls, is thrown, appears or changes (4 shots per strip).
   Small tiles hide problems: v1 of video 1 passed a 216 px sheet and still had 22 visible faults. For each shot ask: does the picture show what the sentence says? Fail on any of these:
   a set that never appears (white sky where a room should be: the set was not mounted) ·
   post or tree trunk splitting the frame · something behind the hero's head · avatar cut by the frame edge · props or awnings clipping through a body ·
   caption over eyes · empty lower third · overexposed blob (lamp, glow) · a face too dark to read · flat untextured wall filling the frame · hair that looks spiky or bubbly.
   Then `tools/flicker.sh` on every wide or far shot (screens, signs, window grids): stripes or patches that change between frames = z-fighting → move the layers apart.
3. For each kind of shot, `tools/compare.sh` against the matching reference frame and look at both:
   | Shot kind | Reference frame |
   |---|---|
   | aerial opener | `reference_videos/10_live_inside_tv/frames/shot001_000.73.jpg` |
   | sidewalk / street | `reference_videos/10_live_inside_tv/frames/shot002_002.27.jpg`, `.../shot018_029.27.jpg` |
   | hero full body | `reference_videos/08_watching_in_this_town_videos/frames/shot003_004.94.jpg`, `reference_videos/01_hunted_10_days/frames/shot006_015.77.jpg` |
   | face close-up | `reference_videos/04_no_looking_at_moon/frames/shot018_032.42.jpg` |
   | landmark from below | `reference_videos/01_hunted_10_days/frames/shot003_006.58.jpg` |
   | night street | `reference_videos/06_ice_cream_truck_night/frames/shot003_005.37.jpg`, `reference_videos/07_monster_moves_in_dark_p1/frames/shot010_023.13.jpg` |
   | interior | `reference_videos/06_ice_cream_truck_night/frames/shot008_022.48.jpg`, `reference_videos/04_no_looking_at_moon/frames/shot011_021.02.jpg`, `reference_videos/01_hunted_10_days/frames/shot021_044.41.jpg` |
   (Video 08 is skipped for story DNA only; its frames are valid look references.)
4. `tools/qa.sh out/<slug>.mp4 "0 7.5 day" "10 13.3 night" ...` (one range per mood block) → every value `ok`, or a written reason.
5. If any kit file changed: render `Test` and run `tools/golden.sh out/test_check.mp4` → pairs must match unless the change was intended.
6. Sound: `ffmpeg -i out.mp4 -af ebur128 -f null -` → about −18 LUFS; listen for a hit on every reveal.
   Then transcribe the FINAL mp4 (whisper-cli) and compare it with THIS video's script: match ≥ 0.95, and a few caption times within ~100 ms of the heard words.
   (Video 2 v1 went out with video 1's voice because a copied sound script still pointed at the old voice file. Each sound script sets VOICE_DIR once.)
7. Log what was checked and what is still short in `RULES_LOG.md`. Then send.

## 4a. Colour punch (user 2026-11-14: "colours all too dull")
Every mood gets `PUNCH` from look.ts after its grade: black point 0.05, S-curve 0.45, vibrance 0.5 (shader defaults, so Test.tsx copies get it too).
Video 2 measured colourfulness 90 → 116, contrast 52 → 59 (references 40–76 — the user wants richer than the references; do not tune back down).
qa.sh `sat` may now read above the reference range: that is expected. Never add lift / haze back to make shots "match"; a milky, grey-shadow frame = dull.

## 4b. Prevention rules (from videos 1 and 2 — follow them while WRITING shots, not only when reviewing)
1. **Cameras stay inside sets.** Interior shots: camera inside the walls with ≥ 0.3 margin (Room x ±13 z ±11 · Bathroom x ±9 z −8..8 · Classroom x ±20 z ±15 ·
   Gym x ±40 z ±25 · Body Bank x ±20 z +10..−130). `cam(target, dist, h, yaw)` can push the camera through a wall — `tools/shotcheck.sh` catches it.
2. **Screens and signs fit.** Pick the distance with `fitDistance(width, height, fov)` from Rig.tsx (tower screen 90 × 58: ≥ 133 at fov 68, ≥ 149 at fov 62). Register each screen in `SCREENS`.
3. **Two to three readable people per shot, max.** "Busy" is not "full": extra people go behind the subject (farther from the camera) or out of frame.
   A two-person exchange (teacher checks a badge, a reporter asks a question): camera roughly perpendicular to the line between them, both bodies turned
   ~0.6 rad toward the camera, nobody between them and the lens. Never let a crowd stand between the camera and the subject.
4. **Nothing in front of a face.** Before placing a camera, list everything closer to the lens than the subject's face: arms raised toward the camera,
   props held up (mic, teddy, cupcake, clipboard), tree trunks, lamp posts, columns, gantry posts. Move the prop below the chin or to the side, or move the camera.
5. **Light every interior to the reference.** Each interior uses a mood whose `tools/qa.sh … indoor` average is ≥ 90 (reference 115): bedroom = `indoor` + the front fill
   light, classroom / gym = `class`, big dark sets (Body Bank) = `hall`. Night-time rooms may be darker only when the story says the lights are off.
6. **No POV-from-inside-the-head shots.** "I looked at my hands" = a front or high-front shot of the hero looking down at his raised hands.
7. **Each sound script sets `VOICE_DIR` once** and the final mp4 is transcribed against that video's script (see §4 step 6).
8. **Main creature / new town / new room = a lab first** (user 2026-11-14: spend more time on the main thing). Copy src/DragonLab.tsx or src/TownLab.tsx:
   8 frames (close face, side, flying/action, scale vs an avatar, crowd, night). Iterate until every frame reads, THEN write shots. Check a new room from 3 angles.
10. **No coplanar surfaces** (z-fighting = pixel-checker glitch): stacked parts thinner or offset ≥ 0.05. **Real-looking props**: textured details (bread crust + cuts), never plain capsules.
11. **Music at 1x** (background_music_1x.wav, the reference pace). No joke sounds on serious beats.
16. **Voice 1.1x, no gaps** (voice.py flags in CLAUDE.md). **Walkers move at leg speed** (walkTo). **Per-shot brightness**: measure every shot's middle frame; interiors 100-150, day exteriors 120-165, nothing over ~170 — use the 'town' / 'room' moods for white towns and daytime rooms.
15. **No flicker / no plain scenes** (user 2026-11-15): never stack two surfaces in one plane; ground layers ≥ 0.04 apart + polygonOffset; small windows = framed window texture (box UV), never a world-tiled glass texture. Wide shots: structures behind the subject, no big bare lawn; street shots: furniture + parked cars + people; interiors: full set dressing.
12. **Motion-check every moving shot before sending** (user 2026-11-14, video 3 had 13 movement mistakes): `tools/review.py motion` on EVERY shot where something flies,
    walks, turns, climbs, lands or hatches. Look at all 6 frames for: anything passing through a wall, roof, chimney, person or other creature; arms/props of two
    people merging; a creature or person leaving the frame; feet sinking into roofs/floors.
13. **Flight rules**: flyers stay above every roof AND chimney (town max + 20), or inside the road corridor (|x| ≤ street half-width − wingspan). Arrivals come DOWN
    from the sky, never up from behind houses. Climbing = along the outside of the body/object, never through it. Owners stand beside their creature on the side
    away from where its head turns. Hatching = the egg (or shell halves) and the baby never show at the same time as two whole things.
14. **Creatures peering in** (through a hole, window, door) = the real creature model posed into the opening, never a cut-out head block with eye discs.
9. **Subjects inside the frame**: on 9:16 the half-width view is only ±13–15° (fov 46–52). Before placing a camera, check the angle from the camera axis to each subject.
   Never put a person, pedestal, fountain or lamp post between the camera and the subject (video 3 round 1: 25 shots failed this).

## 5. Mistakes already made here — do not repeat
- v1 was sent without a side-by-side: avatar taller than a floor, 8-unit road, awning through the arm, dust like snow, lamps glowing by day.
- Filmic (ACES) tone mapping made colours grey; use `NeutralToneMapping`. Sun from the side put a whole sidewalk in shadow; the sun runs along the street.
- A lamp post, then a banner post, split the street shot; a tree and a poster sat right behind the hero's head. Check the path and the background.
- Hair made of many small spheres looked like bread rolls; thin cones looked like a crown of thorns; round fringe bumps with a small nib each looked like boobs (user, 2026-11-13). Hair is now one sculpted shell; see the Hair recipe.
- Non-indexed geometry + `computeVertexNormals()` gives faceted shading; merge vertices first (`mergeVertices`).
- Emissive colours above 1.0 washed a red window to pink; a 2600-intensity point light blew out a wall. Keep story colours ≤ 1.0 and point lights modest (≈ 80–260).
- Red key light turned skin orange-brown; tint the light mildly.
- Walkers passing within 12 units of the lens get cut by the frame edge.
- Video 2 v1: three cameras behind room walls (flat blue frames), screens cut at the sides, a crowded school-door shot (big kid's back blocking the teacher),
  the Body Bank hall at qa average 71 (too dark), and video 1's voice in the soundtrack. Now prevented by rules 4b.1–4b.7 and `tools/shotcheck.sh`.
- Video 1 v1 → v2 (user asked for a visual review; 22 faults): story actions that did not read (touch, fall, smash, cheer, powers off), a banner from the test story in 10 shots, crowd kids that looked like the hero, a smiling villain, 3 shots under 0.5 s, subjects cut by the frame, statue people, blown-out night glow, a plain school, faint rain, the same push-in on every shot. Cause: checked on small tiles, one frame per shot. Now: rule 4 + `tools/review.py`.
- Video 1 draft 1: the school, classroom and gym were never mounted (white sky); glowing screens and fire blew out at night (keep screen colour ≤ 0.8–1.1, point lights ≈ 30–110); a 9:16 frame needs fov ≈ 62–68 to show a whole 90-wide screen; wheel face 0.02 above its rim flashed white in the aerial; Bruno was visible before his entrance. All fixed — check each one again on every new video.
- The tower screen was 0.1 in front of its pink panel and the camera near plane was 0.3: pink stripes flickered over the screen in the aerial (user spotted it, 2026-11-13). Fixed with near 1.5 and a 0.7 gap.

## 6. If you are unsure
Ask the user one short question instead of guessing. Do not lower a target, skip a check, or call something done that you did not look at.
