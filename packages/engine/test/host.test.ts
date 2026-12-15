import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { autoHostPoses, parseVideoInput } from "@strix/shared";
import { buildVideoProps, getLayout, intersects, type CaptionPosition } from "@strix/video";
import { hostPosesFor, readWavMono, voiceEnvelope } from "../src/host";
import { segmentHash } from "../src/steps/render";

/** A 16-bit PCM WAV with the given samples (mono or interleaved stereo). */
function writeWav(file: string, samples: number[], sampleRate: number, channels = 1) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(channels, 22);
  h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * channels * 2, 28);
  h.writeUInt16LE(channels * 2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}

describe("host poses", () => {
  it("points at data, reacts to numbers, thinks on questions and waves goodbye", () => {
    const poses = autoHostPoses([
      { component: "TitleCard", sfx: "whoosh", narration: "Rome didn't fall." },
      { component: "BarChart", sfx: "none", narration: "Silver went down." },
      { component: "BigNumber", sfx: "hit", narration: "Five percent." },
      { component: "BulletReveal", sfx: "none", narration: "So why did nobody notice?" },
      { component: "Outro", sfx: "none", narration: "Follow for part two." },
    ]);
    expect(poses).toEqual(["point", "point", "surprised", "think", "wave"]);
  });

  it("never holds the same pose three scenes running", () => {
    const poses = autoHostPoses(
      Array.from({ length: 8 }, () => ({ component: "BulletReveal", sfx: "none", narration: "And then." })),
    );
    for (let i = 2; i < poses.length; i++)
      expect(poses[i] === poses[i - 1] && poses[i] === poses[i - 2]).toBe(false);
  });

  it("reads each scene's narration from the word timings", () => {
    const poses = hostPosesFor(
      [
        { index: 0, component: "TitleCard", sfx: "none" },
        { index: 1, component: "BulletReveal", sfx: "none" },
        { index: 2, component: "BulletReveal", sfx: "none" },
      ],
      [
        { text: "Hello", startMs: 0, endMs: 300, sceneIndex: 0 },
        { text: "Why?", startMs: 400, endMs: 700, sceneIndex: 1 },
        { text: "Bye.", startMs: 800, endMs: 900, sceneIndex: 2 },
      ],
    );
    expect(poses[1]).toBe("think");
  });
});

describe("host layout", () => {
  const sizes: Array<[number, number]> = [
    [1080, 1920],
    [1920, 1080],
    [1080, 1080],
  ];
  for (const [w, h] of sizes) {
    for (const pos of ["top", "center", "bottom"] as CaptionPosition[]) {
      it(`${w}×${h} captions ${pos}: host clear of content and captions, inside the frame`, () => {
        const l = getLayout(w, h, pos, true);
        expect(l.host).not.toBeNull();
        const host = l.host!;
        expect(intersects(host, l.content)).toBe(false);
        expect(intersects(host, l.caption)).toBe(false);
        expect(intersects(l.content, l.caption)).toBe(false);
        expect(host.x).toBeGreaterThanOrEqual(0);
        expect(host.y + host.height).toBeLessThanOrEqual(h);
        expect(host.height).toBeGreaterThan(h * 0.15);
      });
    }
  }

  it("leaves the layout untouched without a host", () => {
    const { host, ...plain } = getLayout(1080, 1920, "center");
    expect(host).toBeNull();
    const { host: _h, ...withHost } = getLayout(1080, 1920, "center", true);
    expect(plain.safe).toEqual(withHost.safe);
  });
});

describe("lip-sync envelope", () => {
  it("is loud during speech, zero in silence, and placed at the clip offset", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "strix-host-"));
    const sr = 24000;
    // 0.5 s of a 220 Hz tone, then 0.5 s of silence.
    const samples = Array.from({ length: sr }, (_, i) =>
      i < sr / 2 ? 0.4 * Math.sin((2 * Math.PI * 220 * i) / sr) : 0,
    );
    const file = path.join(dir, "a.wav");
    writeWav(file, samples, sr);
    const env = voiceEnvelope([{ file, offsetMs: 1000 }], 30, 75);
    expect(env).toHaveLength(75);
    expect(env.slice(0, 30).every((v) => v === 0)).toBe(true);
    expect(env.slice(31, 44).every((v) => v > 80)).toBe(true);
    expect(env.slice(47, 75).every((v) => v === 0)).toBe(true);
  });

  it("downmixes stereo", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "strix-host-"));
    const file = path.join(dir, "s.wav");
    writeWav(file, [0.5, -0.5, 0.25, 0.25], 48000, 2);
    const { sampleRate, samples } = readWavMono(file);
    expect(sampleRate).toBe(48000);
    expect(Array.from(samples).map((v) => Math.round(v * 100) / 100)).toEqual([0, 0.25]);
  });
});

describe("host input and caching", () => {
  it("accepts a host and leaves it out by default", () => {
    const base = {
      mode: "topic",
      topic: "Why Rome fell",
      format: "short",
      style: "kinetic-explainer",
      language: "en",
    };
    expect(parseVideoInput(base).host).toBeUndefined();
    expect(parseVideoInput({ ...base, host: { character: "owl" } }).host).toEqual({ character: "owl" });
  });

  it("keeps segment cache keys of videos without a host, and changes them with one", () => {
    const scene = {
      narration: "Rome went broke.",
      seconds: 2,
      visual: { component: "TitleCard" as const, props: { title: "Rome went broke" } },
    };
    const plain = buildVideoProps({ scenes: [scene, scene] });
    const owl = buildVideoProps({ scenes: [scene, scene], host: true });
    const { host: _h, voiceLevels: _v, ...legacy } = plain;
    expect(segmentHash(plain, 0, "b")).toBe(
      segmentHash({ ...legacy, host: undefined } as typeof plain, 0, "b"),
    );
    expect(segmentHash(owl, 0, "b")).not.toBe(segmentHash(plain, 0, "b"));
  });
});
