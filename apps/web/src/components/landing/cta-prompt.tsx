"use client";

/**
 * The closing prompt bar: a topic or a product link, sent on to sign-up (as the old hero prompt did).
 * Enter submits; an empty bar gives a gentle shake instead of a message.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { withBase } from "@/lib/base-path";

const MAX = 300;

export function CtaPrompt() {
  const router = useRouter();
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const bar = useRef<HTMLFormElement>(null);

  const shake = () => {
    const el = bar.current;
    if (!el) return;
    el.classList.remove("lp-cta-shake");
    void el.offsetWidth;
    el.classList.add("lp-cta-shake");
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

  return (
    <form
      ref={bar}
      action={withBase("/signup")}
      method="get"
      noValidate
      onSubmit={submit}
      onAnimationEnd={() => bar.current?.classList.remove("lp-cta-shake")}
      className="lp-cta-bar"
    >
      <label htmlFor="lp-cta-topic" className="sr-only">
        Describe your video, or paste a product link
      </label>
      <textarea
        id="lp-cta-topic"
        ref={input}
        name="topic"
        rows={1}
        value={text}
        maxLength={MAX}
        placeholder="Describe your video, or paste a product link"
        spellCheck
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
        className="lp-cta-input"
      />
      <button type="submit" aria-label="Make my video" className="lp-cta-send">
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
    </form>
  );
}
