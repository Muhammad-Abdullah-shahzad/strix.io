"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { api, qk } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EngineErrorState } from "@/components/channels/engine-error";
import { CommandBlock, Cmd, WithCode } from "./command-block";
import { SwapText } from "./feedback";
import { SettingsSection } from "./section";

type Tone = "ok" | "down" | "idle" | "busy";

/** "ffmpeg version 9.0 Copyright (c) …" → "9.0"; anything else as given. */
function shortVersion(v: string): string {
  return /version\s+(\S+)/i.exec(v)?.[1] ?? v;
}

/** Engine details may join facts with a middle dot; read them as a list. */
function plain(detail: string): string {
  return detail.replace(/\s+·\s+/g, ", ");
}

/** Engine version, FFmpeg, the voice service and the queue, from GET /api/status. */
export function SystemSection() {
  const status = useQuery({ queryKey: qk.status, queryFn: api.status, refetchInterval: 15_000 });

  return (
    <SettingsSection
      id="system"
      index={2}
      title="System"
      description="What Strix needs on this computer. Checked every few seconds."
      actions={
        <Button
          variant="outline"
          onClick={() => void status.refetch()}
          disabled={status.isFetching}
          className="h-10 min-w-32 rounded-full px-4 text-[14px] font-semibold"
        >
          <SwapText>{status.isFetching ? "Checking" : "Check again"}</SwapText>
        </Button>
      }
    >
      {status.isPending ? (
        <div role="status" aria-label="Checking the system" className="grid gap-3 sm:grid-cols-2">
          {["Strix", "FFmpeg", "Voice service", "Queue"].map((label) => (
            <div key={label} className="rounded-[18px] bg-[#f3f7ff] px-4 py-3.5">
              <span className="block text-[13px] text-muted-foreground">{label}</span>
              <span className="mt-2 block h-4 w-36 skeleton rounded-md bg-white" />
            </div>
          ))}
        </div>
      ) : status.isError ? (
        <EngineErrorState
          error={status.error}
          what="the system status"
          onRetry={() => void status.refetch()}
          retrying={status.isFetching}
        />
      ) : (
        <dl className="grid gap-3 sm:grid-cols-2">
          <Row label="Strix" tone="ok" value={`Version ${status.data.version}`} />
          <Row
            label="FFmpeg"
            tone={status.data.ffmpeg.ok ? "ok" : "down"}
            value={
              status.data.ffmpeg.ok
                ? status.data.ffmpeg.version
                  ? `Version ${shortVersion(status.data.ffmpeg.version)}`
                  : "Found"
                : "Not found"
            }
            fix={
              !status.data.ffmpeg.ok && (
                <>
                  <p>
                    Strix needs FFmpeg to put videos together. Install it (on a Mac, with Homebrew), check
                    that <Cmd>ffmpeg -version</Cmd> works in a terminal, then restart Strix.
                  </p>
                  <CommandBlock command="brew install ffmpeg" className="mt-3 max-w-[420px]" />
                </>
              )
            }
          />
          <Row
            label="Voice service"
            tone={status.data.audio.ok ? "ok" : "down"}
            value={
              status.data.audio.ok
                ? `Running at ${status.data.audio.url}`
                : `Not reachable at ${status.data.audio.url}`
            }
            detail={status.data.audio.detail ? plain(status.data.audio.detail) : null}
            fix={
              !status.data.audio.ok &&
              !status.data.audio.detail && (
                <>
                  <p>It reads the narration aloud. Start it from the Strix folder:</p>
                  <CommandBlock command="pnpm dev" className="mt-3 max-w-[420px]" />
                </>
              )
            }
          />
          <Row
            label="Queue"
            tone={status.data.queue.running ? "busy" : "idle"}
            value={
              status.data.queue.running
                ? status.data.queue.queued
                  ? `Making one video, ${status.data.queue.queued} waiting`
                  : "Making one video"
                : status.data.queue.queued
                  ? `${status.data.queue.queued} waiting`
                  : "Idle"
            }
          />
        </dl>
      )}
    </SettingsSection>
  );
}

const DOT: Record<Tone, string> = {
  ok: "#1E8A4C",
  down: "#D42A1E",
  busy: "#2350ff",
  idle: "#A8988A",
};

function Row({
  label,
  tone,
  value,
  detail,
  fix,
}: {
  label: string;
  tone: Tone;
  value: string;
  detail?: string | null;
  fix?: React.ReactNode;
}) {
  return (
    <motion.div
      layout="position"
      className={cn(
        "min-w-0 rounded-[18px] px-4 py-3.5 transition-colors duration-300",
        tone === "down" ? "bg-destructive/6 sm:col-span-2" : "bg-[#f3f7ff]",
      )}
    >
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="mt-1 min-w-0">
        <span className="flex items-center gap-2.5 text-[15px] leading-6 font-medium text-foreground">
          <motion.span
            aria-hidden
            className="size-2 shrink-0 rounded-full"
            initial={false}
            animate={{
              backgroundColor: DOT[tone],
              boxShadow:
                tone === "busy"
                  ? ["0 0 0 0 rgba(237,114,7,.45)", "0 0 0 7px rgba(237,114,7,0)"]
                  : `0 0 0 3px ${DOT[tone]}1f`,
            }}
            transition={{ duration: tone === "busy" ? 1.2 : 0.3, repeat: tone === "busy" ? Infinity : 0 }}
          />
          <SwapText className={cn("break-words", tone === "down" && "text-destructive")}>{value}</SwapText>
        </span>
        {detail && (
          <p className="mt-1 pl-[18px] text-[14px] break-words text-muted-foreground">
            <WithCode text={detail} />
          </p>
        )}
        {fix && <div className="mt-3 pl-[18px] text-[14px] text-pretty text-muted-foreground">{fix}</div>}
      </dd>
    </motion.div>
  );
}
