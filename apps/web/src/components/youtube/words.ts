/** The plain words YouTube posting uses, in one place (owner's rules: plain, short, no jargon). */
import type { Publish, PublishErrorCode, PublishStatus, YouTubePrivacy } from "@strix/shared";

export const STATUS_WORD: Record<PublishStatus, string> = {
  queued: "Waiting",
  uploading: "Uploading",
  processing: "Processing",
  scheduled: "Scheduled",
  published: "Live",
  failed: "Didn't post",
  cancelled: "Cancelled",
};

export const PRIVACY_WORD: Record<YouTubePrivacy, string> = {
  private: "Private",
  unlisted: "Unlisted",
  public: "Public",
};

/** What went wrong, and the one next step, for a failed post. */
export function failureWords(p: Pick<Publish, "errorCode" | "error">): {
  line: string;
  next: "reconnect" | "retry" | "wait";
} {
  const code: PublishErrorCode | null = p.errorCode;
  switch (code) {
    case "reconnect":
      return {
        line: "YouTube stopped accepting this connection. Reconnect, then post again.",
        next: "reconnect",
      };
    case "quota":
      return {
        line: "Strix has used today's YouTube uploads. Try again tomorrow; the count resets at midnight Pacific time.",
        next: "wait",
      };
    case "channel-limit":
      return {
        line: "This channel reached YouTube's own daily upload limit. Try again tomorrow.",
        next: "wait",
      };
    case "file":
      return { line: "The video file is missing or can't be read, so nothing was sent.", next: "retry" };
    case "rejected":
      return {
        line: p.error ? `YouTube refused it: ${sentence(p.error)}` : "YouTube refused the upload.",
        next: "retry",
      };
    default:
      return { line: p.error ? sentence(p.error) : "The upload didn't finish.", next: "retry" };
  }
}

/** Why connecting didn't work, from the engine's `?youtube=error&reason=…`. */
export function connectErrorWords(reason: string | null): string {
  switch (reason) {
    case "denied":
      return "YouTube wasn't connected: the Google sign-in was cancelled. Nothing changed.";
    case "no-channel":
      return "That Google account has no YouTube channel yet. Create one on YouTube, then connect again.";
    case "state":
      return "The Google sign-in took too long or was opened twice. Try connecting again.";
    case "scope":
      return "Google didn't give Strix permission to upload. Connect again and allow both options.";
    case "google":
      return "Google didn't finish connecting. Try again in a moment.";
    case "off":
      return "YouTube posting isn't set up on this computer yet.";
    default:
      return reason && /\s/.test(reason)
        ? sentence(reason)
        : "Couldn't connect YouTube. Try again in a moment.";
  }
}

const sentence = (s: string) => s.trim().replace(/([^.!?])$/, "$1.");
