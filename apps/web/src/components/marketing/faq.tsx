/**
 * The FAQ (Landing v2 §9, Look v3): a white paper card on the page's gradient (no dark panel: the owner
 * asked for no black boxes behind text), a huge faded "FAQ" behind one centred column of questions.
 * Only the list hydrates.
 */
import { PLANS } from "@strix/shared";
import { LANGUAGES } from "@/components/channels/languages";
import { FaqList } from "./faq-list";

const listWords = (items: readonly string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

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
    q: "Which languages can it speak?",
    a: `${listWords(LANGUAGES.map((l) => l.label))}. The script and the voice follow the language you pick.`,
  },
  {
    q: "Can I cancel any time?",
    a: `Yes, from your account page. ${PLANS.premium.label} stays on until the end of the period you paid for.`,
  },
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="mx-auto max-w-[1240px] px-3 py-16 sm:px-8 sm:py-24">
      <div data-reveal="scale" className="relative isolate overflow-hidden rounded-[40px] border border-[rgb(30_63_216/10%)] bg-[#ffffff] px-5 py-16 shadow-[var(--shadow-card)] sm:px-10 sm:py-24">
        {/* Drawn from CSS content: a texture, not text to read. */}
        <span
          aria-hidden
          data-word="FAQ"
          className="poster pointer-events-none absolute inset-x-0 top-6 -z-10 text-center text-[clamp(160px,30vw,420px)] leading-[0.8] text-[rgb(30_63_216/5%)] select-none before:content-[attr(data-word)]"
        />
        <div className="mx-auto max-w-[760px]">
          <h2 id="faq-title" className="poster text-center text-[clamp(44px,6vw,88px)] text-ink">
            Good <span className="text-orange-ink">questions.</span>
          </h2>
          <div className="mt-12 sm:mt-16">
            <FaqList items={FAQ} />
          </div>
        </div>
      </div>
    </section>
  );
}
