/**
 * The marketing site's own frame: no app dock, its own navbar and footer.
 * docs/decisions/phase-5.md §5.
 */
import { MotionRoot } from "@/components/marketing/frame";
import { Footer } from "@/components/marketing/footer";
import { Navbar } from "@/components/marketing/navbar";
import "@/components/marketing/marketing.css";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <MotionRoot>
      <div className="mk-root relative min-h-dvh overflow-x-clip">
        <a
          href="#main"
          className="fixed top-3 left-3 z-[60] -translate-y-20 rounded-full bg-raised px-4 py-2 text-[14px] transition-transform focus:translate-y-0 focus-visible:outline-2 focus-visible:outline-glow"
        >
          Skip to content
        </a>
        <Navbar />
        <main id="main" className="relative">
          {children}
        </main>
        <Footer />
      </div>
    </MotionRoot>
  );
}
