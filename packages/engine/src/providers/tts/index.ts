import type { VoiceConfig } from "@strix/shared";
import type { AudioServiceClient } from "../audio-service";

export interface TTSRequest {
  text: string;
  voice: VoiceConfig;
  language: string;
  outPath: string;
}

export interface TTSProvider {
  readonly name: string;
  /** Changes whenever output for the same text would change (model/version), so caches invalidate. */
  readonly cacheId: string;
  synthesize(req: TTSRequest): Promise<{ durationMs: number; sampleRate: number }>;
}

/** Kokoro (local, free) through the audio sidecar. */
export class KokoroTTSProvider implements TTSProvider {
  readonly name = "kokoro";
  readonly cacheId = "kokoro-onnx-v1.0";
  constructor(private readonly audio: AudioServiceClient) {}

  async synthesize(req: TTSRequest) {
    const res = await this.audio.tts({
      text: req.text,
      voice: req.voice.voiceId,
      speed: req.voice.speed,
      lang: req.language,
      out_path: req.outPath,
    });
    return { durationMs: res.duration_ms, sampleRate: res.sample_rate };
  }
}

/** Placeholder so the interface is real; implemented when a paid voice is approved (Phase 2+). */
export class ElevenLabsTTSProvider implements TTSProvider {
  readonly name = "elevenlabs";
  readonly cacheId = "elevenlabs";
  async synthesize(): Promise<{ durationMs: number; sampleRate: number }> {
    throw new Error("ElevenLabs TTS is not implemented yet (planned for Phase 2). Use TTS_PROVIDER=kokoro.");
  }
}
