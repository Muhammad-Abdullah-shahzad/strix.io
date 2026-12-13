"use client";

/**
 * The editor, shown with a faithful code-built copy of the app's own (components/editor): the player on
 * its ember stage, the scene panel beside it and the scene timeline under both, filled with the real
 * cats short. When it comes into view it replays that video's real edit once: scene 3's on-screen
 * title went from "Floor 7" to "The strange part", and only scene 3 was rendered again.
 * The timeline and the panel's switch work: pick any scene to see it, or try another voice.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CATS_EDIT, CATS_SCENES, MOCK_VOICES, sceneClip, sceneThumb } from "./content";
import { ClipView, useOnScreen } from "./media";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const TOTAL = CATS_SCENES.at(-1)?.end ?? 0;
const RENDER_MS = 2600;

type Phase = "view" | "edit" | "render" | "done";
type Tab = "scene" | "voice";

export function EditorMock() {
  const reduce = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const onScreen = useOnScreen(root, 0.45);
  const [sel, setSel] = useState<number>(CATS_EDIT.scene);
  const [phase, setPhase] = useState<Phase>("view");
  const [typed, setTyped] = useState<string>(CATS_EDIT.after);
  const [tab, setTab] = useState<Tab>("scene");
  const [voice, setVoice] = useState(0);
  const timers = useRef<number[]>([]);
  const played = useRef(false);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

  /** The real edit, replayed: select scene 3, retype its title, render only that scene. */
  const runEdit = useCallback(() => {
    clear();
    setTab("scene");
    setSel(CATS_EDIT.scene);
    if (reduce) {
      setTyped(CATS_EDIT.after);
      setPhase("done");
      return;
    }
    setTyped(CATS_EDIT.before);
    setPhase("edit");
    let t = 900;
    for (let i = CATS_EDIT.before.length - 1; i >= 0; i--) {
      const s = CATS_EDIT.before.slice(0, i);
      at((t += 55), () => setTyped(s));
    }
    t += 180;
    for (let i = 1; i <= CATS_EDIT.after.length; i++) {
      const s = CATS_EDIT.after.slice(0, i);
      at((t += 48), () => setTyped(s));
    }
    at((t += 650), () => setPhase("render"));
    at(t + RENDER_MS, () => setPhase("done"));
  }, [reduce]);

  useEffect(() => {
    if (!onScreen || played.current) return;
    played.current = true;
    runEdit();
  }, [onScreen, runEdit]);
  useEffect(() => clear, []);

  const pick = (i: number) => {
    clear();
    setSel(i);
    setPhase((p) => (p === "done" && i === CATS_EDIT.scene ? "done" : "view"));
    setTyped(CATS_EDIT.after);
  };

  const scene = CATS_SCENES[sel] ?? CATS_SCENES[0]!;
  const rendering = phase === "render";

  return (
    <div ref={root}>
      <div className="ember-edge rounded-[32px] bg-[rgba(28,21,18,.55)] p-3 shadow-[0_60px_140px_-60px_rgba(255,77,26,.55),0_0_0_1px_rgba(255,180,140,.1)] sm:p-4">
        <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
          <Stage index={sel} dimmed={rendering} />
          <Panel
            tab={tab}
            onTab={setTab}
            scene={scene}
            index={sel}
            phase={phase}
            typed={typed}
            voice={voice}
            onVoice={setVoice}
          />
          <Timeline sel={sel} onPick={pick} redoing={rendering ? CATS_EDIT.scene : null} className="lg:col-span-2" />
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={runEdit}
          disabled={phase === "edit" || phase === "render"}
          className="rounded-full px-4 py-2 text-[14.5px] text-muted-foreground transition-colors duration-200 hover:bg-raised hover:text-foreground disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-glow"
        >
          Play the edit again
        </button>
      </div>
    </div>
  );
}

/** The player at its real shape on the ember stage, the scene's frame glowing behind it. */
function Stage({ index, dimmed }: { index: number; dimmed: boolean }) {
  return (
    <div className="ember-edge relative h-[min(560px,74vh)] min-h-[420px] overflow-hidden rounded-[28px] bg-card">
      <div aria-hidden className="absolute inset-0">
        <AnimatePresence initial={false}>
          <motion.div
            key={index}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: dimmed ? 0.16 : 0.34 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: EASE }}
          >
            <Image src={sceneThumb(index)} alt="" fill sizes="200px" className="scale-125 object-cover blur-[60px] saturate-[1.15]" />
          </motion.div>
        </AnimatePresence>
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_40%,transparent_30%,rgba(18,13,11,.75)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-[radial-gradient(70%_100%_at_50%_100%,rgba(255,77,26,.24),rgba(179,32,15,.08)_50%,transparent_75%)]" />
      </div>
      <div className="absolute inset-5 flex items-center justify-center">
        <div className="relative aspect-[9/16] h-full overflow-hidden rounded-[18px] bg-black shadow-[0_30px_80px_-20px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,180,140,.12)]">
          <AnimatePresence initial={false}>
            <motion.div
              key={index}
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <ClipView
                clip={{ src: sceneClip(index), still: sceneThumb(index), alt: "" }}
                label={`Scene ${index + 1} of the cats short`}
                sizes="320px"
                className="absolute inset-0"
              />
            </motion.div>
          </AnimatePresence>
          <AnimatePresence>
            {dimmed && (
              <motion.div
                key="redo"
                className="absolute inset-0 flex items-end justify-center bg-[rgba(18,13,11,.55)] pb-8 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                <motion.span
                  aria-hidden
                  className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_100%,rgba(255,77,26,.55),rgba(179,32,15,.2)_55%,transparent)]"
                  animate={{ opacity: [0.55, 1, 0.55] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                />
                <span className="relative text-[14px] text-foreground">Rendering scene {index + 1}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Panel({
  tab,
  onTab,
  scene,
  index,
  phase,
  typed,
  voice,
  onVoice,
}: {
  tab: Tab;
  onTab: (t: Tab) => void;
  scene: (typeof CATS_SCENES)[number];
  index: number;
  phase: Phase;
  typed: string;
  voice: number;
  onVoice: (i: number) => void;
}) {
  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "scene", label: "Scene" },
    { id: "voice", label: "Voice" },
  ];
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    <div className="flex min-h-[440px] flex-col overflow-hidden rounded-[28px] bg-card/85 ring-1 ring-border lg:h-[min(560px,74vh)] lg:min-h-[420px]">
      <div className="shrink-0 px-4 pt-4">
        <div role="tablist" aria-label="Editor panels" className="grid grid-cols-2 gap-1 rounded-[14px] bg-background/50 p-1 ring-1 ring-border">
          {tabs.map((t, i) => {
            const on = tab === t.id;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                id={`mk-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`mk-panel-${t.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => onTab(t.id)}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                  e.preventDefault();
                  const next = tabs[(i + 1) % tabs.length]!;
                  onTab(next.id);
                  refs.current[(i + 1) % tabs.length]?.focus();
                }}
                className="relative h-9 rounded-[10px] text-[14px] focus-visible:outline-2 focus-visible:outline-glow"
              >
                {on && <motion.span layoutId="mk-editor-tab" className="absolute inset-0 rounded-[10px] bg-raised ring-1 ring-border" transition={SPRING} />}
                <span className={cn("relative transition-colors", on ? "text-foreground" : "text-muted-foreground")}>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={tab}
            role="tabpanel"
            id={`mk-panel-${tab}`}
            aria-labelledby={`mk-tab-${tab}`}
            className="flex h-full flex-col"
            initial={{ opacity: 0, x: tab === "voice" ? 28 : -28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: tab === "voice" ? -28 : 28 }}
            transition={{ x: SPRING, opacity: { duration: 0.18 } }}
          >
            {tab === "scene" ? <SceneView scene={scene} index={index} phase={phase} typed={typed} /> : <VoiceView voice={voice} onVoice={onVoice} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function SceneView({ scene, index, phase, typed }: { scene: (typeof CATS_SCENES)[number]; index: number; phase: Phase; typed: string }) {
  const isEdit = index === CATS_EDIT.scene;
  const editing = isEdit && phase === "edit";
  const rendering = isEdit && phase === "render";
  const done = isEdit && phase === "done";
  return (
    <>
      <div className="min-h-0 flex-1 overflow-hidden px-6 pt-5 pb-5">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="display text-[28px] leading-none">
                Scene {index + 1} <span className="text-[16px] font-normal tracking-normal text-muted-foreground">of {CATS_SCENES.length}</span>
              </h3>
              <span className="text-[13.5px] text-muted-foreground tabular-nums">
                {formatDuration(scene.start)} to {formatDuration(scene.end)}
              </span>
            </div>
            <p className="mt-2 text-[13px] text-muted-foreground">{scene.kind}</p>

            <p className="mt-6 mb-2 text-[13px] text-muted-foreground">Narration</p>
            <p className="text-[17px] leading-[1.55] text-pretty text-foreground">{scene.narration}</p>

            {isEdit && (
              <>
                <p className="mt-6 mb-2 text-[13px] text-muted-foreground">On-screen text</p>
                <div
                  className={cn(
                    "rounded-[12px] px-3.5 py-2.5 ring-1 transition-[box-shadow,background-color] duration-300",
                    editing ? "bg-background/60 ring-flame/60 shadow-[0_0_24px_-6px_rgba(255,77,26,.5)]" : "bg-raised/60 ring-border",
                  )}
                >
                  <p className="text-[12px] text-muted-foreground">Title</p>
                  <p className="mt-0.5 min-h-[1.5em] text-[15px] text-foreground">
                    {editing ? typed : CATS_EDIT.after}
                    {editing && (
                      <motion.span
                        aria-hidden
                        className="ml-px inline-block h-[1.05em] w-[2px] translate-y-[0.18em] bg-ember"
                        animate={{ opacity: [1, 0, 1] }}
                        transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
                      />
                    )}
                  </p>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="shrink-0 border-t border-border bg-card/60 px-6 py-4">
        <AnimatePresence initial={false} mode="wait">
          {rendering ? (
            <motion.div key="render" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22, ease: EASE }}>
              <p className="text-[14.5px] text-foreground" role="status">
                Rendering scene {index + 1} again
              </p>
              <div className="mt-2.5 h-[5px] overflow-hidden rounded-full bg-raised">
                <motion.div
                  className="fire-bar h-full origin-left rounded-full"
                  initial={{ scaleX: 0.04 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: RENDER_MS / 1000, ease: [0.4, 0, 0.2, 1] }}
                />
              </div>
            </motion.div>
          ) : done ? (
            <motion.p
              key="done"
              role="status"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="text-[14.5px] leading-snug"
            >
              <span className="text-glow">Scene {index + 1} is new.</span>{" "}
              <span className="text-muted-foreground">The other {CATS_SCENES.length - 1} stayed exactly as they were.</span>
            </motion.p>
          ) : (
            <motion.div key="actions" aria-hidden initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22, ease: EASE }} className="flex items-center gap-2">
              {editing ? (
                <>
                  <span className="fire inline-flex h-10 items-center rounded-[12px] px-5 text-[14px] font-semibold">Re-render scene {index + 1}</span>
                  <span className="inline-flex h-10 items-center rounded-[12px] px-4 text-[14px] text-muted-foreground">Cancel</span>
                </>
              ) : (
                <>
                  <span className="inline-flex h-10 items-center rounded-[12px] border border-input bg-card/60 px-5 text-[14px]">Edit</span>
                  <span className="inline-flex h-10 items-center rounded-[12px] px-4 text-[14px] text-foreground/85">Re-stage</span>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

function VoiceView({ voice, onVoice }: { voice: number; onVoice: (i: number) => void }) {
  return (
    <>
      <div className="min-h-0 flex-1 px-6 pt-5 pb-5">
        <h3 className="display text-[28px] leading-none">Voice</h3>
        <p className="mt-2 text-[13px] text-muted-foreground">English, 1x speed</p>
        <ul className="mt-6 grid gap-1.5" aria-label="Voices">
          {MOCK_VOICES.map((v, i) => {
            const on = voice === i;
            return (
              <li key={v}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onVoice(i)}
                  className="relative flex h-12 w-full items-center justify-between rounded-[12px] px-4 text-left text-[15px] focus-visible:outline-2 focus-visible:outline-glow"
                >
                  {on && <motion.span layoutId="mk-voice" className="ember-halo absolute inset-0 rounded-[12px] bg-raised" transition={SPRING} />}
                  <span className={cn("relative", on ? "text-foreground" : "text-muted-foreground")}>{v}</span>
                  {i === 0 && <span className="relative text-[13px] text-muted-foreground">In this video</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="shrink-0 border-t border-border bg-card/60 px-6 py-4">
        <p className="text-[14.5px] leading-snug text-muted-foreground">
          A new voice re-records the narration. <span className="text-foreground">Every scene keeps its picture.</span>
        </p>
      </div>
    </>
  );
}

/** The filmstrip: one frame per scene, as wide as the scene is long. Arrow keys move between scenes. */
function Timeline({ sel, onPick, redoing, className }: { sel: number; onPick: (i: number) => void; redoing: number | null; className?: string }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const step = (i: number) => {
    const next = Math.max(0, Math.min(CATS_SCENES.length - 1, i));
    onPick(next);
    refs.current[next]?.focus();
  };
  const scene = CATS_SCENES[sel];
  return (
    <div className={cn("px-1 pt-1 pb-1", className)}>
      <div className="flex items-baseline justify-between px-1 pb-2.5 text-[13px] text-muted-foreground">
        <span>
          Scene <span className="text-foreground tabular-nums">{sel + 1}</span> of {CATS_SCENES.length}
          {redoing !== null && <span className="ml-4 text-flame">Redoing scene {redoing + 1}</span>}
        </span>
        <span className="tabular-nums">
          <span className="text-foreground">{formatDuration(scene?.start)}</span> of {formatDuration(TOTAL)}
        </span>
      </div>
      <div role="toolbar" aria-label="Scenes. Use the arrow keys to move between scenes." className="relative flex h-[64px] gap-1 sm:h-[72px] sm:gap-1.5">
        {CATS_SCENES.map((s, i) => {
          const on = i === sel;
          const redo = redoing === i;
          return (
            <button
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              tabIndex={on ? 0 : -1}
              aria-label={`Scene ${i + 1}, ${formatDuration(s.start)} to ${formatDuration(s.end)}`}
              aria-current={on ? "true" : undefined}
              onClick={() => onPick(i)}
              onKeyDown={(e) => {
                const next =
                  e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? CATS_SCENES.length - 1 : null;
                if (next === null) return;
                e.preventDefault();
                step(next);
              }}
              style={{ flexGrow: s.end - s.start }}
              className="group relative min-w-0 basis-0 rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <span className="absolute inset-0 overflow-hidden rounded-[10px] bg-raised">
                <Image
                  src={sceneThumb(i)}
                  alt=""
                  fill
                  sizes="90px"
                  draggable={false}
                  className={cn(
                    "object-cover transition-opacity duration-300",
                    redo ? "opacity-30" : on ? "opacity-100" : "opacity-45 group-hover:opacity-80",
                  )}
                />
                {redo && (
                  <motion.span
                    aria-hidden
                    className="absolute inset-0 bg-[radial-gradient(90%_90%_at_50%_100%,rgba(255,77,26,.7),rgba(179,32,15,.25)_60%,transparent)]"
                    animate={{ opacity: [0.55, 1, 0.55] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
                <span
                  className={cn(
                    "absolute bottom-1 left-1.5 text-[11.5px] leading-none tabular-nums [text-shadow:0_1px_3px_rgba(0,0,0,.9)]",
                    on ? "text-foreground" : "text-foreground/70",
                  )}
                >
                  {i + 1}
                </span>
              </span>
              {redo && <span aria-hidden className="ember-halo pointer-events-none absolute inset-0 rounded-[10px]" />}
              {on && (
                <motion.span
                  layoutId="mk-timeline-current"
                  aria-hidden
                  className="pointer-events-none absolute -inset-[3px] rounded-[13px] shadow-[0_0_24px_-2px_rgba(255,77,26,.65)] ring-2 ring-flame"
                  transition={SPRING}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
