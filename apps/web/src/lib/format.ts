/** Small display helpers shared by every screen. */

/** 47.2 → "0:47"; 754 → "12:34"; null → "–". */
export function formatDuration(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return "–";
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/** Milliseconds as a short span: 850 → "0.9 s", 74_000 → "1 m 14 s". */
export function formatMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return "–";
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
  const m = Math.floor(ms / 60_000);
  const s = Math.round((ms % 60_000) / 1000);
  return s ? `${m} m ${s} s` : `${m} m`;
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** ISO time → "just now", "5 minutes ago", "yesterday", or a date for anything older than a week. */
export function formatRelative(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "–";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "–";
  const diff = (t - now) / 1000;
  const abs = Math.abs(diff);
  if (abs < 45) return "just now";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86_400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 7 * 86_400) return rtf.format(Math.round(diff / 86_400), "day");
  return new Date(t).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
}

/** USD with cents, or "free" for zero (offline runs and subscription CLIs report $0). */
export function formatCost(usd: number | null | undefined): string {
  if (!usd) return "free";
  return usd < 0.01 ? "<$0.01" : `$${usd.toFixed(2)}`;
}
