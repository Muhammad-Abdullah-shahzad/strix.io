"use client";

/**
 * The real narration of the cats short, read by the voice Heart, with the words lighting up at their
 * real timings. When the card first comes on screen the words light up once on their own (silently);
 * the button plays the real audio in sync. The audio only downloads when played.
 *
 * A waveform sits beside the button. While the sample plays, its bars follow the real audio (a Web Audio
 * AnalyserNode on the same <audio>, read in the animation frame the words already use, written as
 * scaleY transforms). Paused, it settles into a low CSS shimmer that only runs while on screen; under
 * reduced motion it is a still shape.
 */
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useNear, useReducedMotion } from "./clip";
import { CATS_VOICE, CATS_WORDS } from "./media";

const END_MS = (CATS_WORDS.at(-1)?.end ?? 0) + 250;

/** A still waveform shape (0..1), symmetric, used for the bars' resting heights. */
const BARS = Array.from({ length: 32 }, (_, i) => {
  const x = Math.abs(i - 15.5) / 15.5;
  return 0.35 + 0.55 * Math.cos(x * 1.3) * (0.7 + 0.3 * Math.sin(i * 1.9));
});

interface Meter {
  ctx: AudioContext;
  an: AnalyserNode;
  data: Uint8Array<ArrayBuffer>;
}

export function VoiceSample() {
  const box = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const onScreen = useNear(box, "0px", 0.6);
  const reduce = useReducedMotion();
  const [ms, setMs] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const raf = useRef(0);
  const ran = useRef(false);
  const wave = useRef<HTMLDivElement>(null);
  const meter = useRef<Meter | null>(null);
  const waveOnScreen = useNear(wave);
  const visible = useRef(false);
  useEffect(() => {
    visible.current = waveOnScreen;
  }, [waveOnScreen]);

  // Paused: hand the bars back to the CSS shimmer.
  useEffect(() => {
    if (playing) return;
    wave.current?.querySelectorAll<HTMLElement>("i").forEach((b) => (b.style.transform = ""));
  }, [playing]);

  useEffect(() => () => void meter.current?.ctx.close(), []);

  // The silent read-through, once.
  useEffect(() => {
    if (!onScreen || ran.current) return;
    ran.current = true;
    if (reduce) {
      setMs(END_MS);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = now - start;
      setMs(t);
      if (t < END_MS) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [onScreen, reduce]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /** Routes the audio through an analyser, once (it has to start from a click). */
  const connect = (a: HTMLAudioElement): Meter | null => {
    if (meter.current) return meter.current;
    try {
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      an.smoothingTimeConstant = 0.7;
      ctx.createMediaElementSource(a).connect(an);
      an.connect(ctx.destination);
      meter.current = { ctx, an, data: new Uint8Array(an.frequencyBinCount) };
    } catch {
      meter.current = null;
    }
    return meter.current;
  };

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    cancelAnimationFrame(raf.current);
    if (!a.paused) {
      a.pause();
      return;
    }
    a.currentTime = 0;
    const m = reduce ? null : connect(a);
    void m?.ctx.resume();
    void a.play().catch(() => setPlaying(false));
    const bars = wave.current ? Array.from(wave.current.querySelectorAll<HTMLElement>("i")) : [];
    const tick = () => {
      setMs(a.currentTime * 1000);
      if (m && visible.current) {
        m.an.getByteFrequencyData(m.data);
        // Low frequencies in the middle, higher ones toward the edges.
        bars.forEach((b, i) => {
          const bin = 2 + Math.round(Math.abs(i - 15.5) * 1.6);
          const v = Math.min(1, ((m.data[bin] ?? 0) / 255) * 1.15);
          b.style.transform = `scaleY(${(0.1 + 0.9 * v * v).toFixed(3)})`;
        });
      }
      if (!a.paused && a.currentTime * 1000 < END_MS) raf.current = requestAnimationFrame(tick);
      else if (a.currentTime * 1000 >= END_MS) a.pause();
    };
    raf.current = requestAnimationFrame(tick);
  };

  return (
    <div ref={box} className="flex h-full flex-col justify-between gap-5">
      <p className="text-[19px] leading-[1.45] font-medium tracking-[-0.01em]">
        {CATS_WORDS.map((w, i) => {
          const said = ms >= w.start;
          const now = ms >= w.start && ms < w.end + 120;
          return (
            <span
              key={i}
              className={cn(
                "rounded-[5px] transition-[color,background-color] duration-200",
                now ? "bg-orange-soft text-foreground" : said ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {w.text}
              {i < CATS_WORDS.length - 1 ? " " : ""}
            </span>
          );
        })}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause the voice sample" : "Play the voice sample"}
          className="fire grid size-11 shrink-0 place-items-center rounded-full transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {playing ? (
            <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden>
              <rect x="3.5" y="3" width="3" height="10" rx="1" />
              <rect x="9.5" y="3" width="3" height="10" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" className="ml-0.5 size-4" fill="currentColor" aria-hidden>
              <path d="M4.5 2.8v10.4c0 .6.6.9 1.1.6l8-5.2c.5-.3.5-1 0-1.3l-8-5.2c-.5-.3-1.1 0-1.1.7Z" />
            </svg>
          )}
        </button>
        <div ref={wave} aria-hidden className="mk-wave" data-on={waveOnScreen || undefined} data-live={playing || undefined}>
          {BARS.map((h, i) => (
            <i key={i} style={{ "--h": h.toFixed(2), "--i": i } as React.CSSProperties} />
          ))}
        </div>
        <p className="shrink-0 text-[13.5px] text-muted-foreground">
          Read by <span className="text-foreground">{CATS_VOICE.label}</span>
        </p>
        <audio
          ref={audio}
          src={CATS_VOICE.src}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      </div>
    </div>
  );
}
