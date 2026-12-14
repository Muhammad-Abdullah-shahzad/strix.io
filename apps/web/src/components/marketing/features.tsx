/**
 * Four things Strix does, as one pipeline in one white panel: a rail runs through the four step numbers,
 * and every step shows the same real video (the cats one) moving through it. Scene 1's line is written,
 * then read aloud, then drawn; scene 3 is the one fixed. On phones the steps stack with arrows between.
 */
import Image from "next/image";
import { STYLE_INFO } from "@strix/shared";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { cn } from "@/lib/utils";
import { CATS_EDIT, CATS_SCENES, CATS_STYLE, CATS_THUMBNAIL, CATS_TOPIC, SCRIPT_LINES, sceneThumb } from "./content";
import { SectionHead } from "./section-head";
import { VoiceSample } from "./voice-sample";

const STEPS: Array<{ tag: string; title: string; line: string; visual: React.ReactNode }> = [
  { tag: "Script", title: "A script with sources", line: "Researched for your topic. Every fact keeps its source.", visual: <ScriptVisual /> },
  { tag: "Voice", title: "A voice that reads it", line: "54 voices, timed word by word for the captions.", visual: <VoiceVisual /> },
  { tag: "Scenes", title: "Every scene drawn", line: "Made fresh for each script, in one of seven styles.", visual: <DrawnVisual /> },
  { tag: "Edit", title: "Fix one scene", line: "Change a line or a picture. Only that scene is redone.", visual: <FixVisual /> },
];

const SECONDS = Math.round(CATS_SCENES.at(-1)!.end);

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="mx-auto max-w-[1240px] px-5 pt-12 pb-16 sm:px-8 sm:pt-24 sm:pb-24">
      <SectionHead id="features-title" lead="The whole" hot="video," tail="done for you." aside="You type the topic. Strix writes it, voices it, draws every scene and lets you fix any of them." />
      <div data-reveal className="mt-12 sm:mt-16">
        <SpotlightCard
          theme="light"
          spotlightColor="#3d7bff"
          intensity={0.35}
          borderGlow={0.7}
          className="rounded-[32px] border border-[rgb(35_80_255/12%)] !bg-card !p-0 shadow-[var(--shadow-card)]"
        >
          {/* The input: the one sentence everything below is made from. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-6 py-4 sm:px-7">
            <span className="font-mono text-[11.5px] tracking-[0.14em] text-muted-foreground uppercase">You typed</span>
            <span className="text-[16px] font-medium text-foreground">&ldquo;{CATS_TOPIC}&rdquo;</span>
          </div>
          <ol className="relative grid sm:grid-cols-2 lg:grid-cols-4">
            {/* The rail through the four step numbers, with a pulse running from 1 to 4. */}
            <span aria-hidden className="mk-flow-rail absolute top-[43px] right-7 left-[44px] hidden lg:block" />
            {STEPS.map((s, i) => (
              <li
                key={s.tag}
                data-reveal
                style={{ "--d": `${i * 110}ms` } as React.CSSProperties}
                className={cn(
                  "relative flex flex-col p-6 sm:p-7",
                  i > 0 && "border-t border-border sm:border-t-0",
                  i % 2 === 1 && "sm:border-l sm:border-border",
                  i > 1 && "sm:border-t sm:border-border lg:border-t-0",
                  i === 2 && "lg:border-l",
                )}
              >
                <div className="relative z-10 flex w-fit items-center gap-2.5 bg-card pr-3">
                  <span className="fire grid size-8 place-items-center rounded-full font-mono text-[12.5px] font-medium">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-mono text-[12px] tracking-[0.14em] text-muted-foreground uppercase">{s.tag}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <>
                    {/* Where the rail crosses into the next step. */}
                    <span aria-hidden className="absolute top-8 -right-3 z-20 hidden size-6 place-items-center rounded-full bg-card text-orange-ink ring-1 ring-[rgb(35_80_255/22%)] lg:grid">
                      <Chevron />
                    </span>
                    {/* Phones: an arrow on the line between stacked steps. */}
                    <span aria-hidden className="absolute -bottom-3.5 left-1/2 z-20 grid size-7 -translate-x-1/2 rotate-90 place-items-center rounded-full bg-card text-orange-ink ring-1 ring-[rgb(35_80_255/22%)] sm:hidden">
                      <Chevron />
                    </span>
                  </>
                )}
                <h3 className="display mt-6 text-[24px] leading-[1.15] text-foreground">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-pretty text-muted-foreground">{s.line}</p>
                <div className="pt-6">{s.visual}</div>
              </li>
            ))}
          </ol>
          {/* The output: what the four steps add up to. */}
          <div className="flex items-center gap-4 border-t border-border bg-[linear-gradient(90deg,var(--raised),var(--card))] px-6 py-4 sm:px-7">
            <span className="relative h-14 w-8 shrink-0 overflow-hidden rounded-[7px] shadow-[var(--shadow-card)]">
              <Image src={CATS_THUMBNAIL} alt="" fill sizes="32px" className="object-cover" />
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[11.5px] tracking-[0.14em] text-orange-ink uppercase">Finished video</p>
              <p className="truncate text-[15px] text-foreground">
                {SECONDS} seconds, {CATS_SCENES.length} scenes, captions on. <span className="text-muted-foreground">Ready to post.</span>
              </p>
            </div>
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  );
}

/** A small tag naming the scene a step is working on, so the four steps read as one video. */
function SceneTag({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-orange-soft px-2.5 py-1 font-mono text-[11px] tracking-[0.06em] text-orange-ink uppercase">{children}</span>;
}

/** Scene 1's line (the one the voice reads next) plus two lines with the sources their facts came from. */
function ScriptVisual() {
  const lines = [
    { scene: 1, line: CATS_SCENES[0]!.narration, source: null },
    { scene: 4, line: SCRIPT_LINES[0].line, source: SCRIPT_LINES[0].source },
    { scene: 8, line: SCRIPT_LINES[1].line, source: SCRIPT_LINES[1].source },
  ];
  return (
    <ol className="mk-stagger grid gap-2">
      {lines.map((l, i) => (
        <li
          key={l.scene}
          style={{ "--i": i } as React.CSSProperties}
          className={cn("rounded-[14px] border px-3.5 py-3", i === 0 ? "border-[rgb(35_80_255/40%)] bg-orange-soft" : "border-border bg-[var(--raised)]")}
        >
          <p className="font-mono text-[10.5px] tracking-[0.12em] text-orange-ink uppercase">Scene {l.scene}</p>
          <p className="mt-1 text-[14px] leading-snug text-foreground">{l.line}</p>
          {l.source && (
            <p className="mt-1.5 text-[12px] text-muted-foreground">
              <span className="sr-only">Source: </span>
              {l.source}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

function VoiceVisual() {
  return (
    <div className="grid gap-4">
      <SceneTag>Reading scene 1</SceneTag>
      <VoiceSample />
    </div>
  );
}

function DrawnVisual() {
  return (
    <figure className="grid gap-4">
      <SceneTag>Drawing scene 1</SceneTag>
      <div className="relative mx-auto aspect-[9/16] w-[150px] overflow-hidden rounded-[18px] bg-muted shadow-[var(--shadow-card)]">
        <Image src={sceneThumb(0)} alt={`Scene 1 of the cats video, drawn in ${STYLE_INFO[CATS_STYLE].label}`} fill sizes="150px" className="object-cover" />
      </div>
      <figcaption className="text-center text-[13.5px] text-muted-foreground">{STYLE_INFO[CATS_STYLE].label}</figcaption>
    </figure>
  );
}

function FixVisual() {
  return (
    <div className="grid gap-4">
      <SceneTag>Redoing scene {CATS_EDIT.scene + 1}</SceneTag>
      <div className="grid grid-cols-6 gap-1.5" aria-hidden>
        {CATS_SCENES.map((_, i) => {
          const hot = i === CATS_EDIT.scene;
          return (
            <span
              key={i}
              className={cn(
                "relative aspect-[9/14] overflow-hidden rounded-[8px] bg-muted",
                hot && "z-10 scale-110 shadow-[0_0_0_2px_var(--primary),0_10px_24px_-8px_rgb(111_157_255/80%)]",
              )}
            >
              <Image src={sceneThumb(i)} alt="" fill sizes="56px" className={cn("object-cover", !hot && "opacity-55 saturate-[.6]")} />
              {hot && <span className="mk-heat absolute inset-0 bg-[radial-gradient(90%_80%_at_50%_100%,rgb(61_123_255/55%),transparent_75%)]" />}
            </span>
          );
        })}
      </div>
      <p className="text-[14px]">
        <span className="font-semibold text-orange-ink">Scene 3 is new.</span> <span className="text-muted-foreground">11 kept as they were.</span>
      </p>
    </div>
  );
}
