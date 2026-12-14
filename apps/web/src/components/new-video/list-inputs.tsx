"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { TextLine } from "./controls";
import { EASE, SPRING } from "./motion";

/** Keywords as removable chips. Enter or comma adds; Backspace in an empty box removes the last one. */
export function ChipInput({
  id,
  value,
  onChange,
  placeholder,
  max = 20,
  invalid,
  describedBy,
  label,
}: {
  id: string;
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  max?: number;
  invalid?: boolean;
  describedBy?: string;
  /** Used in the remove buttons' labels, e.g. "keyword". */
  label: string;
}) {
  const [draft, setDraft] = useState("");
  const full = value.length >= max;

  const commit = (raw: string) => {
    const parts = raw
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const next = [...value];
    for (const p of parts) {
      if (next.length >= max) break;
      if (!next.some((x) => x.toLowerCase() === p.toLowerCase())) next.push(p);
    }
    onChange(next);
    setDraft("");
  };

  return (
    <motion.div
      layout
      transition={SPRING}
      className={cn(
        "flex min-h-11 w-full max-w-[520px] flex-wrap items-center gap-1.5 rounded-[12px] bg-card px-2 py-1.5 shadow-[0_1px_2px_rgb(11_20_48/4%)] ring-1 ring-input",
        "transition-[box-shadow] duration-200 focus-within:ring-2 focus-within:ring-orange/70",
        invalid && "ring-2 ring-destructive/70",
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {value.map((chip) => (
          <motion.span
            key={chip}
            layout
            initial={{ opacity: 0, scale: 0.8, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={SPRING}
            className="flex h-8 items-center gap-1 rounded-full bg-orange-soft/70 pr-1 pl-3 text-[14px] text-foreground ring-1 ring-orange/25"
          >
            {chip}
            <button
              type="button"
              className="flex size-6 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange"
              aria-label={`Remove ${label} ${chip}`}
              onClick={() => onChange(value.filter((c) => c !== chip))}
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </motion.span>
        ))}
      </AnimatePresence>
      <input
        id={id}
        value={draft}
        disabled={full}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        placeholder={full ? `Up to ${max}` : value.length ? "" : placeholder}
        onChange={(e) => {
          const v = e.target.value;
          if (v.includes(",")) commit(v);
          else setDraft(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(draft);
          } else if (e.key === "Backspace" && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => commit(draft)}
        className="h-8 min-w-28 flex-1 bg-transparent px-1.5 text-[15px] outline-none placeholder:text-muted-foreground/55 disabled:cursor-not-allowed"
      />
    </motion.div>
  );
}

/** A short list of links: one box per link, add and remove buttons. */
export function LinkListInput({
  id,
  value,
  onChange,
  max = 10,
  invalid,
  describedBy,
}: {
  id: string;
  value: string[];
  onChange: (next: string[]) => void;
  max?: number;
  invalid?: boolean;
  describedBy?: string;
}) {
  // Stable keys, so the right row animates out when one in the middle is removed.
  const keys = useRef<number[]>([]);
  const nextKey = useRef(0);
  const rows = value.length ? value : [""];
  while (keys.current.length < rows.length) keys.current.push(nextKey.current++);
  keys.current.length = rows.length;

  const remove = (i: number) => {
    keys.current.splice(i, 1);
    onChange(rows.filter((_, j) => j !== i));
  };

  return (
    <div className="flex w-full max-w-[520px] flex-col">
      <AnimatePresence initial={false}>
        {rows.map((url, i) => (
          <motion.div
                      key={keys.current[i]}
            layout
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="overflow-clip"
          >
            <div className="flex items-center gap-2 pb-2">
              <TextLine
                id={i === 0 ? id : undefined}
                type="url"
                inputMode="url"
                value={url}
                placeholder="https://"
                aria-label={`Source link ${i + 1}`}
                invalid={invalid && url.trim() !== ""}
                aria-describedby={describedBy}
                onChange={(e) => {
                  const next = [...rows];
                  next[i] = e.target.value;
                  onChange(next);
                }}
              />
              {(rows.length > 1 || url) && (
                <button
                  type="button"
                  aria-label={`Remove link ${i + 1}`}
                  onClick={() => remove(i)}
                  className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-sand hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
      {rows.length < max && (
        <button
          type="button"
          onClick={() => onChange([...rows, ""])}
          className="self-start rounded-[6px] text-[14px] text-orange-ink underline decoration-orange/40 underline-offset-[5px] outline-none transition-colors hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
        >
          Add a link
        </button>
      )}
    </div>
  );
}
