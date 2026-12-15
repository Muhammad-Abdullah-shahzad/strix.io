"use client";

/** The automatic checks in plain words, what Strix fixed on its own, and what each step cost. */
import { STEP_LABELS, type QACheck, type QAReport, type StepName, type VideoDetail } from "@strix/shared";
import { formatCost, formatMs } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ToneMark } from "@/components/video-status-badge";
import { Block, PanelLayout } from "./panel";

/** Each check in plain words: what it is and what "passing" means. */
const CHECKS: Record<QACheck["id"], { name: string; means: string; unit?: (v: number) => string }> = {
  duration: { name: "Length", means: "Close to the length you asked for.", unit: (v) => `${v.toFixed(1)} s` },
  "caption-sync": {
    name: "Caption timing",
    means: "Captions appear as the words are spoken.",
    unit: (v) => `${Math.round(v)} ms off`,
  },
  "narration-match": {
    name: "Narration",
    means: "The voice says what the script says.",
    unit: (v) => `${(v * 100).toFixed(1)}% word error`,
  },
  "blank-frames": {
    name: "No blank frames",
    means: "No stretch of empty picture.",
    unit: (v) => (v === 0 ? "none found" : `${v} found`),
  },
  loudness: {
    name: "Loudness",
    means: "As loud as YouTube expects, without clipping.",
    unit: (v) => `${v} LUFS`,
  },
  "scene-visuals": { name: "Scene visuals", means: "Every scene has its own visual for its full length." },
  storyboard: { name: "Storyboard", means: "Every scene is staged with the right cast." },
};

function checkValue(c: QACheck): string | null {
  if (c.value === null) return null;
  const unit = CHECKS[c.id]?.unit;
  return typeof c.value === "number" && unit ? unit(c.value) : String(c.value);
}

const stepLabel = (step: string): string =>
  STEP_LABELS[step as StepName] ?? step.charAt(0).toUpperCase() + step.slice(1);

const STATUS_TEXT: Record<string, string> = {
  done: "Done",
  succeeded: "Done",
  cached: "Reused",
  failed: "Failed",
  skipped: "Skipped",
  running: "Running",
};

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export function QualityPanel({ qa, steps }: { qa: QAReport | null; steps: VideoDetail["steps"] }) {
  const failed = qa?.checks.filter((c) => !c.passed) ?? [];
  const totals = steps.reduce(
    (t, s) => ({
      ms: t.ms + s.durationMs,
      tin: t.tin + s.tokensIn,
      tout: t.tout + s.tokensOut,
      cost: t.cost + s.costUsd,
    }),
    { ms: 0, tin: 0, tout: 0, cost: 0 },
  );

  return (
    <PanelLayout>
      {qa ? (
        <>
          <h2 className="display text-[28px] leading-tight">
            {qa.needsReview
              ? "Have a look before you publish."
              : failed.length
                ? `${failed.length} check${failed.length === 1 ? "" : "s"} failed.`
                : "Every check passed."}
          </h2>
          <p className="mt-2 text-[14px] text-pretty text-muted-foreground">
            {qa.attempts > 1
              ? `Strix checked the video ${qa.attempts} times and fixed what it could on its own.`
              : "Strix checked the finished video on its own."}
          </p>

          <ul className="mt-5 grid gap-1">
            {qa.checks.map((c) => {
              const info = CHECKS[c.id];
              const value = checkValue(c);
              return (
                <li
                  key={c.id}
                  className={cn(
                    "rounded-[14px] px-3.5 py-3",
                    !c.passed && "bg-destructive/6 ring-1 ring-destructive/25",
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <ToneMark tone={c.passed ? "success" : "danger"} />
                    <span className="text-[15px] text-foreground">{info?.name ?? c.id}</span>
                    <span className="sr-only">{c.passed ? "passed" : "failed"}</span>
                    {value && (
                      <span
                        className={cn(
                          "ml-auto text-[13px] tabular-nums",
                          c.passed ? "text-muted-foreground" : "text-destructive",
                        )}
                      >
                        {value}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 pl-[17px] text-[13px] text-pretty text-muted-foreground">
                    {info?.means} Target: {c.threshold}.
                    {!c.passed && c.scenes?.length ? ` Scenes ${c.scenes.map((i) => i + 1).join(", ")}.` : ""}
                  </p>
                  {!c.passed && c.details && (
                    <p className="mt-1 pl-[17px] text-[13px] text-pretty text-foreground/80">{c.details}</p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="pt-10 text-center text-[15px] text-muted-foreground">
          No quality report for this video yet.
        </p>
      )}

      {qa && qa.fixes.length > 0 && (
        <Block label="Fixed on its own" className="mt-8">
          <ul className="grid gap-2">
            {qa.fixes.map((f, i) => (
              <li
                key={i}
                className="rounded-[14px] bg-background px-3.5 py-3 text-[14px] text-pretty ring-1 ring-border"
              >
                Try {f.attempt}: redid scene{f.scenes.length === 1 ? "" : "s"}{" "}
                {f.scenes.map((s) => s + 1).join(", ")}. {f.reason}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {steps.length > 0 && (
        <Block label="Steps of the last full run" className="mt-8">
          <p className="-mt-1 mb-3 text-[13px] text-pretty text-muted-foreground">
            Subscription CLIs report no tokens and no cost.
          </p>
          <div className="overflow-x-auto rounded-[14px] ring-1 ring-border">
            <table className="w-full text-[13px]">
              <thead className="bg-sand/60 text-left text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 font-normal">
                    Step
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">
                    Time
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">
                    Tokens in
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">
                    Out
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">
                    Cost
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {steps.map((s, i) => {
                  const status = STATUS_TEXT[s.status] ?? s.status;
                  return (
                    <tr key={`${s.step}-${i}`}>
                      <th scope="row" className="px-3 py-2 text-left font-normal">
                        <span className="text-foreground">{stepLabel(s.step)}</span>
                        {status !== "Done" && (
                          <span
                            className={cn(
                              "ml-2",
                              s.status === "failed" ? "text-destructive" : "text-muted-foreground",
                            )}
                          >
                            {status.toLowerCase()}
                          </span>
                        )}
                      </th>
                      <td className="px-3 py-2 text-right text-muted-foreground">{formatMs(s.durationMs)}</td>
                      <td className="px-3 py-2 text-right text-muted-foreground" title={String(s.tokensIn)}>
                        {compact.format(s.tokensIn)}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground" title={String(s.tokensOut)}>
                        {compact.format(s.tokensOut)}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground">{formatCost(s.costUsd)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-border bg-sand/60 tabular-nums">
                <tr>
                  <th scope="row" className="px-3 py-2 text-left font-medium">
                    Total
                  </th>
                  <td className="px-3 py-2 text-right">{formatMs(totals.ms)}</td>
                  <td className="px-3 py-2 text-right">{compact.format(totals.tin)}</td>
                  <td className="px-3 py-2 text-right">{compact.format(totals.tout)}</td>
                  <td className="px-3 py-2 text-right">{formatCost(totals.cost)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Block>
      )}
    </PanelLayout>
  );
}
