import type { AudioServiceClient } from "../audio-service";
import type { TimedWord } from "../../util/text";

export interface Transcript {
  text: string;
  durationMs: number;
  words: TimedWord[];
}

export interface Aligner {
  readonly name: string;
  readonly cacheId: string;
  transcribe(audioPath: string, language: string, prompt?: string): Promise<Transcript>;
}

/** faster-whisper word timestamps through the audio sidecar. Works for any TTS voice. */
export class WhisperAligner implements Aligner {
  readonly name = "faster-whisper";
  readonly cacheId: string;
  constructor(private readonly audio: AudioServiceClient) {
    this.cacheId = `faster-whisper:v2:${process.env.WHISPER_MODEL_EN || "base.en"}:${process.env.WHISPER_MODEL || "base"}`;
  }

  async transcribe(audioPath: string, language: string, prompt?: string): Promise<Transcript> {
    const res = await this.audio.transcribe({
      audio_path: audioPath,
      language: language.split("-")[0] ?? language,
      initial_prompt: prompt ?? null,
    });
    return {
      text: res.text,
      durationMs: res.duration_ms,
      words: res.words.map((w) => ({ word: w.word, startMs: w.start_ms, endMs: w.end_ms })),
    };
  }
}
