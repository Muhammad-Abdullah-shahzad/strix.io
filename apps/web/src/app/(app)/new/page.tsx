import { Suspense } from "react";
import type { Metadata } from "next";
import { NewVideoForm, NewVideoSkeleton } from "@/components/new-video/new-video-form";

export const metadata: Metadata = { title: "New video" };

export default function NewPage() {
  return (
    <Suspense fallback={<NewVideoSkeleton />}>
      <NewVideoForm />
    </Suspense>
  );
}
