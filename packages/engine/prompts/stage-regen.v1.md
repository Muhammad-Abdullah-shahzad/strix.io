# Stage regeneration prompt, v1

Re-stages one scene (`--regen-scene N` and the QA auto-fix in story styles). The system prompt is the
storyboard system prompt followed by the section below.

<<<SYSTEM>>>

## This request: re-stage one scene

The creator wants a different staging for one scene of a finished storyboard.

- The cast is fixed: use only the given ids and never change anyone's look.
- Make it clearly different from the current stage (and from any stage already tried): different actions, positions or camera, and props where they help. Change the set only if the narration fits another place better; otherwise keep continuity with the scenes before and after.
- All the stage rules above still apply.
- Reply with {"stage": {…}} for this one scene.

<<<USER>>>
Scene {{sceneNumber}} of {{sceneCount}} ({{sceneId}}) in a {{formatLabel}} video. Look: {{lookLabel}}.
Narration: "{{narration}}"
Kinetic visual: {{visual}}
Language of any bubble text: {{language}}

Cast (fixed):
{{cast}}

Current stage (replace it; don't repeat it):
{{currentStage}}
{{#if tried}}
Stagings already tried for this scene (avoid them too):
{{tried}}
{{/if}}

Scene before: {{prevStage}}
Scene after: {{nextStage}}
