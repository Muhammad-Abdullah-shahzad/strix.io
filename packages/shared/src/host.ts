import { z } from "zod";

/**
 * The on-screen host: an original animated character that presents every scene, lip-synced to the
 * narration. "none" keeps the video pure motion graphics.
 */
export const HostCharacterSchema = z.enum(["none", "owl"]);
export type HostCharacter = z.infer<typeof HostCharacterSchema>;

export const HostConfigSchema = z.object({
  character: HostCharacterSchema.default("none"),
});
export type HostConfig = z.infer<typeof HostConfigSchema>;

/** What the host does during a scene. */
export const HostPoseSchema = z.enum(["idle", "explain", "point", "think", "surprised", "cheer", "wave"]);
export type HostPose = z.infer<typeof HostPoseSchema>;

type PoseInput = { component: string; sfx: string; narration?: string };

/** Components the host points at (data the viewer should look at). */
const POINT_AT = new Set(["BarChart", "Timeline", "MapPin", "Comparison"]);

/**
 * Deterministic pose per scene from what is on screen: points at charts and maps, is surprised by big
 * numbers and hard hits, thinks on questions, waves on the outro, and never holds one pose 3 scenes running.
 */
export function autoHostPoses(scenes: PoseInput[]): HostPose[] {
  const poses: HostPose[] = [];
  scenes.forEach((s, i) => {
    const last = i === scenes.length - 1;
    const text = (s.narration ?? "").trim();
    let pose: HostPose;
    if (s.component === "Outro" || last) pose = "wave";
    else if (s.component === "BigNumber") pose = "surprised";
    else if (POINT_AT.has(s.component)) pose = "point";
    else if (text.endsWith("?") || s.component === "QuoteCard") pose = "think";
    else if (i > 0 && s.sfx === "hit") pose = "surprised";
    else if (i === 0) pose = "point";
    else if (s.sfx === "riser") pose = "cheer";
    else pose = "explain";
    const [a, b] = [poses[i - 1], poses[i - 2]];
    if (pose === a && pose === b) pose = pose === "explain" ? "think" : "explain";
    poses.push(pose);
  });
  return poses;
}
