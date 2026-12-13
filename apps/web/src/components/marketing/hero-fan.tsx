"use client";

/**
 * The hero's bold moment: real Strix shorts as phones on a slowly turning arc, rising out of the ember
 * light. The arc turns on its own (like the app's worlds wall) and scrolling turns it further.
 * Positions are written straight to the DOM each frame (no React renders), the loop stops while the
 * fan is off screen or the tab is hidden, and with reduced motion the fan stands still.
 */
import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { HERO_CLIPS } from "./content";
import { ClipView } from "./media";

/** Pixels a second the arc turns by itself. */
const SPEED = 16;
/** How much a pixel of scrolling turns it. */
const SCROLL_TURN = 0.55;

export function HeroFan() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const phones = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let width = el.clientWidth;
    let phoneW = phones.current[0]?.offsetWidth ?? 200;
    let offset = 0;
    let lastY = window.scrollY;
    let last = 0;
    let raf = 0;
    let onScreen = true;

    const place = () => {
      const n = HERO_CLIPS.length;
      const gap = phoneW * 0.9;
      const span = n * gap;
      const half = Math.max(width / 2, phoneW * 1.6);
      phones.current.forEach((p, i) => {
        if (!p) return;
        const x = ((((i * gap - offset) % span) + span) % span) - span / 2;
        const u = x / half;
        const a = Math.abs(u);
        const rot = u * 11;
        const y = u * u * phoneW * 0.62;
        const scale = 1 - Math.min(a, 1.4) * 0.1;
        const fade = 1 - Math.min(1, Math.max(0, (a - 0.95) / 0.4));
        p.style.transform = `translate3d(${(x - phoneW / 2).toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        p.style.opacity = fade.toFixed(3);
        p.style.zIndex = String(100 - Math.round(a * 40));
      });
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const y = window.scrollY;
      offset += dt * SPEED + (y - lastY) * SCROLL_TURN;
      lastY = y;
      place();
      if (onScreen && !document.hidden) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const start = () => {
      if (!raf && !reduce) raf = requestAnimationFrame(frame);
    };

    const ro = new ResizeObserver(() => {
      width = el.clientWidth;
      phoneW = phones.current[0]?.offsetWidth ?? phoneW;
      place();
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      onScreen = !!e?.isIntersecting;
      if (onScreen) {
        lastY = window.scrollY;
        start();
      }
    });
    io.observe(el);
    const onVis = () => {
      if (!document.hidden) start();
    };
    document.addEventListener("visibilitychange", onVis);
    place();
    start();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [reduce]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 90 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.75, duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
      className="relative mt-8 sm:mt-10"
    >
      <div
        ref={stage}
        role="group"
        aria-label="Shorts made with Strix"
        className="mk-fan-mask relative h-[clamp(330px,42vw,560px)] overflow-hidden [--phone-w:clamp(150px,15.5vw,236px)]"
      >
        {HERO_CLIPS.map((clip, i) => (
          <div
            key={clip.src + i}
            ref={(el) => {
              phones.current[i] = el;
            }}
            className="absolute top-6 left-1/2 w-[var(--phone-w)] will-change-transform"
            style={{ transform: "translate3d(-50%, 0, 0)" }}
          >
            <div className="rounded-[clamp(20px,2vw,30px)] bg-[#0c0807] p-[5px] shadow-[0_40px_80px_-24px_rgba(0,0,0,.95),0_0_0_1px_rgba(255,180,140,.16),0_0_60px_-20px_rgba(255,77,26,.45)]">
              <ClipView
                clip={clip}
                label={clip.alt}
                sizes="236px"
                className="aspect-[9/16] rounded-[clamp(16px,1.7vw,25px)]"
              />
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
