/**
 * A product's screen when the run has no picture of it: its own page drawn on a canvas (name, tagline,
 * feature names, price and call to action, all words from the product's page), so a laptop, monitor or
 * phone in a product story shows the product instead of a blank coloured glow.
 * Wide faces (laptops, monitors) get a web page with a hero and feature cards; tall ones (phones) an app
 * screen with feature rows. One texture per product, face shape and theme, cached.
 */
import * as THREE from "three";
import type { ProductVisual, Theme } from "@strix/shared";

const INK = "#17151C";
const MUTED = "#6F6A78";
const LINE = "#ECEAE6";
const faces = new Map<string, THREE.CanvasTexture>();

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Text cut to fit maxW in at most `lines` lines (the last one with an ellipsis when cut). */
function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, lines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width <= maxW || !cur) cur = next;
    else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  if (out.length <= lines) return out;
  const kept = out.slice(0, lines);
  let last = kept[lines - 1]!;
  while (last.length > 1 && g.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
  kept[lines - 1] = `${last.trimEnd()}…`;
  return kept;
}

/** A small mark in the accent colour with the name's first letter: the product's logo stand-in. */
function mark(
  g: CanvasRenderingContext2D,
  name: string,
  x: number,
  y: number,
  s: number,
  accent: string,
  font: string,
) {
  g.fillStyle = accent;
  rr(g, x, y, s, s, s * 0.28);
  g.fill();
  g.fillStyle = "#FFFFFF";
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText((name.trim()[0] ?? "•").toUpperCase(), x + s / 2, y + s / 2 + s * 0.04);
  g.textAlign = "left";
  g.textBaseline = "top";
}

function tick(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, accent: string) {
  g.fillStyle = accent;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#FFFFFF";
  g.lineWidth = r * 0.28;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(cx - r * 0.45, cy + r * 0.02);
  g.lineTo(cx - r * 0.1, cy + r * 0.36);
  g.lineTo(cx + r * 0.5, cy - r * 0.38);
  g.stroke();
}

/** The product's page for a face `aspect` (width / height) wide. */
export function productScreenTexture(
  product: ProductVisual,
  aspect: number,
  theme: Theme,
): THREE.CanvasTexture {
  const wide = aspect >= 1;
  const key = JSON.stringify([
    product.name,
    product.tagline ?? null,
    product.features ?? [],
    product.price,
    product.cta ?? null,
    wide ? aspect.toFixed(2) : "tall",
    theme.accent,
    theme.fontDisplay,
    theme.fontBody,
  ]);
  const hit = faces.get(key);
  if (hit) return hit;

  const W = wide ? 1280 : 600;
  const H = Math.round(W / (wide ? aspect : Math.min(aspect, 0.75)));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  const display = (s: number) =>
    `700 ${Math.round(s)}px "${theme.fontDisplay}", "${theme.fontBody}", sans-serif`;
  const body = (s: number, w = 600) => `${w} ${Math.round(s)}px "${theme.fontBody}", sans-serif`;
  const accent = theme.accent;
  const features = (product.features ?? []).filter(Boolean);
  const cta = product.cta?.trim() || null;
  g.textBaseline = "top";
  g.fillStyle = "#FFFFFF";
  g.fillRect(0, 0, W, H);

  if (wide) {
    // Browser bar.
    const bar = Math.round(H * 0.09);
    g.fillStyle = "#F3F2F0";
    g.fillRect(0, 0, W, bar);
    ["#E26D5C", "#E8B84A", "#6CC27A"].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(bar * 0.55 + i * bar * 0.42, bar / 2, bar * 0.13, 0, Math.PI * 2);
      g.fill();
    });
    g.fillStyle = "#FFFFFF";
    rr(g, W * 0.3, bar * 0.2, W * 0.4, bar * 0.6, bar * 0.3);
    g.fill();
    g.fillStyle = MUTED;
    g.font = body(bar * 0.32, 500);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(product.name, W / 2, bar / 2 + 1, W * 0.36);
    g.textAlign = "left";
    g.textBaseline = "top";

    // Nav: the mark and the name, the call to action on the right.
    const pad = W * 0.05;
    const navY = bar + H * 0.05;
    const ms = H * 0.075;
    mark(g, product.name, pad, navY, ms, accent, display(ms * 0.62));
    g.fillStyle = INK;
    g.font = display(ms * 0.62);
    g.textBaseline = "middle";
    g.fillText(product.name, pad + ms * 1.3, navY + ms / 2 + 2, W * 0.4);
    if (cta) {
      g.font = body(ms * 0.38, 700);
      const bw = g.measureText(cta).width + ms * 0.9;
      g.fillStyle = accent;
      rr(g, W - pad - bw, navY + ms * 0.1, bw, ms * 0.8, ms * 0.4);
      g.fill();
      g.fillStyle = "#FFFFFF";
      g.textAlign = "center";
      g.fillText(cta, W - pad - bw / 2, navY + ms / 2 + 1);
      g.textAlign = "left";
    }
    g.textBaseline = "top";

    // Hero: the tagline big on the left, features as cards on the right.
    const top = navY + ms + H * 0.07;
    const leftW = features.length ? W * 0.46 : W - pad * 2;
    let y = top;
    const tagline = product.tagline?.trim() || product.name;
    const ts = H * 0.085;
    g.fillStyle = INK;
    g.font = display(ts);
    for (const line of wrap(g, tagline, leftW, 3)) {
      g.fillText(line, pad, y);
      y += ts * 1.15;
    }
    y += H * 0.03;
    if (product.price) {
      g.font = body(H * 0.038, 700);
      const bw = g.measureText(product.price).width + H * 0.05;
      g.fillStyle = accent;
      g.globalAlpha = 0.16;
      rr(g, pad, y, bw, H * 0.065, H * 0.0325);
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = INK;
      g.textBaseline = "middle";
      g.fillText(product.price, pad + H * 0.025, y + H * 0.0335);
      g.textBaseline = "top";
      y += H * 0.065 + H * 0.035;
    }
    if (cta) {
      g.font = body(H * 0.042, 700);
      const bw = Math.min(leftW, g.measureText(cta).width + H * 0.12);
      g.fillStyle = accent;
      rr(g, pad, y, bw, H * 0.09, H * 0.045);
      g.fill();
      g.fillStyle = "#FFFFFF";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(cta, pad + bw / 2, y + H * 0.046, bw - H * 0.04);
      g.textAlign = "left";
      g.textBaseline = "top";
    }

    if (features.length) {
      const x0 = W * 0.56;
      const cw = W - pad - x0;
      const gap = H * 0.025;
      const n = Math.min(4, features.length);
      const ch = Math.min(H * 0.15, (H - top - pad * 0.6 - gap * (n - 1)) / n);
      features.slice(0, n).forEach((f, i) => {
        const cy = top + i * (ch + gap);
        g.fillStyle = "#FAF9F7";
        rr(g, x0, cy, cw, ch, ch * 0.22);
        g.fill();
        g.strokeStyle = LINE;
        g.lineWidth = 2;
        g.stroke();
        tick(g, x0 + ch * 0.5, cy + ch / 2, ch * 0.22, accent);
        g.fillStyle = INK;
        g.font = body(Math.min(ch * 0.3, H * 0.042), 700);
        g.textBaseline = "middle";
        g.fillText(wrap(g, f, cw - ch * 1.05, 1)[0] ?? "", x0 + ch * 0.95, cy + ch / 2 + 1);
        g.textBaseline = "top";
      });
    }
  } else {
    // App screen: status strip, the mark and name, the tagline, feature rows, the call to action.
    const pad = W * 0.08;
    g.fillStyle = "#EFEDEA";
    rr(g, W / 2 - 70, 18, 140, 12, 6);
    g.fill();
    let y = 70;
    const ms = 64;
    mark(g, product.name, pad, y, ms, accent, display(40));
    g.fillStyle = INK;
    g.font = display(40);
    g.textBaseline = "middle";
    g.fillText(product.name, pad + ms + 20, y + ms / 2 + 2, W - pad * 2 - ms - 20);
    g.textBaseline = "top";
    y += ms + 44;
    const tagline = product.tagline?.trim();
    if (tagline) {
      g.font = display(50);
      for (const line of wrap(g, tagline, W - pad * 2, 3)) {
        g.fillText(line, pad, y);
        y += 58;
      }
      y += 26;
    }
    const buttonH = cta ? 96 : 0;
    const rowH = 92;
    const rows = Math.max(0, Math.min(features.length, Math.floor((H - y - buttonH - pad - 20) / rowH)));
    features.slice(0, rows).forEach((f, i) => {
      const ry = y + i * rowH;
      g.fillStyle = "#FAF9F7";
      rr(g, pad, ry, W - pad * 2, rowH - 16, 22);
      g.fill();
      tick(g, pad + 40, ry + (rowH - 16) / 2, 18, accent);
      g.fillStyle = INK;
      g.font = body(32, 700);
      g.textBaseline = "middle";
      g.fillText(wrap(g, f, W - pad * 2 - 90, 1)[0] ?? "", pad + 74, ry + (rowH - 16) / 2 + 1);
      g.textBaseline = "top";
    });
    if (cta) {
      const by = H - pad - buttonH;
      g.fillStyle = accent;
      rr(g, pad, by, W - pad * 2, buttonH, buttonH / 2);
      g.fill();
      g.fillStyle = "#FFFFFF";
      g.font = display(38);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(cta, W / 2, by + buttonH / 2 + 2, W - pad * 3);
      g.textAlign = "left";
      g.textBaseline = "top";
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  faces.set(key, tex);
  return tex;
}
