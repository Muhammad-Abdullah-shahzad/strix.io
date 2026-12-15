import {
  IMPLEMENTED_STYLES,
  KineticVisualSchema,
  STYLE_INFO,
  type KineticVisual,
  type ScenePlanItem,
  type Style,
} from "@strix/shared";
import { isKnownIcon, normalizeIconName } from "@strix/video";

export interface VisualResult {
  visual: KineticVisual;
  warnings: string[];
}

/** Builds the per-scene visual for a style (spec step 6). Every style is drawn in code: no stock footage, no images. */
export interface PrepareOptions {
  imageProvider: string;
  /** Product videos: the ids of the run's own product pictures ("p1"…"p8"). */
  productImages?: readonly string[];
}

export interface VisualProvider {
  readonly style: Style;
  prepare(scene: ScenePlanItem, opts: PrepareOptions): Promise<VisualResult>;
}

/**
 * An ImageFrame shows only a picture of this run, named by id ("p1"…), which the renderer loads from the
 * render's own folder. Anything else (a web address, a path) is dropped and the frame draws its icon art:
 * a render never fetches from the network.
 */
export function pictureSrcAllowed(src: string, productImages: readonly string[] = []): boolean {
  return productImages.includes(src);
}

/**
 * kinetic-explainer: the LLM already chose component + props; we normalise and sanity-check them.
 * Story styles (cartoon-story) use the same visual as the overlay card, and as the fallback when a stage
 * can't be drawn.
 */
export class KineticVisualProvider implements VisualProvider {
  constructor(readonly style: Style = "kinetic-explainer") {}

  async prepare(scene: ScenePlanItem, opts: PrepareOptions): Promise<VisualResult> {
    const warnings: string[] = [];
    const visual = structuredClone(scene.visual) as KineticVisual;

    fixIcons(visual.props as Record<string, unknown>, warnings, scene.id);

    if (
      visual.component === "ImageFrame" &&
      visual.props.src !== undefined &&
      !pictureSrcAllowed(visual.props.src, opts.productImages)
    ) {
      // Not one of this run's pictures (no image provider yet; never an address): the icon illustration instead.
      if (/^[a-z][a-z0-9+.-]*:|^\/\/|[/\\]/i.test(visual.props.src))
        warnings.push(
          `${scene.id}: ImageFrame src "${visual.props.src.slice(0, 60)}" is not a picture of this video; drawing the illustration instead`,
        );
      delete visual.props.src;
      if (!visual.props.icon) visual.props.icon = "Image";
    }
    if (visual.component === "Timeline" && visual.props.highlightIndex !== undefined) {
      visual.props.highlightIndex = Math.min(visual.props.highlightIndex, visual.props.events.length - 1);
    }
    if (visual.component === "BarChart") {
      visual.props.bars = visual.props.bars.map((b) => ({
        ...b,
        value: Number.isFinite(b.value) ? b.value : 0,
      }));
    }
    return { visual: KineticVisualSchema.parse(visual), warnings };
  }
}

function fixIcons(node: unknown, warnings: string[], sceneId: string): void {
  if (Array.isArray(node)) {
    node.forEach((n) => fixIcons(n, warnings, sceneId));
    return;
  }
  if (!node || typeof node !== "object") return;
  const obj = node as Record<string, unknown>;
  for (const [key, value] of Object.entries(obj)) {
    if (key === "icon" && typeof value === "string") {
      const name = normalizeIconName(value);
      obj[key] = name;
      if (!isKnownIcon(name))
        warnings.push(`${sceneId}: unknown icon "${value}" (a fallback icon will be used)`);
    } else {
      fixIcons(value, warnings, sceneId);
    }
  }
}

/** Kinetic and story styles both use the kinetic visual (story styles: the overlay card and the fallback). */
export function createVisualProvider(style: Style): VisualProvider {
  if (STYLE_INFO[style].family === "shots") {
    throw new Error(`Style "${style}" is not implemented yet. Styles: ${IMPLEMENTED_STYLES.join(", ")}.`);
  }
  return new KineticVisualProvider(style);
}
