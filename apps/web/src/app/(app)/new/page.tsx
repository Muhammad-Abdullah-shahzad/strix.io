import { Suspense } from "react";
import type { Metadata } from "next";
import { MakeScreen, MakeSkeleton } from "@/components/new-video/make-screen";

export const metadata: Metadata = { title: "New video" };

/**
 * Make: a greeting, sample Shorts, and one bar for a product link or a prompt, whose mode makes one video
 * or plans a month on the Calendar as a conversation. See make-screen.tsx.
 */
export default function NewPage() {
  return (
    <Suspense fallback={<MakeSkeleton />}>
      <MakeScreen />
    </Suspense>
  );
}
