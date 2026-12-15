/**
 * Clothing textures for the blocky avatar, drawn in code on canvases and cached (after the owner's
 * reference avatar: fabric gradients, seams, cuffs, ribbed hems, pockets, stitching, small logos).
 * One texture per (part, outfit, colours); nothing is redrawn per frame.
 */
import * as THREE from "three";
import type { CastMember } from "@strix/shared";

const cache = new Map<string, THREE.CanvasTexture>();
export function canvasTex(
  key: string,
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

export const shade = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

const fabric = (g: CanvasRenderingContext2D, w: number, h: number, c: string) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, shade(c, 1.04));
  gr.addColorStop(1, shade(c, 0.9));
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
};
const stitch = (g: CanvasRenderingContext2D, c: string, pts: number[]) => {
  g.strokeStyle = shade(c, 0.78);
  g.lineWidth = 4;
  g.setLineDash([10, 7]);
  g.beginPath();
  g.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.stroke();
  g.setLineDash([]);
};
const hem = (g: CanvasRenderingContext2D, w: number, h: number, c: string, px = 40) => {
  g.fillStyle = shade(c, 0.8);
  g.fillRect(0, h - px, w, px);
  g.strokeStyle = shade(c, 0.68);
  g.lineWidth = 3;
  for (let x = 8; x < w; x += 16) {
    g.beginPath();
    g.moveTo(x, h - px + 2);
    g.lineTo(x, h);
    g.stroke();
  }
};
const neck = (g: CanvasRenderingContext2D, skin: string, c: string, rx = 88, ry = 60) => {
  g.fillStyle = skin;
  g.beginPath();
  g.ellipse(256, -8, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = shade(c, 0.8);
  g.lineWidth = 14;
  g.beginPath();
  g.ellipse(256, -8, rx + 6, ry + 6, 0, 0, Math.PI);
  g.stroke();
};
const belt = (g: CanvasRenderingContext2D, y: number, c: string, buckle: string | null, h = 34) => {
  g.fillStyle = c;
  g.fillRect(0, y, 512, h);
  g.fillStyle = shade(c, 0.75);
  g.fillRect(0, y + h - 5, 512, 5);
  if (buckle) {
    g.strokeStyle = buckle;
    g.lineWidth = 7;
    g.strokeRect(232, y + 3, 48, h - 6);
  }
};
const buttons = (g: CanvasRenderingContext2D, x: number, ys: number[], c: string, r = 10) => {
  for (const y of ys) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(c, 0.7);
    g.beginPath();
    g.arc(x, y, r * 0.4, 0, Math.PI * 2);
    g.fill();
  }
};
const pocket = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  flap = true,
) => {
  g.fillStyle = shade(c, 0.92);
  g.fillRect(x, y, w, h);
  stitch(g, c, [x, y, x + w, y, x + w, y + h, x, y + h, x, y]);
  if (flap) {
    g.fillStyle = shade(c, 0.84);
    g.fillRect(x - 4, y - 4, w + 8, h * 0.32);
  }
};

export type ClothSpec = {
  outfit: CastMember["outfit"];
  feminine: boolean;
  torso: string;
  cloth: string;
  second: string;
  skin: string;
  metal: string;
  accent: string;
  accentAlt: string;
  /** Casual wear: a hoodie (true) or a tee with a small logo. */
  hoodie: boolean;
};

const key = (s: ClothSpec) =>
  `${s.outfit}|${s.hoodie ? 1 : 0}|${s.feminine ? 1 : 0}|${s.torso}|${s.cloth}|${s.second}|${s.skin}|${s.metal}|${s.accent}|${s.accentAlt}`;

/** Torso front (512 × 512, the front face of the 2 × 2 torso block). */
export function torsoFront(s: ClothSpec): THREE.CanvasTexture {
  return canvasTex(`bt-front|${key(s)}`, 512, 512, (g, w, h) => {
    const c = s.torso;
    fabric(g, w, h, c);
    g.lineCap = "round";
    g.lineJoin = "round";
    switch (s.outfit) {
      case "casual": {
        if (s.hoodie) {
          // hood rim, drawstrings with aglets, kangaroo pocket, ribbed hem
          g.fillStyle = shade(c, 0.78);
          g.beginPath();
          g.ellipse(256, -6, 118, 82, 0, 0, Math.PI);
          g.fill();
          g.fillStyle = s.skin;
          g.beginPath();
          g.ellipse(256, -10, 92, 60, 0, 0, Math.PI);
          g.fill();
          g.strokeStyle = "#F4F1EA";
          g.lineWidth = 9;
          for (const x of [222, 290]) {
            g.beginPath();
            g.moveTo(x, 60);
            g.quadraticCurveTo(x + (x < 256 ? -4 : 4), 130, x + (x < 256 ? -2 : 2), 196);
            g.stroke();
            g.fillStyle = "#D9D4C8";
            g.fillRect(x - 7 + (x < 256 ? -2 : 2), 192, 14, 26);
          }
          g.fillStyle = shade(c, 0.9);
          g.beginPath();
          g.moveTo(120, 300);
          g.lineTo(392, 300);
          g.lineTo(430, 452);
          g.lineTo(82, 452);
          g.closePath();
          g.fill();
          stitch(g, c, [120, 300, 392, 300, 430, 452]);
          stitch(g, c, [120, 300, 82, 452]);
          g.strokeStyle = shade(c, 0.7);
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(132, 316);
          g.lineTo(104, 440);
          g.moveTo(380, 316);
          g.lineTo(408, 440);
          g.stroke();
          hem(g, w, h, c, 52);
        } else {
          neck(g, s.skin, c);
          g.fillStyle = s.accent;
          g.beginPath();
          g.arc(160, 190, 44, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "#ffffff";
          g.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
            const r = i % 2 ? 12 : 30;
            const x = 160 + Math.cos(a) * r;
            const y = 190 + Math.sin(a) * r;
            if (i === 0) g.moveTo(x, y);
            else g.lineTo(x, y);
          }
          g.closePath();
          g.fill();
          hem(g, w, h, c);
        }
        break;
      }
      case "suit": {
        g.fillStyle = "#F3F5F7";
        g.beginPath();
        g.moveTo(180, 0);
        g.lineTo(332, 0);
        g.lineTo(256, 270);
        g.closePath();
        g.fill();
        g.fillStyle = s.second;
        g.beginPath();
        g.moveTo(240, 10);
        g.lineTo(272, 10);
        g.lineTo(266, 40);
        g.lineTo(284, 230);
        g.lineTo(256, 268);
        g.lineTo(228, 230);
        g.lineTo(246, 40);
        g.closePath();
        g.fill();
        g.fillStyle = shade(c, 0.8);
        g.beginPath();
        g.moveTo(150, 0);
        g.lineTo(186, 0);
        g.lineTo(256, 272);
        g.lineTo(214, 200);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(362, 0);
        g.lineTo(326, 0);
        g.lineTo(256, 272);
        g.lineTo(298, 200);
        g.closePath();
        g.fill();
        buttons(g, 256, [320, 400], shade(c, 0.6), 11);
        g.fillStyle = "#F3F5F7";
        g.fillRect(352, 150, 60, 14);
        stitch(g, c, [256, 272, 256, 512]);
        break;
      }
      case "lab-coat": {
        g.fillStyle = s.cloth;
        g.beginPath();
        g.moveTo(186, 0);
        g.lineTo(326, 0);
        g.lineTo(256, 240);
        g.closePath();
        g.fill();
        g.fillStyle = s.second;
        g.beginPath();
        g.moveTo(244, 12);
        g.lineTo(268, 12);
        g.lineTo(276, 200);
        g.lineTo(256, 226);
        g.lineTo(236, 200);
        g.closePath();
        g.fill();
        g.strokeStyle = "#C9D0D8";
        g.lineWidth = 10;
        g.beginPath();
        g.moveTo(170, 0);
        g.lineTo(256, 244);
        g.lineTo(342, 0);
        g.stroke();
        g.strokeStyle = "#D5DBE2";
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(256, 244);
        g.lineTo(256, 512);
        g.stroke();
        pocket(g, 330, 140, 90, 80, c, false);
        g.fillStyle = s.accentAlt;
        g.fillRect(350, 112, 12, 50);
        g.fillStyle = "#2B3246";
        g.fillRect(370, 118, 10, 44);
        pocket(g, 70, 360, 110, 100, c, false);
        pocket(g, 332, 360, 110, 100, c, false);
        buttons(g, 236, [300, 380], "#C9D0D8", 9);
        break;
      }
      case "uniform": {
        g.fillStyle = shade(c, 0.8);
        g.fillRect(170, 0, 172, 40);
        pocket(g, 90, 120, 110, 90, c);
        pocket(g, 312, 120, 110, 90, c);
        buttons(g, 256, [80, 170, 260, 350], "#E3B23C", 11);
        stitch(g, c, [256, 40, 256, 420]);
        g.fillStyle = s.accent;
        g.beginPath();
        g.moveTo(352, 60);
        g.lineTo(392, 60);
        g.lineTo(392, 92);
        g.lineTo(372, 108);
        g.lineTo(352, 92);
        g.closePath();
        g.fill();
        g.strokeStyle = "#E3B23C";
        g.lineWidth = 4;
        g.stroke();
        belt(g, 440, "#2A2A2E", "#E3B23C", 40);
        break;
      }
      case "armor": {
        const m = s.metal;
        const gr = g.createLinearGradient(0, 0, w, 0);
        gr.addColorStop(0, shade(m, 0.82));
        gr.addColorStop(0.45, shade(m, 1.08));
        gr.addColorStop(1, shade(m, 0.85));
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
        g.fillStyle = s.cloth;
        g.beginPath();
        g.ellipse(256, -8, 110, 70, 0, 0, Math.PI * 2);
        g.fill();
        neck(g, s.skin, s.cloth, 80, 50);
        for (let y = 200; y < 430; y += 58) {
          g.fillStyle = shade(m, 0.7);
          g.fillRect(0, y, w, 8);
          g.fillStyle = shade(m, 1.15);
          g.fillRect(0, y + 8, w, 4);
          for (const x of [60, 452]) {
            g.fillStyle = shade(m, 0.6);
            g.beginPath();
            g.arc(x, y + 28, 7, 0, Math.PI * 2);
            g.fill();
          }
        }
        g.strokeStyle = shade(m, 0.7);
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(256, 90);
        g.lineTo(256, 200);
        g.stroke();
        belt(g, 452, "#7A4A2A", "#C98F45", 40);
        break;
      }
      case "toga": {
        neck(g, s.skin, c, 92, 64);
        g.strokeStyle = shade(c, 0.86);
        g.lineWidth = 6;
        for (let i = 0; i < 5; i++) {
          g.beginPath();
          g.moveTo(40 + i * 70, 512);
          g.quadraticCurveTo(160 + i * 60, 300, 120 + i * 80, 120);
          g.stroke();
        }
        g.fillStyle = s.second;
        g.beginPath();
        g.moveTo(0, 30);
        g.lineTo(110, 0);
        g.lineTo(512, 400);
        g.lineTo(512, 510);
        g.closePath();
        g.fill();
        g.fillStyle = shade(s.second, 0.82);
        g.beginPath();
        g.moveTo(0, 30);
        g.lineTo(30, 22);
        g.lineTo(512, 486);
        g.lineTo(512, 510);
        g.closePath();
        g.fill();
        break;
      }
      case "robe": {
        g.strokeStyle = shade(c, 0.72);
        g.lineWidth = 22;
        g.beginPath();
        g.moveTo(150, 0);
        g.lineTo(300, 330);
        g.moveTo(362, 0);
        g.lineTo(236, 260);
        g.stroke();
        g.fillStyle = s.skin;
        g.beginPath();
        g.moveTo(186, 0);
        g.lineTo(326, 0);
        g.lineTo(256, 130);
        g.closePath();
        g.fill();
        belt(g, 420, "#C9A66B", null, 30);
        g.strokeStyle = "#A8864F";
        g.lineWidth = 4;
        for (let x = 0; x < 512; x += 20) {
          g.beginPath();
          g.moveTo(x, 422);
          g.lineTo(x + 12, 448);
          g.stroke();
        }
        g.fillStyle = "#C9A66B";
        g.fillRect(300, 440, 16, 70);
        g.fillRect(326, 440, 16, 60);
        break;
      }
      case "royal": {
        g.fillStyle = "#E3B23C";
        g.fillRect(226, 0, 60, 512);
        buttons(g, 256, [180, 260, 340], "#FFF1B8", 12);
        g.fillStyle = "#F5F2EA";
        g.beginPath();
        g.ellipse(256, 0, 250, 110, 0, 0, Math.PI);
        g.fill();
        g.fillStyle = "#2B2233";
        for (let i = 0; i < 14; i++) {
          const x = 30 + ((i * 97) % 450);
          const y = 18 + ((i * 53) % 70);
          g.fillRect(x, y, 8, 16);
        }
        g.fillStyle = s.skin;
        g.beginPath();
        g.ellipse(256, -8, 80, 46, 0, 0, Math.PI * 2);
        g.fill();
        belt(g, 440, "#E3B23C", "#FFF1B8", 36);
        break;
      }
      case "tunic": {
        neck(g, s.skin, c, 80, 54);
        g.strokeStyle = shade(c, 0.7);
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(256, 46);
        g.lineTo(256, 160);
        g.stroke();
        g.strokeStyle = "#E9DFC8";
        g.lineWidth = 4;
        for (let y = 70; y < 160; y += 26) {
          g.beginPath();
          g.moveTo(240, y);
          g.lineTo(272, y + 14);
          g.moveTo(272, y);
          g.lineTo(240, y + 14);
          g.stroke();
        }
        belt(g, 430, "#7A4A2A", "#C98F45", 40);
        break;
      }
      case "peasant": {
        if (s.feminine) {
          g.fillStyle = "#F1E9D8";
          g.fillRect(0, 0, w, 150);
          neck(g, s.skin, "#F1E9D8", 110, 70);
          g.fillStyle = c;
          g.beginPath();
          g.moveTo(80, 150);
          g.lineTo(432, 150);
          g.lineTo(412, 512);
          g.lineTo(100, 512);
          g.closePath();
          g.fill();
          g.strokeStyle = "#F1E9D8";
          g.lineWidth = 6;
          for (let y = 170; y < 470; y += 40) {
            g.beginPath();
            g.moveTo(232, y);
            g.lineTo(280, y + 30);
            g.moveTo(280, y);
            g.lineTo(232, y + 30);
            g.stroke();
          }
        } else {
          neck(g, s.skin, c, 76, 50);
          g.fillStyle = s.skin;
          g.beginPath();
          g.moveTo(226, 30);
          g.lineTo(286, 30);
          g.lineTo(256, 130);
          g.closePath();
          g.fill();
          g.fillStyle = shade(c, 0.78);
          g.fillRect(320, 250, 90, 80);
          stitch(g, c, [320, 250, 410, 250, 410, 330, 320, 330, 320, 250]);
          belt(g, 440, "#C9A66B", null, 30);
        }
        break;
      }
      case "dress": {
        neck(g, s.skin, c, 110, 80);
        g.strokeStyle = shade(c, 0.86);
        g.lineWidth = 5;
        for (const x of [130, 200, 312, 382]) {
          g.beginPath();
          g.moveTo(x, 140);
          g.lineTo(x + (x < 256 ? -10 : 10), 380);
          g.stroke();
        }
        belt(g, 390, s.second, null, 32);
        g.fillStyle = s.second;
        g.beginPath();
        g.moveTo(256, 406);
        g.lineTo(206, 380);
        g.lineTo(206, 432);
        g.closePath();
        g.moveTo(256, 406);
        g.lineTo(306, 380);
        g.lineTo(306, 432);
        g.closePath();
        g.fill();
        break;
      }
      case "spacesuit": {
        g.fillStyle = s.cloth;
        g.fillRect(0, 96, w, 30);
        g.fillStyle = "#C8CFD8";
        g.beginPath();
        g.roundRect(166, 190, 180, 130, 18);
        g.fill();
        g.fillStyle = "#3A4250";
        g.beginPath();
        g.roundRect(184, 206, 144, 50, 8);
        g.fill();
        const lights = [s.accent, "#E2463A", "#41C46A", s.accentAlt];
        lights.forEach((col, i) => {
          g.fillStyle = col;
          g.beginPath();
          g.arc(200 + i * 37, 290, 11, 0, Math.PI * 2);
          g.fill();
        });
        g.fillStyle = s.accent;
        g.beginPath();
        g.arc(110, 170, 34, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(110, 170, 16, 0, Math.PI * 2);
        g.fill();
        stitch(g, c, [0, 380, 512, 380]);
        g.fillStyle = "#9AA7B8";
        g.fillRect(0, 440, w, 40);
        break;
      }
    }
    // a soft seam around the block so it reads as a part
    g.strokeStyle = shade(c, 0.84);
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
  });
}

/** Torso back / sides (plain fabric, hem, belt line). */
export function torsoPlain(s: ClothSpec, side: boolean): THREE.CanvasTexture {
  return canvasTex(`bt-plain|${side}|${key(s)}`, 256, 256, (g, w, h) => {
    const c = s.outfit === "armor" ? s.metal : s.outfit === "peasant" && s.feminine ? s.torso : s.torso;
    fabric(g, w, h, c);
    if (s.outfit === "armor") {
      for (let y = 100; y < 215; y += 29) {
        g.fillStyle = shade(c, 0.7);
        g.fillRect(0, y, w, 4);
      }
      g.fillStyle = "#7A4A2A";
      g.fillRect(0, h - 20, w, 20);
    } else if (s.outfit === "uniform") {
      g.fillStyle = "#2A2A2E";
      g.fillRect(0, h - 20, w, 20);
    } else if (s.outfit === "tunic") {
      g.fillStyle = "#7A4A2A";
      g.fillRect(0, h - 20, w, 20);
    } else if (s.outfit === "royal") {
      g.fillStyle = "#E3B23C";
      g.fillRect(0, h - 18, w, 18);
      if (!side) {
        g.fillStyle = "#F5F2EA";
        g.fillRect(0, 0, w, 30);
      }
    } else if (s.outfit === "spacesuit") {
      g.fillStyle = s.cloth;
      g.fillRect(0, 48, w, 15);
      g.fillStyle = "#9AA7B8";
      g.fillRect(0, h - 40, w, 20);
    } else if (s.outfit === "toga" && !side) {
      g.fillStyle = s.second;
      g.beginPath();
      g.moveTo(w, 15);
      g.lineTo(w - 55, 0);
      g.lineTo(0, 200);
      g.lineTo(0, 255);
      g.closePath();
      g.fill();
    } else {
      g.fillStyle = shade(c, 0.8);
      g.fillRect(0, h - 20, w, 20);
    }
    g.strokeStyle = shade(c, 0.84);
    g.lineWidth = 4;
    g.strokeRect(2, 2, w - 4, h - 4);
  });
}

/**
 * A limb block's side texture (256 × 512, top to bottom): `top` colour, then from `start` (0..1) the
 * `bottom` colour with a cuff band in between (sleeve end, trouser hem); optional shoe at the bottom.
 */
export function limbTex(
  top: string,
  bottom: string,
  start: number,
  cuff: string | null,
  shoe?: { c: string; from: number; sole: string },
  laces = false,
): THREE.CanvasTexture {
  return canvasTex(
    `bl|${top}|${bottom}|${start}|${cuff}|${shoe ? `${shoe.c}${shoe.from}${shoe.sole}` : ""}|${laces}`,
    256,
    512,
    (g, w, h) => {
      fabric(g, w, h, top);
      if (start < 1) {
        g.fillStyle = bottom;
        g.fillRect(0, h * start, w, h * (1 - start));
        if (cuff) {
          g.fillStyle = cuff;
          g.fillRect(0, h * start - 30, w, 30);
          g.strokeStyle = shade(cuff, 0.78);
          g.lineWidth = 3;
          for (let x = 8; x < w; x += 16) {
            g.beginPath();
            g.moveTo(x, h * start - 28);
            g.lineTo(x, h * start);
            g.stroke();
          }
        }
      }
      if (shoe) {
        g.fillStyle = shoe.c;
        g.fillRect(0, h * shoe.from, w, h * (1 - shoe.from));
        g.fillStyle = shoe.sole;
        g.fillRect(0, h * 0.9, w, h * 0.1);
        if (laces) {
          g.strokeStyle = shade(shoe.c, 0.7);
          g.lineWidth = 5;
          for (const y of [0.0, 0.06]) {
            g.beginPath();
            g.moveTo(70, h * (shoe.from + 0.06 + y));
            g.lineTo(186, h * (shoe.from + 0.06 + y));
            g.stroke();
          }
        }
      }
      g.strokeStyle = shade(top, 0.86);
      g.lineWidth = 4;
      g.strokeRect(2, 2, w - 4, h - 4);
    },
  );
}
