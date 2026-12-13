"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SPRING } from "@/components/settings/feedback";

/**
 * A list of short phrases as removable chips. Enter (or leaving the field) adds what's typed;
 * Backspace in an empty field removes the last chip. Chips pop in and out; the rest close up.
 */
export function TopicChips({
  id,
  value,
  onChange,
  placeholder,
  max = 50,
  invalid,
  describedBy,
}: {
  id: string;
  value: string[];
  onChange: (topics: string[]) => void;
  placeholder?: string;
  max?: number;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const full = value.length >= max;

  function commit() {
    const topic = draft.trim().replace(/\s+/g, " ");
    if (!topic) return;
    if (!value.some((t) => t.toLowerCase() === topic.toLowerCase()) && !full) onChange([...value, topic]);
    setDraft("");
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index));
    inputRef.current?.focus();
  }

  return (
    <div
      className={cn(
        "flex min-h-11 w-full flex-wrap items-center gap-1.5 rounded-[10px] border border-input bg-background/55 px-2 py-1.5 transition-[border-color,box-shadow] hover:border-[rgba(255,180,140,.24)]",
        "focus-within:border-glow/60 focus-within:ring-[3px] focus-within:ring-glow/20",
        invalid && "border-destructive ring-destructive/30",
      )}
      onClick={(e) => {
        if (e.target === e.currentTarget) inputRef.current?.focus();
      }}
    >
      <ul role="list" className="contents" aria-label="Topics">
        <AnimatePresence initial={false} mode="popLayout">
          {value.map((topic, i) => (
            <motion.li
              key={topic}
              layout
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={SPRING}
              className="flex h-7 items-center gap-1 rounded-full bg-raised pr-1 pl-3 text-[13px] ring-1 ring-border"
            >
              <span className="max-w-48 truncate">{topic}</span>
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove ${topic}`}
                className="grid size-5 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-destructive/20 hover:text-destructive focus-visible:ring-2 focus-visible:ring-glow/70"
              >
                <X className="size-3" aria-hidden />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <motion.input
        layout="position"
        transition={SPRING}
        ref={inputRef}
        id={id}
        value={draft}
        disabled={full}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || (e.key === "," && draft.trim())) {
            e.preventDefault();
            commit();
          } else if (e.key === "Backspace" && !draft && value.length) {
            e.preventDefault();
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={commit}
        placeholder={full ? `Up to ${max} topics` : value.length ? "Add another" : placeholder}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        className="h-7 min-w-36 flex-1 bg-transparent px-1.5 text-[15px] outline-none placeholder:text-muted-foreground/60 disabled:cursor-not-allowed"
      />
    </div>
  );
}
