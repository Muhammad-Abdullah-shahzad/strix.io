"use client";

/**
 * How it works, told by the app's ember fuse: a line that burns down the page as you scroll, lighting
 * each step as it reaches it. Every step shows a real piece of one real video (the cats short): the
 * topic typed in, its script read by its voice with the real word timings, and the finished video.
 */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { CATS_CLIP, CATS_TOPIC, CATS_VOICE, CATS_WORDS, WIDE_CLIP } from "./content";
import { ClipView } from "./media";
import { SectionTitle } from "./section-title";

const EASE = [0.22, 1, 0.36, 1] as const;

const STEPS = ["You type a topic.", "Strix writes the script and voices it.", "Then it draws every scene and cuts the video."] as const;

export function HowItWorks() {
  const track = useRef<HTMLDivElement>(null);
  const nodes = useRef<Array<HTMLSpanElement | null>>([]);
  const stops = useRef<number[]>([]);
  const [lit, setLit] = useState(0);
  const { scrollYProgress } = useScroll({ target: track, offset: ["start 70%", "end 60%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 160, damping: 32, restDelta: 0.0005 });
  const head = useTransform(fill, (v) => `${Math.min(1, Math.max(0, v)) * 100}%`);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      const box = el.getBoundingClientRect();
      stops.current = nodes.current.map((n) => {
        if (!n) return 1;
        const r = n.getBoundingClientRect();
        return (r.top + r.height / 2 - box.top) / Math.max(1, box.height);
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useMotionValueEvent(fill, "change", (p) => {
    const count = stops.current.filter((s) => p >= s - 0.015).length;
    setLit((prev) => (prev === count ? prev : count));
  });

  return (
    <section id="how" aria-labelledby="how-title" className="relative mx-auto max-w-[1180px] px-5 pt-28 pb-24 sm:px-8 sm:pt-40">
      <SectionTitle id="how-title" text="Three steps. You do the first." />

      <div ref={track} className="relative mt-16 sm:mt-24">
        {/* The fuse. */}
        <div aria-hidden className="absolute top-3 bottom-3 left-[11px] w-[3px] rounded-full bg-raised sm:left-[15px]">
          <motion.div className="fire-bar absolute inset-0 origin-top rounded-full" style={{ scaleY: fill }} />
          <motion.span
            className="absolute left-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-glow shadow-[0_0_0_4px_rgba(255,194,75,.18),0_0_22px_6px_rgba(255,138,43,.75)]"
            style={{ top: head }}
          />
        </div>

        <ol className="grid gap-24 sm:gap-36">
          {STEPS.map((title, i) => {
            const on = lit > i;
            return (
              <li key={title} className="relative grid gap-8 pl-12 sm:pl-20 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
                <span
                  ref={(el) => {
                    nodes.current[i] = el;
                  }}
                  aria-hidden
                  className="absolute top-[0.55em] left-0 flex size-[25px] items-center justify-center sm:size-[33px]"
                >
                  <motion.span
                    className="block rounded-full"
                    initial={false}
                    animate={
                      on
                        ? { width: 16, height: 16, backgroundColor: "#FF4D1A", boxShadow: "0 0 0 5px rgba(255,77,26,.18), 0 0 26px 4px rgba(255,77,26,.7)" }
                        : { width: 12, height: 12, backgroundColor: "#120D0B", boxShadow: "0 0 0 1.5px rgba(247,237,230,.28), 0 0 0 0 rgba(255,77,26,0)" }
                    }
                    transition={{ type: "spring", stiffness: 320, damping: 22 }}
                  />
                </span>
                <motion.h3
                  className="display text-[clamp(30px,3.6vw,50px)] leading-[1.02] tracking-[-0.035em]"
                  initial={false}
                  animate={{ opacity: on ? 1 : 0.32 }}
                  transition={{ duration: 0.5, ease: EASE }}
                >
                  {title}
                </motion.h3>
                <motion.div initial={false} animate={{ opacity: on ? 1 : 0.4, y: on ? 0 : 16 }} transition={{ duration: 0.6, ease: EASE }}>
                  {i === 0 && <TypedTopic go={on} />}
                  {i === 1 && <VoiceSample shown={on} />}
                  {i === 2 && <Finished />}
                </motion.div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/** The topic types itself once, the first time its step lights. */
function TypedTopic({ go }: { go: boolean }) {
  const reduce = useReducedMotion();
  const [count, setCount] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    if (!go || started.current) return;
    started.current = true;
    if (reduce) {
      setCount(CATS_TOPIC.length);
      return;
    }
    let i = 0;
    const t = window.setInterval(() => {
      i += 1;
      setCount(i);
      if (i >= CATS_TOPIC.length) window.clearInterval(t);
    }, 38);
    return () => window.clearInterval(t);
  }, [go, reduce]);
  const done = count >= CATS_TOPIC.length;
  return (
    <div className="ember-edge rounded-[24px] bg-card/85 px-6 pt-6 pb-5 shadow-[0_30px_80px_-40px_rgba(255,77,26,.5)]">
      <p className="display min-h-[2.5em] text-[clamp(22px,2.4vw,32px)] leading-[1.2] font-semibold tracking-[-0.025em]">
        <span className="sr-only">{CATS_TOPIC}</span>
        <span aria-hidden className="fire-text">
          {CATS_TOPIC.slice(0, count)}
        </span>
        <motion.span
          aria-hidden
          className="ml-0.5 inline-block h-[0.95em] w-[3px] translate-y-[0.12em] rounded-full bg-ember"
          animate={{ opacity: done ? 0 : 1 }}
          transition={{ duration: 0.3 }}
        />
      </p>
      <div className="mt-4 h-[2px] rounded-full bg-[rgba(255,180,140,.16)]">
        <motion.div
          className="fire-bar h-full origin-left rounded-full"
          initial={false}
          animate={{ scaleX: count / CATS_TOPIC.length }}
          transition={{ duration: 0.25, ease: EASE }}
        />
      </div>
    </div>
  );
}

/** The opening of the script, read by its voice. Each word lights as it is spoken (real word timings). */
function VoiceSample({ shown }: { shown: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [ms, setMs] = useState(-1);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const a = audio.current;
      if (a) setMs(a.currentTime * 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => setPlaying(false));
    else a.pause();
  };

  return (
    <div className="ember-edge rounded-[24px] bg-card/85 p-6 shadow-[0_30px_80px_-40px_rgba(255,77,26,.5)]">
      <p className="text-[clamp(19px,1.8vw,23px)] leading-[1.5] text-pretty">
        {CATS_WORDS.map((w, i) => {
          const state = ms < 0 ? "rest" : ms >= w.end ? "said" : ms >= w.start ? "now" : "next";
          return (
            <motion.span
              key={i}
              className={cn(
                "inline-block transition-[color,text-shadow] duration-150",
                state === "now" && "text-glow [text-shadow:0_0_18px_rgba(255,138,43,.85)]",
                state === "said" && "text-foreground",
                state === "next" && "text-muted-foreground/55",
                state === "rest" && "text-foreground/85",
              )}
              initial={false}
              animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 8, filter: shown ? "blur(0px)" : "blur(6px)" }}
              transition={{ delay: shown ? i * 0.025 : 0, duration: 0.45, ease: EASE }}
            >
              {w.text}
              {i < CATS_WORDS.length - 1 ? " " : ""}
            </motion.span>
          );
        })}
      </p>
      <div className="mt-6 flex items-center gap-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause the voice" : `Play the opening, read by ${CATS_VOICE.label}`}
          className="fire flex size-12 shrink-0 items-center justify-center rounded-full transition-transform duration-200 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-glow"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={playing ? "pause" : "play"}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.16 }}
              className="flex"
            >
              {playing ? <Pause className="size-5" fill="currentColor" /> : <Play className="ml-0.5 size-5" fill="currentColor" />}
            </motion.span>
          </AnimatePresence>
        </button>
        <p className="text-[15px] text-muted-foreground">
          Read by <span className="text-foreground">{CATS_VOICE.label}</span>
        </p>
        <audio
          ref={audio}
          src={CATS_VOICE.src}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setMs(-1);
          }}
        />
      </div>
    </div>
  );
}

/** The finished video: shorts and long videos from the same pipeline. */
function Finished() {
  return (
    <div className="flex items-end gap-4 sm:gap-6">
      <figure className="w-[34%] max-w-[190px] shrink-0">
        <div className="rounded-[22px] bg-[#0c0807] p-[4px] shadow-[0_30px_70px_-24px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,180,140,.16),0_0_50px_-18px_rgba(255,77,26,.5)]">
          <ClipView clip={CATS_CLIP} label="The finished cats short" sizes="190px" className="aspect-[9/16] rounded-[18px]" />
        </div>
        <figcaption className="mt-3 text-[14px] text-muted-foreground">Shorts</figcaption>
      </figure>
      <figure className="min-w-0 flex-1">
        <div className="rounded-[18px] bg-[#0c0807] p-[4px] shadow-[0_30px_70px_-24px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,180,140,.16)]">
          <ClipView clip={WIDE_CLIP} label="A finished long video in stick stories" sizes="(min-width: 1024px) 380px, 60vw" className="aspect-video rounded-[14px]" />
        </div>
        <figcaption className="mt-3 text-[14px] text-muted-foreground">Long videos</figcaption>
      </figure>
    </div>
  );
}
