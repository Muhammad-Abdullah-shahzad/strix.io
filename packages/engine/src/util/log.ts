import { EventEmitter } from "node:events";
import pc from "picocolors";
import type { ProgressEvent } from "@strix/shared";

/** Progress bus: the CLI prints it; the Phase 3 web app will stream it over SSE. */
export class ProgressBus extends EventEmitter {
  emitEvent(e: ProgressEvent): void {
    this.emit("event", e);
  }
  onEvent(fn: (e: ProgressEvent) => void): () => void {
    this.on("event", fn);
    return () => this.off("event", fn);
  }
}

export function fmtMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  const m = Math.floor(ms / 60_000);
  return `${m}m ${Math.round((ms % 60_000) / 1000)}s`;
}

/** Human-readable console output for CLI runs. */
export function attachConsolePrinter(bus: ProgressBus, verbose = false): () => void {
  let lastPct = -1;
  return bus.onEvent((e) => {
    switch (e.type) {
      case "job":
        if (e.status === "started")
          console.log(pc.bold(`\n▶ Job ${e.jobId}`) + (e.message ? pc.dim(`  ${e.message}`) : ""));
        else if (e.status === "succeeded")
          console.log(pc.green(pc.bold(`\n✔ Done`)) + (e.message ? `  ${e.message}` : ""));
        else console.log(pc.red(pc.bold(`\n✖ Failed`)) + (e.message ? `  ${e.message}` : ""));
        break;
      case "step": {
        const name = e.step.padEnd(10);
        if (e.status === "started") {
          lastPct = -1;
          if (verbose) console.log(pc.cyan(`  … ${name}`));
        } else if (e.status === "cached")
          console.log(pc.dim(`  ◦ ${name} cached`) + (e.message ? pc.dim(`  ${e.message}`) : ""));
        else if (e.status === "succeeded")
          console.log(
            `  ${pc.green("✓")} ${name} ${pc.dim(fmtMs(e.durationMs ?? 0))}` +
              (e.message ? pc.dim(`  ${e.message}`) : ""),
          );
        else console.log(`  ${pc.red("✗")} ${name} ${e.message ?? ""}`);
        break;
      }
      case "progress": {
        const pct = Math.floor(e.pct / 10) * 10;
        if (pct !== lastPct && (verbose || pct % 20 === 0)) {
          lastPct = pct;
          console.log(pc.dim(`      ${e.step} ${pct}%${e.message ? `  ${e.message}` : ""}`));
        }
        break;
      }
      case "log":
        if (e.level === "warn") console.log(pc.yellow(`  ! ${e.message}`));
        else if (e.level === "error") console.log(pc.red(`  ! ${e.message}`));
        else if (verbose) console.log(pc.dim(`    ${e.message}`));
        break;
    }
  });
}
