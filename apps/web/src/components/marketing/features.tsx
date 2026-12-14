/**
 * Four things Strix does, as four tall white cards with blue SpotlightCard glow.
 */
import Image from "next/image";
import { STYLE_INFO, type Style } from "@strix/shared";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { cn } from "@/lib/utils";
import { Clip } from "./clip";
import { CATS_EDIT, CATS_SCENES, SCRIPT_LINES, reelOf, sceneThumb } from "./content";
import { SectionHead } from "./section-head";
import { VoiceSample } from "./voice-sample";

const DRAWN: Style = "lowpoly-3d";

const CARDS: Array<{ title: string; line: string; visual: React.ReactNode }> = [
  { title: "A script with sources", line: "Researched for your topic. Every fact keeps its source.", visual: <ScriptVisual /> },
  { title: "A voice that reads it", line: "54 voices, timed word by word for the captions.", visual: <VoiceSample /> },
  { title: "Every scene drawn", line: "Made fresh for each script, in one of seven styles.", visual: <DrawnVisual /> },
  { title: "Fix one scene", line: "Change a line or a picture. Only that scene is redone.", visual: <FixVisual /> },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="mx-auto max-w-[1240px] px-5 pt-12 pb-16 sm:px-8 sm:pt-24 sm:pb-24">
      <SectionHead id="features-title" lead="The whole" hot="video," tail="done for you." aside="You type the topic. Strix writes it, voices it, draws every scene and lets you fix any of them." />
      <ul className="mt-12 grid gap-4 sm:mt-16 sm:grid-cols-2 lg:grid-cols-4 lg:items-start">
        {CARDS.map((c, i) => (
          <li key={c.title} data-reveal style={{ "--d": `${i * 110}ms` } as React.CSSProperties} className={cn(i % 2 === 1 && "lg:mt-14")}>
            <SpotlightCard
              theme="light"
              spotlightColor="#38bdf8"
              intensity={0.45}
              borderGlow={0.85}
              className="flex h-full min-h-[440px] flex-col rounded-[28px] border border-[rgb(30_63_216/12%)] !bg-[#ffffff] !p-6 sm:min-h-[480px]"
            >
              <h3 className="display text-[26px] leading-[1.1] text-[#09133a]">{c.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-pretty text-[#2f467d]">{c.line}</p>
              <div className="mt-auto pt-7">{c.visual}</div>
            </SpotlightCard>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ScriptVisual() {
  return (
    <ol className="mk-stagger grid gap-2.5">
      {SCRIPT_LINES.map((l, i) => (
        <li key={l.line} style={{ "--i": i } as React.CSSProperties} className="rounded-[14px] border border-[rgb(30_63_216/12%)] bg-[#f6f8ff] px-3.5 py-3">
          <p className="text-[14.5px] leading-snug text-[#09133a]">
            {i === 1 ? (
              <mark className="bg-transparent bg-[linear-gradient(transparent_55%,#a5d8ff_55%)] bg-[length:0%_100%] bg-no-repeat text-[inherit] transition-[background-size] delay-[900ms] duration-700 [[data-in]_&]:bg-[length:100%_100%]">
                {l.line}
              </mark>
            ) : (
              l.line
            )}
          </p>
          <p className="mt-1.5 text-[12.5px] text-[#2f467d]">
            <span className="sr-only">Source: </span>
            {l.source}
          </p>
        </li>
      ))}
    </ol>
  );
}

function DrawnVisual() {
  return (
    <figure>
      <div className="relative mx-auto aspect-[9/16] w-[150px] overflow-hidden rounded-[18px] bg-[#e8f1ff] shadow-[var(--shadow-card)]">
        <Clip clip={reelOf(DRAWN).clip} label={`A ${STYLE_INFO[DRAWN].label} scene made with Strix`} sizes="150px" className="absolute inset-0" />
      </div>
      <figcaption className="mt-3 text-center text-[13.5px] text-[#2f467d]">{STYLE_INFO[DRAWN].label}</figcaption>
    </figure>
  );
}

function FixVisual() {
  return (
    <div>
      <div className="grid grid-cols-6 gap-1.5" aria-hidden>
        {CATS_SCENES.map((_, i) => {
          const hot = i === CATS_EDIT.scene;
          return (
            <span
              key={i}
              className={cn(
                "relative aspect-[9/14] overflow-hidden rounded-[8px] bg-[#e8f1ff]",
                hot && "z-10 scale-110 shadow-[0_0_0_2px_#1e3fd8,0_10px_24px_-8px_rgb(56_189_248/80%)]",
              )}
            >
              <Image src={sceneThumb(i)} alt="" fill sizes="56px" className={cn("object-cover", !hot && "opacity-55 saturate-[.6]")} />
              {hot && <span className="mk-heat absolute inset-0 bg-[radial-gradient(90%_80%_at_50%_100%,rgb(56_189_248/65%),transparent_75%)]" />}
            </span>
          );
        })}
      </div>
      <p className="mt-4 text-[14px]">
        <span className="font-semibold text-[#1e3fd8]">Scene 3 is new.</span> <span className="text-[#2f467d]">11 kept as they were.</span>
      </p>
    </div>
  );
}
