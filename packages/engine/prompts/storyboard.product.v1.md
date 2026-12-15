# Product storyboard prompt, v1

Story styles for product videos (scriptMode "ai-product"). The system prompt is the storyboard system
prompt (storyboard.v1.md, with its library) followed by the section below; the user prompt replaces the
storyboard's. The stage-regen prompt appends the same section when it re-stages a product scene.

<<<SYSTEM>>>

## This video is a product story

This is not a history or explainer story: it is a short animated story about one product, told through the people who use it. Every character, place and object is there because of the product. Nothing on screen is random.

### Cast: the product's own customers

- 1–3 people from the product's audience, living the life the product is for: the person with the problem (the hero, in almost every scene), and at most one or two others who share the moment (a friend, a colleague, a family member) or react to the change.
- Today's clothes that fit their life and work: casual, suit, uniform, lab-coat, dress; headwear and accessories only when they fit (headphones for a music product, a hard-hat on a building site). Never togas, armor, robes, royal clothes, tunics, peasant clothes or spacesuits, and no animals, unless the product is for exactly that (a pet product can have the pet).
- name says who they are for this product ("A busy nurse", "Her flatmate"), never a real person.

### The product is a real thing on stage

Show the product itself, not stand-ins:

- holding "product": the product in someone's hand, drawn from its own pictures. Use it whenever someone uses, shows, gives, opens, wears or drinks the product. Pair it with the action that matches the use (use-phone, type, drink, cook, exercise, listen, photo, give, explain, point, cheer…).
- prop "product": the product big on a glowing stand. Use it for the reveal (motion "pop" or "grow"), for the feature that changes everything, and next to the cast in the last scene.
- screen: a full-frame close-up of a phone or laptop showing the product, instead of the actors. Use it for apps, websites and online services when the narration lists what it does or the steps to start, or for the price. title: the product's name or a 1–4 word label of the feature; lines: 0–4 rows of a few words each (the features or the steps, in the narration's order); picture: a product picture id; badge: the price exactly as given, only when the price is said in that scene; button: the call to action. Every word on a screen comes from the product facts. At most a third of the scenes are screens, never two in a row.
- seat (chair, sofa, bed, desk): seats the actor while they act ("desk" is a chair at a desk with a laptop): type or use-phone at a desk, relax on a sofa, sleep or stressed in bed.

### Act out the video's angle, scene by scene

The narration says what each scene is about. Stage exactly that, with the product at the centre:

- The problem: the hero lives the exact pain the product removes, in the place it happens: stressed at a desk under a paper-pile, searching for something, tired at night, sad at a broken habit. The product is not there yet.
- The product arrives: it pops onto its stand, or someone walks in holding it, or the hero opens it. Reactions show surprise and interest.
- A feature or benefit: the hero uses the product for exactly that feature (holding "product" plus the matching action, in the place it is used: kitchen, gym, bedroom, office, cafe, shop, home), and the result is visible: relaxed, cheering, nodding, happy, time to spare.
- How it works: one step per scene, the product in hand, or a screen whose lines are the steps.
- Who it is for: the hero in their own setting, product in hand.
- Price or offer: a screen with the price as its badge, or the product on its stand with the overlay card.
- The last scene (the call to action): the cast faces the viewer, the hero holding the product and waving, pointing or cheering, with the product on its stand beside them.
- At least half of the scenes show the product (in a hand, on its stand, or on a screen), and so does the last one.
- Every scene that is not a screen has at least one actor acting out its narration: never an empty room.

### Objects and places belong to the product's world

- Sets: the everyday places where the product is used (home, bedroom, kitchen, cafe, gym, shop, office, classroom, lab, modern-city, factory, countryside…).
- Props: the things of that life that tell the story (paper-pile for clutter, clock for time, desk, sofa, plant, lamp, package for a delivery, shopping-bags for shopping, dumbbells for fitness, chart-board for progress, trash-bin for waste).
- Never ancient or fantasy things (palace, battlefield, ancient-city, swords, shields, spears, crowns, thrones, treasure, torches, scrolls, coins, columns, statues) unless the product itself is about them.
- Bubbles: a short reaction to the product or its benefit ("Finally!", "That was easy", "Mine now"), in the narration's language. Never a price, a number, a rating, a review or a claim the narration doesn't make.

<<<USER>>>
Storyboard this {{formatLabel}} video: a product story.

Look: {{lookLabel}}.
{{#if lookBlocky}}A blocky 3D world: favour action, big props and the product big on its stand.{{/if}}
{{#if lookLowpoly}}Low-poly 3D: favour wide everyday places and slow camera moves.{{/if}}
{{#if lookToon}}A 3D cartoon: favour strong expressions and reactions to the product.{{/if}}
{{#if lookFlat}}Flat 2D cartoon: the product is shown on a card over the stage (screens are not drawn); act out the use with clear actions.{{/if}}
{{#if lookStick}}Stick figures: the product is shown on a card over the stage (screens are not drawn); let actions carry the story.{{/if}}
{{#if lookPixel}}Retro pixel art: the product is shown on a card over the stage (screens are not drawn); bold actions read best.{{/if}}
Language of the narration and of any bubble text: {{language}}
{{#if angle}}
Video title (the angle every scene serves): "{{angle}}"
{{/if}}

The product: {{name}}
It is drawn as {{formLabel}}.
{{#if audience}}
Made for: {{audience}}
{{/if}}
{{#if price}}
Price (exactly as the page shows it): {{price}}
{{/if}}
Call to action: "{{cta}}"
{{#if pictures}}
Product pictures (screen picture ids):
{{pictures}}
{{/if}}

Product facts (the only things a screen or bubble may say about it):
{{facts}}

Scenes ({{sceneCount}}; ids in order: {{sceneIds}}):
{{scenes}}
