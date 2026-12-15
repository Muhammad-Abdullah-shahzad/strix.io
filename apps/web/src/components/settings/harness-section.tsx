"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { RadioGroup } from "radix-ui";
import type { AppSettings, HarnessId, HarnessStatus } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { EngineErrorState } from "@/components/channels/engine-error";
import { inputClass } from "@/components/channels/field-styles";
import { SetupHint } from "./command-block";
import { HarnessLogo } from "./harness-logo";
import { EASE, InlineMessage, SPRING, SwapText, WorkingBar, useCollapse, useFlash } from "./feedback";
import { SettingsRow, SettingsSection } from "./section";
import { useSaveSettings } from "./use-save-settings";

/**
 * The plain list says what's installed; the login check runs only on request.
 * Show the plain list, with login results from the last check filled in where the plain list doesn't know.
 */
function mergeHarnesses(base?: HarnessStatus[], checked?: HarnessStatus[]): HarnessStatus[] | undefined {
  if (!base) return checked;
  if (!checked) return base;
  return base.map((h) => {
    const c = checked.find((x) => x.id === h.id);
    if (!c || h.loggedIn !== null) return h;
    return { ...h, loggedIn: c.loggedIn, setupHint: c.setupHint ?? h.setupHint };
  });
}

/** Usable ones first; otherwise the server's order. */
function sortHarnesses(list: HarnessStatus[]): HarnessStatus[] {
  return [...list].sort((a, b) => Number(b.available) - Number(a.available));
}

function unavailableReason(h: HarnessStatus): string {
  return h.id === "anthropic-api" ? "Coming in Phase 6" : "Not supported yet";
}

/** "2.1.346 (Claude Code)" or "codex-cli 0.9.1" → "2.1.346" / "0.9.1"; anything else as given. */
function shortVersion(v: string): string {
  return /\d+(?:\.\d+)+/.exec(v)?.[0] ?? v;
}

export function HarnessSection({ settings }: { settings: AppSettings }) {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: qk.harnesses(false), queryFn: () => api.harnesses(false) });
  const checked = useQuery({
    queryKey: qk.harnesses(true),
    queryFn: () => api.harnesses(true),
    enabled: false,
    staleTime: Infinity,
    retry: false,
  });
  const save = useSaveSettings();
  const collapse = useCollapse();

  const harnesses = mergeHarnesses(list.data, checked.data);
  const checking = checked.isFetching;
  const [checkedFlash, flashChecked] = useFlash(2000);
  const [checkError, setCheckError] = useState<string | null>(null);

  // The choice follows the click at once; the save waits a moment so arrowing through the group sends one request.
  const [chosen, setChosen] = useState<HarnessId | null>(null);
  const [switchError, setSwitchError] = useState<{ id: HarnessId; message: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const savedHarness = useRef(settings.harness);
  useEffect(() => {
    savedHarness.current = settings.harness;
  }, [settings.harness]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const active = chosen ?? settings.harness;

  function choose(value: string) {
    const id = value as HarnessId;
    setChosen(id);
    setSwitchError(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (id === savedHarness.current) {
        setChosen(null);
        return;
      }
      save.mutate(
        { harness: id },
        {
          onError: (err) => setSwitchError({ id, message: `Couldn't switch: ${err.message}` }),
          onSettled: () => setChosen((c) => (c === id ? null : c)),
        },
      );
    }, 300);
  }

  async function checkLogin() {
    setCheckError(null);
    const res = await checked.refetch();
    void qc.invalidateQueries({ queryKey: qk.status });
    if (res.isError) setCheckError(`Couldn't check: ${res.error.message}`);
    else flashChecked();
  }

  return (
    <SettingsSection
      id="ai"
      index={0}
      title="AI"
      description="The AI that researches and writes your videos. Strix runs it on this computer, on your own login."
      actions={
        <Button
          variant="outline"
          onClick={checkLogin}
          disabled={checking || !harnesses}
          aria-describedby="check-login-note"
          className="h-10 min-w-32 rounded-full px-4 text-[14px] font-semibold"
        >
          <SwapText>{checking ? "Checking" : checkedFlash ? "Checked" : "Check login"}</SwapText>
        </Button>
      }
    >
      <AnimatePresence initial={false}>
        {checking && (
          <motion.div key="checking" {...collapse} className="overflow-clip">
            <div className="pb-5">
              <p id="check-login-note" className="text-[14px] text-muted-foreground" role="status">
                Asking each installed AI whether you&apos;re logged in. This can take a few seconds.
              </p>
              <WorkingBar className="mt-3 max-w-[320px]" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <InlineMessage className="pt-0 pb-4">{checkError}</InlineMessage>
      <p className="sr-only" aria-live="polite">
        {checkedFlash ? "Login check finished. Each AI shows its result." : ""}
      </p>

      {list.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2" role="status" aria-label="Loading the AIs">
          {[0, 1, 2, 3].map((i) => (
            <RowPlaceholder key={i} />
          ))}
        </div>
      ) : list.isError && !harnesses ? (
        <EngineErrorState
          error={list.error}
          what="the AIs"
          onRetry={() => void list.refetch()}
          retrying={list.isFetching}
        />
      ) : harnesses ? (
        <RadioGroup.Root
          value={active}
          onValueChange={choose}
          aria-label="The AI that writes your videos"
          // A card showing its setup steps takes the whole row; the next card moves up beside the one before.
          className="grid grid-flow-row-dense gap-3 sm:grid-cols-2"
        >
          {sortHarnesses(harnesses).map((h, i) => (
            <HarnessRow
              key={h.id}
              harness={h}
              index={i}
              selected={active === h.id}
              saving={save.isPending && active === h.id}
              checking={checking}
              wasChecked={!!checked.data?.some((c) => c.id === h.id)}
              error={switchError?.id === h.id ? switchError.message : null}
            />
          ))}
        </RadioGroup.Root>
      ) : null}

      <p className="mt-5 rounded-[16px] bg-[#f3f7ff] px-4 py-3 text-[13.5px] text-pretty text-foreground/75">
        Strix uses the AI you&apos;re logged in to on this computer. It never sees, copies or stores your
        password or tokens. Each person uses their own plan.
      </p>

      <ModelField settings={settings} />
    </SettingsSection>
  );
}

function RowPlaceholder() {
  return (
    <div className="rounded-[20px] p-4 ring-1 ring-border" aria-hidden>
      <span className="flex items-center gap-3.5">
        <span className="size-11 shrink-0 skeleton rounded-[14px] bg-sand" />
        <span className="grid flex-1 gap-2">
          <span className="h-4 w-28 skeleton rounded-md bg-sand" />
          <span className="h-3.5 w-44 skeleton rounded-md bg-sand/70" />
        </span>
      </span>
      <span className="mt-4 block h-3.5 w-36 skeleton rounded-md bg-sand/60" />
    </div>
  );
}

/** One AI as a card: its logo, name and line, and how it stands on this computer. The one in use is ringed. */
function HarnessRow({
  harness: h,
  index,
  selected,
  saving,
  checking,
  wasChecked,
  error,
}: {
  harness: HarnessStatus;
  index: number;
  selected: boolean;
  saving: boolean;
  checking: boolean;
  /** A login check has run since the page opened (so "unknown" means it couldn't tell, not "not asked"). */
  wasChecked: boolean;
  error: string | null;
}) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const descId = `${uid}-desc`;
  const stateId = `${uid}-state`;
  const collapse = useCollapse();
  const isFixture = h.id === "fixture";
  const live = selected && h.available;
  const needsSetup =
    h.available &&
    !isFixture &&
    !!h.setupHint &&
    (!h.installed || h.loggedIn === false || (h.loggedIn === null && wasChecked && !checking));

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 + index * 0.05, duration: 0.45, ease: EASE, layout: SPRING }}
      className={cn(
        "relative rounded-[20px] bg-card ring-1 ring-border transition-[background-color] duration-300 sm:last:odd:col-span-2 sm:has-[[data-steps=open]]:col-span-2",
        live && "bg-[#f3f7ff]",
        !h.available && "opacity-55",
      )}
    >
      {live && (
        // One ring that slides from card to card, so a switch reads as a move.
        <motion.div
          layoutId="harness-halo"
          transition={SPRING}
          aria-hidden
          className="pointer-events-none absolute -inset-px rounded-[21px] ring-2 ring-orange"
        />
      )}
      <RadioGroup.Item
        value={h.id}
        disabled={!h.available}
        aria-labelledby={titleId}
        aria-describedby={`${descId} ${stateId}`}
        className={cn(
          "relative flex w-full flex-col rounded-[20px] p-4 text-left outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-orange/70",
          h.available ? "cursor-pointer" : "cursor-not-allowed",
          !live && h.available && "hover:bg-sand/40",
        )}
      >
        <span className="flex w-full items-start gap-3.5">
          <HarnessLogo id={h.id} />
          <span className="min-w-0 flex-1 pt-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span id={titleId} className="text-[16px] leading-tight font-semibold text-foreground">
                {h.label}
              </span>
              <AnimatePresence initial={false}>
                {live && (
                  <motion.span
                    key="in-use"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="rounded-full bg-orange px-2 py-0.5 text-[11.5px] font-semibold text-white"
                  >
                    <SwapText>{saving ? "Switching" : "In use"}</SwapText>
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            <span
              id={descId}
              className="mt-1 block text-[13.5px] leading-snug text-pretty text-muted-foreground"
            >
              {h.blurb}
            </span>
          </span>
          <span
            aria-hidden
            className={cn(
              "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-white ring-1 transition-[box-shadow] duration-200",
              live ? "ring-orange" : "ring-foreground/25",
            )}
          >
            <AnimatePresence initial={false}>
              {live && (
                <motion.span
                  key="dot"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  transition={SPRING}
                  className="size-2.5 rounded-full bg-orange"
                />
              )}
            </AnimatePresence>
          </span>
        </span>
        <span id={stateId} className="mt-4 block w-full pl-[58px] text-[13px] leading-5">
          <HarnessState harness={h} index={index} checking={checking} wasChecked={wasChecked} />
        </span>
      </RadioGroup.Item>
      <div className="relative px-4 pl-[74px]">
        <InlineMessage className="pt-0 pb-3">{error}</InlineMessage>
      </div>
      <AnimatePresence initial={false}>
        {needsSetup && h.setupHint && (
          <motion.div key="setup" {...collapse} className="relative overflow-clip">
            <SetupArea
              hint={h.setupHint}
              installed={h.installed}
              defaultOpen={selected || h.installed}
              selected={selected}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

type Tone = "ok" | "warn" | "busy" | "muted";

function loginWords(h: HarnessStatus, checking: boolean, wasChecked: boolean): { text: string; tone: Tone } {
  if (h.loggedIn === true) return { text: "Logged in", tone: "ok" };
  if (h.loggedIn === false) return { text: "Not logged in", tone: "warn" };
  if (checking) return { text: "Checking login", tone: "busy" };
  if (wasChecked) return { text: "Login unclear", tone: "warn" };
  return { text: "Login not checked", tone: "muted" };
}

/** Installed and version on the first line, the login in words on the second. */
function HarnessState({
  harness: h,
  index,
  checking,
  wasChecked,
}: {
  harness: HarnessStatus;
  index: number;
  checking: boolean;
  wasChecked: boolean;
}) {
  if (!h.available) return <span className="block text-muted-foreground">{unavailableReason(h)}</span>;
  if (h.id === "fixture") {
    return (
      <span className="flex flex-wrap gap-x-3 gap-y-0.5">
        <span className="text-foreground/85">Built in</span>
        <span className="text-muted-foreground">No login needed</span>
      </span>
    );
  }
  const login = loginWords(h, checking, wasChecked);
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5">
      <span className={h.installed ? "text-foreground/85" : "font-medium text-orange-ink"}>
        {h.installed ? (h.version ? `Version ${shortVersion(h.version)}` : "Installed") : "Not installed"}
      </span>
      {h.installed && <LandingLine text={login.text} tone={login.tone} delay={index * 0.09} />}
    </span>
  );
}

const DOT: Record<Tone, string | null> = {
  ok: "bg-success",
  warn: "bg-warning",
  busy: "bg-orange",
  muted: null,
};

/** A status line whose new value drops in, a beat after the row above, when a check lands. */
function LandingLine({ text, tone, delay }: { text: string; tone: Tone; delay: number }) {
  const dot = DOT[tone];
  return (
    <span className="relative flex overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={text}
          initial={{ y: "90%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-90%", opacity: 0 }}
          transition={{ ...SPRING, delay: tone === "busy" ? 0 : delay }}
          className={cn(
            "flex items-center gap-2 whitespace-nowrap",
            tone === "warn"
              ? "text-orange-ink"
              : tone === "muted"
                ? "text-muted-foreground"
                : "text-foreground/85",
          )}
        >
          {dot && (
            <motion.span
              aria-hidden
              className={cn("size-1.5 rounded-full", dot)}
              animate={tone === "busy" ? { opacity: [1, 0.3, 1] } : { opacity: 1 }}
              transition={tone === "busy" ? { duration: 1, repeat: Infinity } : { duration: 0.2 }}
            />
          )}
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** How to install or log in, under the row: open for the harness in use (or one that's installed but logged out), a click away otherwise. */
function SetupArea({
  hint,
  installed,
  defaultOpen,
  selected,
}: {
  hint: string;
  installed: boolean;
  defaultOpen: boolean;
  selected: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const collapse = useCollapse();
  // Choosing a harness that isn't ready opens its instructions.
  const [wasSelected, setWasSelected] = useState(selected);
  if (selected !== wasSelected) {
    setWasSelected(selected);
    if (selected) setOpen(true);
  }

  return (
    <div data-steps={open ? "open" : "closed"} className="px-4 pb-4 pl-[74px]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="rounded-[6px] text-[14px] text-muted-foreground underline decoration-orange/60 decoration-1 underline-offset-[5px] outline-none transition-colors hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange/70"
      >
        <SwapText>{open ? "Hide the steps" : installed ? "How to log in" : "How to set it up"}</SwapText>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={panelId} key="panel" {...collapse} className="overflow-clip">
            <SetupHint hint={hint} className="pt-3" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Optional model override. Blank = the harness's own default. Saved on submit. */
function ModelField({ settings }: { settings: AppSettings }) {
  const [value, setValue] = useState(settings.model);
  const [base, setBase] = useState(settings.model);
  const [error, setError] = useState<string | null>(null);
  const [saved, flashSaved] = useFlash();
  const save = useSaveSettings();

  // Follow the server when it changes underneath us (another tab, a reset), unless mid-edit.
  if (settings.model !== base) {
    setBase(settings.model);
    if (value === base) setValue(settings.model);
  }

  const dirty = value.trim() !== settings.model;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dirty) return;
    setError(null);
    save.mutate(
      { model: value.trim() },
      {
        onSuccess: flashSaved,
        onError: (err) => setError(`Couldn't save the model: ${err.message}`),
      },
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-7">
      <SettingsRow
        label={
          <Label htmlFor="settings-model" className="text-[15px] font-medium">
            Model
          </Label>
        }
        hint="Optional"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="settings-model"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            placeholder="The AI's default"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "settings-model-error" : "settings-model-hint"}
            className={cn(inputClass, "max-w-[280px]")}
          />
          <Button
            type="submit"
            variant={dirty ? "default" : "outline"}
            disabled={(!dirty && !saved) || save.isPending}
            className="h-11 min-w-24 rounded-full px-5 font-semibold"
          >
            <SwapText>{save.isPending ? "Saving" : saved && !dirty ? "Saved" : "Save"}</SwapText>
          </Button>
          <AnimatePresence initial={false}>
            {dirty && !save.isPending && (
              <motion.div
                key="undo"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.16 }}
              >
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11"
                  onClick={() => setValue(settings.model)}
                >
                  Undo
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <p id="settings-model-hint" className="mt-2 text-[14px] text-muted-foreground">
          Leave it blank to use the AI&apos;s own default model.
        </p>
        <InlineMessage id="settings-model-error" className="pt-1">
          {error}
        </InlineMessage>
      </SettingsRow>
    </form>
  );
}
