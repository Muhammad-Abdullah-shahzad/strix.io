import type { Metadata } from "next";
import { Suspense } from "react";
import { LibraryView } from "@/components/library/library-view";

export const metadata: Metadata = { title: "Library" };

export default function LibraryPage() {
  // The Library reads ?youtube= when Google sends you back, which Next wants inside a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <LibraryView />
    </Suspense>
  );
}
