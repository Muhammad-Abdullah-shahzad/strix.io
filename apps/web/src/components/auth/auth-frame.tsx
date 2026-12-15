"use client";

/**
 * The frame of /login and /signup: the split screen (split-frame.tsx), the form on the white half and the
 * wave-text rings on the black one. The rings brighten while the form is sending (useAuthHeat).
 */
import { createContext, useContext, useState } from "react";
import { MotionConfig } from "motion/react";
import { SplitFrame } from "./split-frame";

const HeatContext = createContext<(heat: number) => void>(() => undefined);

/** Set how bright the rings are (0–1). */
export const useAuthHeat = () => useContext(HeatContext);

export function AuthFrame({ children }: { children: React.ReactNode }) {
  const [heat, setHeat] = useState(0.3);
  return (
    <MotionConfig reducedMotion="user">
      <HeatContext.Provider value={setHeat}>
        <SplitFrame heat={heat}>{children}</SplitFrame>
      </HeatContext.Provider>
    </MotionConfig>
  );
}
