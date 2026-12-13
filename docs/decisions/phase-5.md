# Decision doc: Phase 5 (landing page, accounts and plans)

Status: building (2026-12-13).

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

| Rule | Free | Premium |
|---|---|---|
| New videos and duplicates | 3 in total | 60 per billing month |
| Edits (scene edit, re-stage, voice swap, retry) | free | free |
| Failed or cancelled videos | don't count | don't count |
| Styles | kinetic explainer, cartoon story | all |
| Channels | 1 | no limit |
| Watermark | always on | off |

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

## 6. Work split (parallel)

| Builder | Owns |
|---|---|
| **Landing** | `app/(marketing)/**`, `components/marketing/**`, `public/marketing/**`, new React Bits copies |
| **Accounts and plans** | Better Auth setup, the DB schema and migration, `/login` and `/signup`, `/api/auth`, `/api/me`, `/api/billing`, `/api/events`, the `/api/engine` forwarder, the guard, and the engine's user scoping and limits (`packages/engine/src/server/**`, `packages/db/**`), plus `lib/api.ts` and `lib/events.ts` moving to the forwarder |
| **Home, onboarding and upgrades** | `/home`, `/onboarding`, `/account`, the upgrade popup and test checkout, locked styles and limit lines in Make, Library and Channels, the dock (Home and the plan), and `apps/web/src/content/ideas.v1.json` |

The lead owns `packages/shared/src/plans.ts` (the contract), the docs, the merge and the end-to-end test.
