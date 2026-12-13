"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { api, qk } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EngineErrorState } from "@/components/channels/engine-error";
import { CommandBlock, Cmd, WithCode } from "./command-block";
import { SwapText } from "./feedback";
import { SettingsRow, SettingsSection } from "./section";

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
          className="h-10 min-w-32 rounded-[10px] text-[14px]"
        >
          <SwapText>{status.isFetching ? "Checking" : "Check again"}</SwapText>
        </Button>
      }
    >
      {status.isPending ? (
        <div role="status" aria-label="Checking the system">
          {["Strix", "FFmpeg", "Voice service", "Queue"].map((label) => (
            <SettingsRow key={label} label={label}>
              <span className="block h-5 w-48 animate-pulse rounded-md bg-raised" />
            </SettingsRow>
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
        <dl>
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
                    Strix needs FFmpeg to put videos together. Install it (on a Mac, with Homebrew), check that{" "}
                    <Cmd>ffmpeg -version</Cmd> works in a terminal, then restart Strix.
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
  ok: "#7ED37A",
  down: "#FF3B5C",
  busy: "#FFC24B",
  idle: "#B8A79C",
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
    <div className="grid gap-2 border-t border-border/70 py-5 first:border-t-0 first:pt-0 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-8">
      <dt className="text-[16px] leading-6">{label}</dt>
      <dd className="min-w-0">
        <span className="flex items-center gap-2.5 text-[15px] leading-6">
          <motion.span
            aria-hidden
            className="size-2 shrink-0 rounded-full"
            initial={false}
            animate={{
              backgroundColor: DOT[tone],
              boxShadow:
                tone === "busy"
                  ? ["0 0 0 0 rgba(255,194,75,.7)", "0 0 0 7px rgba(255,194,75,0)"]
                  : tone === "idle"
                    ? "0 0 0 0 rgba(0,0,0,0)"
                    : `0 0 8px 1px ${DOT[tone]}88`,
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
    </div>
  );
}
