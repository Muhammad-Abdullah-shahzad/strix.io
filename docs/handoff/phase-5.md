# Hand-off: Phase 5 (landing page, accounts and plans)

Status: built and tested on this Mac on 2026-12-13. Nothing is committed.

Strix now has:

- a public front page;
- accounts;
- an onboarding;
- a Home dashboard;
- Free and Premium plans whose limits the engine enforces;
- upgrade popups;
- a clearly marked test checkout.

The design is in `docs/decisions/phase-5.md`. YouTube upload is designed in §7 there and is built next. Your own account (shahzadabdullah814) signed up first, so it is the owner and holds the whole library: 42 videos.

---

## 1. What was built

| Area                      | What it does                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Landing page** (`/`)    | Navbar that shrinks into a pill on scroll; fire headline; a prompt box that carries your topic into sign-up; a turning fan of real Strix videos; how it works (an ember fuse that fills as you scroll); the 7 styles as real clips; "your own AI"; a live replay of a real scene edit; pricing from `plans.ts` (yearly first); FAQ; final call to action. Share image and favicon. |
| **Accounts**              | Better Auth with email and password (`/login`, `/signup`). Google sign-in appears only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. Signed-out visitors to app pages go to `/login?next=…`.                                                                                                                                                                         |
| **Your data per account** | The browser now talks only to the web app. The web app forwards engine calls with the user's id and an internal key (`/api/engine/*`). The engine refuses anything without the key, and every list, file, edit and channel is scoped to its owner.                                                                                                                                 |
| **Onboarding**            | Welcome → niche → weekly goal → style → voice → first video (your idea, or five ideas for the niche). Make then opens with all of it filled in. Later visits to Make also start from the style and voice you chose.                                                                                                                                                                |
| **Home**                  | Greeting, videos this week against your goal, the week streak, the video being made with live progress, fresh ideas for your niche, plan usage, and milestones.                                                                                                                                                                                                                    |
| **Plans**                 | Free: 3 videos in total, watermark, 2 styles, 1 channel. Premium: $29 a month or $290 a year, 60 videos a month, every style, unlimited channels, no watermark. Failed and cancelled videos don't count. The prices are placeholders in `packages/shared/src/plans.ts`.                                                                                                            |
| **Upgrade popups**        | One ember popup that opens when you pick a locked style, try a 4th free video, ask to remove the watermark, add a 2nd channel, or press Upgrade. The engine also refuses these with a 402, so the limits hold even without the web app.                                                                                                                                            |
| **Test checkout**         | "Test checkout. No payment is taken.", then "Confirm test upgrade", then "You're on Premium". No card fields. A real provider (Lemon Squeezy or Paddle) plugs into the same place in Phase 6.                                                                                                                                                                                      |
| **Account page**          | Plan, usage, renewal date, switch to yearly, cancel (with a save offer and an optional reason; Premium stays until the period ends), resume, and sign out.                                                                                                                                                                                                                         |
| **Events**                | Sign-up, login, onboarding steps, videos made, paywall views, checkout, subscription changes and idea clicks go into the `events` table. PostHog comes in Phase 6.                                                                                                                                                                                                                 |
| **Cleanup command**       | `pnpm strix accounts:purge-test` removes every `@strix.test` account and its data. Real accounts are never touched.                                                                                                                                                                                                                                                                |

---

## 2. How to try it

Your `pnpm dev` is already running. If not:

```bash
pnpm dev
```

### As a new visitor (use a private window)

1. Open http://localhost:3200. You should see the landing page.
2. Type a topic in the hero box and press Enter. Sign-up opens and says "Your first video is about …".
3. Sign up with any `@strix.test` address, for example `you@strix.test`, and a password of 8+ characters. Onboarding opens with your topic.
4. Go through the steps. On the style step, click a style marked **Premium**: the upgrade popup opens. Press **Not now**.
5. On the last step, click your idea. Make opens filled in, with "3 of 3 free videos left".
6. Make the video. To make test videos in seconds without using your Claude login, switch Settings → AI to **Offline demo** first. Offline demo can only finish its own example topic ("How a con man sold the Eiffel Tower twice"); other topics stop at the script step.
7. After 3 videos, **Make the video** opens "You've made your 3 free videos". Press **Upgrade**, then **Confirm test upgrade**. The dock changes to **Premium**.
8. Open **Account**: cancel Premium (save offer, then reason, then **Cancel at period end**), then **Resume Premium**.
9. **Sign out**. You land on `/`, and `/home` asks you to log in.
10. Set Settings → AI back to **Claude Code**, then clean up:

```bash
pnpm strix accounts:purge-test
```

### As yourself

Log in at http://localhost:3200/login as shahzadabdullah814@gmail.com. Your library, channels and settings are all there.

---

## 3. What I tested (2026-12-13)

- **`pnpm check`:** lint and typecheck clean; engine 114 tests, db 11 and audio service 38 all pass. New tests cover:
  - the internal key;
  - user scoping, where someone else's video, file, edit or channel gives a 404;
  - every 402 rule;
  - adoption, concurrent sign-ups and the purge.
- **The whole path in the browser at 1440x900,** on a throwaway `@strix.test` account:
  - landing → hero topic → sign-up → onboarding (with the locked-style popup);
  - first video from the idea;
  - 3 videos, then the 4th refused in the app (popup before sending) and by the engine (402);
  - test checkout → Premium;
  - cancel with a reason → resume → sign out → redirected to login.
- **The free watermark:** "Made with Strix" is in the frame of a free video.
- **Per-account data:** the test account's Library showed only its own 4 videos, not yours.
- **Builders' own checks:** they also tested the landing page at phone size (375x812), Home with live progress, every gate (Make, Library duplicate, Channels, watermark), monthly and yearly checkout, switch to yearly, wrong-password and existing-email errors, Range requests for video seeking through the forwarder, and the purge on a copy of the database.

**Fixed during review:**

- **Topic lost when signed in:** a signed-in visitor using the hero box went to Home and lost the topic. Now they land in Make with it.
- **Stale dock count:** the dock's free-video count didn't update when a video failed on its own page.
- **Make ignored onboarding:** Make used the computer-wide defaults instead of the style and voice chosen in onboarding.
- **Landing console error:** signed-out visitors' consoles showed an error from the login check.
- **Double error in the editor:** the Duplicate dialog showed an error under the upgrade popup.

---

## 4. Known limits

- **Not deployed:** the engine still runs on this computer's AI login, so it must not go online while the harness is a subscription CLI (decisions §1). Phase 6 brings the API-key provider.
- **Test checkout only:** no real payments until a provider account exists (Phase 6, created by you).
- **Not tested in the browser:**
  - Google sign-in (no Google credentials set);
  - the "Welcome back" screen after 7 days away (needs old dates);
  - the Premium limit at 60 videos;
  - reduced motion.
- **No emails yet:** win-back and receipts wait for an email service in Phase 6.
- **Landing speed** (production build, Lighthouse 12.8):

  |         | Speed                     | Accessibility | Best practices | SEO |
  | ------- | ------------------------- | ------------- | -------------- | --- |
  | Desktop | 99                        | 100           | 100            | 100 |
  | Mobile  | 74–85 (varies run to run) | 100           | 100            | 100 |

  Mobile misses the 90 bar. The hero headline (the largest item on screen) appears at about 3.8–4.5 s on a simulated slow phone, because the page's JavaScript start-up (about 1.6 s of CPU) delays its entrance animation. Dropping the headline's blur didn't help, so the blur stays.

  The fix is to load the sections below the hero (styles, editor replay, pricing, FAQ) only when they scroll near, so less JavaScript runs at start. It is the first item in §6.

- **Wording to confirm:** the FAQ says people own their videos and can monetize them. Please confirm that wording.

---

## 5. Settings and files

- `.env.example` lists every setting.
- **Secrets:** Strix's own secrets (`BETTER_AUTH_SECRET`, `STRIX_INTERNAL_KEY`) are generated into `.strix/` when unset, and are never printed. Keep `.strix/` out of git.
- **Database:** the migration is `packages/db/drizzle/0001_accounts.sql` and is already applied to `dev.db`.

---

## 6. Next

1. **Landing mobile speed to 90+:** load the below-the-fold sections lazily (§4).
2. **YouTube upload** (decisions §7): Connect YouTube, then "Post to YouTube" from the video page, with private, unlisted, public or scheduled. First you need a Google Cloud project with an OAuth client (decisions §7, "The owner's setup").
3. **Phase 6:** a real payment provider, API-key AI, hosting, emails, PostHog, TikTok and Instagram.
