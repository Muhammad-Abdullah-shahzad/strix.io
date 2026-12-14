"use client";

/**
 * A WebGL liquid that fills the lower part of a pricing card: a warped blue body (navy or ice tone) under a
 * rolling wave surface with a glowing crest. Sits behind the card's content (absolute, -z-10). Pauses
 * off screen and in hidden tabs; draws one still frame under prefers-reduced-motion.
 */
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAGMENT = `precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uLevel;
uniform float uStrength;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uHi;
uniform vec3 uCrest;
uniform float uShade;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float t = uTime;
  vec2 p = vec2(uv.x * uRes.x / uRes.y, uv.y) * 3.0;
  for (int i = 1; i < 6; i++) {
    float f = float(i);
    p.x += 0.32 / f * sin(f * p.y + t * 0.9 + 0.3 * f) + 0.05;
    p.y += 0.32 / f * cos(f * p.x + t * 0.7 + 0.5 * f) - 0.05;
  }
  float v = 0.5 + 0.5 * sin(p.x + p.y);
  float surface = uLevel + 0.035 * sin(uv.x * 5.5 + t * 1.3) + 0.018 * sin(uv.x * 12.0 - t * 1.9);
  float depth = surface - uv.y;
  float body = smoothstep(-0.004, 0.012, depth);
  float crest = exp(-pow(depth / 0.007, 2.0)) * 0.3;
  float mist = exp(min(depth, 0.0) / 0.12) * (1.0 - body);
  vec3 deep = uDeep;
  vec3 violet = uMid;
  vec3 fuchsia = uHi;
  vec3 col = mix(deep, violet, smoothstep(0.1, 0.9, v));
  col += fuchsia * pow(v, 6.0) * 0.45;
  col *= mix(1.0, mix(0.45, 1.0, clamp(depth * 2.2, 0.0, 1.0)), uShade);
  float a = body * (0.4 + 0.25 * v) * mix(0.6, 1.0, clamp(depth * 2.2, 0.0, 1.0)) * uStrength;
  vec3 rgb = col * a + uCrest * crest * uStrength + violet * mist * 0.12 * uStrength;
  gl_FragColor = vec4(rgb, clamp(a + crest * uStrength + mist * 0.12 * uStrength, 0.0, 1.0));
}`;

/** Colour sets: navy → cobalt → sky on a navy card; pale ice → sky → cobalt on a white card. */
const TONES = {
  dark: { deep: [0.03, 0.13, 0.35], mid: [0.14, 0.31, 1.0], hi: [0.53, 0.71, 1.0], crest: [0.77, 0.85, 1.0] },
  light: { deep: [0.77, 0.85, 1.0], mid: [0.53, 0.71, 1.0], hi: [0.24, 0.48, 1.0], crest: [0.24, 0.48, 1.0] },
} as const;

export function LiquidWave({
  tone = "dark",
  level = 0.4,
  strength = 1,
  className,
}: {
  tone?: keyof typeof TONES;
  level?: number;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!canvas || !gl) return;

    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    gl.uniform1f(gl.getUniformLocation(prog, "uLevel"), level);
    gl.uniform1f(gl.getUniformLocation(prog, "uStrength"), strength);
    const t = TONES[tone];
    gl.uniform3fv(gl.getUniformLocation(prog, "uDeep"), t.deep);
    gl.uniform3fv(gl.getUniformLocation(prog, "uMid"), t.mid);
    gl.uniform3fv(gl.getUniformLocation(prog, "uHi"), t.hi);
    gl.uniform3fv(gl.getUniformLocation(prog, "uCrest"), t.crest);
    gl.uniform1f(gl.getUniformLocation(prog, "uShade"), tone === "dark" ? 1 : 0);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now() - Math.random() * 10000;
    let raf = 0;
    let visible = true;

    const draw = () => {
      raf = 0;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, (performance.now() - start) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduced && visible && !document.hidden) raf = requestAnimationFrame(draw);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };

    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      if (visible) wake();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(wake);
    ro.observe(canvas);
    document.addEventListener("visibilitychange", wake);
    wake();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", wake);
      gl.deleteProgram(prog);
    };
  }, [tone, level, strength]);

  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 size-full", className)} />;
}
