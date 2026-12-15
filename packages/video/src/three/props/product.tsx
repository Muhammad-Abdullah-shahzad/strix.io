/**
 * The product itself in the 3D story looks (product videos): drawn in its form (ProductVisual.form) with
 * its own picture on it, so the cast hold, use and show the real thing instead of a stand-in.
 *   app:      a phone showing the picture (on the stand: a big phone)
 *   software: an open laptop showing the picture (on the stand: a monitor)
 *   box:    a box with the picture on its front, shaped to the picture
 *   bottle: a bottle with the picture as its label
 * Held: grip at the origin, the item pointing up (+y), front +z. Stand: base centre at the origin.
 * Pictures come from readPicture(), which suspends until they load (see ../../product/texture.ts).
 */
import React from "react";
import * as THREE from "three";
import type { ProductForm, Theme } from "@strix/shared";
import { pictureAt, useProduct } from "../../product/context";
import { productScreenTexture } from "../../product/screenFace";
import { coverTexture, readPicture, type LoadedPicture } from "../../product/texture";
import { Box, Cyl, Halo, Ring, mat, useLook, type V3 } from "../characters/parts";

const BODY_DARK = "#1E1C24";
const PACK_WHITE = "#F6F3ED";
const PODIUM = "#F2EEE7";

const PLANE = new THREE.PlaneGeometry(1, 1);
const labels = new Map<string, THREE.CylinderGeometry>();
/** An open arc of a unit cylinder facing +z (a bottle's label), `arc` radians wide. */
function labelGeo(arc: number): THREE.CylinderGeometry {
  const key = arc.toFixed(3);
  let g = labels.get(key);
  if (!g) {
    g = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true, -arc / 2, arc);
    labels.set(key, g);
  }
  return g;
}

/**
 * A flat picture facing +z, w × h metres; a screen glows (unlit). With no picture a screen shows the
 * product's own page (its name, tagline and features), anything else is plain colour.
 */
export const PictureFace: React.FC<{
  pic: LoadedPicture | null;
  w: number;
  h: number;
  p?: V3;
  screen?: boolean;
  fallback: string;
  theme?: Theme;
}> = ({ pic, w, h, p, screen, fallback, theme }) => {
  const look = useLook();
  const product = useProduct();
  const page = !pic && screen && product && theme ? productScreenTexture(product, w / h, theme) : null;
  const material = pic
    ? mat(look, "#FFFFFF", { map: coverTexture(pic, w / h), raw: true, basic: screen })
    : page
      ? mat(look, "#FFFFFF", { map: page, raw: true, basic: true })
      : mat(look, fallback, { basic: screen, glow: screen ? undefined : 0.1 });
  return <mesh geometry={PLANE} material={material} position={p} scale={[w, h, 1]} />;
};

/** A phone h tall, base at the origin, screen toward +z. */
const Phone: React.FC<{ pic: LoadedPicture | null; h: number; accent: string; theme?: Theme }> = ({
  pic,
  h,
  accent,
  theme,
}) => {
  const w = h * 0.49;
  const d = h * 0.07;
  return (
    <group position={[0, h / 2, 0]}>
      <Box s={[w, h, d]} c={BODY_DARK} round={h * 0.06} o={{ rough: 0.4 }} />
      <PictureFace
        pic={pic}
        w={w * 0.9}
        h={h * 0.9}
        p={[0, -h * 0.005, d / 2 + 0.002]}
        screen
        fallback={accent}
        theme={theme}
      />
      <Box s={[w * 0.28, h * 0.018, d * 0.2]} p={[0, h * 0.468, d / 2 + 0.001]} c="#0E0D12" round={0} />
    </group>
  );
};

/** A monitor whose screen is w wide (a wide picture on the stand), base at the origin. */
const Monitor: React.FC<{ pic: LoadedPicture | null; w: number; accent: string; theme?: Theme }> = ({
  pic,
  w,
  accent,
  theme,
}) => {
  const h = w / 1.6;
  const neck = w * 0.22;
  return (
    <group>
      <Box
        s={[w * 0.36, w * 0.025, w * 0.22]}
        p={[0, w * 0.0125, 0]}
        c="#C9CED6"
        o={{ metal: 0.3, rough: 0.4 }}
      />
      <Box
        s={[w * 0.06, neck, w * 0.04]}
        p={[0, neck / 2, -w * 0.02]}
        c="#C9CED6"
        o={{ metal: 0.3, rough: 0.4 }}
      />
      <group position={[0, neck + h / 2, 0]}>
        <Box s={[w * 1.04, h * 1.06, w * 0.035]} c={BODY_DARK} round={w * 0.015} />
        <PictureFace
          pic={pic}
          w={w}
          h={h}
          p={[0, 0, w * 0.018 + 0.002]}
          screen
          fallback={accent}
          theme={theme}
        />
      </group>
    </group>
  );
};

/** An open laptop w wide, base centred at the origin, screen at the back facing +z and tilted back a little. */
const Laptop: React.FC<{ pic: LoadedPicture | null; w: number; accent: string; theme?: Theme }> = ({
  pic,
  w,
  accent,
  theme,
}) => {
  const d = w * 0.66;
  const sh = w * 0.64;
  const base = w * 0.05;
  return (
    <group>
      <Box
        s={[w, base, d]}
        p={[0, base / 2, 0]}
        c="#C9CED6"
        round={w * 0.02}
        o={{ metal: 0.3, rough: 0.4 }}
      />
      <Box s={[w * 0.8, base * 0.12, d * 0.5]} p={[0, base, -d * 0.08]} c="#2B2933" round={0} />
      <group position={[0, base, -d / 2]} rotation={[-0.18, 0, 0]}>
        <Box s={[w, sh, w * 0.03]} p={[0, sh / 2, 0]} c={BODY_DARK} round={w * 0.02} />
        <PictureFace
          pic={pic}
          w={w * 0.92}
          h={sh * 0.86}
          p={[0, sh / 2, w * 0.015 + 0.002]}
          screen
          fallback={accent}
          theme={theme}
        />
      </group>
    </group>
  );
};

/** A box shaped to the picture (front w × h), base at the origin, picture on the front. */
const Pack: React.FC<{ pic: LoadedPicture | null; h: number; accent: string }> = ({ pic, h, accent }) => {
  const a = Math.max(0.62, Math.min(1.5, pic?.aspect ?? 0.8));
  const w = h * a;
  const d = Math.min(w, h) * 0.42;
  return (
    <group position={[0, h / 2, 0]}>
      <Box s={[w, h, d]} c={PACK_WHITE} round={Math.min(w, h) * 0.03} />
      <Box s={[w * 1.004, h * 0.1, d * 1.004]} p={[0, -h * 0.45, 0]} c={accent} round={0} />
      <PictureFace pic={pic} w={w * 0.9} h={h * 0.8} p={[0, h * 0.04, d / 2 + 0.002]} fallback={accent} />
    </group>
  );
};

/** A bottle h tall with the picture as its label, base at the origin. */
const Bottle: React.FC<{ pic: LoadedPicture | null; h: number; accent: string }> = ({ pic, h, accent }) => {
  const look = useLook();
  const r = h * 0.2;
  const body = h * 0.66;
  const shoulder = h * 0.1;
  const neck = h * 0.1;
  const cap = h * 0.12;
  const labelH = body * 0.72;
  const arc = Math.min(Math.PI * 1.2, (labelH * (pic?.aspect ?? 0.9)) / r);
  return (
    <group>
      <Cyl s={[r * 2, body, r * 2]} p={[0, body / 2, 0]} c={PACK_WHITE} seg={28} />
      <Cyl
        s={[r * 2, shoulder, r * 2]}
        taper={0.42}
        p={[0, body + shoulder / 2, 0]}
        c={PACK_WHITE}
        seg={28}
      />
      <Cyl s={[r * 0.84, neck, r * 0.84]} p={[0, body + shoulder + neck / 2, 0]} c={PACK_WHITE} seg={20} />
      <Cyl s={[r * 0.98, cap, r * 0.98]} p={[0, body + shoulder + neck + cap / 2, 0]} c={accent} seg={20} />
      <mesh
        geometry={labelGeo(arc)}
        material={
          pic
            ? mat(look, "#FFFFFF", { map: coverTexture(pic, (arc * r) / labelH), raw: true })
            : mat(look, accent)
        }
        position={[0, body * 0.5, 0]}
        scale={[r * 1.012, labelH, r * 1.012]}
      />
    </group>
  );
};

/** The product in its form, base at the origin, front +z, about h metres tall. */
export const ProductBody: React.FC<{
  form: ProductForm;
  pic: LoadedPicture | null;
  h: number;
  accent: string;
  theme?: Theme;
}> = ({ form, pic, h, accent, theme }) => {
  if (form === "software") return <Monitor pic={pic} w={h * 1.45} accent={accent} theme={theme} />;
  if (form === "app") return <Phone pic={pic} h={h} accent={accent} theme={theme} />;
  if (form === "bottle") return <Bottle pic={pic} h={h} accent={accent} />;
  return <Pack pic={pic} h={h} accent={accent} />;
};

/** The product as a character holds it. */
export const HeldProduct: React.FC<{ theme: Theme }> = ({ theme }) => {
  const product = useProduct();
  const pic = readPicture(pictureAt(product, 0)?.url);
  const form = product?.form ?? "box";
  switch (form) {
    case "app":
      return (
        <group position={[0, -0.015, 0.018]}>
          <Phone pic={pic} h={0.17} accent={theme.accent} theme={theme} />
        </group>
      );
    case "software":
      // Held out open on the palm, the screen toward the viewer.
      return (
        <group position={[0, -0.02, 0.09]}>
          <Laptop pic={pic} w={0.3} accent={theme.accent} theme={theme} />
        </group>
      );
    case "bottle":
      return (
        <group position={[0, -0.06, 0.03]}>
          <Bottle pic={pic} h={0.24} accent={theme.accent} />
        </group>
      );
    default:
      return (
        <group position={[0.02, -0.1, 0.07]}>
          <Pack pic={pic} h={0.24} accent={theme.accent} />
        </group>
      );
  }
};

/** The product big on a glowing stand, turning slowly: the reveal and the hero moments. */
export const ProductStand: React.FC<{ frame: number; fps: number; seed: number; theme: Theme }> = ({
  frame,
  fps,
  seed,
  theme,
}) => {
  const product = useProduct();
  const pic = readPicture(pictureAt(product, 0)?.url);
  const form = product?.form ?? "box";
  const wide = form === "software";
  const t = frame / fps;
  const phase = (seed % 1000) / 160;
  const turn = 0.42 * Math.sin(t * 0.8 + phase);
  const bob = 0.035 * Math.sin(t * 1.7 + phase);
  const top = 0.34;
  const h = form === "software" ? 0.62 : form === "app" ? 1.02 : form === "bottle" ? 0.9 : 0.72;
  const objH = wide ? h * 1.45 * 0.85 : h;
  return (
    <group>
      <Cyl s={[0.92, top, 0.92]} p={[0, top / 2, 0]} c={PODIUM} seg={32} />
      <Cyl s={[0.98, 0.04, 0.98]} p={[0, 0.02, 0]} c={theme.accent} seg={32} />
      <Ring
        s={0.9}
        tube={0.035}
        r={[Math.PI / 2, 0, 0]}
        p={[0, top, 0]}
        c={theme.accent}
        o={{ glow: 0.9 }}
        shadow={false}
      />
      <Halo
        p={[0, top + objH * 0.55, -0.2]}
        size={objH * 1.5}
        color={theme.accent}
        strength={0.55 + 0.1 * Math.sin(t * 2 + phase)}
      />
      <group position={[0, top + 0.05 + bob, 0]} rotation={[0, turn, 0]}>
        <ProductBody form={form} pic={pic} h={h} accent={theme.accent} theme={theme} />
      </group>
    </group>
  );
};
