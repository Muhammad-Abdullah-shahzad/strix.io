"use client";

/**
 * The frame of /login and /signup: no dock, just the owl home link and the soft sunrise rising from the
 * bottom. The light warms while the form is sending (useAuthHeat).
 */
import { createContext, useContext, useState } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "motion/react";
import { EmberField } from "@/components/shell/ember-field";
import { StrixMark } from "@/components/shell/strix-mark";

const HeatContext = createContext<(heat: number) => void>(() => undefined);

/** Set how warm the sunrise is (0–1). */
export const useAuthHeat = () => useContext(HeatContext);

export function AuthFrame({ children }: { children: React.ReactNode }) {
  const [heat, setHeat] = useState(0.3);
  return (
    <MotionConfig reducedMotion="user">
      {/* data-page-gradient: this page keeps the strong orange page gradient (globals.css), like the landing. */}
      <div data-page-gradient className="relative min-h-dvh overflow-x-clip">
        <EmberField heat={heat} />
        <motion.header
          className="relative z-10 flex items-center px-6 pt-6 sm:px-10"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link href="/" className="flex items-center gap-2.5 rounded-full py-1 pr-3" aria-label="Strix home">
            <StrixMark className="size-8" />
            <span className="display text-[19px]">Strix</span>
          </Link>
        </motion.header>
        <HeatContext.Provider value={setHeat}>
          <main className="relative z-10">{children}</main>
        </HeatContext.Provider>
      </div>
    </MotionConfig>
  );
}
