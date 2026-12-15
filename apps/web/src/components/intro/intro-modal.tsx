"use client";

/**
 * "Introducing Strix" (dashboard drop, owner 2026-12-15: a straight copy of Braintrust's intro popup
 * layout): one centred card, the top half a light picture of the app fading into a soft blue, the bottom
 * half dark with the Strix mark, the title, three short lines and "Get started". It shows once per
 * account, the first time the app opens after onboarding (intro-model.ts), and waits while another
 * dialog (the paywall, say) is open.
 */
import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useMe } from "@/lib/account";
import { StrixMark } from "@/components/shell/strix-mark";
import { introKey, shouldShowIntro } from "./intro-model";
import { withBase } from "@/lib/base-path";

const EASE = [0.22, 1, 0.36, 1] as const;

const ABOUT =
  "Paste a product link or write one sentence, and Strix hands back a finished video. Plan a whole month of Shorts at once, move the days around on the calendar, and let it post to YouTube for you, all running on the AI you connected.";

function seenBefore(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

function remember(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    /* private mode: it may show again next time */
  }
}

export function IntroModal() {
  const me = useMe();
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const user = me.data?.user;
  const key = user ? introKey(user.id) : null;

  useEffect(() => {
    if (!key || open) return;
    if (!shouldShowIntro({ onboardingStep: user?.onboardingStep, pathname, seen: seenBefore(key) })) return;
    // Let the page settle first, and never open over another dialog.
    const t = window.setInterval(() => {
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      window.clearInterval(t);
      setOpen(true);
    }, 700);
    return () => window.clearInterval(t);
  }, [key, open, user?.onboardingStep, pathname]);

  const close = () => {
    if (key) remember(key);
    setOpen(false);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && close()}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[3px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
              />
            </DialogPrimitive.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center p-4">
              <DialogPrimitive.Content asChild forceMount>
                <motion.div
                  className="pointer-events-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-[540px] flex-col overflow-hidden rounded-[24px] bg-[#0b0b0c] shadow-[0_40px_100px_-30px_rgb(11_20_48/0.6),0_0_0_1px_rgb(255_255_255/0.06)] outline-none"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 16, filter: "blur(10px)" }}
                  animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, filter: "blur(6px)" }}
                  transition={{ duration: reduce ? 0.15 : 0.55, ease: EASE }}
                >
                  <Picture reduce={!!reduce} />
                  <div className="flex flex-col px-7 pt-6 pb-7 sm:px-8">
                    <motion.div
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, ease: EASE, delay: 0.25 }}
                      className="grid size-10 place-items-center rounded-[12px] bg-white/[0.07] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]"
                    >
                      <StrixMark className="size-6" />
                    </motion.div>
                    <motion.div
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, ease: EASE, delay: 0.32 }}
                    >
                      <DialogPrimitive.Title className="display mt-4 text-[26px] leading-tight text-white">
                        Introducing Strix
                      </DialogPrimitive.Title>
                      <DialogPrimitive.Description asChild>
                        <p className="mt-3 text-[14.5px] leading-relaxed text-pretty text-white/65">
                          {ABOUT}
                        </p>
                      </DialogPrimitive.Description>
                    </motion.div>
                    <motion.button
                      type="button"
                      onClick={close}
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, ease: EASE, delay: 0.4 }}
                      whileTap={reduce ? undefined : { scale: 0.985 }}
                      className="mt-7 h-12 w-full rounded-[14px] bg-orange text-[15px] font-semibold text-white outline-none transition-colors hover:bg-orange-deep focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.45)]"
                    >
                      Get started
                    </motion.button>
                  </div>
                </motion.div>
              </DialogPrimitive.Content>
            </div>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

/** The top half: the app itself on a soft blue, cut off cleanly where the dark half starts. */
function Picture({ reduce }: { reduce: boolean }) {
  return (
    <div
      aria-hidden
      className="relative h-[clamp(170px,32dvh,250px)] shrink-0 overflow-hidden bg-[linear-gradient(180deg,#f4f7ff_0%,#dbe5ff_55%,#9fb6ff_100%)]"
    >
      <div className="absolute inset-0 bg-[radial-gradient(70%_80%_at_50%_0%,rgb(255_255_255/0.9),transparent_70%)]" />
      <motion.div
        className="absolute top-8 left-1/2 aspect-[16/10] w-[82%] -translate-x-1/2 overflow-hidden rounded-[12px] bg-white shadow-[0_24px_60px_-20px_rgb(11_20_48/0.45),0_0_0_1px_rgb(11_20_48/0.08)]"
        initial={reduce ? false : { opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}
      >
        <Image
          src={withBase("/marketing/app/dashboard-new-video.webp")}
          alt=""
          fill
          sizes="480px"
          preload
          className="object-cover object-top"
        />
      </motion.div>
    </div>
  );
}
