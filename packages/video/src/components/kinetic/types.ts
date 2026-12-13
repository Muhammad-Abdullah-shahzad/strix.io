import type { KineticComponent, KineticPropsOf, Theme } from "@strix/shared";
import type { Layout, Rect } from "../../layout";

/** What every kinetic component gets besides its own props. */
export type SceneContext = {
  theme: Theme;
  /** Content box in frame coordinates (already excludes the kicker chip and the caption band). */
  box: Rect;
  layout: Layout;
  /** Scene length; components pace reveals with it (1.5 s … 12 s+). */
  durationInFrames: number;
  seed: number;
  sceneIndex: number;
  /** Global brand handle (VideoProps.handle), used by Outro when the scene has none. */
  brandHandle?: string | null;
};

export type KineticSceneProps<C extends KineticComponent> = KineticPropsOf<C> & SceneContext;
