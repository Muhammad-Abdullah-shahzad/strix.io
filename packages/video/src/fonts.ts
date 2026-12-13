/**
 * Registers the bundled fonts with @remotion/fonts `loadFont` (each call holds a delayRender until the
 * file is loaded, so no frame is captured with a fallback font). Browser/Remotion-bundle only: imports
 * woff2 files through the bundler. Node code should import FONT_FAMILIES from "./font-families".
 */
import { useEffect, useRef, useState } from "react";
import { continueRender, delayRender } from "remotion";
import { loadFont } from "@remotion/fonts";
import antonLatin from "@fontsource/anton/files/anton-latin-400-normal.woff2";
import antonLatinExt from "@fontsource/anton/files/anton-latin-ext-400-normal.woff2";
import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2";
import interLatinExt from "@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2";
import groteskLatin from "@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2";
import groteskLatinExt from "@fontsource-variable/space-grotesk/files/space-grotesk-latin-ext-wght-normal.woff2";
import { FONT_FAMILIES, FONT_INFO } from "./font-families";

export { FONT_FAMILIES, FONT_INFO, fontStack } from "./font-families";

const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF";

const FILES: Record<(typeof FONT_FAMILIES)[number], { latin: string; latinExt: string }> = {
  Anton: { latin: antonLatin, latinExt: antonLatinExt },
  Inter: { latin: interLatin, latinExt: interLatinExt },
  "Space Grotesk": { latin: groteskLatin, latinExt: groteskLatinExt },
};

let ready = false;

/** Resolves when every bundled font face is loaded and registered. */
export const fontsReady: Promise<void> = Promise.all(
  FONT_FAMILIES.flatMap((family) => {
    const [lo, hi] = FONT_INFO[family].weights;
    const weight = lo === hi ? String(lo) : `${lo} ${hi}`;
    const files = FILES[family];
    return [
      loadFont({ family, url: files.latin, weight, unicodeRange: LATIN, format: "woff2" }),
      loadFont({ family, url: files.latinExt, weight, unicodeRange: LATIN_EXT, format: "woff2" }),
    ];
  }),
).then(() => {
  ready = true;
});

/**
 * False until fonts are loaded. Components that measure text (fitText) must not render before that,
 * otherwise measurements would be taken with a fallback font. Holds its own delayRender so the frame
 * is only captured after the re-render with real fonts.
 */
export function useFontsReady(): boolean {
  const [isReady, setReady] = useState(ready);
  const [handle] = useState(() => (ready ? null : delayRender("Waiting for Strix fonts")));
  const released = useRef(false);
  useEffect(() => {
    if (isReady) return;
    let alive = true;
    fontsReady.then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [isReady]);
  useEffect(() => {
    const release = () => {
      if (handle !== null && !released.current) {
        released.current = true;
        continueRender(handle);
      }
    };
    if (isReady) release();
    return release;
  }, [isReady, handle]);
  return isReady;
}
