import type { ChildProcess } from "node:child_process";
import spawn from "cross-spawn";

export interface AudioHealth {
  status: string;
  version: string;
  kokoro: { loaded: boolean; model: string };
  whisper: { loaded: string[] };
}

export interface TtsResponse {
  out_path: string;
  duration_ms: number;
  sample_rate: number;
}

export interface TranscribeResponse {
  language: string;
  duration_ms: number;
  text: string;
  words: Array<{ word: string; start_ms: number; end_ms: number; probability: number }>;
}

/**
 * Client for the Python sidecar in services/audio (Kokoro TTS + faster-whisper).
 * If it isn't running on a local address, the engine starts it with `uv run strix-audio serve`
 * and stops it again when the process exits.
 */
export class AudioServiceClient {
  private child: ChildProcess | null = null;
  private childLog = "";

  constructor(
    readonly baseUrl: string,
    private readonly serviceDir: string,
  ) {}

  async health(timeoutMs = 3000): Promise<AudioHealth | null> {
    try {
      const res = await fetch(`${this.baseUrl}/health`, { signal: AbortSignal.timeout(timeoutMs) });
      return res.ok ? ((await res.json()) as AudioHealth) : null;
    } catch {
      return null;
    }
  }

  async ensureRunning(log: (msg: string) => void = () => {}): Promise<void> {
    if (await this.health()) return;
    const url = new URL(this.baseUrl);
    if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(url.hostname)) {
      throw new Error(`Audio service at ${this.baseUrl} is not reachable.`);
    }
    log(`Starting audio service (uv run strix-audio serve --preload --port ${url.port || 8765})…`);
    // --preload loads Kokoro and Whisper in the background, so the first requests don't stall /health.
    const args = [
      "run",
      "--quiet",
      "strix-audio",
      "serve",
      "--preload",
      "--host",
      url.hostname,
      "--port",
      url.port || "8765",
    ];
    this.child = spawn("uv", args, {
      cwd: this.serviceDir,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    const capture = (d: Buffer) => {
      this.childLog = (this.childLog + d.toString()).slice(-4000);
    };
    this.child.stdout?.on("data", capture);
    this.child.stderr?.on("data", capture);
    let spawnError: Error | null = null;
    this.child.on("error", (e) => (spawnError = e));
    const stop = () => this.stop();
    process.once("exit", stop);

    const deadline = Date.now() + 120_000;
    while (Date.now() < deadline) {
      if (spawnError) {
        throw new Error(
          `Could not start the audio service: ${(spawnError as Error).message}. Install uv and run \`pnpm setup\` (see README).`,
        );
      }
      if (this.child.exitCode !== null) {
        throw new Error(
          `Audio service exited (code ${this.child.exitCode}). Did you run \`pnpm setup\`?\n${this.childLog}`,
        );
      }
      if (await this.health()) return;
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error(`Audio service did not become healthy within 120 s.\n${this.childLog}`);
  }

  stop(): void {
    if (this.child && this.child.exitCode === null) this.child.kill();
    this.child = null;
  }

  private async post<T>(path: string, body: unknown, timeoutMs: number): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      let detail = await res.text();
      try {
        const j = JSON.parse(detail) as { detail?: unknown };
        detail = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail);
      } catch {
        /* keep text */
      }
      throw new Error(`Audio service ${path} failed (${res.status}): ${detail}`);
    }
    return (await res.json()) as T;
  }

  tts(req: {
    text: string;
    voice: string;
    speed: number;
    lang: string;
    out_path: string;
  }): Promise<TtsResponse> {
    return this.post<TtsResponse>("/tts", req, 10 * 60_000);
  }

  transcribe(req: {
    audio_path: string;
    language: string | null;
    initial_prompt: string | null;
  }): Promise<TranscribeResponse> {
    return this.post<TranscribeResponse>("/transcribe", req, 15 * 60_000);
  }
}
