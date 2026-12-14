"use client";

/**
 * Interactive step showcase: left column shows the heading, active step number/title/copy,
 * and step controls; right column renders React Bits <CardSwap theme="light"> with crisp white
 * + sky-blue cards synchronized via `onChange`.
 */
import { useRef, useState } from "react";
import CardSwap, { Card, type CardSwapRef } from "@/components/reactbits/CardSwap";
import { cn } from "@/lib/utils";

export interface StepCardItem {
  title: string;
  line: string;
  tab: string;
  short: string;
  icon: React.ReactNode;
  view: React.ReactNode;
}

export function StepStack({ head, steps }: { head: React.ReactNode; steps: StepCardItem[] }) {
  const swapRef = useRef<CardSwapRef>(null);
  const [active, setActive] = useState(0);
  const current = steps[active] ?? steps[0];

  return (
    <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:gap-12 xl:gap-16">
      <div className="flex flex-col justify-between gap-10">
        {head}

        {current && (
          <div className="rounded-[24px] border border-[rgb(30_63_216/12%)] bg-[#ffffff]/90 p-6 shadow-[var(--shadow-card)] backdrop-blur-sm">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2" aria-label="Step progress">
                {steps.map((s, i) => (
                  <span
                    key={s.title}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-300",
                      i === active ? "w-7 bg-[#1e3fd8]" : "w-2 bg-[#a5d8ff]",
                    )}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => swapRef.current?.prev()}
                  aria-label="Previous step"
                  className="grid size-9 place-items-center rounded-full border border-[rgb(30_63_216/16%)] bg-[#f6f8ff] text-[#09133a] transition-colors hover:border-[#1e3fd8] hover:bg-[#1e3fd8] hover:text-[#f6f8ff] focus-visible:outline-2 focus-visible:outline-[#1e3fd8]"
                >
                  <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10 3.5 5.5 8 10 12.5" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => swapRef.current?.next()}
                  aria-label="Next step"
                  className="grid size-9 place-items-center rounded-full border border-[rgb(30_63_216/16%)] bg-[#f6f8ff] text-[#09133a] transition-colors hover:border-[#1e3fd8] hover:bg-[#1e3fd8] hover:text-[#f6f8ff] focus-visible:outline-2 focus-visible:outline-[#1e3fd8]"
                >
                  <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 3.5 10.5 8 6 12.5" />
                  </svg>
                </button>
              </div>
            </div>

            <div key={active} className="mk-swap mt-5">
              <p className="poster text-[clamp(64px,6vw,96px)] leading-[0.82] text-[#1e3fd8]">
                {String(active + 1).padStart(2, "0")}
              </p>
              <p className="display mt-3 text-[26px] leading-tight text-[#09133a] sm:text-[30px]">{current.title}</p>
              <p className="mt-2 max-w-[36ch] text-[16px] leading-relaxed text-[#2f467d]">{current.line}</p>
            </div>
          </div>
        )}
      </div>

      <div className="relative h-[430px] w-full sm:h-[520px] lg:h-[560px]">
        <CardSwap
          ref={swapRef}
          width={520}
          height={420}
          cardDistance={46}
          verticalDistance={52}
          depth={85}
          skewAmount={4}
          visibleCards={4}
          delay={4200}
          autoplay
          pauseOnHover
          draggable
          cardRadius={22}
          theme="light"
          onChange={setActive}
        >
          {steps.map((s, i) => (
            <Card key={s.title} className="flex flex-col">
              <div className="flex flex-none items-center justify-between gap-3 border-b border-[rgb(30_63_216/10%)] bg-[#f6f8ff] px-5 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid size-6 shrink-0 place-items-center rounded-[6px] bg-[#e8f1ff]">
                    {s.icon}
                  </span>
                  <span className="display truncate text-[14px] font-semibold text-[#09133a]">{s.tab}</span>
                </div>
                <span className="font-mono text-[12px] font-semibold text-[#1e3fd8]">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden p-5 sm:p-6">{s.view}</div>
            </Card>
          ))}
        </CardSwap>
      </div>
    </div>
  );
}
