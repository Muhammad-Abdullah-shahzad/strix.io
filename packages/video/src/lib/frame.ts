import { createContext, useContext } from "react";
import { useCurrentFrame } from "remotion";

/**
 * Lets a parent pin the frame its children see (e.g. the thumbnail shows a component in its settled
 * state). Remotion clamps useCurrentFrame() to the composition length, so <Freeze> can't do this
 * inside a 1-frame still.
 */
export const FrameOverride = createContext<number | null>(null);

/** useCurrentFrame(), unless a FrameOverride provider pins it. */
export function useSceneFrame(): number {
  const frame = useCurrentFrame();
  const pinned = useContext(FrameOverride);
  return pinned ?? frame;
}
