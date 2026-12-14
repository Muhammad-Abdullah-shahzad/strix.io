"use client";

/**
 * React Bits SplashCursor across the landing page: warm orange ink that follows the pointer, fixed
 * behind the content. Only for a mouse or trackpad (never touch), never under reduced motion, and only
 * once the page has loaded and gone idle; the WebGL code is fetched then, not with the page.
 */
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { pageIdle } from "./clip";

const SplashCursor = dynamic(() => import("@/components/reactbits/SplashCursor"), { ssr: false });

export function Splash() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let alive = true;
    const sync = () => {
      if (!fine.matches || calm.matches) return setOn(false);
      void pageIdle().then(() => alive && setOn(fine.matches && !calm.matches));
    };
    sync();
    fine.addEventListener("change", sync);
    calm.addEventListener("change", sync);
    return () => {
      alive = false;
      fine.removeEventListener("change", sync);
      calm.removeEventListener("change", sync);
    };
  }, []);

  if (!on) return null;
  return (
    <SplashCursor
      theme="light"
      rainbow={false}
      colors={["#1e3fd8", "#38bdf8", "#a5d8ff"]}
      intensity={0.45}
      size={0.7}
      force={0.8}
      swirl={2}
      trail={0.8}
      shading={0.6}
      quality="medium"
      clickSplash={false}
      intro={false}
      zIndex={0}
    />
  );
}
