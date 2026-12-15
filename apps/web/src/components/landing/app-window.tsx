"use client";

/**
 * Section 2: the app itself, on its own stage. The whole section is a rich, slowly breathing gradient (one
 * mood per tab: blue/violet, amber/rose, coral/magenta, teal/mint) that fades into the black page above and below. On it
 * sits a large window holding real screenshots of Strix (light theme), and under it a glassy tab bar (New
 * video, Calendar, YouTube, Library). Picking a tab crossfades both the screenshot and the gradient; nothing moves on
 * its own. As the section scrolls in, the stage brightens and the window rises and settles to full size.
 */
import { useRef, useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion, useScroll } from "motion/react";
import { Screen } from "./screen";
import "./app-window.css";
import { withBase } from "@/lib/base-path";

const TABS = [
  {
    id: "new",
    label: "New video",
    url: "strix.app/new",
    caption: "Type an idea or paste a product link. Pick One video or Calendar.",
    src: withBase("/marketing/app/dashboard-new-video.webp"),
    alt: "Strix's New video screen: a greeting, sample Shorts, and a composer for a prompt or a product link with a One video or Calendar mode, beside the video settings.",
  },
  {
    id: "calendar",
    label: "Calendar",
    url: "strix.app/calendar",
    caption: "A month of videos, planned and posted for you.",
    src: withBase("/marketing/app/dashboard-calendar.webp"),
    alt: "Strix's Calendar screen: a month of planned Shorts with a picture on each day, counts of planned, made and posted videos, and the chosen day's preview.",
  },
  {
    id: "youtube",
    label: "YouTube",
    url: "strix.app/channels",
    caption: "Connect your channel once. Strix posts on schedule.",
    src: withBase("/marketing/app/dashboard-youtube.webp"),
    alt: "Strix's Channels screen: the YouTube channel Sam's Kitchen Lab connected for posting, and the channel presets below.",
  },
  {
    id: "library",
    label: "Library",
    url: "strix.app/library",
    caption: "Every video you make, ready to watch and download.",
    src: withBase("/marketing/app/dashboard-library.webp"),
    alt: "Strix's Library screen for Sam's Kitchen Lab: finished reels with their style and length, each with an Upload to YouTube button.",
  },
] as const;

const EASE = [0.22, 1, 0.36, 1] as const;

export function AppWindow() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sectionRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  /* 0 while the section's top is at the bottom of the screen, 1 once it is near the top. Fed to CSS as
     --aw-p (app-window.css turns it into the stage's fade and the window's rise and scale, and ignores it
     under reduced motion), so the server and first client render agree. */
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start end", "start 0.2"] });

  function onKeyDown(e: React.KeyboardEvent) {
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (active + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (active - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <Screen id="product" sky={false} className="aw-screen">
      <motion.div ref={sectionRef} className="aw-scroll" style={{ "--aw-p": scrollYProgress } as never}>
        <div aria-hidden className="aw-stage">
          {TABS.map((t, i) => (
            <motion.div
              key={t.id}
              className={`aw-mood aw-mood-${t.id}`}
              data-on={i === active || undefined}
              initial={false}
              animate={{ opacity: i === active ? 1 : 0 }}
              transition={{ duration: reduce ? 0.15 : 0.7, ease: "easeInOut" }}
            >
              <i className="aw-blob aw-blob-a" />
              <i className="aw-blob aw-blob-b" />
              <i className="aw-blob aw-blob-c" />
              <i className="aw-blob aw-blob-d" />
            </motion.div>
          ))}
          <div className="aw-grain" />
          <div className="lp-mesh lp-mesh-glow" />
        </div>

        <div className="aw-stack">
          <p className="lp-mono aw-kicker" data-reveal>
            The app
          </p>

          <div className="aw-lift">
            <div className="aw-window" role="region" aria-label="The Strix app">
              <div className="aw-bar" aria-hidden>
                <span className="aw-dots">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="aw-url">
                  {TABS.map((t, i) => (
                    <motion.span
                      key={t.id}
                      initial={false}
                      animate={{ opacity: i === active ? 1 : 0 }}
                      transition={{ duration: reduce ? 0 : 0.3 }}
                    >
                      {t.url}
                    </motion.span>
                  ))}
                </span>
              </div>
              <div className="aw-view">
                {TABS.map((t, i) => {
                  const on = i === active;
                  return (
                    <motion.div
                      key={t.id}
                      id={`aw-panel-${t.id}`}
                      role="tabpanel"
                      aria-labelledby={`aw-tab-${t.id}`}
                      aria-hidden={!on}
                      inert={!on}
                      className="aw-panel"
                      initial={false}
                      /* The same values with reduced motion (only the duration drops to 0), so the server
                         render and the first client render match. */
                      animate={{
                        opacity: on ? 1 : 0,
                        scale: on ? 1 : 1.02,
                        filter: on ? "blur(0px)" : "blur(8px)",
                      }}
                      transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}
                      style={{ zIndex: on ? 1 : 0 }}
                    >
                      <Image
                        src={t.src}
                        alt={t.alt}
                        fill
                        sizes="(max-width: 1240px) 100vw, 1180px"
                        preload={i === 0}
                        className="object-cover object-top"
                      />
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>

          <div
            className="aw-controls"
            data-reveal
            style={{ "--reveal-delay": "0.1s" } as React.CSSProperties}
          >
            <div role="tablist" aria-label="Screens of the app" className="aw-tabs" onKeyDown={onKeyDown}>
              {TABS.map((t, i) => {
                const on = i === active;
                return (
                  <button
                    key={t.id}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    id={`aw-tab-${t.id}`}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    aria-controls={`aw-panel-${t.id}`}
                    tabIndex={on ? 0 : -1}
                    onClick={() => setActive(i)}
                    className="aw-tab lp-focus"
                    data-active={on || undefined}
                  >
                    {on && (
                      <motion.span
                        layoutId="aw-tab-pill"
                        className="aw-tab-pill"
                        transition={{ duration: reduce ? 0 : 0.4, ease: EASE }}
                      />
                    )}
                    <span className="aw-tab-label">{t.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="aw-caption" aria-live="polite">
              {TABS.map((t, i) => (
                <motion.span
                  key={t.id}
                  aria-hidden={i !== active}
                  initial={false}
                  animate={{ opacity: i === active ? 1 : 0, y: i === active ? 0 : 6 }}
                  transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}
                >
                  {t.caption}
                </motion.span>
              ))}
            </p>
          </div>
        </div>
      </motion.div>
    </Screen>
  );
}
