"use client";

/**
 * The hero's globe (after agentmail.to's): a huge wireframe sphere whose top rises behind the folder and
 * whose sides fall to the screen's edges, drawn as a dense grid of heavy grey lines that turns slowly. Blue
 * dots ride on it. Only the near side is drawn and its rim fades; hero.css fades the bottom into dark hills. About 30fps, paused
 * off-screen; reduced motion gets one still frame.
 */
import { useEffect, useRef } from "react";

/** Where the dots sit on the globe: [latitude, longitude] in degrees, in a ring round the pole, so they stay in view as it turns. */
const SPOTS: [number, number][] = [
  [62, -70],
  [68, -100],
  [60, -125],
  [70, -150],
  [64, 70],
  [61, 98],
  [69, 120],
  [66, 160],
];

const TILT = -0.57; // radians the north pole leans toward the viewer: it sits hidden behind the folder
const SPIN = 0.02; // radians a second
const FPS = 30;
const RAD = Math.PI / 180;

export function HeroGlobe() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cvs = ref.current;
    const ctx = cvs?.getContext("2d");
    if (!cvs || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    let visible = true;
    const t0 = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = cvs.clientWidth;
      h = cvs.clientHeight;
      cvs.width = Math.round(w * dpr);
      cvs.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      // The dome's top sits 29% down the canvas; its sides reach the screen's edges near the bottom.
      const R = Math.max(w * 0.72, h * 1.3);
      const cx = w / 2;
      const cy = h * 0.29 + R;
      const spin = ((now - t0) / 1000) * SPIN;
      const ct = Math.cos(TILT);
      const st = Math.sin(TILT);

      // A point on the unit sphere → screen x, y and depth z (1 facing you, 0 at the rim).
      const project = (lat: number, lon: number): [number, number, number] => {
        const la = lat * RAD;
        const lo = lon * RAD + spin;
        const x = Math.cos(la) * Math.sin(lo);
        const y = Math.sin(la);
        const z = Math.cos(la) * Math.cos(lo);
        const y2 = y * ct + z * st;
        const z2 = z * ct - y * st;
        return [cx + x * R, cy - y2 * R, z2];
      };

      const line = (pts: [number, number, number][]) => {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1]!;
          const b = pts[i]!;
          const z = Math.min(a[2], b[2]);
          if (z <= 0) continue;
          ctx.globalAlpha = 0.6 + 0.4 * Math.min(1, z * 3);
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.stroke();
        }
      };

      // A soft shadow under the folder, darkest at the bottom centre.
      const sh = ctx.createRadialGradient(cx, h, 0, cx, h, w * 0.32);
      sh.addColorStop(0, "rgba(8, 8, 8, 0.9)");
      sh.addColorStop(1, "rgba(8, 8, 8, 0)");

      ctx.strokeStyle = "#434242";
      ctx.lineWidth = w < 640 ? 1.5 : 2.6;
      ctx.lineCap = "round";
      for (let lon = 0; lon < 360; lon += 6.5) {
        const pts: [number, number, number][] = [];
        for (let lat = -84; lat <= 84; lat += 2) pts.push(project(lat, lon));
        line(pts);
      }
      for (let lat = -84; lat <= 84; lat += 3.5) {
        const pts: [number, number, number][] = [];
        for (let lon = 0; lon <= 360; lon += 2.5) pts.push(project(lat, lon));
        line(pts);
      }

      ctx.globalAlpha = 1;
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, w, h);

      SPOTS.forEach(([lat, lon]) => {
        const [x, y, z] = project(lat, lon);
        if (z <= 0.05 || y > h * 0.88) return;
        const a = Math.min(1, (z - 0.05) * 3);
        ctx.globalAlpha = a;
        ctx.fillStyle = "#4d74ff";
        ctx.beginPath();
        ctx.arc(x, y, w < 640 ? 4 : 6.5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || now - last < 1000 / FPS) return;
      last = now;
      draw(now);
    };

    resize();
    draw(t0);
    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    ro.observe(cvs);
    const io = new IntersectionObserver(([e]) => (visible = !!e?.isIntersecting));
    io.observe(cvs);
    if (!reduce) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="hx-globe" />;
}
