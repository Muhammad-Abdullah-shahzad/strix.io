"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { InlineMessage, SwapText, useFlash } from "./feedback";

/** A command to run in a terminal, shown exactly, with a Copy button that answers "Copied". */
export function CommandBlock({ command, className }: { command: string; className?: string }) {
  const [copied, flashCopied] = useFlash();
  const [failed, setFailed] = useState(false);
  const pre = useRef<HTMLPreElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setFailed(false);
      flashCopied();
    } catch {
      // No clipboard access: select the command so Cmd/Ctrl+C works.
      setFailed(true);
      const range = document.createRange();
      if (pre.current) {
        range.selectNodeContents(pre.current);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
      }
    }
  }

  return (
    <div className={className}>
      <motion.div
        className="flex items-center gap-2 rounded-[12px] bg-sand/60 py-1 pr-1 pl-4"
        initial={false}
        animate={{
          boxShadow: copied
            ? "0 0 0 1.5px rgba(237,114,7,.7), 0 10px 24px -14px rgba(237,114,7,.5)"
            : "0 0 0 1px rgba(27,18,12,.08), 0 10px 24px -14px rgba(237,114,7,0)",
        }}
        transition={{ duration: 0.25 }}
      >
        <pre
          ref={pre}
          className="min-w-0 flex-1 overflow-x-auto py-2 font-mono text-[13.5px] leading-5 whitespace-pre text-foreground/90 select-all"
        >
          <code>{command}</code>
        </pre>
        <button
          type="button"
          onClick={copy}
          aria-label={`Copy ${command}`}
          className={cn(
            "h-9 min-w-20 shrink-0 rounded-[9px] px-3 text-[14px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange/70",
            copied ? "text-orange-ink" : "text-muted-foreground hover:bg-sand hover:text-foreground",
          )}
        >
          <SwapText>{copied ? "Copied" : failed ? "Selected" : "Copy"}</SwapText>
        </button>
        <span className="sr-only" aria-live="polite">
          {copied ? "Copied to the clipboard" : ""}
        </span>
      </motion.div>
      <InlineMessage tone="info" className="pt-1.5 text-[13px]">
        {failed
          ? "This browser didn't allow copying. The command is selected: press Cmd+C (Mac) or Ctrl+C (Windows)."
          : null}
      </InlineMessage>
    </div>
  );
}

/** Inline code for a short command inside a sentence. */
export function Cmd({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded-[6px] bg-sand px-1.5 py-0.5 font-mono text-[0.9em] text-foreground">
      {children}
    </code>
  );
}

/** Commands quoted in backticks inside a hint ("Install it: `npm i -g x`. Then log in: `x login`."). */
export function commandsIn(hint: string): string[] {
  const found = [...hint.matchAll(/`([^`]+)`/g)].map((m) => (m[1] ?? "").trim()).filter(Boolean);
  if (found.length) return [...new Set(found)];
  // No backticks: a bare command (no closing full stop) is the command itself; a sentence is just prose.
  const bare = hint.trim();
  return bare && !/[.!?]$/.test(bare) ? [bare] : [];
}

/** A setup hint from the engine: the sentence (commands set in code), then each command ready to copy. */
export function SetupHint({ hint, className }: { hint: string; className?: string }) {
  const commands = commandsIn(hint);
  const proseOnlyCommand = commands.length === 1 && commands[0] === hint.trim();
  return (
    <div className={cn("grid gap-2", className)}>
      {!proseOnlyCommand && (
        <p className="text-[14px] text-pretty text-muted-foreground">
          <WithCode text={hint} />
        </p>
      )}
      {commands.map((c) => (
        <CommandBlock key={c} command={c} />
      ))}
    </div>
  );
}

/** Text from the engine with `backticked` commands set as inline code. */
export function WithCode({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g).filter(Boolean);
  return (
    <>
      {parts.map((part, i) =>
        part.length > 2 && part.startsWith("`") && part.endsWith("`") ? (
          <Cmd key={i}>{part.slice(1, -1)}</Cmd>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}
