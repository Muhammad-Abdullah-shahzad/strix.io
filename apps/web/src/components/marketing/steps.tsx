/**
 * "From one sentence to a finished video": the four steps rendered inside React Bits <CardSwap>
 * on the right, synchronized with the active step summary on the left.
 */
import Image from "next/image";
import { STEP_LABELS, STYLE_INFO } from "@strix/shared";
import { cn } from "@/lib/utils";
import { worldColor } from "@/lib/worlds";
import { ArrowChip, FireLink } from "./buttons";
import { CATS_EDIT, CATS_SCENES, CATS_STYLE, CATS_THUMBNAIL, CATS_TOPIC, MOCK_VOICES, REELS, reelOf, sceneThumb } from "./content";
import { StepStack, type StepCardItem } from "./step-stack";

const STEPS: StepCardItem[] = [
  {
    title: "Type a topic.",
    line: "One sentence is enough. Or paste your own script.",
    tab: "Topic",
    short: "Topic",
    icon: <Image src={CATS_THUMBNAIL} alt="" width={20} height={20} className="size-5 rounded-[4px] object-cover" />,
    view: <TopicView />,
  },
  {
    title: "Pick a look and a voice.",
    line: "Seven styles, 54 voices, eight languages.",
    tab: "Look and voice",
    short: "Look",
    icon: <Image src={reelOf("cartoon-story").clip.still} alt="" width={20} height={20} className="size-5 rounded-[4px] object-cover" />,
    view: <LookView />,
  },
  {
    title: "Watch it being made.",
    line: "Research, script, voice, every scene, the final cut.",
    tab: "Making it",
    short: "Making",
    icon: <Image src={sceneThumb(6)} alt="" width={20} height={20} className="size-5 rounded-[4px] object-cover" />,
    view: <MakingView />,
  },
  {
    title: "Edit, then post.",
    line: "Fix any scene, then post it to YouTube in one click.",
    tab: "Post",
    short: "Post",
    icon: <Image src="/marketing/brands/youtube.svg" alt="" width={20} height={14} className="h-[14px] w-5" />,
    view: <PostView />,
  },
];

export function Steps() {
  return (
    <section id="how" aria-labelledby="steps-title" className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-28">
      <StepStack head={<Head />} steps={STEPS} />
    </section>
  );
}

function Head() {
  return (
    <div data-reveal>
      <h2 id="steps-title" className="poster max-w-[14ch] text-[clamp(44px,4.6vw,72px)] leading-[1.02] text-[#09133a]">
        From one sentence to a <span className="mk-band">finished video.</span>
      </h2>
      <p className="mt-5 max-w-[34ch] text-[17px] leading-relaxed text-pretty text-[#2f467d]">
        Four steps, from a sentence to a video on your channel.
      </p>
      <FireLink href="/signup" size="sm" className="mt-6">
        Start free
      </FireLink>
    </div>
  );
}

function TopicView() {
  return (
    <div className="flex h-full flex-col justify-center gap-6">
      <p className="text-[13.5px] font-medium text-[#2f467d]">Make a video</p>
      <p className="display text-[clamp(24px,2.4vw,36px)] leading-[1.12] text-[#09133a]">
        <span>{CATS_TOPIC}</span>
        <span className="mk-caret ml-1 inline-block h-[0.9em] w-[3px] translate-y-[0.1em] bg-[#1e3fd8]" />
      </p>
      <div className="flex justify-end">
        <span className="fire inline-flex h-11 items-center gap-3 rounded-full pr-1.5 pl-5 text-[14.5px] font-semibold">
          Make my video
          <ArrowChip size="sm" />
        </span>
      </div>
    </div>
  );
}

function LookView() {
  return (
    <div className="grid h-full grid-cols-[1.12fr_1fr] gap-4">
      <div>
        <p className="text-[12.5px] text-[#2f467d]">Style</p>
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {REELS.map(({ style, label, clip }) => {
            const on = style === CATS_STYLE;
            return (
              <li key={style}>
                <span className={cn("relative block aspect-[9/14] overflow-hidden rounded-[10px] bg-[#e8f1ff]", on && "ember-halo")}>
                  <Image src={clip.still} alt="" fill sizes="76px" className="object-cover" />
                </span>
                <span className={cn("mt-1 block truncate text-[11px] leading-tight", on ? "font-semibold text-[#09133a]" : "text-[#2f467d]")}>{label}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div>
        <p className="text-[12.5px] text-[#2f467d]">Voice</p>
        <ul className="mt-2 grid gap-2">
          {MOCK_VOICES.map((v, i) => (
            <li
              key={v.name}
              className={cn(
                "flex h-12 items-center gap-2.5 rounded-[12px] border px-3",
                i === 0 ? "ember-halo border-transparent bg-[#ffffff]" : "border-[rgb(30_63_216/12%)] bg-[#f6f8ff]",
              )}
            >
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", i === 0 ? "fire" : "bg-[#e8f1ff] text-[#09133a]")}>
                <svg viewBox="0 0 16 16" className="ml-0.5 size-2.5" fill="currentColor">
                  <path d="M4.5 2.8v10.4c0 .6.6.9 1.1.6l8-5.2c.5-.3.5-1 0-1.3l-8-5.2c-.5-.3-1.1 0-1.1.7Z" />
                </svg>
              </span>
              <span className="truncate text-[13.5px] font-medium text-[#09133a]">{v.name}</span>
              <span className="ml-auto text-[11.5px] text-[#2f467d]">{v.note}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const MAKING = [
  { step: STEP_LABELS.research, state: "done" },
  { step: STEP_LABELS.script, state: "done" },
  { step: STEP_LABELS.voice, state: "done" },
  { step: STEP_LABELS.visuals, state: "done" },
  { step: STEP_LABELS.render, state: "live", note: "Drawing 7/12" },
  { step: STEP_LABELS.qa, state: "wait" },
] as const;

function MakingView() {
  return (
    <div className="grid h-full grid-cols-[1fr_124px] gap-4">
      <div className="flex flex-col">
        <p className="flex items-center gap-2 text-[13px] text-[#2f467d]">
          <span className="mk-live size-2 rounded-full bg-[#1e3fd8]" />
          Making your video
        </p>
        <p className="mt-1 flex items-start text-[#09133a]">
          <span className="poster text-[68px] leading-none tabular-nums">72</span>
          <span className="poster mt-1 text-[28px] text-[#1e3fd8]">%</span>
        </p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e8f1ff]">
          <div className="fire-bar h-full w-[72%] rounded-full" />
        </div>
        <ol className="mt-4 grid gap-1.5">
          {MAKING.map((m) => (
            <li key={m.step} className="flex items-center gap-2.5 text-[12.5px]">
              <span
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  m.state === "done" ? "bg-[#38bdf8]" : m.state === "live" ? "mk-live bg-[#1e3fd8]" : "border border-[rgb(30_63_216/28%)]",
                )}
              />
              <span className={m.state === "wait" ? "text-[#2f467d]/70" : "text-[#09133a]"}>{m.step}</span>
              {"note" in m && <span className="ml-auto text-[11.5px] font-semibold text-[#1e3fd8]">{m.note}</span>}
            </li>
          ))}
        </ol>
      </div>
      <div className="relative aspect-[9/16] self-center overflow-hidden rounded-[14px] border border-[rgb(30_63_216/14%)] bg-[#09133a] shadow-[var(--shadow-lift)]">
        <Image src={sceneThumb(6)} alt="" fill sizes="124px" className="object-cover" />
        <span className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(transparent,rgb(30_63_216/55%))]" />
      </div>
    </div>
  );
}

function PostView() {
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="display truncate text-[16px] text-[#09133a]">{CATS_TOPIC}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#2f467d]">
            <span className="size-1.5 rounded-full" style={{ background: worldColor(CATS_STYLE) }} />
            {STYLE_INFO[CATS_STYLE].label}, short, Ready
          </p>
        </div>
        <span className="ink inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold">
          <Image src="/marketing/brands/youtube.svg" alt="" width={16} height={11} className="h-[11px] w-4" />
          Post
        </span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[106px_1fr] gap-3">
        <div className="relative aspect-[9/16] h-full max-h-[190px] overflow-hidden rounded-[12px] border border-[rgb(30_63_216/12%)] bg-[#09133a]">
          <Image src={CATS_THUMBNAIL} alt="" fill sizes="106px" className="object-cover" />
        </div>
        <div className="flex min-w-0 flex-col justify-end gap-2">
          <div className="rounded-[12px] border border-[rgb(30_63_216/12%)] bg-[#f6f8ff] p-3">
            <p className="text-[11px] text-[#2f467d]">Title</p>
            <p className="mt-0.5 text-[13px] leading-snug text-[#09133a]">How Cats Twist Mid-Air in a Tenth of a Second</p>
          </div>
        </div>
      </div>
      <div className="flex h-10 gap-1">
        {CATS_SCENES.map((s, i) => (
          <span
            key={i}
            style={{ flexGrow: s.end - s.start }}
            className={cn(
              "relative min-w-0 basis-0 overflow-hidden rounded-[6px] bg-[#e8f1ff]",
              i === CATS_EDIT.scene && "shadow-[0_0_0_2px_#1e3fd8]",
            )}
          >
            <Image src={sceneThumb(i)} alt="" fill sizes="50px" className="object-cover" />
          </span>
        ))}
      </div>
    </div>
  );
}
