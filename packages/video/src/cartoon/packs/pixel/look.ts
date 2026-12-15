/**
 * Resolves a CastMember into the colour ids its sprite uses, and the per-outfit rules (sleeves, lower
 * garment, shoes). Pure data; cached per member.
 */
import type { CastMember } from "@strix/shared";
import { BROW, CLOTH, HAIR, MAT, SKIN, darken, desat, mix, type Ramp } from "./palette";
import { cid } from "./raster";

export type IdRamp = { d: number; b: number; l: number };
const ids = (r: Ramp): IdRamp => ({ d: cid(r.d), b: cid(r.b), l: cid(r.l) });

export type Sleeve = "long" | "short" | "none" | "wide";
export type Lower = {
  /** Leg colour above the shoes (trousers, or skin for bare legs). */
  pants: IdRamp;
  /** Lower leg override (greaves, boots shafts, bare shins). */
  shin?: IdRamp;
  shoe: IdRamp;
  /** Shoe height in rows (boots: 3). */
  shoeH: number;
  /** Garment below the waist: rows it covers (from the hip), flare per side at the hem. */
  skirt?: { len: number; flare: number; c: IdRamp; trim?: number; open?: boolean; strips?: IdRamp };
};

export type Look = {
  skin: IdRamp;
  hair: IdRamp;
  brow: number;
  cloth: IdRamp;
  /** Main torso colour (the outfit's base: cloth, white coat, steel...). */
  body: IdRamp;
  sleeve: Sleeve;
  /** Upper and lower arm colours. */
  upper: IdRamp;
  lower: IdRamp;
  hand: IdRamp;
  low: Lower;
  /** Extra torso width (bulky suits). */
  bulk: number;
  accent: IdRamp;
  gold: IdRamp;
  steel: IdRamp;
  white: IdRamp;
  leather: IdRamp;
  dark: IdRamp;
};

const CACHE = new Map<string, Look>();

export function lookOf(m: CastMember): Look {
  const key = [m.skin, m.hairColor, m.outfit, m.outfitColor, m.accessory, m.build].join("|");
  const hit = CACHE.get(key);
  if (hit) return hit;
  const skin = ids(SKIN[m.skin]);
  const hair = ids(HAIR[m.hairColor]);
  const clothR = CLOTH[m.outfitColor];
  const cloth = ids(clothR);
  const gold = ids(MAT.gold);
  const steel = ids(MAT.steel);
  const white = ids(MAT.white);
  const leather = ids(MAT.leather);
  const dark = ids(MAT.dark);
  const denim = ids(MAT.denim);
  const cream = ids(MAT.cream);
  const accent = ids(
    m.outfitColor === "red" || m.outfitColor === "pink" || m.outfitColor === "orange"
      ? CLOTH.gold
      : CLOTH.red,
  );
  const trousers = ids({ d: darken(clothR.d, 0.25), b: darken(clothR.b, 0.3), l: darken(clothR.l, 0.3) });
  const plainShoe = ids({ d: "#1A1620", b: "#2E2A36", l: "#4A4554" });
  let body = cloth;
  let sleeve: Sleeve = "long";
  let upper = cloth;
  let lower = cloth;
  let hand = skin;
  let bulk = 0;
  let low: Lower = { pants: trousers, shoe: plainShoe, shoeH: 2 };

  switch (m.outfit) {
    case "casual":
      sleeve = "short";
      low = { pants: denim, shoe: ids({ d: "#9AA0AE", b: "#E6E8EE", l: "#FFFFFF" }), shoeH: 2 };
      break;
    case "suit":
      low = { pants: cloth, shoe: plainShoe, shoeH: 2 };
      break;
    case "lab-coat":
      body = white;
      upper = white;
      lower = white;
      low = {
        pants: ids({ d: "#2E2E3A", b: "#454656", l: "#5E6072" }),
        shoe: ids(MAT.darkwood),
        shoeH: 2,
        skirt: { len: 5, flare: 1, c: white, open: true },
      };
      break;
    case "uniform":
      low = { pants: cloth, shoe: plainShoe, shoeH: 3 };
      break;
    case "tunic":
      sleeve = "short";
      low = {
        pants: ids(MAT.leather),
        shoe: ids(MAT.darkwood),
        shoeH: 3,
        skirt: { len: 3, flare: 0, c: cloth },
      };
      break;
    case "peasant": {
      const p = {
        d: desat(mix(clothR.d, "#6A5A44", 0.45), 0.35),
        b: desat(mix(clothR.b, "#8A7A5E", 0.45), 0.35),
        l: desat(mix(clothR.l, "#AA9A7A", 0.45), 0.35),
      };
      body = ids(p);
      upper = body;
      lower = skin;
      sleeve = "short";
      low = {
        pants: ids({ d: "#4E4032", b: "#6E5C46", l: "#8A765C" }),
        shin: skin,
        shoe: ids(MAT.leather),
        shoeH: 1,
        skirt: { len: 4, flare: 0, c: body },
      };
      break;
    }
    case "toga":
      body = cream;
      upper = skin;
      lower = skin;
      sleeve = "none";
      low = {
        pants: skin,
        shoe: ids(MAT.leather),
        shoeH: 1,
        skirt: { len: 6, flare: 1, c: cream, trim: cloth.b },
      };
      break;
    case "armor":
      body = steel;
      upper = cloth;
      lower = skin;
      sleeve = "short";
      low = {
        pants: skin,
        shin: steel,
        shoe: ids(MAT.leather),
        shoeH: 2,
        skirt: { len: 3, flare: 1, c: cloth, strips: leather },
      };
      break;
    case "robe":
      sleeve = "wide";
      low = { pants: trousers, shoe: plainShoe, shoeH: 1, skirt: { len: 99, flare: 1, c: cloth } };
      break;
    case "royal":
      sleeve = "wide";
      low = {
        pants: trousers,
        shoe: ids(CLOTH.red),
        shoeH: 1,
        skirt: { len: 99, flare: 2, c: cloth, trim: gold.b },
      };
      break;
    case "dress":
      sleeve = "short";
      low = {
        pants: skin,
        shoe: ids({ d: darken(clothR.d, 0.4), b: darken(clothR.b, 0.45), l: darken(clothR.b, 0.3) }),
        shoeH: 1,
        skirt: { len: 6, flare: 2, c: cloth },
      };
      break;
    case "spacesuit":
      body = white;
      upper = white;
      lower = white;
      hand = ids({ d: "#7C8494", b: "#A8B0BE", l: "#D0D6E0" });
      bulk = 2;
      low = { pants: white, shoe: ids({ d: "#4A4E5A", b: "#70768A", l: "#9AA0B2" }), shoeH: 3 };
      break;
  }
  if (sleeve === "short" && m.outfit !== "armor" && m.outfit !== "peasant") lower = skin;
  if (sleeve === "none") {
    upper = skin;
    lower = skin;
  }
  const look: Look = {
    skin,
    hair,
    brow: cid(BROW[m.hairColor]),
    cloth,
    body,
    sleeve,
    upper,
    lower,
    hand,
    low,
    bulk,
    accent,
    gold,
    steel,
    white,
    leather,
    dark,
  };
  CACHE.set(key, look);
  return look;
}
