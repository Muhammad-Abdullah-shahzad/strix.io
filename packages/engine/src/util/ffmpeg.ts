import { run } from "./proc";

export const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
export const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";

export async function ffmpeg(args: string[], timeoutMs = 10 * 60_000): Promise<string> {
  const res = await run(FFMPEG, ["-hide_banner", "-nostdin", "-y", ...args], { timeoutMs });
  return res.stderr;
}

export interface ProbeInfo {
  durationSec: number;
  width?: number;
  height?: number;
  fps?: number;
  videoCodec?: string;
  audioCodec?: string;
  audioSampleRate?: number;
  pixFmt?: string;
}

export async function probe(file: string): Promise<ProbeInfo> {
  const { stdout } = await run(FFPROBE, [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    file,
  ]);
  const data = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type: string;
      codec_name: string;
      width?: number;
      height?: number;
      r_frame_rate?: string;
      sample_rate?: string;
      pix_fmt?: string;
      duration?: string;
    }>;
  };
  const v = data.streams?.find((s) => s.codec_type === "video");
  const a = data.streams?.find((s) => s.codec_type === "audio");
  let fps: number | undefined;
  if (v?.r_frame_rate) {
    const [n, d] = v.r_frame_rate.split("/").map(Number);
    fps = d ? n! / d : n;
  }
  return {
    durationSec: Number(data.format?.duration ?? v?.duration ?? a?.duration ?? 0),
    width: v?.width,
    height: v?.height,
    fps,
    videoCodec: v?.codec_name,
    audioCodec: a?.codec_name,
    audioSampleRate: a?.sample_rate ? Number(a.sample_rate) : undefined,
    pixFmt: v?.pix_fmt,
  };
}

export interface Loudness {
  integrated: number;
  truePeak: number;
  lra: number;
}

/** Integrated loudness (LUFS), true peak (dBTP) and loudness range via the ebur128 filter. */
export async function measureLoudness(file: string): Promise<Loudness> {
  const err = await ffmpeg(["-i", file, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const summary = err.slice(err.lastIndexOf("Summary:"));
  const num = (re: RegExp) => {
    const m = summary.match(re);
    return m ? Number(m[1]) : NaN;
  };
  return {
    integrated: num(/I:\s+(-?[\d.]+|-inf) LUFS/),
    truePeak: num(/Peak:\s+(-?[\d.]+|-inf) dBFS/),
    lra: num(/LRA:\s+(-?[\d.]+) LU/),
  };
}

export interface LoudnormMeasure {
  input_i: string;
  input_tp: string;
  input_lra: string;
  input_thresh: string;
  target_offset: string;
}

/** First pass of two-pass loudnorm. */
export async function loudnormMeasure(file: string, I = -14, TP = -1.5, LRA = 11): Promise<LoudnormMeasure> {
  const err = await ffmpeg([
    "-i",
    file,
    "-vn",
    "-af",
    `loudnorm=I=${I}:TP=${TP}:LRA=${LRA}:print_format=json`,
    "-f",
    "null",
    "-",
  ]);
  const json = err.slice(err.lastIndexOf("{"), err.lastIndexOf("}") + 1);
  return JSON.parse(json) as LoudnormMeasure;
}

export function loudnormFilter(m: LoudnormMeasure, I = -14, TP = -1.5, LRA = 11): string {
  return (
    `loudnorm=I=${I}:TP=${TP}:LRA=${LRA}:measured_I=${m.input_i}:measured_TP=${m.input_tp}` +
    `:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`
  );
}

export interface FrameStats {
  t: number;
  yMin: number;
  yMax: number;
  yAvg: number;
  yLow: number;
  yHigh: number;
}

/**
 * Per-frame luma statistics, sampled at `fps`. With `edges`, stats are computed on an edge map,
 * so YAVG measures how much visible structure (text, shapes, icons) a frame has.
 */
export async function frameStats(file: string, fps = 4, edges = false): Promise<FrameStats[]> {
  const pre = edges ? `fps=${fps},edgedetect=low=0.08:high=0.25` : `fps=${fps}`;
  const { stdout } = await run(
    FFMPEG,
    [
      "-hide_banner",
      "-nostdin",
      "-i",
      file,
      "-vf",
      `${pre},signalstats,metadata=print:file=-`,
      "-an",
      "-f",
      "null",
      "-",
    ],
    { timeoutMs: 10 * 60_000 },
  );
  const frames: FrameStats[] = [];
  let cur: Partial<FrameStats> | null = null;
  for (const line of stdout.split(/\r?\n/)) {
    const pts = line.match(/pts_time:([\d.]+)/);
    if (pts) {
      if (cur && cur.t !== undefined) frames.push(cur as FrameStats);
      cur = { t: Number(pts[1]) };
      continue;
    }
    const kv = line.match(/lavfi\.signalstats\.(YMIN|YMAX|YAVG|YLOW|YHIGH)=([\d.]+)/);
    if (kv && cur) {
      const key = { YMIN: "yMin", YMAX: "yMax", YAVG: "yAvg", YLOW: "yLow", YHIGH: "yHigh" }[
        kv[1] as "YMIN"
      ] as keyof FrameStats;
      (cur as Record<string, number>)[key] = Number(kv[2]);
    }
  }
  if (cur && cur.t !== undefined) frames.push(cur as FrameStats);
  return frames;
}
