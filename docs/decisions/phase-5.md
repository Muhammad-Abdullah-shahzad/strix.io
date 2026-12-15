# Decision doc: Phase 5 (landing page, accounts and plans)

Status: §1–6 built and tested (2026-12-13), see docs/handoff/phase-5.md. §7 (YouTube) is designed, not built.

The owner asked for a SaaS front for Strix:

- a landing page;
- "Log in" in the navbar, leading to a dashboard;
- an onboarding like other SaaS products;
- retention features;
- upgrade popups;
- a Free plan and a Premium plan, with usage limited by plan.

That is SPEC Phase 5 (landing) plus the local part of Phase 6 (§10 retention, §11 conversion). Hosting, a real payment provider and API-key AI stay in Phase 6.

## Owner decisions (2026-12-13)

- **Payments: test checkout now.** Plans, limits, upgrade popups and the checkout step all work. The checkout itself is a clearly marked test, with no card fields. A real provider (Lemon Squeezy or Paddle, SPEC §6) plugs in behind the same `PaymentProvider` interface later; the owner creates that account.
- **Plans: Free + Premium.** Free gives:
  - 3 videos in total;
  - the Strix watermark;
  - 2 styles (kinetic explainer, cartoon story);
  - 1 channel.

  Premium is $29 a month or $290 a year (two months free) and gives:
  - 60 videos a month;
  - every style;
  - unlimited channels;
  - no watermark.

  The prices are placeholders, kept in `packages/shared/src/plans.ts`.

- **Colour: the same ember as the app.** One brand, one palette, same fonts (phase-3.md §4).
- **Auto-upload: YouTube now, after the SaaS pages** (owner, 2026-12-13). TikTok and Instagram wait for Phase 6:
  - TikTok posts stay private until TikTok audits the app.
  - Instagram fetches videos from a public URL, so it needs hosted storage, and it needs Meta's review.
  - See §7.

## 1. Shape

```
browser ──► Next.js (apps/web, :3200)
              ├─ (marketing)  /           landing page, static
              ├─ /login /signup           Better Auth pages
              ├─ /api/auth/*              Better Auth
              ├─ /api/me, /api/billing/*, /api/events      account routes (session required)
              ├─ /api/engine/*  ──────►  engine (:8787), with the user's id and an internal key
              └─ (app)  /home /onboarding /new /library /videos/:id /channels /settings /account
```

- **The browser no longer calls the engine directly.** The web server checks the session and forwards each engine request with two headers:
  - `x-strix-user` (the user's id);
  - `x-strix-internal` (a shared internal key).

  The engine trusts the user header only with a valid key, and no longer needs CORS. The same shape works when Strix is hosted in Phase 6.
  - **SSE and video files are forwarded as streams.** Range requests must still work, so seeking stays fast.

- **Keys and secrets.**
  - The internal key and Better Auth's secret come from `.env` when set.
  - Otherwise they are generated once into `.strix/` (git-ignored), and never printed or logged.
  - These are Strix's own keys. Nobody's AI login is ever read (SPEC §4.3).
- **The engine is still bound to 127.0.0.1.** Every account on one computer runs on that computer's AI login. That is the owner and their test accounts: local development and demos (SPEC §2).

  > **Rule:** never deploy this publicly while the harness is a subscription CLI. Phase 6 adds the API-key provider, or ships the desktop app where each customer uses their own AI.

## 2. Accounts

- **Library:** Better Auth (MIT, about 2 MB), with the Drizzle adapter on the same SQLite database, and telemetry off.
  - Email and password now.
  - Google sign-in appears only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. The owner creates them; we never create accounts.
- **Users table:** Better Auth's user model maps onto SPEC's `users` table, with `plan`, `onboarding_step` and onboarding answers added. Its session, account and verification tables are added by migration.
- **Data per user:**
  - Videos belong to a user through `projects.user_id`; channels through `channel_profiles.user_id`.
  - The engine scopes every list, read and write to the user in the request.
- **The first account adopts the library.** The first account created on a computer takes over everything made before accounts existed (the `local-dev` user), and is marked `owner`.
  - The CLI (`pnpm gen`) keeps using `local-dev`.
  - **Test accounts:** builders sign up only with `@strix.test` addresses. `pnpm strix accounts:purge-test` deletes them and their data, and hands an adopted library back to `local-dev`. The owner's own first account then adopts it.
- **Guarding pages:**
  - Signed-out visitors to app pages go to `/login?next=…`.
  - Signed-in visitors to `/login` or `/signup` go to `/home`.
  - A user who hasn't finished onboarding goes to `/onboarding`.

## 3. Plans and limits

- **One source of truth:** `packages/shared/src/plans.ts` holds `PLANS`, the limits, `PaywallReason`, `UsageSummary`, `MeResponse` and the billing and event shapes.
- **The engine enforces the limits** when a job is queued; the web app's checks are only for a good experience. A blocked action answers `402` with `{ error, paywall: { reason, plan, style? } }`.

| Rule                                            | Free                             | Premium              |
| ----------------------------------------------- | -------------------------------- | -------------------- |
| New videos and duplicates                       | 3 in total                       | 60 per billing month |
| Edits (scene edit, re-stage, voice swap, retry) | free                             | free                 |
| Failed or cancelled videos                      | don't count                      | don't count          |
| Styles                                          | kinetic explainer, cartoon story | all                  |
| Channels                                        | 1                                | no limit             |
| Watermark                                       | always on                        | off                  |

- **Upgrade popup** (SPEC §11): one ember modal, opened by any 402 or by the app before the action. It names the reason in plain words, shows what Premium adds, and has a monthly/yearly switch (yearly shown first) and "Upgrade". It opens when:
  - picking a locked style;
  - making the 4th video;
  - asking for a video without the watermark;
  - adding a 2nd channel;
  - choosing "Upgrade" anywhere.
- **Test checkout:** an in-app sheet that says plainly "Test checkout: no payment is taken", then "Confirm test upgrade". Confirming creates a `subscriptions` row (provider `test`) and moves the user to Premium.
  - **Account page:** cancel, with a save offer first (switch to yearly, or pause a month), and resume.
  - Cancelling keeps Premium until the period ends.

## 4. Retention (SPEC §10, the parts that work without email or YouTube)

- **Fast first win.** Onboarding runs welcome → niche → weekly goal → style → voice. It then opens Make with five topic ideas for the niche, and the first video is under way within minutes. A topic typed in the landing hero carries through sign-up into that first video.
- **Home dashboard:**
  - the weekly goal ("2 of 3 this week") and a streak in weeks;
  - "Continue" for the video in progress or the last one;
  - fresh ideas for the niche;
  - plan usage with a quiet upgrade line when near the limit;
  - the next milestone (first video, 5 videos, 4-week streak).
- **Win-back in the app:** after 7 days without a video, Home opens with "Welcome back" and three fresh ideas. Emails wait for an email service in Phase 6.
- **Ideas:** a curated idea bank per niche, `apps/web/src/content/ideas.v1.json`, so ideas are instant and need no AI call. "More ideas" may ask the AI later.
- **Events:** SPEC's events are written to the `events` table (`EVENT_NAMES`). PostHog comes in Phase 6.

## 5. Landing page

Studied the owner's references:

- Lovable: a prompt box as the hero.
- Gamma: a fanned row of outputs under the headline.
- Creatorize and Hoplite: the real product as the centrepiece, very little text.
- Giga: an atmospheric hero.

Nothing is copied: not their text, code or branding.

- **Look:** the app's dark + ember and its fonts. Less text: one line where others use a paragraph. React Bits for the animated pieces (owner's request); everything animated, nothing loops just for decoration.
- **Sections, in order:**
  - **Navbar:** owl, Styles, How it works, Pricing, "Log in", and fire "Start free". It condenses on scroll.
  - **Hero:** a big fire-lit headline, and a prompt box ("What should your video be about?") whose button leads to sign-up with the topic. Under it, real Strix videos in a fanned, slowly turning row of phones.
  - **How it works:** topic → script and voice → video, shown as the app's own ember fuse filling as you scroll.
  - **Styles:** the seven built styles as real clips; hover plays.
  - **Your own AI:** Claude Code, Codex, Gemini. No extra AI bill per video.
  - **The editor:** a still of the real editor; edit one scene, swap a voice.
  - **Pricing:** Free and Premium with the yearly switch.
  - **FAQ:** owning the videos, monetization safety, languages, cancelling.
  - **Final call to action.**
- **Real outputs only.** Clips and stills come from `assets/style-previews` (copied into `public/`, so the landing page needs no engine). No testimonials or results until there are real ones (SPEC §12: real numbers only).
- **Static and fast:** metadata and OG image; Lighthouse 90+ is the Phase 5 bar.

### Landing v2 (2026-12-13)

The owner asked to use resumazed.app as a reference for structure and design. Only its patterns are taken; its text, code, images and branding are not. Its light sky look becomes Strix's dark + ember.

**What Resumazed does well:**

- the real product is the hero's centrepiece, framed as an app window rising out of the hero;
- a few short callouts point at it;
- four feature cards with a small live visual each;
- a big two-tone statement, then a proof card with real numbers;
- a step-by-step carousel of large cards, each with real UI;
- pricing as three cards with the best value in the middle;
- a "coming soon" band;
- a FAQ over a huge faded word;
- a closing call to action with two buttons;
- a column footer ending in a giant wordmark.

**Strix sections, in order:**

1. **Navbar:** a floating pill from the start. Links: Features, Styles, Pricing, FAQ. Then "Log in" and fire "Start free".
2. **Hero:**
   - the headline and prompt box stay, and the button gets an arrow chip;
   - two short hand-drawn callouts whose curved arrows draw themselves, plus the app's real "Making your video" status chip;
   - below them, the **product frame**: the real video page (player, scene timeline, dock), built from the existing editor replay. It replaces the fan of phones, which was also the heaviest part of the page.
3. **Four things Strix does:** script with sources, a voice that reads it (words light up), every scene drawn (a style clip), and "fix one scene". Each is a tall ember card with a small live visual.
4. **Statement and proof:**
   - a large sentence whose words light up as you scroll: Strix runs on the AI you already use, so there's no bill per video;
   - then a wide card with Claude Code, Codex and Gemini as big text tiles, and real numbers: 54 voices, 8 languages, 7 styles.
   - This replaces "Your own AI".
5. **From one sentence to a finished video:** a carousel of four big cards with previous/next buttons and "Start free":
   1. type a topic;
   2. pick a look and a voice;
   3. watch it being made;
   4. edit, then post. The post step carries a "YouTube posting soon" chip.

   Each card has a dark ember panel (step chip, title, one line) and a real app view built from real assets. This replaces the ember fuse.

6. **Styles:** the 7 real clips, unchanged.
7. **Pricing:** three cards: Free, Premium yearly (middle, "Most popular", "2 months free") and Premium monthly. The heading sits on the left with one line on the right. Every number comes from `PLANS`.
8. **Coming soon:** posting straight to YouTube, with TikTok and Instagram later. Shown as the publish panel with "Post to YouTube" and a scheduled chip.
9. **FAQ:** one centred column over a huge faded "FAQ".
10. **Final call to action:** "Start free" and "See plans".
11. **Footer:** columns (Product, Account), then a giant "Strix" wordmark rising out of ember light. Only links that exist; no legal pages yet.

**Rules:**

- Less text.
- Everything animated, but no floating sparks.
- No emojis or decorative icons.
- Real outputs and real numbers only.
- Reduced motion is respected.
- No new dependencies.

**Speed:** Lighthouse on the production build must reach mobile 90+ and desktop 95+, with accessibility, best practices and SEO at 100.

- All text stays server-rendered.
- Heavy parts (the product frame's video, the styles clips, the carousel views) load when they come near the screen, from still images.

### Look v3: clean, warm and light, with orange #ED7207 (owner, 2026-12-13)

The owner asked for a clean UI like resumazed.app and 8x.careers, with orange #ED7207 instead of the dark fire look. This replaces the dark + ember palette (phase-3.md §4) for the whole app and the landing page. The references give patterns only. Their text, images, people, logos and wordmarks are never used.

**Tokens** (in `apps/web/src/app/globals.css`, owned by the lead):

- **Surfaces:** cream paper `#FFF8F1` background, white cards, sand `#F6EADC` for quiet fills.
- **Ink:** near-black `#1B120C` for text and for the strong neutral pill (`.ink`).
- **Orange `#ED7207`:**
  - used for the main action (`.fire`, with ink text, 6:1), progress (`.fire-bar`), live and selected state (`.ember-halo`) and focus;
  - never used for small text on cream;
  - text that must read as orange uses `--orange-ink #A84B00` (4.7:1).
- **Old names kept:** coal, ember, flame, glow and on-fire now point to orange shades, so every screen moved at once.
- **Shadows:** soft paper shadows (`--shadow-card`, `--shadow-lift`, `.paper`) instead of glows.
- **Sunrise:** `.sunrise` is the warm orange light behind key moments.
- **Poster type:** `.poster` (Anton, uppercase) is for big landing words only. Bricolage Grotesque stays for titles and Figtree for body text.

**What we take from the references:**

- **From 8x.careers:**
  - huge poster capitals with one word set in orange;
  - an orange sunrise gradient behind the hero and the final call;
  - cream cards with soft shadows;
  - an ink pill button with a small orange dot;
  - one dark panel for the FAQ;
  - a footer card on cream above a giant wordmark.
- **From Resumazed:**
  - a floating pill navbar;
  - the product shown in the hero;
  - four tall feature cards;
  - a carousel of steps;
  - three pricing cards.

The Landing v2 section structure above still holds.

**In the app:**

- cream screens, white paper panels and warm hairlines;
- the dock becomes a white floating pill with an orange active mark;
- the video stage stays dark, so videos read well;
- no neon glows.

All other owner rules stay: no toasts, no decorative icons or emojis, everything animated, reduced motion respected, uncommon layouts, and WCAG AA contrast.

> App screens moved to the white sidebar layout in §10 (2026-12-13); the strong gradient now belongs to the landing and sign-in pages.

## 6. Work split (parallel)

| Builder                           | Owns                                                                                                                                                                                                                                                                                                                               |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Landing**                       | `app/(marketing)/**`, `components/marketing/**`, `public/marketing/**`, new React Bits copies                                                                                                                                                                                                                                      |
| **Accounts and plans**            | Better Auth setup, the DB schema and migration, `/login` and `/signup`, `/api/auth`, `/api/me`, `/api/billing`, `/api/events`, the `/api/engine` forwarder, the guard, and the engine's user scoping and limits (`packages/engine/src/server/**`, `packages/db/**`), plus `lib/api.ts` and `lib/events.ts` moving to the forwarder |
| **Home, onboarding and upgrades** | `/home`, `/onboarding`, `/account`, the upgrade popup and test checkout, locked styles and limit lines in Make, Library and Channels, the dock (Home and the plan), and `apps/web/src/content/ideas.v1.json`                                                                                                                       |

The lead owns `packages/shared/src/plans.ts` (the contract), the docs, the merge and the end-to-end test.

## 7. YouTube publishing (added 2026-12-13)

Pulled forward from Phase 6 (SPEC §6: YouTube Data API v3). It is built after §1–6 land, because it needs their accounts, user scoping and schema.

**Google's rules, checked 2026-12-13** (developers.google.com):

- **Uploads** use their own quota: 100 a day and 100 a minute per Google project, 1 unit each.
- **Unverified projects:** the videos resource page says their uploads are _not_ restricted to private. Older blog posts say otherwise, so we trust the docs.
- **Scheduling:** `status.publishAt` works only with `privacyStatus: private` on a video that was never public. YouTube itself publishes it at that time, so Strix needs no scheduler.
- **Insert fields:** the request can set `status.containsSyntheticMedia` (the "altered or synthetic content" disclosure, SPEC §8.6) and `status.selfDeclaredMadeForKids`.
- **Testing mode:** a project with an External consent screen in "Testing" status gets refresh tokens that **expire after 7 days**, so the owner reconnects weekly until the app is published and verified (Phase 6).
- **Resumable uploads:** POST `…/upload/youtube/v3/videos?uploadType=resumable` returns a session URI. PUT the bytes to it. If the upload breaks, ask with `Content-Range: bytes */N` and continue from the `Range` that comes back. A 404 means the session expired: start again.
- **Custom thumbnails:** `thumbnails.set` accepts the `youtube.upload` scope. For Shorts, call it only after processing succeeds.

**Shape:**

- **All YouTube code lives in the engine** (`packages/engine/src/publish/`). The engine already has the video files, the database, a long-running process and SSE, and the same split works when it moves to a server in Phase 6.
- The browser reaches it through the `/api/engine/*` forwarder, like everything else. The forwarder must pass a redirect through unchanged (`redirect: "manual"`).
- **Connect:**
  - `GET /api/engine/api/youtube/connect` sends the user to Google with `access_type=offline`, `prompt=consent`, PKCE and a one-time `state`. The state is tied to the user and lasts 10 minutes.
  - Scopes: `youtube.upload` and `youtube.readonly` (to read the channel's name and picture, and processing status).
  - Google returns to `…/api/engine/api/youtube/callback`.
  - One connection is one YouTube channel. The user picks a brand channel in Google's own chooser.
- **Tokens:**
  - The refresh token is encrypted with AES-256-GCM. The key comes from `STRIX_TOKEN_KEY` or `.strix/token.key`, made by `readOrCreateSecret`.
  - Access tokens stay in memory only.
  - Tokens are never logged, returned to the browser or written to `runs/`. (These are the user's own YouTube grants, not an AI login, so SPEC §4.3 doesn't apply.)
  - Disconnecting revokes the grant at Google, then deletes the row.
- **Uploads run in their own one-at-a-time publish queue**, apart from the render queue, so posting never waits behind a render.
  - Each publish is a row with status `queued → uploading → processing → scheduled | published`, or `failed | cancelled`.
  - The row holds the encrypted session URI and `bytes_sent`, so an engine restart resumes the upload instead of starting over.
  - Progress goes out over SSE.
  - The thumbnail is set after the upload. A thumbnail refusal is shown, but doesn't fail the publish.
- **Fake mode:** `STRIX_YOUTUBE=fake` swaps Google for a local fake behind the same `YouTubeProvider` interface. It connects a pretend channel and "uploads" with real progress. Builders and automated tests use it; real Google is used only on the owner's own test channel.

**Contract:** `packages/shared/src/youtube.ts` lists the routes and shapes. The plan rules (`youtubeChannels`, `schedule`) and the paywall reasons (`schedule`, `youtube-channel`) are in `plans.ts`.

**Data** (migration):

- `youtube_connections`: id, user_id, channel_id, title, thumbnail_url, refresh_token_enc, scopes, status (active / expired / revoked), connected_at, last_used_at. Unique on (user_id, channel_id).
- `publishes`: id, video_id, user_id, connection_id, status, privacy, publish_at, request_json (title, description, tags, category, made for kids, synthetic), session_uri_enc, bytes_sent, bytes_total, youtube_video_id, error, created_at, finished_at.
- `videos.approved_at`, `published_at` and `youtube_video_id` already exist (SPEC §7) and are filled in as the publish goes.
- `channel_profiles.youtube_channel_id` sets the default channel for a Strix channel's videos.

**The Publish panel** (video page; it replaces copy-and-paste as the main path, and copy stays as a fallback):

- **Not connected:** "Connect YouTube". Afterwards Google returns the user to the same video with the panel open.
- **Connected:** the channel (name and picture), then the fields, already filled in:
  - the picked title; the description with sources and hashtags; tags; category;
  - visibility: Private, Unlisted, Public or Schedule;
  - "Made for kids": the user must choose, with no default;
  - "Contains realistic altered or synthetic content": a checkbox with one line on when it applies.
- **"Post to YouTube" is the approval** (SPEC §8.4). Nothing uploads without that click. Routines will make drafts, never posts.
- **While it runs:** upload progress, then "Processing on YouTube", then "Live" or "Scheduled for …", with links to the video and to YouTube Studio. Strix never deletes from YouTube; that is done in Studio.
- **Errors in plain words**, with the next step:
  - the connection expired → "Reconnect YouTube";
  - Strix's daily upload limit is used up → try tomorrow;
  - the channel's own daily limit is reached;
  - the thumbnail was refused;
  - the network dropped → it resumes by itself.

**Plans:**

- **Free:** can connect one channel and post now. A watermarked video on YouTube still advertises Strix.
- **Premium:** adds scheduling and any number of connected channels, through a new paywall reason, `schedule`.
- SPEC §11 already lists "no scheduling" for Free.

**Events:** `youtube_connected`, `video_published` and `video_scheduled`, added to `EVENT_NAMES`.

**The owner's setup** (we never create accounts):

1. Make a Google Cloud project and enable the YouTube Data API v3.
2. Set up the OAuth consent screen: External, Testing, with the owner as a test user, and the two scopes above.
3. Create a "Web application" client with the redirect URI `http://localhost:3200/api/engine/api/youtube/callback`.
4. Put `YOUTUBE_CLIENT_ID` and `YOUTUBE_CLIENT_SECRET` in `.env`. The same client as Google sign-in can be reused by adding the redirect URI.
5. Test on a separate brand channel and post as Private first. Google shows "Google hasn't verified this app" to test users; that is expected until verification in Phase 6.

## 8. Product videos (added 2026-12-13)

Owner: "add product link and it crawls the website and makes a product video for it using styles in our software". Contract: `packages/shared/src/product.ts`; input: `scriptMode: "ai-product"` + `productUrl` (`input.ts`).

- **Flow.** Make gets a third source next to "Topic" and "My script": "Product link". Pasting a link calls `POST /api/product/preview`; the form shows what Strix found (name, price, features, pictures) before the user picks a style and makes it. The run's `product` step (replaces `research` for this mode) reuses the preview through a one-hour cache and writes `product.json`.
- **Reading the site.** The product page plus at most 3 more same-site pages that look like features or pricing. Polite and safe:
  - **Fetching:** robots.txt honoured, user agent `StrixBot/0.1`, 20 s timeout, 3 MB per page, at most 5 redirects, http(s) on ports 80/443 only.
  - **Private addresses refused** (SSRF): every hop's DNS answer is checked against loopback, private, link-local, CGNAT and metadata ranges.
  - **Pictures:** og:image, JSON-LD `Product.image`, then large content images. jpeg, png and webp only; at least 400 px; 6 MB each; at most 8. Copied into the run.
  - **Parsing:** with `node-html-parser` (small, no dependencies). There's no headless browser: pages that only render with JavaScript fall back to their meta tags and JSON-LD, and if that's not enough the reader says "no-product".
- **Writing.** A new prompt, `prompts/product.v1.md`, turns page text into a ProductBrief. The script and scenes prompts get the brief instead of research.
  - Every claim must come from the brief.
  - No invented prices, reviews, ratings, discounts, medical or financial claims.
  - The price is quoted only exactly as the page shows it.
- **Pictures in the video.**
  - **kinetic-explainer:** product shots go through `ImageFrame` (its `src` is finally used, but only with the run's own product pictures by id `p1…p8`, never arbitrary URLs).
  - **Story styles:** a product card (picture, name, price if any) shows over the stage on the scenes that name the product, and on the closing scene.
  - The brand colour feeds `brandKit.accent` when the user hasn't set one.
- **Honesty and rights.** The form says "Use a product you own or have the right to promote." Videos carry the user's CTA or the page's own.
- **Plans:** a product video is a normal video (same limits and styles).

### 8.1 Product stories and script-grounded storyboards (added 2026-12-14)

Owner: videos came out "random persons doing whatever". The characters, objects and places must come from the script, and a product video must act out the product, in every style the user picks. Runs showed two causes. First, a calendar day's planned title never reached the product prompts, so every product day was the same generic advert. Second, the storyboard knew nothing about the product, so it staged stock reactions with lightbulbs, scrolls, coins and an invented owl mascot.

- **Planned title.** A product video's `input.topic` (the calendar passes the day's topic) is its angle. `script.product`, `scenes.product` and `meta.product` serve that angle (title 1 keeps the planned title), and it is part of their cache keys. The calendar prompt asks for one feature or benefit per product day.
- **World first, every story style.** The storyboard model writes `world` (hero, setting, objects from the script) and a `shows` line per scene before staging it, and stages exactly that. There are no mascots, pets or symbols standing in for ideas. Real models must write the plan; the offline fixtures predate it. The plan is kept in storyboard.json.
- **Product stories** (`src/product/story.ts`, `prompts/storyboard.product.v1.md`):
  - The cast are the product's customers in today's clothes.
  - The product itself is on stage: `holding: "product"`, prop `"product"` (on a glowing stand), or `stage.screen` (a phone or laptop close-up). It is in at least 40% of the scenes and always in the last one.
  - Things from other eras and fantasy are refused unless the brief names them.
  - Patched and rule-based stages get the product added by rules.
- **Product form.** The brief has `form`: app (a phone app), software (a desktop program or web app used on a computer), box or bottle. The model names it, and old briefs get it guessed from their words. Software is a laptop in the hand (never waved or danced with), a monitor on its stand and a laptop on screen; a live run showed Audacity "on her phone" before this split.
- **Per style.**
  - 3D looks draw the real object with the product's own picture: a phone or monitor for an app, a box with the picture on its front, a bottle with the picture as its label. Screens are a device close-up whose canvas fills in line by line.
  - The product card shows only where the narration names the product but the stage doesn't show it, and on the last scene. When the product's stand is on stage, the shot planner opens wide and gives it the insert.
  - 2D looks (flat, stick, pixel) show the product card on every scene with the product. An app stays in the hand as a phone.
  - Other videos never get the product vocabulary: it is left out of their library and dropped by normalisation.
- **Seats** (`StageActor.seat`) are now passed to the 3D characters (typing at a desk, relaxing on a sofa).
- **2D held items.** The 2D packs draw only the classic held items. An everyday item is drawn as its stand-in (a laptop as a book), or as an empty hand when it has none. Before this, a microphone, cup, camera or bottle was drawn as a gold coin, which is where many "random" coins came from.

## 9. Content calendar and auto-posting (added 2026-12-13)

Owner: "give me a 30 days calendar, and I can schedule videos for uploading and it automatically uploads to YouTube for me". Contract: `packages/shared/src/calendar.ts`.

- **Calendar page** (`/calendar`, in the sidebar).
  - A month grid on desktop and an agenda list on phones. Each day shows its topic, style, time and status.
  - Days can be dragged to another day, and each can be edited, skipped, made now, or turned into a product day.
  - "Plan 30 days" asks the AI (`prompts/calendar.v1.md`) for distinct topics. It uses the theme or the channel preset's niche, avoids the user's past topics and banned topics, and can mix in product days from one product link.
- **Settings card:** time zone (from the browser), post time, channel preset, style, format, YouTube channel, made-for-kids (asked once), make-ahead days, plus the two switches:
  - **Make videos automatically:** makes each day's video ahead of time.
  - **Post to YouTube automatically.**
- **Planner (engine):** a 5-minute timer plus a kick on start and after every change. It runs as the steps in the contract.
  - Videos are made `makeAheadDays` (default 2) before their time and uploaded with `publishAt`. YouTube publishes them, so only the making and uploading need this computer on.
  - Uses one in-engine `createVideoForUser()` service, factored out of `POST /api/videos` with the same plan checks and lock, so the calendar and the form can't drift apart.
- **Plans.** Free can plan, edit and "Make now" (it counts against the 3 videos). Automatic making and posting is Premium (paywall reason `schedule`). The 60-a-month allowance covers a 30-day plan.
- **Limits that matter:**
  - **Google's testing-mode grants expire after 7 days.** The planner marks days `youtube-reconnect` and pauses, and the calendar shows "Reconnect YouTube". For unattended months the owner should move the Google app to "In production" (an unverified app is fine for personal use; it shows Google's warning screen once). Verification is still Phase 6.
  - **YouTube's default quota** is about 6 uploads a day, which is plenty for one a day. A `quotaExceeded` answer retries the next day.
  - **The engine must run** for videos to be made and uploaded. The calendar says so plainly and shows "paused: engine-only" from the web when the engine is off.
- **Never surprise-public.** Auto-posted videos are uploaded as private with `publishAt` and go public only at their time (the YouTube schedule). Turning autoPost on shows exactly that, and the post time, before it saves.

## 10. App layout v4: white sidebar (added 2026-12-13)

Owner: "the dock should be removed; a sidebar like Lovable's with a white background; the right side white with the orange glow; correct structuring of UI elements" (they picked "white with orange glow").

- **Sidebar** (desktop, 264 px, white, a hairline right border):
  - Strix logo;
  - a big "New video" button;
  - Home, Library, Calendar and Channels;
  - a "Recent" list (the last 6 videos, title plus a status dot, like Lovable's project list);
  - at the foot: the plan card ("Free, 2 left", Upgrade / Premium), the engine status line, Settings, and the account row (initial, name, opens /account).
  - It can collapse to a 72 px icon rail; the choice is remembered.
- **Phones:** a slim top bar (logo, page title, menu button). The sidebar slides in as a drawer. No bottom dock.
- **Main area:** a white panel inset 8–12 px from the window, rounded 20 px, with a hairline border and its own scroll. The orange glow (an #ED7207-based radial gradient) sits behind the top of every page and fades to white by about 360 px. While a video is being made the glow warms; that replaces EmberField.
- **The strong page gradient** (`body::before`) stays for the landing page and the sign-in pages only. App pages sit on a near-white `#FBF8F5` behind the sidebar and panel.
- **Structure:** one page frame for every screen (`PageHeader` title, one-line description and actions row, then content in a 1080 px max column). It's used by Home, Library, Calendar, Channels, Settings and Account. Make and the video editor get a full-width frame inside the panel.
