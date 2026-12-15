"use client";

/**
 * Make's mode, in the bar where Gemini keeps its model picker (owner, 2026-12-15): One video (make one
 * now) or Calendar (a month of videos for a product). A menu of two radio items, each with its line.
 * ?mode= picks it: video or calendar (the older prompt and product still work), and ?product= opens
 * Calendar with that link, ?topic= and ?channel= open One video.
 */
import { ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type MakeMode = "video" | "calendar";

export const MODES: ReadonlyArray<{ value: MakeMode; label: string; note: string }> = [
  { value: "video", label: "One video", note: "Make one video now, from a prompt or a product link." },
  { value: "calendar", label: "Calendar", note: "Plan a month for your product, a video a day." },
];

export function modeOf(params: URLSearchParams): MakeMode {
  const asked = params.get("mode");
  if (asked === "calendar" || asked === "product") return "calendar";
  if (asked === "video" || asked === "prompt") return "video";
  if (params.get("product")?.trim()) return "calendar";
  return "video";
}

export function ModePicker({
  value,
  onChange,
  disabled,
}: {
  value: MakeMode;
  onChange: (m: MakeMode) => void;
  disabled?: boolean;
}) {
  const current = MODES.find((m) => m.value === value) ?? MODES[0]!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-label={`Mode: ${current.label}`}
        className="group inline-flex h-9 items-center gap-1.5 rounded-full bg-[#eef3ff] pr-2.5 pl-3.5 text-[13.5px] font-semibold text-foreground outline-none transition-colors hover:bg-[#e3ebff] focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-50 data-[state=open]:bg-[#e3ebff]"
      >
        <SwapText value={current.label} />
        <ChevronDown
          aria-hidden
          className="size-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        sideOffset={8}
        className="w-[300px] rounded-[18px] border-border p-1.5 shadow-[0_24px_60px_-24px_rgb(11_20_48/45%)]"
      >
        <DropdownMenuRadioGroup value={value} onValueChange={(v) => onChange(v as MakeMode)}>
          {MODES.map((m, i) => (
            <DropdownMenuRadioItem
              key={m.value}
              value={m.value}
              className={cn(
                "rounded-[12px] py-2.5 pr-3 pl-9 focus:bg-[#f2f5ff] data-[state=checked]:bg-[#eef3ff]",
                "[&>span:first-child]:top-3.5 [&>span:first-child]:left-3 [&>span:first-child]:text-orange",
              )}
            >
              <motion.span
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: i * 0.04 }}
                className="block"
              >
                <span className="block text-[14px] font-semibold text-foreground">{m.label}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-muted-foreground">
                  {m.note}
                </span>
              </motion.span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
