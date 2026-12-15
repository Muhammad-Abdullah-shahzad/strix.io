"use client";

/**
 * The split screen of log-in, sign-up and onboarding. Left: white, the Strix mark and name at the top,
 * then the form or the step, centred. Right (from 1024px): the landing's black night with its faint dot
 * grid and the wave-text rings, inset as a rounded panel. On phones only the left half shows.
 */
import Link from "next/link";
import { motion } from "motion/react";
import { StrixMark } from "@/components/shell/strix-mark";
import { WaveRings } from "./wave-rings";

const EASE = [0.22, 1, 0.36, 1] as const;
/** The landing's night: #090802 with a 1px dot every 26px (as .app-frame in globals.css). */
const NIGHT =
  "radial-gradient(circle at center, rgb(255 255 255 / 7%) 0.75px, transparent 1.25px) 0 0 / 26px 26px, #090802";

export function SplitFrame({ children, heat }: { children: React.ReactNode; heat?: number }) {
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-2">
      <div className="relative flex min-h-dvh min-w-0 flex-col px-5 sm:px-10 xl:px-16">
        <motion.header
          className="flex h-20 shrink-0 items-center"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
        >
          <Link
            href="/"
            className="-ml-1 flex items-center gap-2.5 rounded-full py-1 pr-3 pl-1 outline-none focus-visible:ring-2 focus-visible:ring-orange"
            aria-label="Strix home"
          >
            <StrixMark className="size-8" />
            <span className="display text-[19px] text-foreground">Strix</span>
          </Link>
        </motion.header>
        <main className="flex flex-1 flex-col justify-center pt-4 pb-14">{children}</main>
      </div>

      <div className="sticky top-0 hidden h-dvh p-3 pl-0 lg:block">
        <motion.aside
          aria-hidden
          className="relative size-full overflow-hidden rounded-[24px]"
          style={{ background: NIGHT }}
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <WaveRings heat={heat} className="absolute inset-0 size-full font-mono" />
          {/* A soft dark centre, so the faint inner rings read as depth. */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(closest-side,rgb(9_8_2/55%),transparent)]" />
          <p className="absolute bottom-6 left-7 font-mono text-[11px] tracking-[0.18em] text-white/45 uppercase">
            Strix · Video studio
          </p>
        </motion.aside>
      </div>
    </div>
  );
}
