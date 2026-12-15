"use client";

/**
 * The hero's prompt box, in place of the old folder: the same box the app opens on. Type an idea or paste a
 * product link and it goes on to sign-up with the text (`?topic=`), which carries it into the first video.
 * While it's empty and not focused, the placeholder types out example prompts one after another; the chips
 * under it fill the box with one. Enter sends; an empty box gives a gentle shake instead of a message.
 * Under reduced motion the placeholder is a plain line.
 */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { withBase } from "@/lib/base-path";

const MAX = 300;

/** What the placeholder types, in turn. */
const EXAMPLES = [
  "Why honey never spoils, as a 45-second cartoon Short",
  "https://www.kaleidly.com",
  "The real reason the Roman Empire fell, in 3D",
  "A month of Shorts for my podcast editing app",
];

/** Chips under the box: a label and what it puts in the box. */
const CHIPS: [string, string][] = [
  ["Why honey never spoils", "Why honey never spoils"],
  ["Paste a product link", "https://www.kaleidly.com"],
  ["A month of Shorts", "A month of Shorts for my podcast editing app"],
];

const TYPE_MS = 42;
const ERASE_MS = 18;
const HOLD_MS = 1800;

/** The example placeholder, typed and erased in a loop while `on`. */
function useTypedExample(on: boolean): string {
  const [text, setText] = useState(EXAMPLES[0]!);
  useEffect(() => {
    if (!on) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setText(EXAMPLES[0]!);
      return;
    }
    let item = 0;
    let shown = 0;
    let erasing = false;
    let timer = 0;
    const step = () => {
      const full = EXAMPLES[item]!;
      if (!erasing) {
        shown += 1;
        setText(full.slice(0, shown));
        if (shown >= full.length) {
          erasing = true;
          timer = window.setTimeout(step, HOLD_MS);
          return;
        }
        timer = window.setTimeout(step, TYPE_MS);
      } else {
        shown -= 1;
        setText(full.slice(0, shown));
        if (shown <= 0) {
          erasing = false;
          item = (item + 1) % EXAMPLES.length;
          timer = window.setTimeout(step, 360);
          return;
        }
        timer = window.setTimeout(step, ERASE_MS);
      }
    };
    setText("");
    timer = window.setTimeout(step, 900);
    return () => window.clearTimeout(timer);
  }, [on]);
  return text;
}

export function HeroPrompt() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLFormElement>(null);
  const example = useTypedExample(!focused && !text);

  const shake = () => {
    const el = box.current;
    if (!el) return;
    el.classList.remove("hp-shake");
    void el.offsetWidth;
    el.classList.add("hp-shake");
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) {
      input.current?.focus();
      shake();
      return;
    }
    router.push(`/signup?topic=${encodeURIComponent(t)}`);
  };

  const fill = (value: string) => {
    setText(value);
    const el = input.current;
    if (!el) return;
    el.focus();
    requestAnimationFrame(() => el.setSelectionRange(value.length, value.length));
  };

  return (
    <div className="hp">
      <form
        ref={box}
        action={withBase("/signup")}
        method="get"
        noValidate
        onSubmit={submit}
        onAnimationEnd={(e) => {
          if (e.animationName === "hp-shake") box.current?.classList.remove("hp-shake");
        }}
        className="hp-box"
      >
        <label htmlFor="hp-topic" className="sr-only">
          Describe a video, or paste a product link
        </label>
        <div className="hp-field">
          <textarea
            id="hp-topic"
            ref={input}
            name="topic"
            rows={2}
            value={text}
            maxLength={MAX}
            spellCheck
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            className="hp-input"
          />
          {!text && (
            <span aria-hidden className="hp-ph">
              {focused ? "Describe a video, or paste a product link" : example}
              {!focused && <i className="hp-caret" />}
            </span>
          )}
        </div>
        <div className="hp-row">
          <span className="hp-note">Shorts or long videos · 7 styles · posts to YouTube</span>
          <button type="submit" aria-label="Make my video" className="hp-send">
            <svg viewBox="0 0 16 16" aria-hidden>
              <path
                d="M8 13V3M3.5 7.5 8 3l4.5 4.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </form>
      <ul className="hp-chips" aria-label="Try one">
        {CHIPS.map(([label, value], i) => (
          <li key={label} style={{ "--i": i } as React.CSSProperties}>
            <button type="button" onClick={() => fill(value)} className="hp-chip">
              {label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
