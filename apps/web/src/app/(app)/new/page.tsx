import { Suspense } from "react";
import type { Metadata } from "next";
import { NewVideoForm, NewVideoSkeleton } from "@/components/new-video/new-video-form";

export const metadata: Metadata = { title: "New video" };

/**
 * Make fills the whole panel (phase-5.md §10: a full-width frame, no page header). The form's stage is
 * as tall as the panel; its old room for the bottom dock (a -9rem margin and 9rem padding) is undone here.
 */
export default function NewPage() {
  return (
    <div className="w-full [&>form]:mb-0 [&>form]:min-h-[calc(100dvh-var(--chrome-h,0px))] [&>form]:pb-20">
      <Suspense fallback={<NewVideoSkeleton />}>
        <NewVideoForm />
      </Suspense>
    </div>
  );
}
