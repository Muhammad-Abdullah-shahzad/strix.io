/**
 * Posting to YouTube (live since the owner's request on 2026-12-13): connect a channel once with Google's
 * own sign-in, then a finished video posts in one click with the title, description and tags Strix wrote.
 * The visual is the publish panel filled with the cats short's real metadata, replaying the one click in
 * CSS: the press, the upload bar, then "Live on YouTube". TikTok is shown only as coming soon.
 * Server-rendered, no JavaScript. Brand logos are used as files, unaltered (public/marketing/brands).
 */
import Image from "next/image";
import { PLANS } from "@strix/shared";
import { CATS_THUMBNAIL, CATS_TITLES } from "./content";

const DESCRIPTION =
  "In this town, cats never landed on their backs. Everyone called it a magic reflex, until one night a cat fell upside down and the camera was rolling.";
const TAGS = ["cat righting reflex", "cat physics explained", "cat facts"];

export function YouTube() {
  const STEPS = [
    {
      title: "Connect your channel once",
      line: "With your Google account. Strix uses Google's own sign-in and never sees your password.",
      extra: <ConnectButton />,
    },
    { title: "Then post in one click", line: "The title, description and tags Strix wrote are already filled in." },
    {
      title: `${PLANS.free.label} posts to one channel`,
      line: `${PLANS.premium.label} adds scheduled posts and any number of channels.`,
    },
  ];

  return (
    <section id="youtube" aria-labelledby="yt-title" className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-24">
      <div data-reveal="scale" className="paper grid overflow-hidden rounded-[20px] lg:grid-cols-[1fr_minmax(0,560px)]">
        <div className="p-7 sm:p-12 lg:p-14">
          <Image src="/marketing/brands/youtube.svg" alt="YouTube" width={84} height={60} className="h-[60px] w-[84px]" />
          <h2 id="yt-title" className="poster mt-8 max-w-[13ch] text-[clamp(44px,5.4vw,80px)]">
            Post to YouTube in <span className="text-orange-ink">one click.</span>
          </h2>
          <ol className="mt-9 grid gap-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[32px_1fr] gap-x-4">
                <span aria-hidden className="poster pt-0.5 text-[26px] text-orange-ink">
                  {i + 1}
                </span>
                <div>
                  <p className="display text-[19px] leading-snug">{s.title}</p>
                  <p className="mt-1 max-w-[46ch] text-[15.5px] leading-relaxed text-muted-foreground">{s.line}</p>
                  {s.extra}
                </div>
              </li>
            ))}
          </ol>
        </div>

        <figure className="flex items-center border-t border-border bg-raised/60 p-5 sm:p-8 lg:border-t-0 lg:border-l">
          <PublishPanel />
          <figcaption className="sr-only">
            The publish panel: a title Strix wrote, its description and tags filled in, and one click on Post to YouTube uploads the video
            until it is live on YouTube.
          </figcaption>
        </figure>
      </div>

      <p className="mt-6 flex items-center gap-3 text-[15.5px] text-muted-foreground">
        <Image src="/marketing/brands/tiktok.svg" alt="" width={28} height={28} className="size-7" />
        <span>
          <span className="text-foreground">TikTok</span>, coming soon.
        </span>
      </p>
    </section>
  );
}

/** What the Connect step shows in the app: a white button with Google's G. Not a link here. */
function ConnectButton() {
  return (
    <span aria-hidden className="mt-3 inline-flex h-11 items-center gap-3 rounded-full border border-[rgb(30_63_216/16%)] bg-[#ffffff] pr-5 pl-3 text-[14.5px] font-medium text-[#09133a] shadow-[var(--shadow-card)]">
      <Image src="/marketing/brands/google.svg" alt="" width={20} height={20} className="size-5" />
      Connect with Google
    </span>
  );
}

/** The publish panel, replaying one click on a loop (CSS, see .mk-yt in marketing.css). */
function PublishPanel() {
  return (
    <div aria-hidden className="mk-yt w-full rounded-[14px] border border-border bg-card p-5 shadow-[var(--shadow-lift)] sm:p-6">
      <p className="display text-[22px]">Publish</p>
      <div className="mt-5 grid grid-cols-[88px_1fr] gap-4 sm:grid-cols-[104px_1fr]">
        <div className="relative aspect-[9/16] overflow-hidden rounded-[8px] bg-sand">
          <Image src={CATS_THUMBNAIL} alt="" fill sizes="104px" className="object-cover" />
        </div>
        <div className="grid content-start gap-2.5">
          <div className="rounded-[8px] border border-border px-3 py-2">
            <p className="text-[11.5px] text-muted-foreground">Title</p>
            <p className="mt-0.5 text-[13.5px] leading-snug">{CATS_TITLES[1]}</p>
          </div>
          <div className="rounded-[8px] border border-border px-3 py-2">
            <p className="text-[11.5px] text-muted-foreground">Description</p>
            <p className="mt-0.5 line-clamp-3 text-[13px] leading-snug text-foreground/85">{DESCRIPTION}</p>
          </div>
          <div className="rounded-[8px] border border-border px-3 py-2">
            <p className="text-[11.5px] text-muted-foreground">Tags</p>
            <p className="mt-0.5 text-[13px] leading-snug text-foreground/85">{TAGS.join(", ")}</p>
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-border pt-5">
        <span className="mk-yt-press ink inline-flex h-12 w-full items-center justify-center gap-3 rounded-full text-[15.5px] font-semibold">
          <Image src="/marketing/brands/youtube.svg" alt="" width={28} height={20} className="h-5 w-7" />
          Post to YouTube
        </span>
        <div className="relative mt-4 h-[46px]">
          <div className="mk-yt-uploading absolute inset-0">
            <p className="text-[13.5px]">Uploading to YouTube</p>
            <div className="mt-2 h-[6px] overflow-hidden rounded-full bg-sand">
              <div className="mk-yt-bar fire-bar h-full origin-left rounded-full" />
            </div>
          </div>
          <p className="mk-yt-live absolute inset-0 flex items-center text-[16px] font-semibold">Live on YouTube.</p>
        </div>
      </div>
    </div>
  );
}
