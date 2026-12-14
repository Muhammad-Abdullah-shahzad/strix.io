/**
 * The statement and its proof (Landing v2 §4): a large sentence whose words light up as it crosses the
 * screen, then a wide card with the AI tools Strix runs on (their logos on paper tiles, names under them) and the real numbers (54 voices, 8 languages,
 * 7 styles), which count up as the card arrives. Server-rendered; the light runs on a CSS scroll timeline (marketing.css).
 */
import Image from "next/image";
import { cn } from "@/lib/utils";
import { HARNESSES, NUMBERS } from "./content";

const PLAIN = "Strix runs on the AI you already use,".split(" ");
const HOT = "so there's no bill per video.".split(" ");

export function Proof() {
  const words = [...PLAIN.map((w) => ({ w, hot: false })), ...HOT.map((w) => ({ w, hot: true }))];
  return (
    <section aria-labelledby="proof-title" className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-28">
      <h2
        id="proof-title"
        data-lit
        style={{ "--n": words.length + 1 } as React.CSSProperties}
        className="display mx-auto max-w-[19ch] text-center text-[clamp(34px,5vw,72px)] leading-[1.06] tracking-[-0.045em]"
      >
        {words.map(({ w, hot }, i) => (
          <span
            key={i}
            className={cn("mk-lit-word", hot && "underline decoration-[#1e3fd8] decoration-[0.09em] underline-offset-[0.14em] [text-decoration-skip-ink:none]")}
            style={{ "--i": i } as React.CSSProperties}
          >
            {w}
            {i < words.length - 1 ? " " : ""}
          </span>
        ))}
      </h2>

      <div data-reveal="scale" className="paper mt-16 rounded-[36px] p-5 sm:mt-20 sm:p-9">
        <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
          <div>
            <p className="text-[15px] text-muted-foreground">Signed in on your computer to one of these</p>
            <ul className="mk-stagger mt-5 grid grid-cols-3 gap-2.5 sm:gap-4">
              {HARNESSES.map((h, i) => (
                <li key={h.name} style={{ "--i": i } as React.CSSProperties} className="mk-ai">
                  <Image src={h.logo} alt="" width={48} height={48} className="mk-ai-logo" />
                  <span className="display text-[14.5px] leading-tight sm:text-[19px]">{h.name}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[15px] text-muted-foreground">Strix uses that login. No API keys, no extra AI bill.</p>
          </div>
          <dl className="mk-stagger grid content-center gap-2">
            {NUMBERS.map((n, i) => (
              <div key={n.label} style={{ "--i": i + 2 } as React.CSSProperties} className="flex items-baseline gap-4 border-b border-border pb-2 last:border-0">
                <dt className="sr-only">{n.label}</dt>
                <dd className="flex items-baseline gap-4">
                  <span className="poster w-[2.2ch] text-[clamp(64px,7vw,104px)] text-ink tabular-nums" data-count={n.value}>
                    {n.value}
                  </span>
                  <span aria-hidden className="display text-[clamp(22px,2.2vw,30px)]">
                    {n.label}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
