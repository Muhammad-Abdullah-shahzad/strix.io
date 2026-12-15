import fs from "node:fs";
import path from "node:path";
import type { Cache } from "./cache";
import { ffmpeg, loudnormFilter, loudnormMeasure, measureLoudness } from "./util/ffmpeg";
import { hashOf } from "./util/hash";

export interface MusicTrack {
  file: string;
  title: string;
  moods: string[];
  bpm?: number;
  durationSec?: number;
  license: string;
}

export interface SfxEntry {
  name: string;
  file: string;
  durationMs: number;
  alignEnd?: boolean;
  license: string;
}

export function loadMusicLibrary(assetsDir: string): MusicTrack[] {
  const p = path.join(assetsDir, "music", "manifest.json");
  if (!fs.existsSync(p)) return [];
  return (JSON.parse(fs.readFileSync(p, "utf8")) as { tracks: MusicTrack[] }).tracks;
}

export function loadSfxLibrary(assetsDir: string): Map<string, SfxEntry> {
  const p = path.join(assetsDir, "sfx", "manifest.json");
  if (!fs.existsSync(p)) return new Map();
  const list = (JSON.parse(fs.readFileSync(p, "utf8")) as { sfx: SfxEntry[] }).sfx;
  return new Map(list.map((s) => [s.name, s]));
}

/** Best track for a free-text mood: exact tag, then word overlap; seeded among equals for variety. */
export function pickMusic(tracks: MusicTrack[], mood: string, seed: number): MusicTrack | null {
  if (!tracks.length) return null;
  const words = mood
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const scored = tracks.map((t) => {
    const tags = t.moods.map((m) => m.toLowerCase());
    let score = tags.includes(mood.toLowerCase()) ? 10 : 0;
    for (const w of words) if (tags.some((tag) => tag === w || tag.split("-").includes(w))) score += 2;
    return { t, score };
  });
  const best = Math.max(...scored.map((s) => s.score));
  const pool = scored.filter((s) => s.score === best).map((s) => s.t);
  return pool[seed % pool.length]!;
}

export interface MixScene {
  wav: string;
  voiceOffsetMs: number;
  startMs: number;
  sfx: string;
}

const VOICE_LUFS = -16;
const FINAL_LUFS = -14;
const SFX_GAIN_DB = -10;

/**
 * Build the final soundtrack (48 kHz stereo WAV, −14 LUFS):
 * voice clips placed on the timeline, music looped and side-chain ducked under the voice,
 * SFX at scene starts, then two-pass loudnorm.
 */
export async function buildMix(opts: {
  scenes: MixScene[];
  totalMs: number;
  music: { file: string; volume: number } | null;
  sfx: Map<string, SfxEntry & { path: string }>;
  outPath: string;
  workDir: string;
  cache: Cache;
}): Promise<{ voiceLufs: number; sfxPlaced: number }> {
  const T = (opts.totalMs / 1000).toFixed(3);
  fs.mkdirSync(opts.workDir, { recursive: true });

  // 1. Voice track.
  const voicePath = path.join(opts.workDir, "voice.wav");
  const vIn = opts.scenes.flatMap((s) => ["-i", s.wav]);
  const vFilters = opts.scenes.map(
    (s, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=mono,adelay=${s.voiceOffsetMs}:all=1[a${i}]`,
  );
  const vLabels = opts.scenes.map((_, i) => `[a${i}]`).join("");
  await ffmpeg([
    ...vIn,
    "-filter_complex",
    `${vFilters.join(";")};${vLabels}amix=inputs=${opts.scenes.length}:normalize=0:dropout_transition=0,apad=whole_dur=${T},atrim=0:${T}[v]`,
    "-map",
    "[v]",
    "-c:a",
    "pcm_s16le",
    "-ar",
    "48000",
    voicePath,
  ]);
  const voiceLufs = (await measureLoudness(voicePath)).integrated;
  const voiceGain = Number.isFinite(voiceLufs) ? VOICE_LUFS - voiceLufs : 0;

  // 2. Mix voice + ducked music + SFX.
  const inputs: string[] = ["-i", voicePath];
  const filters: string[] = [
    `[0:a]volume=${voiceGain.toFixed(2)}dB,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asplit=2[v][key]`,
  ];
  const mixLabels = ["[v]"];
  let next = 1;
  if (opts.music && opts.music.volume > 0) {
    const musicLufs = await cachedLoudness(opts.cache, opts.music.file);
    // volume 0.1 ≈ music 14 dB under the voice before ducking.
    const target = VOICE_LUFS + 20 * Math.log10(opts.music.volume * 2);
    const gain = Number.isFinite(musicLufs) ? target - musicLufs : -20;
    const fadeOut = Math.max(0, opts.totalMs / 1000 - 2.5).toFixed(3);
    inputs.push("-stream_loop", "-1", "-i", opts.music.file);
    filters.push(
      `[${next}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${T},asetpts=PTS-STARTPTS,` +
        `volume=${gain.toFixed(2)}dB,afade=t=in:st=0:d=1.2,afade=t=out:st=${fadeOut}:d=2.5[m0]`,
      `[m0][key]sidechaincompress=threshold=0.035:ratio=4:attack=15:release=380:knee=4[m]`,
    );
    mixLabels.push("[m]");
    next++;
  } else {
    filters.push(`[key]anullsink`);
  }
  let placed = 0;
  let lastSfxMs = -Infinity;
  for (const scene of opts.scenes) {
    const s = scene.sfx !== "none" ? opts.sfx.get(scene.sfx) : undefined;
    if (!s) continue;
    let at = scene.startMs;
    if (s.alignEnd) at = scene.startMs - s.durationMs;
    else if (s.name === "whoosh") at = scene.startMs - 120;
    if (at < 0 || at - lastSfxMs < 1200) continue;
    lastSfxMs = at;
    inputs.push("-i", s.path);
    filters.push(
      `[${next}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${SFX_GAIN_DB}dB,adelay=${Math.round(at)}:all=1[s${next}]`,
    );
    mixLabels.push(`[s${next}]`);
    next++;
    placed++;
  }
  filters.push(
    `${mixLabels.join("")}amix=inputs=${mixLabels.length}:normalize=0:dropout_transition=0,apad=whole_dur=${T},atrim=0:${T}[mix]`,
  );
  const prePath = path.join(opts.workDir, "mix-pre.wav");
  await ffmpeg([
    ...inputs,
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[mix]",
    "-c:a",
    "pcm_s16le",
    "-ar",
    "48000",
    prePath,
  ]);

  // 3. Two-pass loudness normalisation to −14 LUFS, −1.5 dBTP.
  const m = await loudnormMeasure(prePath, FINAL_LUFS);
  await ffmpeg([
    "-i",
    prePath,
    "-af",
    `${loudnormFilter(m, FINAL_LUFS)},aresample=48000`,
    "-c:a",
    "pcm_s16le",
    "-ar",
    "48000",
    "-ac",
    "2",
    opts.outPath,
  ]);
  return { voiceLufs, sfxPlaced: placed };
}

async function cachedLoudness(cache: Cache, file: string): Promise<number> {
  const stat = fs.statSync(file);
  const key = hashOf("loudness", file, stat.size, stat.mtimeMs);
  const hit = cache.getJson<{ lufs: number }>("loudness", key);
  if (hit) return hit.lufs;
  const lufs = (await measureLoudness(file)).integrated;
  cache.putJson("loudness", key, { lufs });
  return lufs;
}
