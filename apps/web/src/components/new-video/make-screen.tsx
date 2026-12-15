"use client";

/**
 * Make (/new), Gemini's layout (owner, 2026-12-15): a greeting at the top, real sample Shorts in the
 * middle, and one bar at the foot that takes a product link or a prompt. The bar's mode picker decides
 * what sending does:
 *  - One video: make one video now, about the prompt, or about the product behind the link (or from the
 *    person's own script). Its settings are in the column on the right.
 *  - Calendar: plan a month for the product (or around a theme). The page turns into a conversation that
 *    asks the planner's questions one at a time and ends with the month itself, linked to the Calendar.
 * On narrower screens the settings fold into a sheet inside the bar.
 *
 * ?mode=video|calendar picks the mode; ?product= opens Calendar and starts with that link; ?topic=,
 * ?style=, ?voice= and ?channel= fill One video (use-video-form.ts).
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { CalendarChat } from "./calendar-chat";
import { EngineOffline } from "./engine-offline";
import { fieldId, readComposer } from "./form-model";
import { Greeting, SampleCards } from "./make-home";
import { modeOf, type MakeMode } from "./mode-switch";
import { EASE, reveal } from "./motion";
import { CalendarSettingsDialog, PlanSettings } from "./plan-settings";
import { PlanLine } from "./plan-line";
import { Composer } from "./prompt-box";
import { VideoSettings } from "./settings-column";
import { SOURCE_ERRORS, useVideoForm } from "./use-video-form";
import { usePlannerSession } from "./use-planner-session";
import "./make.css";

const subscribeNothing = () => () => {};
const WIDE = "(min-width: 1280px)";

/** The page renders on the client only: it reads the shared query cache, which can fill up early. */
export function MakeScreen() {
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  return hydrated ? <Make /> : <MakeSkeleton />;
}

/** Wide enough for the settings column beside the chat. */
function useWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

const PAGE = "flex min-h-[calc(100dvh-var(--chrome-h))] gap-3 px-3 sm:px-5 xl:pr-2.5";
const COLUMN = "mx-auto w-full max-w-[760px]";

function Make() {
  const params = useSearchParams();
  const reduced = useReducedMotion();
  const wide = useWide();
  const [mode, setModeState] = useState<MakeMode>(() => modeOf(params));
  const [sheetOpen, setSheetOpen] = useState(false);
  const form = useVideoForm({ revealSettings: () => setSheetOpen(true) });
  const session = usePlannerSession(mode === "calendar");
  const chatting = mode === "calendar" && !!session.source;

  // ?product= (from the Calendar's "Plan more", onboarding, a shared link): the chat starts with it.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const read = readComposer(params.get("product")?.slice(0, 2000) ?? "");
    if (read.kind === "link") session.start({ kind: "link", url: read.url });
  }, [params, session]);

  const setMode = (next: MakeMode) => {
    if (next === mode) return;
    setModeState(next);
    // Remember the mode in the address, so a reload or Back lands in the same place.
    const url = new URL(window.location.href);
    url.searchParams.set("mode", next);
    window.history.replaceState(window.history.state, "", url);
  };

  const video = mode === "video";
  const read = readComposer(form.text);
  const send = () => {
    if (video) return form.submit();
    if (read.kind === "empty") return;
    session.start(read.kind === "link" ? read : { kind: "theme", text: read.text.slice(0, 200) });
    form.setText("");
  };
  const tryLink = (url: string) => {
    form.setText(url);
    document.getElementById("nv-composer")?.focus({ preventScroll: true });
  };

  const sourceKey = video ? SOURCE_ERRORS.find((k) => form.errors[k]) : undefined;
  const settings = video ? <VideoSettings form={form} /> : <PlanSettings session={session} />;

  return (
    <div className={PAGE}>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className={cn(COLUMN, "flex flex-1 flex-col pt-[clamp(24px,7vh,84px)]")}>
          <AnimatePresence mode="wait" initial={false}>
            {chatting ? (
              <motion.div
                key="chat"
                initial={{ opacity: 0, y: reduced ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduced ? 0 : -8 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="pb-6"
              >
                <CalendarChat session={session} />
              </motion.div>
            ) : (
              <motion.div
                key="home"
                exit={{ opacity: 0, y: reduced ? 0 : -12, filter: reduced ? "none" : "blur(6px)" }}
                transition={{ duration: 0.28, ease: EASE }}
                className="flex flex-1 flex-col gap-8 pb-6"
              >
                <Greeting mode={mode} />
                <AnimatePresence initial={false}>
                  {video && form.offline && (
                    <motion.div key="offline" {...reveal} className="overflow-clip">
                      <EngineOffline onRetry={form.retryAll} retrying={form.retrying} />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="my-auto mx-auto w-full max-w-[620px]">
                  <SampleCards onTry={tryLink} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* The bar, held at the foot of the panel while the page scrolls under it. */}
        <div
          className={cn(
            COLUMN,
            "sticky bottom-0 z-10 bg-gradient-to-t from-white from-70% to-white/0 pt-5 pb-3",
          )}
        >
          <motion.div
            initial={{ opacity: 0, y: reduced ? 0 : 24, scale: reduced ? 1 : 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.25, ease: EASE }}
          >
            <Composer
              mode={mode}
              onMode={setMode}
              text={form.text}
              onText={form.setText}
              script={video ? form.script : null}
              onScript={form.setScript}
              onSend={send}
              canSend={read.kind !== "empty"}
              sending={video && form.submitting}
              sendLabel={video ? "Make the video" : "Plan the month"}
              error={sourceKey ? form.errors[sourceKey] : undefined}
              errorId={sourceKey ? `${fieldId(sourceKey)}-error` : undefined}
              shake={form.shake}
              settings={wide ? null : settings}
              settingsOpen={sheetOpen}
              onSettingsOpen={setSheetOpen}
            />
          </motion.div>
          <StatusLine form={form} video={video} chatting={chatting} />
        </div>
      </div>

      {wide && (
        <aside
          aria-labelledby="make-settings"
          className="sticky top-0 h-[calc(100dvh-var(--chrome-h))] w-[clamp(280px,21%,320px)] shrink-0 py-2.5"
        >
          <motion.div
            initial={{ opacity: 0, x: reduced ? 0 : 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, delay: 0.2, ease: EASE }}
            className="h-full overflow-y-auto overscroll-contain rounded-[24px] bg-[#f6f8ff] p-4 [scrollbar-width:thin]"
          >
            <h2 id="make-settings" className="mb-5 text-[14px] font-semibold text-foreground">
              <SwapText value={video ? "Video settings" : "Month settings"} />
            </h2>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: reduced ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduced ? 0 : -6 }}
                transition={{ duration: 0.22, ease: EASE }}
              >
                {settings}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </aside>
      )}

      <CalendarSettingsDialog session={session} />
    </div>
  );
}

/** Under the bar: how long the video takes (or what's wrong), and the free plan's line. */
function StatusLine({
  form,
  video,
  chatting,
}: {
  form: ReturnType<typeof useVideoForm>;
  video: boolean;
  chatting: boolean;
}) {
  const reduced = useReducedMotion();
  const line = !video
    ? chatting
      ? "Send another link or theme to start over."
      : "Strix reads the page, then asks two quick things."
    : form.submitting
      ? null
      : form.submitError
        ? form.submitError
        : form.attempted && form.errorCount > 0
          ? form.errorCount === 1
            ? "1 thing to fix first"
            : `${form.errorCount} things to fix first`
          : form.estimate;
  const bad = video && !form.submitting && (!!form.submitError || (form.attempted && form.errorCount > 0));
  return (
    <div className="px-4 pt-2.5 text-[12.5px] leading-snug">
      {video && form.submitting ? (
        <div role="status" className="flex items-center gap-3 text-foreground">
          <SwapText value={form.leaving ? "Opening its progress" : "Handing it to the engine"} />
          <span
            aria-hidden
            className="relative h-[3px] w-20 shrink-0 overflow-hidden rounded-full bg-orange/12"
          >
            <motion.span
              className="fire-bar absolute inset-y-0 w-1/3 rounded-full"
              animate={reduced ? { opacity: [0.5, 1, 0.5] } : { x: ["-100%", "300%"] }}
              transition={{ duration: 1.2, ease: "easeInOut", repeat: Infinity }}
            />
          </span>
        </div>
      ) : (
        <p
          role={bad ? "alert" : undefined}
          className={bad ? "font-medium text-destructive" : "text-muted-foreground"}
        >
          <SwapText value={line ?? ""} />
        </p>
      )}
      {video && (
        <div className="[&_p]:pt-1.5 [&_p]:text-[12.5px]">
          <PlanLine me={form.me} hidden={form.submitting} />
        </div>
      )}
    </div>
  );
}

/** Before the page is ready: the greeting's lines, the cards and the bar, nothing else. */
export function MakeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className={PAGE}>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className={cn(COLUMN, "flex flex-1 flex-col gap-8 pt-[clamp(24px,7vh,84px)]")}>
          <div>
            <div className="h-9 w-40 animate-pulse rounded-[12px] bg-sand" />
            <div className="mt-3 h-11 w-[min(520px,90%)] animate-pulse rounded-[12px] bg-sand" />
          </div>
          <div className="mx-auto my-auto grid w-full max-w-[620px] grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-[9/16] animate-pulse rounded-[18px] bg-sand" />
            ))}
          </div>
        </div>
        <div className={cn(COLUMN, "pt-5 pb-3")}>
          <div className="h-[118px] animate-pulse rounded-[28px] bg-[#eef3ff]" />
        </div>
      </div>
    </div>
  );
}
