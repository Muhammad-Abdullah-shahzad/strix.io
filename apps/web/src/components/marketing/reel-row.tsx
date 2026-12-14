"use client";

/**
 * The row of reels in the styles section: square-cornered 9:16 cards that play muted while they're on
 * screen (the still shows first; a clip only loads near the screen). Each has a "Play with sound" button
 * that unmutes it and mutes any other. Four across on desktop, two on tablets, a snapping sideways row on
 * phones. The reels come in as plain data from the server section, so this island stays small.
 */
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { pageIdle, useNear, useReducedMotion } from "./clip";
import type { Clip } from "./media";

export interface ReelData {
  style: string;
  label: string;
  topic: string;
  clip: Clip;
}

export function ReelRow({ reels }: { reels: ReelData[] }) {
  const [sound, setSound] = useState<number | null>(null);
  return (
    <ul
      data-reveal
      aria-label="Videos made with Strix"
      className="mk-no-scrollbar -mx-5 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mt-14 md:mx-0 md:flex-wrap md:justify-center md:gap-x-5 md:gap-y-10 md:overflow-visible md:px-0 md:pb-0"
    >
      {reels.map((r, i) => (
        <li key={r.style} className="w-[70vw] max-w-[320px] shrink-0 snap-center md:w-[calc((100%-20px)/2)] md:max-w-[360px] lg:w-[calc((100%-60px)/4)]">
          <Reel reel={r} withSound={sound === i} onSound={(on) => setSound((s) => (on ? i : s === i ? null : s))} />
          <p className="display mt-4 text-[19px] leading-tight">{r.label}</p>
          <p className="mt-1 text-[14.5px] leading-snug text-muted-foreground">{r.topic}</p>
        </li>
      ))}
    </ul>
  );
}

function Reel({ reel, withSound, onSound }: { reel: ReelData; withSound: boolean; onSound: (on: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const near = useNear(box, "240px");
  const onScreen = useNear(box, "0px", 0.35);
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [load, setLoad] = useState(false);
  const [playing, setPlaying] = useState(false);
  const stop = useRef(onSound);
  useEffect(() => {
    stop.current = onSound;
  });

  useEffect(() => {
    let alive = true;
    void pageIdle().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  // Muted autoplay loads near the screen; asking for sound loads it at once.
  useEffect(() => {
    if ((ready && near && !reduce) || withSound) setLoad(true);
  }, [ready, near, reduce, withSound]);

  useEffect(() => {
    const v = video.current;
    if (!v || !load) return;
    v.muted = !withSound;
    if (withSound) {
      if (v.ended || v.currentTime > v.duration - 0.2) v.currentTime = 0;
      void v.play().catch(() => stop.current(false));
    } else if (onScreen && !reduce) void v.play().catch(() => {});
    else v.pause();
  }, [load, withSound, onScreen, reduce]);

  // Scrolled away while playing with sound: stop the sound.
  useEffect(() => {
    if (withSound && !near) stop.current(false);
  }, [withSound, near]);

  return (
    <div ref={box} className="relative aspect-[9/16] overflow-hidden rounded-none bg-[#09133a] shadow-[0_30px_60px_-30px_rgb(30_63_216/45%)]">
      <Image src={reel.clip.still} alt="" fill sizes="(min-width: 1024px) 280px, (min-width: 768px) 360px, 70vw" className="rounded-none object-cover" />
      {load && (
        <video
          ref={video}
          src={reel.clip.src}
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden
          tabIndex={-1}
          onPlaying={() => setPlaying(true)}
          className={cn("absolute inset-0 size-full rounded-none object-cover transition-opacity duration-500", playing ? "opacity-100" : "opacity-0")}
        />
      )}
      <span className="sr-only">
        A {reel.label} video made with Strix: {reel.topic}.
      </span>
      <button
        type="button"
        aria-pressed={withSound}
        onClick={() => onSound(!withSound)}
        className="absolute right-3 bottom-3 rounded-none bg-[rgb(9_19_58/84%)] px-3.5 py-2 text-[13.5px] font-medium text-[#f6f8ff] backdrop-blur transition-colors duration-200 hover:bg-[#1e3fd8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6f8ff]"
      >
        {withSound ? "Mute" : "Play with sound"}
      </button>
    </div>
  );
}
