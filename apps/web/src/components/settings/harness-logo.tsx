import type { HarnessId } from "@strix/shared";
import { cn } from "@/lib/utils";
import { StrixMark } from "@/components/shell/strix-mark";
import { withBase } from "@/lib/base-path";

/** Each AI's own mark (owner, 2026-12-15: "use logos of ai"); the offline demo is Strix's own. */
const LOGOS: Record<Exclude<HarnessId, "fixture">, string> = {
  "claude-code": withBase("/marketing/brands/claude.svg"),
  codex: withBase("/marketing/brands/openai.svg"),
  gemini: withBase("/marketing/brands/gemini.svg"),
  "anthropic-api": withBase("/marketing/brands/anthropic.svg"),
};

/** The AI's logo on a white tile. */
export function HarnessLogo({ id, className }: { id: HarnessId; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-[14px] bg-white shadow-[0_1px_2px_rgb(11_20_48/6%)] ring-1 ring-border",
        className,
      )}
    >
      {id === "fixture" ? (
        <StrixMark className="size-6" blink={false} />
      ) : (
        <img src={LOGOS[id]} alt="" className="size-6" />
      )}
    </span>
  );
}
