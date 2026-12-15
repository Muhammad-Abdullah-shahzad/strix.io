/**
 * YouTube publishing for the engine server (docs/decisions/phase-5.md §7): picks the provider from the
 * environment (real Google, the local fake, or off) and builds the publish queue the routes use.
 */
import type { DB } from "@strix/db";
import type { YouTubeMode } from "@strix/shared";
import type { EngineConfig } from "../config";
import { TokenCipher } from "./crypto";
import { FakeYouTubeProvider } from "./fake";
import { GoogleYouTubeProvider } from "./google";
import { youtubeMode, type YouTubeProvider } from "./provider";
import { PublishQueue } from "./queue";

export { TokenCipher } from "./crypto";
export { FakeYouTubeProvider } from "./fake";
export { GoogleYouTubeProvider } from "./google";
export { YouTubeError, youtubeMode, redirectUriFor, type YouTubeProvider } from "./provider";
export { PublishQueue } from "./queue";
export { registerYouTubeRoutes, type YouTubeRouteDeps } from "./routes";
export {
  createPublish,
  MIN_SCHEDULE_LEAD_MS,
  PublishRefusedError,
  type PublishRefusal,
  type PublishServiceDeps,
} from "./service";

export interface YouTubeSetup {
  mode: YouTubeMode;
  cipher: TokenCipher;
  queue: PublishQueue;
  publicUrl: string;
}

export function createYouTube(cfg: EngineConfig, db: DB): YouTubeSetup {
  const env = cfg.env;
  const mode = youtubeMode(env);
  const cipher = TokenCipher.forRoot(cfg.root, env.STRIX_TOKEN_KEY);
  let provider: YouTubeProvider | null = null;
  if (mode === "google")
    provider = new GoogleYouTubeProvider({
      clientId: env.YOUTUBE_CLIENT_ID!,
      clientSecret: env.YOUTUBE_CLIENT_SECRET!,
    });
  else if (mode === "fake") provider = new FakeYouTubeProvider();
  return {
    mode,
    cipher,
    queue: new PublishQueue({ db, provider, cipher, runsDir: cfg.runsDir }),
    publicUrl: env.STRIX_PUBLIC_URL,
  };
}
