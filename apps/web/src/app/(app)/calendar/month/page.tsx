import { redirect } from "next/navigation";

/** The month used to live here, next to a Plan tab; it is /calendar now. */
export default function CalendarMonthPage() {
  redirect("/calendar");
}
