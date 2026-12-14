/**
 * Product pictures as three.js textures (the 3D story looks draw the product with its own picture on it).
 *
 * readPicture() suspends while the picture loads: <ThreeCanvas> wraps its children in Suspense with a
 * delayRender, so Remotion waits for the picture before it takes the frame. A picture that fails to load
 * resolves to null and the object is drawn in plain colours, so a render never hangs or crashes on it.
 * Only the run's own pictures reach this (pictureById/pictureAt return staticFile URLs or null).
 */
import * as THREE from "three";

type Entry = {
  status: "pending" | "ok" | "error";
  promise: Promise<void>;
  img: HTMLImageElement | null;
  tex: THREE.Texture | null;
};

const entries = new Map<string, Entry>();

function load(url: string): Entry {
  const hit = entries.get(url);
  if (hit) return hit;
  const entry: Entry = { status: "pending", promise: Promise.resolve(), img: null, tex: null };
  entry.promise = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      entry.img = img;
      entry.tex = tex;
      entry.status = "ok";
      resolve();
    };
    img.onerror = () => {
      entry.status = "error";
      resolve();
    };
    img.src = url;
  });
  entries.set(url, entry);
  return entry;
}

export type LoadedPicture = { tex: THREE.Texture; img: HTMLImageElement; aspect: number };

/** The loaded picture at this URL (suspends until it has loaded), or null when there is none or it failed. */
export function readPicture(url: string | null | undefined): LoadedPicture | null {
  if (!url) return null;
  const e = load(url);
  if (e.status === "pending") throw e.promise;
  if (e.status !== "ok" || !e.tex || !e.img) return null;
  return { tex: e.tex, img: e.img, aspect: e.img.naturalWidth / Math.max(1, e.img.naturalHeight) };
}

const covers = new Map<string, THREE.Texture>();

/**
 * The picture cropped to fill a face of this aspect (width / height) without stretching, centred, like
 * CSS object-fit: cover. Clones share the image; one per picture and aspect.
 */
export function coverTexture(pic: LoadedPicture, faceAspect: number): THREE.Texture {
  const key = `${pic.img.src}|${faceAspect.toFixed(3)}`;
  const hit = covers.get(key);
  if (hit) return hit;
  const tex = pic.tex.clone();
  tex.colorSpace = THREE.SRGBColorSpace;
  if (pic.aspect > faceAspect) {
    tex.repeat.set(faceAspect / pic.aspect, 1);
    tex.offset.set((1 - tex.repeat.x) / 2, 0);
  } else {
    tex.repeat.set(1, pic.aspect / faceAspect);
    tex.offset.set(0, (1 - tex.repeat.y) / 2);
  }
  tex.needsUpdate = true;
  covers.set(key, tex);
  return tex;
}
