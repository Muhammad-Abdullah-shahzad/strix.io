/**
 * The FAQ (after akai.run): "Questions" on the left, one column of numbered question cards on the right.
 * The questions and answers are the old marketing FAQ's, with answers built from PLANS and LANGUAGES so
 * they never drift. Only the list hydrates.
 */
import { PLANS } from "@strix/shared";
import { LANGUAGES } from "@/components/channels/languages";
import { FaqAccordion } from "./faq-accordion";
import { Screen } from "./screen";
import { SplitChars } from "./split-chars";
import "./faq.css";

const listWords = (items: readonly string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: "Do I own the videos?",
    a: "Yes. What you make with Strix is yours to post, edit and monetize.",
  },
  {
    q: "Will my channel be safe?",
    a: "Each script is written for your topic and every scene is drawn new for it, with no stock footage. You can change any scene before you post.",
  },
  {
    q: "Which AI do I need?",
    a: "Claude Code, Codex CLI or Gemini CLI, signed in on your computer. Strix runs on that login, so there's no extra AI bill per video.",
  },
  {
    q: "Can it post to YouTube for me?",
    a: `Yes. Connect your channel once and Strix uploads each video with its title, description and tags. On ${PLANS.premium.label} it posts on the day you planned; on ${PLANS.free.label} it posts right away.`,
  },
  {
    q: "Can I plan a whole month at once?",
    a: "Yes. Paste your product's link in Calendar mode and Strix plans a video a day for the month. You can move, change or remove any day before it goes out.",
  },
  {
    q: "Which languages can it speak?",
    a: `${listWords(LANGUAGES.map((l) => l.label))}. The script and the voice follow the language you pick.`,
  },
  {
    q: "Can I cancel any time?",
    a: `Yes, from your account page. ${PLANS.premium.label} stays on until the end of the period you paid for.`,
  },
  {
    q: "What does the free plan include?",
    a: `${PLANS.free.features.join(", ")}. No card needed.`,
  },
];

export function Faq() {
  return (
    <Screen id="faq" label="faq-title">
      <div className="lp-faq-grid">
        <div className="lp-faq-head">
          <p className="lp-mono lp-reveal">FAQ</p>
          <h2 id="faq-title" className="lp-h2 lp-title lp-reveal mt-4">
            <SplitChars text="Questions" />
          </h2>
        </div>
        <FaqAccordion items={FAQ} />
      </div>
    </Screen>
  );
}
