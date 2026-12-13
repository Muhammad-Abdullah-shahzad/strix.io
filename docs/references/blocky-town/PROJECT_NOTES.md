# roblox_town — instructions for Claude

YouTube channel: Roblox-style "In this world / In this town" rule stories.
"In this town, [rule]." → world tour with exact numbers → named hero → "something strange" discovery
→ giant-screen reveal → win or twist cliffhanger. ~2:14. Full spec: reference_videos/DNA.md.
Sister channel: ../roblox_scenarios (Sphinx boy + supernatural girl stories). Never mix the two.

## Read first, in this order
1. RULES_LOG.md — every rule, finding and fix. Newest rule wins.
2. CONTEXT.md — folder map.
3. remotion/QUALITY.md — quality bar + build guide. Mandatory before any render.
4. reference_videos/DNA.md (+ DNA_REFS_11_31.md for references 11-31, TOWNS.md, NEW_FROM_CHANNEL.md) — MAIN SPEC (script DNA + visual style from 9 reference videos; 08 skipped). Our own stories only.
   Then FORMAT.md, STYLE.md (older; DNA.md wins where they differ).
5. testing/REFERENCE_SPHINX.md — old Sphinx director spec; DNA.md wins on length, cuts and captions.
6. ../RULES_LOG.md — rules for every folder. ../DONE_ITEMS.md — check before any new idea.

## Standing rules
- No Codex here. Claude does all work itself.
- Scripts are clean plain text for ElevenLabs: no speaker labels, no quote marks. Save in scripts/.
- Never copy an existing premise or character look: use the format, not the story.
- Every sentence must be filmable on a blocky avatar. If the effect can't be shown, drop the idea.
- Previews and drafts at 1080p. 4K only when the user says the video is done.
- Engine: three.js + Remotion. No outside assets: everything is made in code.
- Never send a render that has not passed the quality gate in remotion/QUALITY.md §4 (side by side with references + tools/qa.sh). This holds for every model.
- Before sending ANY render: motion-check every moving shot (QUALITY.md rules 12-14: no clipping through houses/people, flyers above roofs, arrivals from the sky).
- While writing shots, follow QUALITY.md §4b (cameras inside sets, screens fit, max 2–3 readable people, nothing in front of a face, interiors lit to qa ≥ 90,
  no POV shots, one VOICE_DIR). Run tools/shotcheck.sh <Comp> before rendering; it must say clean.
- Every new video = a new town: new layout, landmark, buildings, palette and sky (QUALITY.md rule 2). Ideas + checklist: reference_videos/TOWNS.md. Only the hero, scale, grade and captions stay.
- Real sound effects from the library only, never synthesised.
- Work only inside this folder. Deletes only with the user's OK, and only to the Trash.
- Log every new rule, mistake, finding and working fix in RULES_LOG.md at once, then reply "Logged."
- Short replies. No recaps or tech detail unless asked.

## Assets
- None. Every character, face, set, prop and screen is built in code in three.js (user, 2026-11-13).
  The old avatar packs, sets, Blender kit and Sphinx examples were moved to the Trash. Do not bring them back.
- Sound effects: real recordings from the EDITING library only.

## How a video is made (three.js + Remotion, everything in code)
**Before any work in remotion/: read remotion/QUALITY.md and follow it literally, whatever model you are.**
It holds the kit map, the fixed numbers, the recipes and the quality gate. Short version:
1. Script → scripts/<name>_v1.txt to the DNA beats (reference_videos/DNA.md), our own story. User approves, records VO in ElevenLabs.
2. Voice: remotion/tools/voice.py --speed 1.2 --inside 0.02 --between 0.04 --max-gap 0.06 --no-retempo (user 2026-11-20: 1.2x, zero gaps; word times aligned to the script; prints PASS/FAIL per target).
3. Copy remotion/src/Test.tsx to src/<Slug>.tsx: fill WORDS and SHOTS, place people and props. Reuse City / Room / Avatar / look.ts. Never change scale, light or grade by eye.
4. Sound: copy remotion/audio/test_audio.py (real SFX from EDITING/assets/sound-effects, a new tune in code).
5. Quality gate (QUALITY.md §4): render → contact sheet, look at every frame → side by side with reference frames → tools/qa.sh colour numbers → tools/golden.sh if the kit changed. Only then send.
6. 1080p previews (20 s renders in ~35 s). 4K only when the user says done.

## Current state
Look test v6 = testing/look_test_v6.mp4 (20 s, day city + night street + bedroom, music + SFX, no voice yet; new hair, less milky day grade, flicker fixed). Its 9 frames are the golden frames.
The hero is one fixed base (HERO in remotion/src/Avatar.tsx): same face and hair in every video, only outfit and name change.
Video 1 = power wheel: DONE 2026-11-13 at 1080p (user's choice, no 4K). done/In this town, a giant wheel gives every kid a superpower.mp4 + .txt caption. Not yet uploaded.
It ends on a cliffhanger ("Slot zero activated"), so a Part 2 is possible. Composition remotion/src/PowerWheel.tsx, sound remotion/audio/power_wheel_audio.py, frames remotion/golden/power_wheel/.
Video 2 = new body every birthday: DONE 2026-11-14 at 1080p. done/In this town, you get a new body every birthday.mp4 + .txt caption. Not yet uploaded.
Ends on a cliffhanger (reflection steps out), Part 2 possible. Composition remotion/src/NewBody.tsx, sound remotion/audio/new_body_audio.py, frames remotion/golden/new_body/.
Video 3 = everybody has a dragon: DONE 2026-11-14 at 1080p. done/In this town, everybody has a dragon.mp4 + .txt caption. Not yet uploaded.
Composition remotion/src/EveryDragon.tsx, town src/DragonTown.tsx (Emberdale), dragons src/Dragon.tsx (+ DragonLab), sets src/DragonSets.tsx, sound audio/dragon_audio.py, frames golden/every_dragon/.
Video 4 = time on your hand: DONE 2026-11-15 at 1080p. done/In this town, your time left is written on your hand.mp4 + .txt caption. Not yet uploaded.
Composition remotion/src/TimeHand.tsx, town src/TimeTown.tsx (Tickford), sets src/TimeSets.tsx, wrist = Look.wrist (Avatar.tsx), sound audio/time_audio.py, frames golden/time_hand/.
Video 5 = giant turtle: DONE 2026-11-15 at 1080p. done/In this town, we all live on the back of a giant turtle.mp4 + .txt caption. Not yet uploaded.
Composition remotion/src/TurtleTown.tsx, turtle + town src/Turtle.tsx, world src/TurtleWorld.tsx, tunnel src/TurtleSets.tsx, sound audio/turtle_audio.py, frames golden/turtle/. All three round-3 ideas are now made.
2026-11-20 upgrade (1.2x zero-gap voice, faces v2, better light/textures/framing): after the outside review round: testing/power_wheel_v4, new_body_v6, every_dragon_v8, time_hand_v5, turtle_v2. These are now in done/ (old versions moved to the Trash 2026-11-24).
Unused ideas: IDEAS.md (1, 3, 4, 5, 6, 7, 9, 10).
Test script: scripts/look_test_v3.txt. Parked script: scripts/lie_shrink_v1.txt.
