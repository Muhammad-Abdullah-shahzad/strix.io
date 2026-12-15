"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SwapText } from "@/components/motion/swap-text";

/** In-place panel for when the local engine server can't be reached: the command to start it, Copy, Check again. */
export function EngineOffline({
  onRetry,
  retrying,
  className,
  title = "The Strix engine isn't running",
}: {
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
  title?: string;
}) {
  const [copied, setCopied] = useState<"no" | "copied" | "selected">("no");
  const timer = useRef<number | null>(null);
  const commandRef = useRef<HTMLSpanElement>(null);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );
  const settle = (state: "copied" | "selected") => {
    setCopied(state);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied("no"), 1800);
  };
  const copy = () => {
    const select = () => {
      // No clipboard access: select the command so it's one keystroke away.
      if (commandRef.current) window.getSelection()?.selectAllChildren(commandRef.current);
      settle("selected");
    };
    if (!navigator.clipboard) return select();
    navigator.clipboard.writeText("pnpm dev").then(() => settle("copied"), select);
  };
  return (
    <div
      role="alert"
      className={cn("ember-edge flex flex-col gap-5 rounded-[22px] bg-card p-6 shadow-lift", className)}
    >
      <div className="flex flex-col gap-1.5">
        <h2 className="display text-[24px] leading-tight text-foreground">{title}</h2>
        <p className="max-w-[56ch] text-[15px] text-muted-foreground">
          Videos are made by a local engine on this computer. Start it from the project folder, then check
          again.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <code className="flex h-11 items-center gap-4 rounded-[12px] bg-background pr-1.5 pl-4 font-mono text-[15px] text-foreground ring-1 ring-border">
          <span ref={commandRef}>pnpm dev</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={copy}
            className="min-w-[80px] font-sans text-orange-ink"
          >
            <SwapText value={copied === "copied" ? "Copied" : copied === "selected" ? "Selected" : "Copy"} />
          </Button>
        </code>
        {onRetry && (
          <Button
            type="button"
            variant="outline"
            onClick={onRetry}
            disabled={retrying}
            className="h-11 min-w-[128px] rounded-[12px]"
          >
            <SwapText value={retrying ? "Checking" : "Check again"} />
          </Button>
        )}
      </div>
    </div>
  );
}
