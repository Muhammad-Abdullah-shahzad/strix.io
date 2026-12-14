"use client";

/**
 * The quiet line under "Make the video" on Free: how many free videos are left and that the Strix
 * watermark is on, each with its way to Premium. Premium hears nothing until the month runs low.
 */
import { AnimatePresence, motion } from "motion/react";
import type { MeResponse } from "@strix/shared";
import { formatDate, videosLeft } from "@/lib/account";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { EASE } from "./motion";

const LINK =
  "rounded-[6px] text-foreground/85 underline decoration-orange/60 decoration-1 underline-offset-[5px] outline-none transition-colors duration-200 hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange";

export function PlanLine({ me, hidden }: { me: MeResponse | undefined; hidden?: boolean }) {
  const upgrade = useUpgrade();
  const usage = me?.usage;
  const left = videosLeft(usage);
  const free = usage?.plan === "free";
  const show = !!usage && !hidden && (free || (left !== null && left <= 5));

  return (
    <AnimatePresence initial={false}>
      {show && usage && (
        <motion.div
          key="plan-line"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.26, ease: EASE }}
          className="overflow-clip"
        >
          <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 pt-5 text-[14px] text-muted-foreground">
            {free ? (
              left === 0 ? (
                <>
                  <span>You&apos;ve made your {usage.videosLimit} free videos.</span>
                  <button
                    type="button"
                    className={LINK}
                    onClick={() => upgrade.open("video-limit", { from: "make" })}
                  >
                    Upgrade to keep going
                  </button>
                </>
              ) : (
                <>
                  <span>
                    {left} of {usage.videosLimit} free {usage.videosLimit === 1 ? "video" : "videos"} left,
                    with the Strix watermark.
                  </span>
                  <button
                    type="button"
                    className={LINK}
                    onClick={() => upgrade.open("watermark", { from: "make" })}
                  >
                    Remove the watermark
                  </button>
                </>
              )
            ) : (
              <span>
                {left === 0
                  ? `That's all ${usage.videosLimit} videos this month.`
                  : `${left} of ${usage.videosLimit} videos left this month.`}
                {usage.periodEnd ? ` More on ${formatDate(usage.periodEnd)}.` : ""}
              </span>
            )}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
