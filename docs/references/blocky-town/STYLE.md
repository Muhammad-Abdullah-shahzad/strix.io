# ROBLOX STORY — style rules (from 3 reference videos, 2026-11-12)

> OVERRIDDEN 2026-11-13: reference_videos/DNA.md is the main spec (length ~2:14, ~2 s shots, 162 wpm, 1-word yellow captions at 71%, rule → tour → hero → discovery → twist/cliffhanger). Where this file disagrees, DNA.md wins.
> roblox_town: this folder IS the "In this world/town" channel, so §1 is the script formula here.

Vertical 9:16 story short. Blocky Roblox-style avatars in 3D sets, made in code (three.js + Remotion, no outside assets — 2026-11-13), deadpan narrator, a new shot about every second, synced to the words.

## 1. Script formula
1. **Rule line** = sentence 1, before 5 s: "In this world, every time you X, Y happens."
   - X = an everyday act (lie, cry, laugh, sneeze, blink, sing, be late, touch water).
   - Y = a cost you can SEE on a blocky avatar (float, shrink, vanish, teleport, turn into a fish, nose grows). If you can't show it, drop the idea.
   - Test: "a rule a kid could repeat after one watch" / it makes you go "wait, what?"
2. **Size line**, 1–2 short lines: small X = small effect, big X = big effect.
3. **Gags**: 3–5 lines (write 6, keep the best) of the world calmly adapting. Go from small to most absurd, and make the last gag the craziest. Each gag gets 2 shots: setup, then reaction.
4. **Hero**: has a name and an age, and is the extreme case of the rule (e.g. never cried, 7 ft tall, never lied).
5. **Turn** around the middle: "Then one Tuesday / one day / one morning." Then short dialogue, one line each, and the calm one wins.
6. **Last line**: 2–7 words, deadpan, flips or pays off the rule. Nothing after it: no moral, no question, no outro. The video loops back to the rule line.
- Plant the twist early: decide the ending first, then hide a harmless version of it in the gags.
- Use exact numbers, not big words: "nine presidents", "40 straight minutes", "1,200 years old".
- Literal rule: every sentence must be filmable, one sentence = one picture. Cut "thought" lines. Sentences are 6–10 words, many shorter.
- Read the script out loud. If you trip on a line, split it.
- Use the format, not the story: never copy an existing premise.
- Sets must be easy to build: school hallway with lockers (in almost every short), classroom, bedroom, living room, kitchen, street, park.

## 2. Length — OVERRIDDEN 2026-11-12: match Sphinx, ~45 s (37–64 s), 1080×1920 60 fps. Build targets = DIRECTOR SPEC in testing/REFERENCE_SPHINX.md
- References run 40–51 s. Script is 150–220 words (target ~200).
- The voice comes out 3–10 s over the estimate, so keep the estimate under 50 s to land under ~57 s.

## 3. Voice
- Deadpan narrator who never laughs at his own joke, about 230–250 wpm (fast).
- Reference used Fish Audio voice "Roblox Rant", model Drama 3. Alternatives: own recording, ElevenLabs, local voice.
- Clean: cut every pause, then tighten the gaps between words to almost zero (no dead air, the story never takes a breath). About 16 s is cut from 73 s raw.
- Word-level timestamps are REQUIRED. Cuts, face changes and booms all land on words.

## 4. Look
- Avatars: classic blocky 6-part body, flat face decal on the head. Our own characters, names and sets; nothing ripped from a real game.
- Sets: bright colours, soft shadows, a little glow, like a game the viewer plays.
- Each character has one fixed look (shirt colour, hair, prop) so you know them in every shot. Swap stories need a very distinct outfit per character.
- Faces: a big library of face decals (reference drew 33): deadpan, shocked, crying, smug, screaming, heart eyes, sweat, scared, angry, evil grin, sleeping Zs. Build a blink as an eyelid patch if needed.
- **The hero stays deadpan while everyone around him reacts big.** The hero's face changes every 1.5–2 s, on the words.
- On-screen labels and counters (e.g. "10 ft", "SWAP", a name tag, green counters over heads) stay out of the caption band.
- Horror variant: night set, purple/pink light, camera shake and whip blur on scary beats.

## 5. Camera and cuts
- A new shot every ~1.15 s, and 80% of shots last 0.33–2 s. Cuts land within 50 ms of a word.
- Most shots are face and shoulders or waist up; about 40% are low angle looking up.
- The camera is never still: every shot pushes in or pulls out.
- To stress a line, punch in on the same pose: wide, then medium, then close.
- Almost every cut shows a reacting face.
- Repeated events use the same signal each time (e.g. swap = white flash + quick zoom + vine boom).

## 6. Captions
- White, bold, rounded font, a few words at a time, in the top fifth of the frame. They must never cover a face or eyes.
- Horror variant: no punctuation, short chunks, one word in CAPS.
- Also export an .srt subtitles file.

## 7. Sound
- Vine boom, 5–10 per short, each on a punchline, never two back to back. Booms are about +9 dB over the voice.
- Small pops and whooshes under the gags. Music and other SFX are about 7 dB under the voice.
- Master at −14 LUFS with the true peak just under 0 dB.

## 8. Build brief (what Claude gives Codex), 5 parts in order
1. Sets: list every place.
2. Look: each character's fixed look (age, hair, clothes, one signature detail).
3. Gag: how the rule shows on a face and body (e.g. wide eyes as the nose shoots out, plus a counter).
4. Punches: which lines get a zoom and a vine boom.
5. Last shot written as a picture (the payoff).
- Extra lines when needed: a big monster's HEAD must be in frame in every shot; the rule's object (e.g. a rain cloud) must be in frame.

## 9. QA (Codex does this before handing back)
- "Zero errors" means it plays, not that every shot works.
- Render a still of every shot onto one contact sheet, with time and words. Ask 4 questions:
  1. Does the face read (eyes, mouth, the look the line needs)?
  2. Is the caption clear of the face?
  3. Is the gag visible (number, label, effect)?
  4. Last 3 shots, viewed bigger: does the hero act his line, and does the payoff read?
- Known failures: the last shot misses the payoff, a key face is hidden (only shoes or legs), a big creature's head is out of frame, the camera slides to a blank wall on a boom, the caption sits on the eyes, an empty frame, a payoff shown too wide to read on a phone, clipping through geometry.
- Fix only the broken shot and re-check it. Don't rebuild.

## 10. Output
- 1080x1920, 30 fps, mixed soundtrack + .srt. Previews 1080p, 4K only when the user says done.
- Title = the rule, short (e.g. "If you sing, it rains"). Post exactly as it ends so it loops. Works as a Short, Reel or TikTok.

## Contradictions between the references (resolved)
- Length: "40–51 s" vs "45 s setting" vs builds landing at 53–57 s → aim for 45–55 s, with the script estimate under 50 s.
- Hero face change: "every 1–2 s" (video 1) vs "every 1.5–2 s" (video 3) → use 1.5–2 s.
- Gags: "keep 3–5" vs "every gag needs 2 shots" → both: 3–5 gags, 2 shots each.
- Narration speed: "about 250 wpm" vs the real result of 208 words in 54 s (~230) → 230–250 wpm after tightening.
