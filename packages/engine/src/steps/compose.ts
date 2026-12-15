import path from "node:path";
import {
  APP_NAME,
  DIMENSIONS,
  STYLE_INFO,
  resolveCaptionLook,
  type Storyboard,
  type Style,
  type Theme,
  type VideoProps,
} from "@strix/shared";
import { runStep, type JobContext } from "../job";
import { buildMix, loadMusicLibrary, loadSfxLibrary, pickMusic } from "../audio-mix";
import { hashOf } from "../util/hash";
import { linkOrCopy, moveFile, toPosix } from "../util/fs";
import { pickTheme } from "../variation";
import { hostPosesFor, voiceEnvelope } from "../host";
import type { AlignOutput } from "./align";
import type { VoiceOutput } from "./voice";
import type { VisualsOutput } from "./visuals";
import type { StoryboardOutput } from "./storyboard";
import { briefFingerprint, loadRunProduct } from "../product/steps";
import { withProduct } from "../product/render";

export interface ComposeOutput {
  props: VideoProps;
  theme: Theme;
  music: { file: string; title: string; license: string } | null;
  mixFile: string;
  mixHash: string;
}

/** Story styles: each scene gets its stage (by scene id), the video its cast and art look. Pure. */
export function withStoryboard(
  props: VideoProps,
  storyboard: Pick<Storyboard, "cast" | "scenes">,
  style: Style,
): VideoProps {
  const stages = new Map(storyboard.scenes.map((s) => [s.id, s.stage]));
  return {
    ...props,
    scenes: props.scenes.map((sc) => {
      const stage = stages.get(sc.id);
      return stage ? { ...sc, stage } : sc;
    }),
    cast: storyboard.cast,
    storyLook: STYLE_INFO[style].look ?? "flat",
  };
}

/**
 * Step 7: composition props for Remotion + the finished soundtrack.
 * Story styles pass their storyboard: each scene gets its stage, the video gets the cast, the art look
 * and the voice levels for lip sync (the owl host, if asked for, is a cast member there, not a layer).
 */
export async function composeStep(
  ctx: JobContext,
  voice: VoiceOutput,
  align: AlignOutput,
  visuals: VisualsOutput,
  storyboard: StoryboardOutput | null = null,
): Promise<ComposeOutput> {
  const { input } = ctx;
  // Product videos: the product's pictures, hero and card (src/product/render.ts).
  const product = input.scriptMode === "ai-product" ? loadRunProduct(ctx.dir) : null;
  return runStep(ctx, "compose", {
    inputs: {
      align,
      visuals,
      seed: ctx.seed,
      host: input.host?.character ?? "none",
      ...(storyboard ? { storyboard: { cast: storyboard.cast, scenes: storyboard.scenes } } : {}),
      ...(product ? { product: briefFingerprint(product), accent: input.brandKit?.accent ?? null } : {}),
    },
    version: "2",
    cache: "none",
    summary: (c) =>
      `theme ${c.theme.id} · music ${c.music?.title ?? "none"} · ${(align.durationMs / 1000).toFixed(1)} s` +
      (c.props.host ? ` · host ${c.props.host.character}` : "") +
      (c.props.cast
        ? ` · ${c.props.cast.length} characters, ${c.props.scenes.filter((s) => s.stage).length} stages`
        : ""),
    compute: async (rec) => {
      const theme = pickTheme(ctx.seed, input.brandKit);
      const dims = DIMENSIONS[input.format];
      const props: VideoProps = {
        format: input.format,
        style: input.style,
        width: dims.width,
        height: dims.height,
        fps: align.fps,
        durationInFrames: align.durationInFrames,
        theme,
        scenes: align.scenes.map((t) => {
          const v = visuals.scenes[t.index]!;
          return {
            id: t.id,
            index: t.index,
            startFrame: t.startFrame,
            durationInFrames: t.durationInFrames,
            visual: v.visual,
            onScreenText: v.onScreenText,
            emphasisWords: v.emphasisWords,
            transition: v.transition,
            sfx: v.sfx,
          };
        }),
        words: align.words,
        captions: { ...input.captions, style: resolveCaptionLook(input.style, input.captions.style) },
        audioSrc: null,
        watermark: ctx.watermark ? `Made with ${ctx.cfg.env.APP_NAME || APP_NAME}` : null,
        handle: input.brandKit?.handle ?? null,
        seed: ctx.seed,
      };
      const levels = () => {
        try {
          return voiceEnvelope(
            align.scenes.map((t) => ({
              file: path.join(ctx.dir, voice.scenes[t.index]!.file),
              offsetMs: t.voiceOffsetMs,
            })),
            align.fps,
            align.durationInFrames,
          );
        } catch (err) {
          rec.log(`Lip sync falls back to word timings: ${(err as Error).message}`, "warn");
          return null;
        }
      };
      if (storyboard) {
        Object.assign(props, withStoryboard(props, storyboard, input.style));
        props.voiceLevels = levels();
      } else if (input.host?.character === "owl") {
        const poses = hostPosesFor(
          props.scenes.map((sc) => ({ index: sc.index, component: sc.visual.component, sfx: sc.sfx })),
          align.words,
        );
        props.scenes.forEach((sc, i) => {
          sc.hostPose = poses[i];
        });
        props.host = { character: "owl" };
        props.voiceLevels = levels();
      }
      if (product) Object.assign(props, withProduct(props, product, ctx.dir, input.style));

      const tracks = loadMusicLibrary(ctx.cfg.assetsDir);
      const track = input.music.volume > 0 ? pickMusic(tracks, input.music.mood, ctx.seed) : null;
      if (input.music.volume > 0 && !track)
        rec.log("No music library found (run `pnpm setup`); rendering without music", "warn");
      const sfxLib = loadSfxLibrary(ctx.cfg.assetsDir);
      const sfx = new Map(
        [...sfxLib].map(([k, v]) => [k, { ...v, path: path.join(ctx.cfg.assetsDir, "sfx", v.file) }]),
      );
      const mixScenes = align.scenes.map((t) => ({
        wav: path.join(ctx.dir, voice.scenes[t.index]!.file),
        voiceOffsetMs: t.voiceOffsetMs,
        startMs: t.startMs,
        sfx: visuals.scenes[t.index]!.sfx,
      }));
      const musicFile = track ? path.join(ctx.cfg.assetsDir, "music", track.file) : null;
      const mixHash = hashOf(
        "mix",
        "v1",
        voice.scenes.map((v) => v.hash),
        mixScenes.map((s) => [s.voiceOffsetMs, s.startMs, s.sfx]),
        align.durationMs,
        track?.file ?? null,
        input.music.volume,
        [...sfxLib.keys()],
      );
      const cached = ctx.cache.filePath(mixHash, "wav");
      if (!ctx.cache.hasFile(mixHash, "wav")) {
        rec.log("Mixing voice, music and SFX…");
        const tmp = `${cached}.${process.pid}.tmp.wav`;
        const res = await buildMix({
          scenes: mixScenes,
          totalMs: align.durationMs,
          music: musicFile ? { file: musicFile, volume: input.music.volume } : null,
          sfx,
          outPath: tmp,
          workDir: path.join(ctx.dir, "audio", "work"),
          cache: ctx.cache,
        });
        moveFile(tmp, cached);
        rec.log(`Voice measured ${res.voiceLufs.toFixed(1)} LUFS before gain; ${res.sfxPlaced} SFX placed`);
      }
      const mixFile = path.join(ctx.dir, "audio", "mix.wav");
      linkOrCopy(cached, mixFile);
      return {
        props,
        theme,
        music: track ? { file: track.file, title: track.title, license: track.license } : null,
        mixFile: toPosix(path.relative(ctx.dir, mixFile)),
        mixHash,
      };
    },
  });
}
