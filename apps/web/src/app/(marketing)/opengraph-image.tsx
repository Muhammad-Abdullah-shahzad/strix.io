/**
 * The landing page's share image, generated at build time in the White + Blue Shade palette
 * (#f6f8ff, #a5d8ff, #38bdf8, #1e3fd8), with real Strix shorts beside the headline.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Strix: one sentence in, a finished video out. Real Strix shorts beside the headline.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const STILLS = ["cartoon-story", "pixel-story", "lowpoly-3d"];

async function googleFont(family: string): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(`https://fonts.googleapis.com/css2?family=${family}`, {
      cache: "force-cache",
    }).then((r) => r.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    return await fetch(url, { cache: "force-cache" }).then((r) => r.arrayBuffer());
  } catch {
    return null;
  }
}

export default async function Image() {
  const [poster, display, ...stills] = await Promise.all([
    googleFont("Barlow+Condensed:wght@800"),
    googleFont("Space+Grotesk:wght@700"),
    ...STILLS.map(async (s) => {
      const buf = await readFile(join(process.cwd(), "public/marketing/reels", `${s}.jpg`));
      return `data:image/jpeg;base64,${buf.toString("base64")}`;
    }),
  ]);

  const fan = [
    { x: 0, y: 92, r: -8 },
    { x: 128, y: 40, r: 0 },
    { x: 256, y: 92, r: 8 },
  ];
  const fonts = [
    ...(poster ? [{ name: "Poster", data: poster, weight: 800 as const, style: "normal" as const }] : []),
    ...(display ? [{ name: "Display", data: display, weight: 700 as const, style: "normal" as const }] : []),
  ];

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        background: "linear-gradient(180deg, #ffffff 0%, #f6f8ff 50%, #dcecff 100%)",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          background:
            "radial-gradient(60% 70% at 0% 0%, rgba(165,216,255,.75), rgba(165,216,255,0) 70%), radial-gradient(55% 65% at 100% 0%, rgba(56,189,248,.42), rgba(56,189,248,0) 70%), radial-gradient(80% 60% at 50% 115%, rgba(30,63,216,.38), rgba(165,216,255,.55) 45%, rgba(165,216,255,0) 80%)",
        }}
      />
      <div
        style={{ position: "absolute", left: 72, top: 60, display: "flex", alignItems: "center", gap: 14 }}
      >
        <svg width="46" height="46" viewBox="0 0 32 32">
          <path
            d="M6 9.5 9.5 4.5 13 8.5h6l3.5-4 3.5 5V20c0 5.2-4.5 9-10 9s-10-3.8-10-9V9.5Z"
            fill="#1E3FD8"
          />
          <circle cx="12" cy="15.5" r="3.4" fill="#38BDF8" />
          <circle cx="20" cy="15.5" r="3.4" fill="#38BDF8" />
          <circle cx="12.6" cy="14.8" r="1" fill="#F6F8FF" />
          <circle cx="20.6" cy="14.8" r="1" fill="#F6F8FF" />
        </svg>
        <div
          style={{
            fontSize: 36,
            color: "#09133A",
            letterSpacing: -1,
            fontFamily: display ? "Display" : undefined,
          }}
        >
          Strix
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 72,
          top: 168,
          width: 640,
          display: "flex",
          flexDirection: "column",
          fontFamily: poster ? "Poster" : undefined,
          fontSize: poster ? 92 : 64,
          lineHeight: 0.92,
          textTransform: "uppercase",
          color: "#09133A",
        }}
      >
        <div style={{ display: "flex" }}>One sentence in.</div>
        <div style={{ display: "flex", color: "#1E3FD8" }}>Finished</div>
        <div style={{ display: "flex", color: "#1E3FD8" }}>video out.</div>
      </div>
      <div style={{ position: "absolute", left: 716, top: 70, width: 480, height: 560, display: "flex" }}>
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
                padding: 6,
                borderRadius: 28,
                background: "#09133A",
                transform: `rotate(${f.r}deg)`,
                boxShadow: "0 40px 70px -20px rgba(30,63,216,.38)",
              }}
            >
              <img
                src={src ?? ""}
                alt=""
                width={188}
                height={344}
                style={{ borderRadius: 22, objectFit: "cover" }}
              />
            </div>
          );
        })}
      </div>
    </div>,
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
