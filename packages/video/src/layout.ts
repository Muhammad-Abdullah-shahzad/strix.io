/**
 * Pure layout maths shared by every component, the captions and the engine.
 * No DOM, no Remotion runtime: safe to import from Node.
 */

export type Rect = { x: number; y: number; width: number; height: number };
export type CaptionPosition = "top" | "center" | "bottom";
export type Orientation = "portrait" | "landscape" | "square";

export type Layout = {
  width: number;
  height: number;
  orientation: Orientation;
  /** min(width, height) / 1080 — multiply design sizes (in px at 1080p) by this. */
  scale: number;
  /** One step of the 8px grid, scaled. */
  unit: number;
  /** Area free of platform UI (TikTok/Reels/Shorts buttons, description, progress bar). */
  safe: Rect;
  /** Where the scene visual lives. Never intersects the caption band. */
  content: Rect;
  /** Band reserved for captions (text is centred vertically inside it). */
  caption: Rect;
  captionPosition: CaptionPosition;
  /** Where the animated host stands, when the video has one (never touches content or captions). */
  host: Rect | null;
};

const rect = (x: number, y: number, width: number, height: number): Rect => ({
  x: Math.round(x),
  y: Math.round(y),
  width: Math.round(width),
  height: Math.round(height),
});

/** Vertical fractions [top, bottom] of the caption band and the content box per orientation/position. */
const PORTRAIT = {
  // 9:16 safe zone: top 10% and bottom 20% reserved, right 12% for the action buttons.
  safe: { left: 0.06, right: 0.12, top: 0.1, bottom: 0.2 },
  caption: { top: [0.155, 0.285], center: [0.555, 0.685], bottom: [0.7, 0.82] },
  content: { top: [0.315, 0.77], center: [0.1, 0.52], bottom: [0.1, 0.655] },
} as const;

const LANDSCAPE = {
  safe: { left: 0.05, right: 0.05, top: 0.06, bottom: 0.06 },
  // 16:9 has no room for mid-screen captions: "center" sits near the bottom like "bottom".
  caption: { top: [0.06, 0.2], center: [0.78, 0.92], bottom: [0.78, 0.92] },
  content: { top: [0.24, 0.9], center: [0.07, 0.735], bottom: [0.07, 0.735] },
} as const;

const SQUARE = {
  safe: { left: 0.06, right: 0.06, top: 0.06, bottom: 0.06 },
  caption: { top: [0.06, 0.2], center: [0.76, 0.9], bottom: [0.76, 0.9] },
  content: { top: [0.24, 0.93], center: [0.07, 0.73], bottom: [0.07, 0.73] },
} as const;

/**
 * With a host, the content box gives up some room. Portrait: a band low in the frame (below the
 * captions, or between content and captions when they sit at the bottom). Landscape/square: a column
 * on the right of the content.
 */
const PORTRAIT_WITH_HOST = {
  caption: { top: [0.155, 0.285], center: [0.49, 0.6], bottom: [0.71, 0.83] },
  content: { top: [0.31, 0.6], center: [0.1, 0.47], bottom: [0.1, 0.45] },
  // The host may reach into the bottom platform strip: only its branch sits under the description text.
  host: { top: [0.615, 0.875], center: [0.615, 0.875], bottom: [0.46, 0.7] },
} as const;

export function getOrientation(width: number, height: number): Orientation {
  const r = width / height;
  if (r < 0.85) return "portrait";
  if (r > 1.2) return "landscape";
  return "square";
}

/**
 * Compute the safe zone, content box and caption band for a frame size.
 * @param captionPosition CaptionConfig.position ("center" by default)
 */
export function getLayout(
  width: number,
  height: number,
  captionPosition: CaptionPosition = "center",
  withHost = false,
): Layout {
  const orientation = getOrientation(width, height);
  const spec = orientation === "portrait" ? PORTRAIT : orientation === "landscape" ? LANDSCAPE : SQUARE;
  const scale = Math.min(width, height) / 1080;
  const portraitHost = withHost && orientation === "portrait";

  const s = spec.safe;
  const safe = rect(
    width * s.left,
    height * s.top,
    width * (1 - s.left - s.right),
    height * (1 - s.top - s.bottom),
  );

  const [cTop, cBottom] = (portraitHost ? PORTRAIT_WITH_HOST : spec).caption[captionPosition];
  const caption = rect(safe.x, height * cTop, safe.width, height * (cBottom - cTop));

  const [top, bottom] = (portraitHost ? PORTRAIT_WITH_HOST : spec).content[captionPosition];
  let contentX = orientation === "landscape" ? width * 0.06 : safe.x;
  let contentW = orientation === "landscape" ? width * 0.88 : safe.width;
  let host: Rect | null = null;
  if (portraitHost) {
    const [hTop, hBottom] = PORTRAIT_WITH_HOST.host[captionPosition];
    host = rect(safe.x, height * hTop, safe.width, height * (hBottom - hTop));
  } else if (withHost) {
    // Right-hand column: the content narrows, the host stands beside it above the caption band.
    const colW = width * (orientation === "landscape" ? 0.17 : 0.26);
    const right = safe.x + safe.width;
    host = rect(
      right - colW,
      height * (bottom - (bottom - top) * 0.72),
      colW,
      (bottom - top) * height * 0.72,
    );
    contentW = host.x - contentX - 24 * scale;
    if (orientation !== "landscape") contentX = safe.x;
  }
  const content = rect(contentX, height * top, contentW, height * (bottom - top));

  return {
    width,
    height,
    orientation,
    scale,
    unit: 8 * scale,
    safe,
    content,
    caption,
    captionPosition,
    host,
  };
}

/** Shrink a rect by a padding (px) on every side. */
export const inset = (r: Rect, px: number): Rect => ({
  x: r.x + px,
  y: r.y + px,
  width: Math.max(0, r.width - px * 2),
  height: Math.max(0, r.height - px * 2),
});

/** True when two rects overlap (used by tests / sanity checks). */
export const intersects = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/* ---------- cartoon-story ---------- */

/** Horizontal band the five stage positions (STAGE_X) spread across, in px. */
export type StageBand = { x0: number; x1: number };

/** Geometry of one stage arrangement (with or without the overlay card). */
export type StageFrame = {
  /** Where the actors' feet stand, px from the top. */
  groundY: number;
  /** Height of an average adult (CHARACTER_HEIGHT) in px. */
  personPx: number;
  band: StageBand;
  /** How far (share of a prop's width) props may spill past the band's ends; 0 where the band meets the card. */
  bleed?: { left: number; right: number };
  /** Where speech/thought bubbles may go (inside the frame, clear of captions and the overlay card). */
  bubbleSafe: Rect;
};

export type CartoonLayout = {
  /**
   * Layout for the captions, the watermark and stage-less scenes. The caption band is remapped so it
   * never covers bodies: "center" uses the low band (under the actors' feet, over the floor).
   */
  layout: Layout;
  caption: Rect;
  /** No overlay card. */
  plain: StageFrame;
  /** With the overlay card: 9:16 and 1:1 put it above the actors' heads, 16:9 in a right-hand panel. */
  withOverlay: StageFrame & { card: Rect; side: "top" | "right" };
  /** Band where the actors' bodies can be, head to feet (the watermark keeps out of it). */
  actorBand: Rect;
};

/**
 * Cartoon-story layout. The ground line sits just above a low caption band (or low in the frame when
 * captions are at the top); people are sized so heads leave room for bubbles above them.
 */
export function getCartoonLayout(
  width: number,
  height: number,
  captionPosition: CaptionPosition = "center",
): CartoonLayout {
  const capTop = captionPosition === "top";
  const layout = getLayout(width, height, capTop ? "top" : "bottom");
  const { orientation, safe, caption } = layout;
  const landscape = orientation === "landscape";
  const gap = Math.round(height * 0.012);
  const groundY = Math.round(capTop ? height * (orientation === "portrait" ? 0.79 : 0.9) : caption.y - gap);
  const top = capTop ? caption.y + caption.height + gap : safe.y;
  const avail = groundY - top;
  const plainPerson = Math.round(avail * (landscape ? 0.6 : 0.52));
  const band: StageBand = landscape
    ? { x0: Math.round(width * 0.07), x1: Math.round(width * 0.93) }
    : orientation === "portrait"
      ? { x0: Math.round(width * 0.015), x1: Math.round(width * 0.965) }
      : { x0: Math.round(width * 0.03), x1: Math.round(width * 0.97) };
  const bubbleX = Math.round(width * (landscape ? 0.03 : 0.035));
  const bubbleSafe = rect(bubbleX, top, width - bubbleX * 2, groundY - top);

  let withOverlay: CartoonLayout["withOverlay"];
  if (landscape) {
    const card = rect(width * 0.54, top + height * 0.012, width * 0.41, groundY - top - height * 0.03);
    const oBand = { x0: Math.round(width * 0.02), x1: Math.round(width * 0.52) };
    withOverlay = {
      groundY,
      personPx: plainPerson,
      band: oBand,
      bleed: { left: 0.2, right: -0.05 },
      bubbleSafe: rect(bubbleX, top, card.x - bubbleX - gap, groundY - top),
      card,
      side: "right",
    };
  } else {
    const card = rect(width * 0.05, top + height * 0.008, width * 0.9, avail * 0.36);
    const below = card.y + card.height + gap;
    withOverlay = {
      groundY,
      personPx: Math.round(avail * 0.44),
      band,
      bubbleSafe: rect(bubbleX, below, width - bubbleX * 2, groundY - below),
      card,
      side: "top",
    };
  }

  const actorBand = rect(0, groundY - plainPerson * 1.12, width, plainPerson * 1.16);
  return {
    layout,
    caption,
    plain: { groundY, personPx: plainPerson, band, bubbleSafe },
    withOverlay,
    actorBand,
  };
}

/**
 * Stage geometry for a cartoon thumbnail: big actors, heads clear of the title. 9:16 and 1:1: title in
 * the lower part over the floor; 16:9: title on the left, actors on the right.
 */
export function getCartoonThumbFrame(width: number, height: number): StageFrame {
  const orientation = getOrientation(width, height);
  const full = rect(0, 0, width, height);
  if (orientation === "landscape") {
    return {
      groundY: Math.round(height * 0.93),
      personPx: Math.round(height * 0.68),
      band: { x0: Math.round(width * 0.5), x1: Math.round(width * 1.0) },
      bubbleSafe: full,
    };
  }
  const square = orientation === "square";
  return {
    groundY: Math.round(height * (square ? 0.66 : 0.58)),
    personPx: Math.round(height * (square ? 0.5 : 0.38)),
    band: { x0: Math.round(width * 0.01), x1: Math.round(width * 0.99) },
    bubbleSafe: full,
  };
}
