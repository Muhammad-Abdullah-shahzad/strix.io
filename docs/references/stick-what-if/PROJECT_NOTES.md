# STICK FULL: Medrya long "What If You…" stick-figure stories

YouTube channel Medrya (green theme: emerald night skyline, green hoodie; assets/medrya-banner.png + medrya-profile.png). Long 16:9 narrated "What If You…" stories, 8–10 min, like Iflord (never copy their names/titles). Viewer = hero ("you"), one body/mind ability pushed to an extreme, real science. Prompts: examples/What IF (Prompts).docx (use them, don't invent new ones).
Built with the aiTrends 2D studio (scripts/studio, AGENTS.md; project aitrends-2d-studio/projects/<name>). Done: Heart 10x (4K in done/, thumbnails in testing/). Topics: testing/TOPICS_v1.md. Read HANDOFF.md for setup details. History: RULES_LOG.md.

## Rules
- Script ~950 words, ellipses + questions; user records the VO. Trim VO pauses to 0.3 s max (trim_gaps.py pattern).
- Style: dusk default; night scenes per shot in midnight style.
- Camera never still: every shot moves with a reason, steady speed, toward what the VO talks about; runners tracked. Smooth transitions (crossfade inside a scene, fade/zoom/whip between).

## Pre-render checklist (contact sheet of every shot, render.mjs --sheet, before any render)
- Same scale for characters side by side; props to real scale (bus, ambulance, beds, doors much bigger than a person).
- Run cycle = 6-pose reference (contact, down, passing, up, air, contact), lean, arms opposite legs, bob; feet on ground/steps.
- The line's action is visible (climbing on stairs, fingers on the wrist, sitting ON a seat, lying on the ground face up). CPR = rescuer kneels on both knees beside the body, arms straight; never a foot on/over a lying person.
- Direction follows the story (face who you talk to / where you go); keep screen direction across shots.
- Ground, buildings, crowds never end in frame; buildings have windows. Crowds varied.
- No rings/circles on faces, no stray lines; inserts read at phone size; face close-ups show shoulders/hand/prop + a small action.
- Graphics with depth (shading, gloss, shadow), never flat.
- Sound: full sound under every scene (footsteps, crowd, vehicles, ambience), real recordings (library, else CC0 download logged in SOURCES.txt); cues computed from animation timing, leading silence trimmed, each cue fades before its shot ends.

## Delivery
- Review renders 540p. After approval render 4K (~95 min; run with caffeinate, keep the app open) → done/.
- A/B thumbnails: clearly different compositions and styles; check at phone size and timestamp clearance.
- Reset canvas shadowOffsetY = 0 after each drop shadow.
