# STICK FULL — handoff (2026-11-11)

CLAUDE.md (auto-loaded) has the current rules; RULES_LOG.md is history. Check ../DONE_ITEMS.md.

## What this folder is
The YouTube channel name is **Medrya**.
Channel artwork uses an emerald night skyline and a green hoodie. The upload files are `assets/medrya-banner.png` (2560 × 1440) and `assets/medrya-profile.png` (800 × 800). The first episode is at topic selection.

## The format
- Long "What If You…" story videos, 8–10 min, 16:9, faceless and narrated.
- A black stick-figure hero (round head, rim light, green hoodie — Medrya theme) in moody city/night sets. Big face close-ups. Bold 2-word thumbnail text ("NO PAIN.", "CAN'T DIE.").
- Model channel: **Iflord** (12.7K subs, 15 videos; best ones are 1.2M Immortal, 649K Never Missed, 290K Same Day Forever). Screenshots: `examples/ref_iflord_channel.webp`, `examples/ref_iflord_videos.webp`. Match the style, but never copy their names, titles or designs.
- One change to the viewer's own body or mind, pushed to an extreme, with real science behind it. The viewer is the hero (second person, "you").

## Prompts (use these, don't invent new ones)
`examples/What IF (Prompts).docx` (read with `textutil -convert txt -stdout`).
- **TOPIC prompt:** gives 35 titles. Every title is "What If …?", in Title Case, 6–8 words, with one change, a round number, no horror words and no caps or emojis.
- **SCRIPT prompt:** 900–1,050 words written as one paragraph, in second person and present tense. Very short sentences, 18–25 "..." pauses and 15–20 questions. Write numbers as words and use metric units. Dialogue sits inside the narration, with no speaker names. The arc starts with a cold open.

## Tool: aiTrends 2D Studio
- The source bundle is `examples/aitrends-2d-studio.plugin`. For Codex, the working kit is in `aitrends-2d-studio/`. Run it through `scripts/studio` as shown in `AGENTS.md`.
- The full pipeline is in `aitrends-2d-studio/docs/SKILL.md`. Use the local Python and Node commands for project setup, style samples, renders and sound. Claude's separate plugin installation remains configured in `~/.claude/settings.json`.
- Whisper uses the voiceover and optional script to make timestamps. The studio draws 2D and 3D scenes frame by frame, then mixes the voiceover with generated music and SFX. Long 4K renders can take hours.
- The renderer serves files on loopback during rendering. On first transcription, Whisper downloads the selected model if needed.

## Next steps (in order, ask before each big step)
1. Check the local studio with `scripts/studio python tools/doctor.py` when needed.
2. Run the TOPIC prompt and give the user the titles. The user picks one.
3. Run the SCRIPT prompt for that title. **The user must approve the script before anything is rendered.**
4. Voiceover: ask the user how they want it (their own VO or a TTS voice). Don't guess.
5. Use the studio's style comparison to show the looks and let the user pick one. Aim for the Medrya look: emerald night city, green hoodie.
6. Build the scenes, then show a 1080p preview. Fix what the user flags.
7. Once the user says "done": render the final at 4K, move it to `done/`, and add it to ../DONE_ITEMS.md.
8. Make the thumbnail text and title last.

## How to work with this user (important)
- Keep replies very short. Give the answer first, with no recaps, no technical details and no fix lists. Use full sentences only for questions and warnings.
- Save tokens: the user hits usage limits often. Use subagents only for big jobs, and do fix passes inline.
- **Log every new rule, correction, mistake and finding in RULES_LOG.md right away, then reply "Logged."**
- Previews are 1080p. Render 4K only when the user says done. Send the full render after each requested edit (no low-quality clips).
- Stay inside the EDITING folder and the files the user points to. Delete only with the user's OK, and move to the Trash, never `rm`. Temp files go in the scratchpad.
- Keep visuals in sync with the words: show a thing on screen when it is said.
- Never upload or post anything without the user's OK.

## Folder map
`raw/` sources (never modify) · `assets/` shared · `scripts/` build scripts · `examples/` refs + prompts + plugin · `testing/` drafts · `done/` finished videos
