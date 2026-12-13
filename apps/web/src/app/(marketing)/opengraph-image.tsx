/**
 * The landing page's share image, generated at build time: the headline over the ember light, with
 * real Strix shorts fanned out beside it (stills from public/marketing).
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Strix: one sentence in, a finished video out. Real Strix shorts fanned beside the headline.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const STILLS = ["cartoon-story", "blocky-3d", "toon-3d", "pixel-story"];

/** Bricolage Grotesque from Google Fonts (TrueType, which the renderer needs); the default font if offline. */
async function displayFont(): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch("https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700", { cache: "force-cache" }).then((r) => r.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    return await fetch(url, { cache: "force-cache" }).then((r) => r.arrayBuffer());
  } catch {
    return null;
  }
}

export default async function Image() {
  const [font, ...stills] = await Promise.all([
    displayFont(),
    ...STILLS.map(async (s) => {
      const buf = await readFile(join(process.cwd(), "public/marketing/styles", `${s}.jpg`));
      return `data:image/jpeg;base64,${buf.toString("base64")}`;
    }),
  ]);

  const fan = [
    { x: 0, y: 70, r: -9 },
    { x: 150, y: 20, r: -3 },
    { x: 300, y: 30, r: 4 },
    { x: 450, y: 90, r: 10 },
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#120D0B",
          fontFamily: font ? "Bricolage" : undefined,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 520,
            display: "flex",
            background: "radial-gradient(70% 80% at 40% 100%, rgba(255,77,26,.55), rgba(179,32,15,.22) 45%, rgba(18,13,11,0) 75%)",
          }}
        />
        <div style={{ position: "absolute", left: 640, top: 60, width: 560, height: 600, display: "flex" }}>
          {stills.map((src, i) => {
            const f = fan[i]!;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: f.x,
                  top: f.y,
                  width: 200,
                  height: 356,
                  display: "flex",
                  padding: 5,
                  borderRadius: 26,
                  background: "#0c0807",
                  transform: `rotate(${f.r}deg)`,
                  boxShadow: "0 30px 60px rgba(0,0,0,.8), 0 0 0 1px rgba(255,180,140,.18)",
                }}
              >
                <img src={src ?? ""} alt="" width={190} height={346} style={{ borderRadius: 21, objectFit: "cover" }} />
              </div>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 72, top: 64, display: "flex", alignItems: "center", gap: 14 }}>
          <svg width="44" height="44" viewBox="0 0 32 32">
            <path d="M6 9.5 9.5 4.5 13 8.5h6l3.5-4 3.5 5V20c0 5.2-4.5 9-10 9s-10-3.8-10-9V9.5Z" fill="#2A1F1A" stroke="rgba(255,160,100,.5)" strokeWidth="1" />
            <circle cx="12" cy="15.5" r="3.4" fill="#FF8A2B" />
            <circle cx="20" cy="15.5" r="3.4" fill="#FF8A2B" />
            <circle cx="12.6" cy="14.8" r="1" fill="#FFE2B0" />
            <circle cx="20.6" cy="14.8" r="1" fill="#FFE2B0" />
          </svg>
          <div style={{ fontSize: 34, color: "#F7EDE6", letterSpacing: -1 }}>Strix</div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 72,
            top: 190,
            width: 640,
            display: "flex",
            flexDirection: "column",
            fontSize: 92,
            lineHeight: 0.95,
            letterSpacing: -4,
            color: "#FFE3CC",
          }}
        >
          <div style={{ display: "flex" }}>One sentence in.</div>
          <div style={{ display: "flex", color: "#FFB27A" }}>A finished</div>
          <div style={{ display: "flex", color: "#FF8A2B" }}>video out.</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: font ? [{ name: "Bricolage", data: font, weight: 700, style: "normal" }] : undefined,
    },
  );
}
