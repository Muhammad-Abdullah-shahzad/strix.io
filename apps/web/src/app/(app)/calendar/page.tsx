import type { Metadata } from "next";
import { CalendarScreen } from "@/components/calendar/calendar-screen";

export const metadata: Metadata = { title: "Calendar" };

/** Only the month. Planning a month happens in Make's Product link half (/new). */
export default function CalendarPage() {
  return <CalendarScreen />;
}
