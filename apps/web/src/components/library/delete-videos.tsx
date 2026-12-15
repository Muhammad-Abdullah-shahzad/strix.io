"use client";

/**
 * Deleting videos from the Library (owner, 2026-12-15), one from its menu or the reel player, or several
 * picked with Select. The dialog says what happens before anything does: the video and its files leave
 * Strix for good; a copy on YouTube stays there; a deleted video still counts toward the plan. A video
 * Strix is making right now is left out (stop it first). What went wrong is said in the dialog.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import type { VideoSummary } from "@strix/shared";
import { api, qk } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { errorText } from "@/components/editor/video-utils";
import { reelState } from "./reel-card";

export type DeleteOutcome = { done: string[]; failed: Array<{ id: string; title: string; message: string }> };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Deletes one at a time, so one refusal doesn't stop the rest; the Library and the calendar follow. */
export function useDeleteVideos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (videos: VideoSummary[]): Promise<DeleteOutcome> => {
      const out: DeleteOutcome = { done: [], failed: [] };
      for (const v of videos) {
        try {
          await api.deleteVideo(v.id);
          out.done.push(v.id);
        } catch (err) {
          out.failed.push({ id: v.id, title: v.title, message: errorText(err) });
        }
      }
      return out;
    },
    onSuccess: ({ done }) => {
      const gone = new Set(done);
      qc.setQueryData<VideoSummary[]>(qk.videos, (list) => list?.filter((v) => !gone.has(v.id)));
      for (const id of done) qc.removeQueries({ queryKey: qk.video(id) });
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: qk.videos });
      // A calendar day waiting on a deleted video can be made again.
      void qc.invalidateQueries({ queryKey: qk.calendar });
    },
  });
}

export function DeleteVideosDialog({
  videos,
  open,
  onOpenChange,
  onDeleted,
}: {
  /** What was picked; the ones being made right now are left out. */
  videos: VideoSummary[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: (ids: string[]) => void;
}) {
  const del = useDeleteVideos();
  const busy = videos.filter((v) => reelState(v).running);
  const going = videos.filter((v) => !reelState(v).running);
  const posted = going.filter((v) => v.youtubeVideoId || v.publishedAt).length;
  const one = going.length === 1 ? going[0]! : null;
  const failed = del.data?.failed ?? [];

  const close = (next: boolean) => {
    if (del.isPending) return;
    if (!next) del.reset();
    onOpenChange(next);
  };

  const confirm = () =>
    del.mutate(going, {
      onSuccess: (out) => {
        if (out.done.length) onDeleted(out.done);
        if (!out.failed.length) close(false);
      },
    });

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="rounded-[22px] sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="display text-[22px] leading-tight">
            {going.length === 0
              ? "Nothing to delete yet"
              : one
                ? "Delete this video?"
                : `Delete ${going.length} videos?`}
          </DialogTitle>
          <DialogDescription className="text-pretty">
            {going.length === 0
              ? "Strix is still making it. Stop it in the editor first, then delete it."
              : one
                ? `"${one.title}" and its files leave Strix for good. Download it first if you want to keep a copy.`
                : "They leave Strix for good, with their files. Download any you want to keep first."}
          </DialogDescription>
        </DialogHeader>

        {going.length > 0 && (
          <ul className="flex flex-col gap-1.5 text-[14px] leading-snug text-muted-foreground">
            {posted > 0 && (
              <li>
                {one
                  ? "The copy on YouTube stays. Remove it in YouTube Studio if you want it gone there too."
                  : `${posted} of them ${posted === 1 ? "is" : "are"} on YouTube: ${posted === 1 ? "that copy stays" : "those copies stay"} there.`}
              </li>
            )}
            {busy.length > 0 && (
              <li>
                {plural(busy.length, "video")} still being made {busy.length === 1 ? "is" : "are"} left out.
                Stop {busy.length === 1 ? "it" : "them"} first.
              </li>
            )}
            <li>Deleted videos still count toward your plan&apos;s video limit.</li>
          </ul>
        )}

        <AnimatePresence>
          {(failed.length > 0 || del.isError) && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden text-[13.5px] text-destructive"
            >
              {del.isError ? (
                <p>{errorText(del.error)}</p>
              ) : (
                <>
                  <p className="font-semibold">
                    {del.data!.done.length > 0 ? `${plural(del.data!.done.length, "video")} deleted. ` : ""}
                    {failed.length === 1 ? "One couldn't be:" : `${failed.length} couldn't be:`}
                  </p>
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {failed.map((f) => (
                      <li key={f.id}>
                        {going.length > 1 ? `${f.title}: ` : ""}
                        {f.message}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <DialogFooter className="gap-2">
          <button
            type="button"
            onClick={() => close(false)}
            disabled={del.isPending}
            className="inline-flex h-11 items-center justify-center rounded-full px-5 text-[14px] font-medium text-foreground outline-none transition-colors hover:bg-sand focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            {failed.length ? "Close" : going.length ? "Keep" : "OK"}
          </button>
          {going.length > 0 && !failed.length && (
            <button
              type="button"
              onClick={confirm}
              disabled={del.isPending}
              className="inline-flex h-11 items-center justify-center rounded-full bg-destructive px-6 text-[14px] font-semibold text-white outline-none transition-[filter,opacity] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-destructive/40 focus-visible:ring-offset-2 disabled:opacity-50"
            >
              {del.isPending ? "Deleting" : one ? "Delete video" : `Delete ${going.length} videos`}
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
