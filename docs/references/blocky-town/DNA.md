# "In this town" reference DNA (9 videos, measured 2026-11-13)

**Use = DNA only.** Their script structure, pacing and visual style; our own rules, stories, heroes and worlds. Never reuse a premise, plot, name or line.
**Video 08 is SKIPPED** (it is an advert, not a story). Numbers below are from the other 9.

Source: top TikTok videos from one channel (#Roblox #RobloxStories).
Each folder holds: `video.mp4`, `transcript.txt/.srt`, `transcript_words.json` (word times), `sentences_timed.txt` (each sentence + cuts inside it),
`shots.json` (every shot: start, end, length, motion, push, brightness), `frames/` (1 still per shot), `sheet_N.jpg` (contact sheets), `DNA.md`.
All numbers: `ALL_SHOT_STATS.json`, `ALL_VOICE_STATS.json`.

## 1. Hard numbers (9-video range, median in bold)
| What | Value |
|---|---|
| Length | 120–149 s, **134 s** (~2 min 14 s) |
| Frame | 576×1024 TikTok file, 30 fps, 9:16 (we render 1080×1920) |
| Shots per video | 62–85, **72** |
| Average shot | 1.6–2.0 s, **1.95 s**; median shot **1.9 s** |
| Cuts per 10 s | 4.8–6.3, **5.1** |
| Shot length mix | ~16% under 1 s · 42% 1–2 s · 34% 2–3 s · 9% over 3 s (longest 9 s, very rare) |
| Where cuts land | 69% at a sentence/clause start (±0.35 s) · 17% on a key word mid-sentence · rest = flashes/whips |
| Cuts per sentence | **1.3** (one picture per sentence, a 2nd shot on the key noun) |
| Camera | almost never locked: ~70% of shots slow push-in (~3–6% scale per shot), ~15% pull-out, rest pans/tracks/tilts |
| VO | starts at **0.07 s** (first word on frame 2), ends 0.3–0.5 s before the video ends |
| Words | 309–403, **360**; sentences 36–61, **47**; **7.2 words/sentence** |
| Speed | 150–176 wpm, **162 wpm** (2.7 words/s), natural, not sped up |
| **Our pace (user, 2026-11-14)** | **same as the references: ~162 wpm, shots ~1.95 s (the 258 wpm rule was too fast, dropped)** |
| Pauses | longest gap 0.59–0.72 s; zero dead air |
| Loudness | −14 to −20 LUFS, **−18.5**; peak −2 to −7 dBFS; LRA 3–5 |
| Music bed | continuous, never silent (0 silences > 0.3 s at −40 dB); ~10 dB under the voice in the gaps |

## 2. Story DNA (script formula)
First line, always word 1: **"In this town, [one big impossible rule]."** (one says "In this world"). The title = that line + 1 emoji.
Beats, as % of runtime:
1. **0–3 %: the rule.** One sentence, plain words. Often a 2nd line that raises stakes ("Not even for one second." / "it's over for all of us").
2. **3–25 %: world tour.** How the town lives with the rule, shown as tiers or examples with exact numbers: "Bunker number 1… number 7… number 12… number 66", "floor 200", "1,000 carriages", "six floodlights, 12 guards". Each example = its own set, 1–2 shots. Rich vs poor contrast is common (03, 02, 05).
3. **Hero intro, 3–28 %:** "And me? / My name is Chase/Kai/Jake/Logan/Mason." Usually the lowest tier or the one who breaks the rule. First person, past tense (one in present tense).
4. **Inciting moment:** "But one night / last week / until last night…" the rule breaks, or the hero breaks it.
5. **Escalation:** 3–6 quick events, each one sentence + one shot. Time markers drive it: "Day one… day three… day six… day nine", "2:13 a.m.", countdowns "10, 9, 8".
6. **Discovery, 35–73 %:** "Then, I noticed something strange." (literal phrase in 6 of 9). Hidden truth revealed, often on a **giant screen / message**: "Subject zero has returned", "New owner identified", "Next contestant selected", "This show has been cancelled".
7. **Climax:** hero does one physical action (pull brake, smash music box, shatter crown, smash glass wall).
8. **Ending, last 5–8 s:** either a clean win ("for the first time in X years, we're finally free") or a **twist cliffhanger** ("And the face on the screen was my little brother." / "He was pushed." / "Phase two has begun."). Cliffhangers get "(Part 2 soon)" in the title; Part 2s exist (07 → 09).
Script style: short sentences (6–9 words), exact numbers, money ($50 million / $100 million), sound words as their own beat ("Boom!", "Click!", "Crack!"), short shouted dialogue lines ("Hey! Stop right there!"), "suddenly" used a lot. Names are short and common (Chase, Logan, Kai, Jake, Mason, Oliver).

## 3. Captions
- **One word at a time**, on the exact word, centred, lowercase (names, "I" and numbers keep their form: "Kai", "$100 million", "2:13am").
- Fill **#E2FD20** (chartreuse yellow), thick black outline (~3 px at 576 wide ≈ 0.5% width) + soft dark drop shadow.
- Font: heavy geometric sans (Poppins/Montserrat Black look).
- Position: centre at **71.5% of height** (range 65–74%), text height ~3.6% of frame; emphasis words (~1 per sentence: "suddenly", "second", "outside", "stop", "drones") drawn ~1.4× bigger.
- Money and numbers can show 2 words ("$50 million").

## 4. Camera DNA
- Opening shot: wide establishing/aerial of the whole town with the rule visible (giant building, train in snow, pyramids under moon, monster in floodlit square).
- Shot types used constantly: aerial drone wide · street-level dolly forward · **worm's-eye low angle up at towers/monsters** · Dutch tilt · over-the-shoulder · **extreme close-up on a prop** (bracelet screen, phone, clock "12:00 AM", radio, bell) · **big face close-up** for shock (face fills frame, sweat drop).
- Every shot moves: slow push-in by default; tracking along streets; tilts up to reveal giants; a few whip/swish transitions (motion blur) between locations.
- Night/horror beats: red/pink flashing light, quick flash cuts (detector sees them as 0.07 s shots).
- Scale shots: tiny avatars at the foot of huge things (towers, monsters, giant hand, giant man behind glass).

## 5. Look DNA
- Render: soft global light, bloom on lights/screens, **shallow depth of field** on most character shots, **floating white dust/sparkle particles in almost every shot**, soft ambient occlusion, light fog/haze on wides.
- Palette per story world, very saturated: pastel city (blue sky, pink/teal buildings), neon night (magenta/cyan), golden desert dusk, snowy lilac, dark red emergency. Brightness median 128/255; dark stories ~85, bright ~165.
- Sets: big, full, detailed Roblox-style worlds — city streets with cars, trees, awnings; interiors (apartment, hotel lobby with chandeliers, classroom, bunker corridors, train carriages); landmarks (skyscraper with giant screen, pyramids, hangar).
- **In-world UI graphics** do the explaining: giant billboards/screens with bold glowing text ("THE HUNT", "$100,000,000", "SURVIVE 10 DAYS", "LOCATION REVEALED", "WARNING", "DAY 10 00:04"), phone screens, wall numbers ("66", "No. 1"). These are the story's text cards.
- Characters: classic blocky R6 Roblox avatars; 2D decal faces (simple black outlined eyes, eyebrows, small mouths; shock face = round eyes + open "O" mouth + sweat drop); mesh hair (curly, spiky), hats, gold chains; shirt textures with seams/pockets/logos. Hero wears one fixed outfit all video (Chase = blue jacket + orange-ring tee). Crowds of varied avatars. Monsters/creatures = bigger blocky builds (Anubis, light monster, mammoths, zombies).
- Hands/arms animate (waving, pointing, holding props); walk/run cycles; simple poses.
- **Hero across videos (user, 2026-11-13): the same-looking boy every time, only the outfit and name change.** Names: Chase, Logan, Kai, Jake, Mason, unnamed.
  **Our rule: one fixed hero base (face, hair style + colour, skin) in every video; outfit and name change per story.**
  Shared base: the same body and face style, short messy brown or auburn hair (8 of 9), white shoes. One default outfit repeats:
  blue jacket over a white tee with dark or khaki trousers (01, 06, 10). The others are dressed for their world:
  teal hoodie (train), grey hoodie (poor), white tunic (Egypt), green jacket + red scarf (apocalypse), yellow vest (night guard's son, 07/09).

## 6. Sound DNA
- Narrator: young male, clear, energetic but natural storyteller, ~162 wpm, AI-voice quality (consistent tone).
- Dialogue lines read by the same narrator (light voice change at most).
- Music: continuous cinematic/suspense bed, ~10 dB under voice; never stops.
- SFX on story hits (boom, click, crack, bell, alarm, crowd).

## 7. What this DNA overrides in STYLE.md (decided 2026-11-13: DNA wins)
| | References | STYLE.md now |
|---|---|---|
| Length | ~2:13 (108–149 s), ~356 words | ~45 s, ~200 words |
| Story | adventure arc: rule → tour → hero → discovery → twist/cliffhanger | rule → gags → hero → turn → 2–7 word deadpan line |
| Shot length | ~1.95 s | ~1.15 s |
| Voice speed | ~162 wpm | 230–250 wpm |
| Captions | 1 word, yellow, 71% height | white, few words, top fifth |
| Loudness | ~−18 LUFS | −14 LUFS |

## 9. Story engines — rotate them (user 2026-11-15: "all our videos follow the same story")
Check: 8 of the 9 references DO use the "Then I noticed something strange" → hidden truth beat (all except 09, a part 2). That beat is DNA.
What they VARY is the engine around it, the way the truth is found and the ending. Our first 5 videos repeated the same props every time:
giant-screen reveal 5/5 · secret room/tunnel/basement 4/5 · lever 2/5 · "previous owner / founder" twist 3/5 · cliffhanger ending 5/5.
Reference engines (pick a different one each video):
| Engine | Reference | How the truth comes out | Ending |
|---|---|---|---|
| Survival countdown (day 1… day 10) | 01 hunted | an old cabin + a person | win, then twist |
| Rescue / free the others | 02 train, 06 ice cream | a person tells the truth / freed kids | clean win |
| Climb the ladder (poor → top) | 03 richer-higher | a document, "he was pushed" | twist |
| Forbidden rule broken / curse | 04 moon | a mark on the hand, a painting | curse broken (win) |
| Outsider gets in | 05 bunker | the system's name search | twist |
| Town vs monster (2 parts) | 07 + 09 | the monster's weakness | part 2 = win |
| Fake world | 10 TV | a glass wall behind a set | twist |
Rules for every new script:
- Name the engine in the script file's first line comment; never the same engine twice in a row.
- The truth must come out a NEW way each time: a person tells, a diary/painting/photo, a mark on the body, an overheard call, a test result, a map, a mistake on TV. A giant screen at most once every 3 videos; a lever / big machine at most once every 5; no "founder / previous owner" twist twice in a row.
- At least 1 video in 3 ends with a clean win (02, 04, 09 style); cliffhangers right after a win, not instead of one.
- Some stories need no secret at all (survival, rescue, competition): the escalation IS the story.
- (2026-11-15, after references 11-31, see DNA_REFS_11_31.md) Aim for about half clean wins, a third COMEDY punchline endings (12, 26, 27, 28, 30, 31), and few cliffhangers.
  New engines to rotate in: money-for-X comedy ('you get paid for being ___'), underdog creature (keep off the dragon/mammoth 'tiny one is king' arc), magic quest, exploration/escape, family comedy, choice + viewer poll.
