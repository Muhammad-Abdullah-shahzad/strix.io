/**
 * A product-screen scene in 3D (stage.screen, product videos): instead of the actors, a phone or laptop
 * fills the frame in front of the scene's set (dimmed behind it), turning slowly while the screen fills in:
 * the product's name, its picture, then the lines one by one, the price badge and the call to action.
 * Every word comes from the storyboard's screen, which the engine checks against the product's page.
 * The screen is a canvas texture, one per state (how many lines are showing), cached.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, useVideoConfig } from "remotion";
import type { ProductVisual, StageScreen, Theme } from "@strix/shared";
import { useSceneFrame } from "../../lib/frame";
import { fadeIn, lerp, springAt } from "../../lib/motion";
import { Chip, chipHeight } from "../../ui/surfaces";
import { chipText } from "../../cartoon/stage/OverlayCard";
import { pictureById, pictureAt, ProductContext, useProduct } from "../../product/context";
import { readPicture, type LoadedPicture } from "../../product/texture";
import { Box, Halo, LookCtx, mat } from "../characters/parts";
import { World3D } from "../world";
import { Canvas3D } from "./Canvas3D";
import type { Rig } from "./camera";
import type { Scene3DProps } from "./Scene3D";

const BODY_DARK = "#1E1C24";
const INK = "#17151C";
const MUTED = "#8A8592";
const PLANE = new THREE.PlaneGeometry(1, 1);

/** Device size in metres: the screen (w × h) and the body around it. */
function deviceSize(device: StageScreen["device"]): {
  w: number;
  h: number;
  bodyW: number;
  bodyH: number;
  px: [number, number];
} {
  return device === "laptop"
    ? { w: 1.28, h: 0.8, bodyW: 1.36, bodyH: 0.88, px: [1280, 800] }
    : { w: 0.5, h: 1.04, bodyW: 0.55, bodyH: 1.1, px: [600, 1248] };
}

/* ---------- The screen's picture (canvas) ---------- */

const screens = new Map<string, THREE.CanvasTexture>();

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Text cut to fit maxW (with an ellipsis), in at most `lines` lines; returns the lines. */
function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, lines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width <= maxW) cur = next;
    else {
      if (cur) out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  if (out.length > lines) {
    const kept = out.slice(0, lines);
    let last = kept[lines - 1]!;
    while (last.length > 1 && g.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
    kept[lines - 1] = `${last}…`;
    return kept;
  }
  return out;
}

function drawCover(
  g: CanvasRenderingContext2D,
  pic: LoadedPicture,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const img = pic.img;
  const a = w / h;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  let sx = 0;
  let sy = 0;
  if (pic.aspect > a) {
    sw = sh * a;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = sw / a;
    sy = (img.naturalHeight - sh) / 2;
  }
  g.save();
  roundRect(g, x, y, w, h, r);
  g.clip();
  g.fillStyle = "#F1EEE9";
  g.fillRect(x, y, w, h);
  g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  g.restore();
}

/**
 * Where a product picture would go when there is none: an accent-tinted panel with the product's mark, name,
 * tagline and price (words from its page), so the screen never shows a half-empty white page.
 */
function drawBrandPanel(
  g: CanvasRenderingContext2D,
  product: ProductVisual,
  theme: Theme,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const display = (s: number) =>
    `700 ${Math.round(s)}px "${theme.fontDisplay}", "${theme.fontBody}", sans-serif`;
  const body = (s: number) => `600 ${Math.round(s)}px "${theme.fontBody}", sans-serif`;
  g.save();
  roundRect(g, x, y, w, h, r);
  g.clip();
  g.fillStyle = "#FFFFFF";
  g.fillRect(x, y, w, h);
  g.fillStyle = theme.accent;
  g.globalAlpha = 0.14;
  g.fillRect(x, y, w, h);
  // Two soft circles in the accent: depth without a picture.
  g.globalAlpha = 0.18;
  g.beginPath();
  g.arc(x + w * 0.92, y + h * 0.12, Math.min(w, h) * 0.42, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 0.1;
  g.beginPath();
  g.arc(x + w * 0.08, y + h * 0.95, Math.min(w, h) * 0.36, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  const pad = Math.min(w, h) * 0.1;
  const tall = h > w;
  const ms = Math.min(w, h) * (tall ? 0.3 : 0.22);
  let cy = tall ? y + pad : y + h * 0.18;
  g.fillStyle = theme.accent;
  roundRect(g, x + pad, cy, ms, ms, ms * 0.28);
  g.fill();
  g.fillStyle = "#FFFFFF";
  g.font = display(ms * 0.6);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText((product.name.trim()[0] ?? "").toUpperCase(), x + pad + ms / 2, cy + ms / 2 + ms * 0.04);
  g.textAlign = "left";
  g.textBaseline = "top";
  const innerW = w - pad * 2;
  if (tall) {
    g.fillStyle = INK;
    g.font = display(ms * 0.42);
    g.fillText(
      wrap(g, product.name, innerW - ms - pad * 0.6, 1)[0] ?? "",
      x + pad + ms + pad * 0.6,
      cy + ms * 0.26,
    );
    cy += ms + pad * 0.6;
  } else {
    cy += ms + pad * 0.7;
    g.fillStyle = INK;
    g.font = display(Math.min(w, h) * 0.13);
    g.fillText(wrap(g, product.name, innerW, 1)[0] ?? "", x + pad, cy);
    cy += Math.min(w, h) * 0.17;
  }
  const tagline = product.tagline?.trim();
  if (tagline) {
    const ts = Math.min(w, h) * (tall ? 0.085 : 0.07);
    g.fillStyle = MUTED;
    g.font = body(ts);
    for (const line of wrap(g, tagline, innerW, 3)) {
      if (cy + ts > y + h - pad) break;
      g.fillText(line, x + pad, cy);
      cy += ts * 1.25;
    }
  }
  if (product.price) {
    const ps = Math.min(w, h) * 0.06;
    g.font = body(ps);
    const bw = g.measureText(product.price).width + ps * 1.4;
    const by = y + h - pad - ps * 1.8;
    if (by > cy) {
      g.fillStyle = INK;
      roundRect(g, x + pad, by, bw, ps * 1.8, ps * 0.9);
      g.fill();
      g.fillStyle = "#FFFFFF";
      g.textBaseline = "middle";
      g.fillText(product.price, x + pad + ps * 0.7, by + ps * 0.92);
      g.textBaseline = "top";
    }
  }
  g.restore();
}

/** The screen as a texture, with the first `shown` lines visible (the rest as faint placeholders). */
function screenTexture(
  screen: StageScreen,
  shown: number,
  pic: LoadedPicture | null,
  theme: Theme,
  product: ProductVisual | null = null,
): THREE.CanvasTexture {
  // No picture: the product's own panel takes its place.
  const panel = !pic && product ? product : null;
  const key = JSON.stringify([
    screen,
    shown,
    pic?.img.src ?? null,
    panel ? [panel.name, panel.tagline ?? null, panel.price] : null,
    theme.accent,
    theme.fontDisplay,
    theme.fontBody,
  ]);
  const hit = screens.get(key);
  if (hit) return hit;
  const [W, H] = deviceSize(screen.device).px;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  const display = `700 {s}px "${theme.fontDisplay}", "${theme.fontBody}", sans-serif`;
  const body = `600 {s}px "${theme.fontBody}", sans-serif`;
  const font = (f: string, s: number) => f.replace("{s}", String(Math.round(s)));
  g.fillStyle = "#FFFFFF";
  g.fillRect(0, 0, W, H);
  const wide = screen.device === "laptop";
  const pad = wide ? 56 : 44;

  // Picture block: left half on a laptop, a band under the title on a phone.
  const visual = Boolean(pic || panel);
  const textX = wide && visual ? W * 0.52 : pad;
  const textW = (wide && visual ? W * 0.48 : W) - pad * 2 + (wide && visual ? pad : 0);
  let y = wide ? pad + 8 : pad + 36;
  if (!wide) {
    // Phone status strip.
    g.fillStyle = "#EFEDEA";
    roundRect(g, W / 2 - 70, 18, 140, 12, 6);
    g.fill();
  }

  // Title.
  g.fillStyle = INK;
  g.textBaseline = "top";
  const titleSize = wide ? 62 : 58;
  g.font = font(display, titleSize);
  for (const line of wrap(g, screen.title, textW, 2)) {
    g.fillText(line, textX, y);
    y += titleSize * 1.12;
  }
  // Badge.
  if (screen.badge) {
    y += 10;
    g.font = font(body, wide ? 34 : 34);
    const bw = Math.min(textW, g.measureText(screen.badge).width + 44);
    g.fillStyle = theme.accent;
    roundRect(g, textX, y, bw, 56, 28);
    g.fill();
    g.fillStyle = "#FFFFFF";
    g.fillText(screen.badge, textX + 22, y + 11, bw - 44);
    y += 56;
  }
  y += wide ? 34 : 28;

  if (pic) {
    if (wide) drawCover(g, pic, pad, pad, W * 0.5 - pad * 1.5, H - pad * 2, 28);
    else {
      const ph = Math.min(H * 0.34, (W - pad * 2) / Math.max(0.6, pic.aspect));
      drawCover(g, pic, pad, y, W - pad * 2, ph, 30);
      y += ph + 30;
    }
  } else if (panel) {
    if (wide) drawBrandPanel(g, panel, theme, pad, pad, W * 0.5 - pad * 1.5, H - pad * 2, 28);
    else {
      const ph = H * 0.22;
      drawBrandPanel(g, panel, theme, pad, y, W - pad * 2, ph, 30);
      y += ph + 30;
    }
  }

  // Lines, with a check in the accent colour; placeholders for the ones still to come.
  const rowH = wide ? 74 : 82;
  const lineSize = wide ? 34 : 36;
  const buttonH = screen.button ? (wide ? 84 : 96) : 0;
  const maxRows = Math.max(0, Math.floor((H - pad - buttonH - 24 - y) / rowH));
  screen.lines.slice(0, maxRows).forEach((line, i) => {
    const ry = y + i * rowH;
    if (i < shown) {
      g.fillStyle = theme.accent;
      g.beginPath();
      g.arc(textX + 20, ry + rowH / 2 - 4, 18, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#FFFFFF";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(textX + 11, ry + rowH / 2 - 4);
      g.lineTo(textX + 18, ry + rowH / 2 + 4);
      g.lineTo(textX + 30, ry + rowH / 2 - 12);
      g.stroke();
      g.fillStyle = INK;
      g.font = font(body, lineSize);
      g.fillText(wrap(g, line, textW - 56, 1)[0] ?? "", textX + 54, ry + rowH / 2 - lineSize / 2 - 4);
    } else {
      g.fillStyle = "#F0EEEA";
      roundRect(g, textX, ry + rowH / 2 - 16, textW * (0.55 + (0.3 * ((i * 37) % 10)) / 10), 24, 12);
      g.fill();
    }
  });

  if (screen.button) {
    const by = H - pad - buttonH;
    g.fillStyle = theme.accent;
    roundRect(g, textX, by, textW, buttonH, buttonH / 2);
    g.fill();
    g.fillStyle = "#FFFFFF";
    g.font = font(display, wide ? 36 : 40);
    g.textAlign = "center";
    g.fillText(
      wrap(g, screen.button, textW - 40, 1)[0] ?? "",
      textX + textW / 2,
      by + buttonH / 2 - (wide ? 20 : 22),
    );
    g.textAlign = "left";
  } else if (!pic && !screen.lines.length) {
    g.fillStyle = MUTED;
    g.font = font(body, 30);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (screens.size > 96) screens.clear();
  screens.set(key, tex);
  return tex;
}

/* ---------- The device ---------- */

const Device: React.FC<{ screen: StageScreen; shown: number; theme: Theme }> = ({ screen, shown, theme }) => {
  const product = useProduct();
  const pic = readPicture(
    (pictureById(product, screen.picture) ?? (screen.picture ? null : pictureAt(product, 0)))?.url,
  );
  const d = deviceSize(screen.device);
  const tex = screenTexture(screen, shown, pic, theme, product);
  const face = (
    <mesh
      geometry={PLANE}
      material={mat("toon", "#FFFFFF", { map: tex, raw: true, basic: true })}
      scale={[d.w, d.h, 1]}
      position={[0, 0, 0.032]}
    />
  );
  if (screen.device === "laptop") {
    return (
      <group>
        <Box s={[d.bodyW, d.bodyH, 0.05]} c={BODY_DARK} round={0.025} />
        {face}
        <group position={[0, -d.bodyH / 2, 0.02]} rotation={[-1.32, 0, 0]}>
          <Box
            s={[d.bodyW * 1.02, 0.42, 0.035]}
            p={[0, -0.21, 0]}
            c="#C9CED6"
            round={0.02}
            o={{ metal: 0.3, rough: 0.4 }}
          />
        </group>
      </group>
    );
  }
  return (
    <group>
      <Box s={[d.bodyW, d.bodyH, 0.06]} c={BODY_DARK} round={0.05} />
      {face}
    </group>
  );
};

/* ---------- The scene ---------- */

export const ScreenShot3D: React.FC<Scene3DProps & { screen: StageScreen; stageHalfWidth: number }> = ({
  scene,
  stage,
  look,
  theme,
  cl,
  seed,
  screen,
  stageHalfWidth,
}) => {
  const frame = useSceneFrame();
  const { fps, width, height } = useVideoConfig();
  const product = useProduct();
  const dur = scene.durationInFrames;
  const u = cl.layout.scale;
  const sf = cl.plain;
  const text = chipText(scene);
  const chipH = text ? chipHeight(u) : 0;
  const top = sf.bubbleSafe.y + (text ? chipH + 24 * u : 12 * u);
  const bottom = sf.groundY - 10 * u;

  const d = deviceSize(screen.device);
  const deviceY = 1.3;
  const deviceZ = 0.7;
  const fov = width > height * 1.2 ? 30 : height > width * 1.2 ? 38 : 34;
  // Distance so the device fills the band between the chip and the captions (or 86% of the width).
  const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const bandH = Math.max(80, bottom - top);
  const ppmWanted = Math.min((bandH * 0.92) / d.bodyH, (width * 0.86) / d.bodyW);
  const dist = height / (2 * tan * ppmWanted);
  const centrePx = (top + bottom) / 2;

  // Motion: rises in, turns from one side to almost square, floats; the camera eases in a touch.
  const t = Math.max(0, Math.min(1, frame / Math.max(1, dur - 1)));
  const enter = springAt(frame, fps, 0, "pop");
  const turn = lerp(frame, [0, dur], [0.38, -0.1], Easing.inOut(Easing.cubic));
  const float = Math.sin((frame / fps) * 1.6 + (seed % 7)) * 0.012;
  const push = 1.04 - 0.06 * Easing.inOut(Easing.cubic)(t);
  const rig: Rig = useMemo(
    () => ({
      width,
      height,
      fov,
      x: 0,
      y: deviceY,
      z: deviceZ + dist * push,
      offX: 0,
      offY: height / 2 - centrePx,
      near: 0.05,
    }),
    [width, height, fov, dist, push, centrePx],
  );

  // Lines arrive one by one over the middle of the scene.
  const n = screen.lines.length;
  const shown = n === 0 ? 0 : Math.min(n, Math.max(0, Math.floor(((frame / dur - 0.16) / 0.6) * n) + 1));

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Canvas3D width={width} height={height} rig={rig}>
        <ProductContext.Provider value={product}>
          <World3D
            look={look}
            set={stage.set}
            time={stage.time}
            stageHalfWidth={stageHalfWidth}
            frame={frame}
            fps={fps}
            absFrame={scene.startFrame + frame}
            seed={seed}
            theme={theme}
          />
          <LookCtx.Provider value={look}>
            {/* The set behind, dimmed so the device reads first. */}
            <mesh
              geometry={PLANE}
              material={mat(look, "#0B0A10", { basic: true, opacity: 0.42, raw: true })}
              position={[0, deviceY, deviceZ - 0.6]}
              scale={[60, 60, 1]}
            />
            <Halo p={[0, deviceY, deviceZ - 0.3]} size={d.bodyH * 1.5} color={theme.accent} strength={0.6} />
            <group
              position={[0, deviceY - (1 - enter) * 0.5 + float, deviceZ]}
              rotation={[0.04 * Math.sin(frame / 24), turn, 0]}
              scale={0.86 + 0.14 * enter}
            >
              <Device screen={screen} shown={shown} theme={theme} />
            </group>
          </LookCtx.Provider>
        </ProductContext.Provider>
      </Canvas3D>
      {text ? (
        <div
          style={{
            position: "absolute",
            left: sf.bubbleSafe.x,
            top: sf.bubbleSafe.y,
            width: sf.bubbleSafe.width,
            display: "flex",
            justifyContent: "center",
            opacity: fadeIn(frame, 0, 5),
            transform: `translateY(${(1 - springAt(frame, fps, 0, "pop")) * -16 * u}px)`,
          }}
        >
          <Chip theme={theme} text={text} scale={u} maxWidth={sf.bubbleSafe.width} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
