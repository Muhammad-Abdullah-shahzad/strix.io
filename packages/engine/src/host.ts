import fs from "node:fs";
import { autoHostPoses, type HostPose, type WordTiming } from "@strix/shared";

/** PCM samples of a WAV file as mono floats in -1..1 (16/24/32-bit PCM or 32-bit float). */
export function readWavMono(file: string): { sampleRate: number; samples: Float32Array } {
  const buf = fs.readFileSync(file);
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE")
    throw new Error(`${file}: not a WAV file`);
  let pos = 12;
  let fmt: { format: number; channels: number; sampleRate: number; bits: number } | null = null;
  let data: Buffer | null = null;
  while (pos + 8 <= buf.length) {
    const id = buf.toString("ascii", pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    const body = pos + 8;
    if (id === "fmt ") {
      let format = buf.readUInt16LE(body);
      if (format === 0xfffe && size >= 26) format = buf.readUInt16LE(body + 24); // WAVE_FORMAT_EXTENSIBLE
      fmt = {
        format,
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        bits: buf.readUInt16LE(body + 14),
      };
    } else if (id === "data") {
      data = buf.subarray(body, Math.min(buf.length, body + size));
    }
    pos = body + size + (size % 2);
  }
  if (!fmt || !data) throw new Error(`${file}: missing fmt or data chunk`);
  const bytes = fmt.bits / 8;
  const frameBytes = bytes * fmt.channels;
  const n = Math.floor(data.length / frameBytes);
  const read = (o: number): number => {
    if (fmt.format === 3 && fmt.bits === 32) return data.readFloatLE(o);
    if (fmt.bits === 16) return data.readInt16LE(o) / 32768;
    if (fmt.bits === 24) return data.readIntLE(o, 3) / 8388608;
    if (fmt.bits === 32) return data.readInt32LE(o) / 2147483648;
    throw new Error(`${file}: unsupported WAV encoding (format ${fmt.format}, ${fmt.bits}-bit)`);
  };
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let c = 0; c < fmt.channels; c++) sum += read(i * frameBytes + c * bytes);
    samples[i] = sum / fmt.channels;
  }
  return { sampleRate: fmt.sampleRate, samples };
}

/**
 * Narration loudness per video frame, 0–100, for the host's lip sync. Each clip is placed at its
 * offset; levels are relative to the narration's own loud frames (so quiet and loud voices both open
 * the beak fully on stressed syllables) with a gate so breaths and room tone keep it shut.
 */
export function voiceEnvelope(
  clips: Array<{ file: string; offsetMs: number }>,
  fps: number,
  durationInFrames: number,
): number[] {
  const rms = new Float64Array(durationInFrames);
  for (const clip of clips) {
    const { sampleRate, samples } = readWavMono(clip.file);
    const perFrame = sampleRate / fps;
    const first = Math.floor((clip.offsetMs / 1000) * fps);
    const frames = Math.ceil(samples.length / perFrame);
    for (let f = 0; f < frames; f++) {
      const at = first + f;
      if (at < 0 || at >= durationInFrames) continue;
      const a = Math.floor(f * perFrame);
      const b = Math.min(samples.length, Math.floor((f + 1) * perFrame));
      let sum = 0;
      for (let i = a; i < b; i++) sum += samples[i]! * samples[i]!;
      rms[at] = Math.max(rms[at]!, Math.sqrt(sum / Math.max(1, b - a)));
    }
  }
  const db = Array.from(rms, (r) => (r > 0 ? 20 * Math.log10(r) : -120));
  const voiced = db.filter((d) => d > -60).sort((x, y) => x - y);
  if (voiced.length === 0) return new Array(durationInFrames).fill(0);
  const peak = voiced[Math.floor(voiced.length * 0.95)]!;
  const floor = peak - 28;
  return db.map((d) => {
    const v = (d - floor) / (peak - floor);
    return v < 0.12 ? 0 : Math.round(Math.min(1, v) * 100);
  });
}

/** Host pose per scene from its component, sound cue and spoken words. */
export function hostPosesFor(
  scenes: Array<{ index: number; component: string; sfx: string }>,
  words: readonly WordTiming[],
): HostPose[] {
  return autoHostPoses(
    scenes.map((s) => ({
      component: s.component,
      sfx: s.sfx,
      narration: words
        .filter((w) => w.sceneIndex === s.index)
        .map((w) => w.text)
        .join(" "),
    })),
  );
}
