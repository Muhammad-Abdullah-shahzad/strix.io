import React from "react";
import { AbsoluteFill, Composition, useCurrentFrame } from "remotion";
import { CARTOON_SETS, type CartoonSet, type TimeOfDay } from "@strix/shared";
import { getCartoonLayout } from "../../layout";
import type { Look3D } from "../types";
import { Canvas3D } from "../stage/Canvas3D";
import { rigAt, stageCamera } from "../stage/camera";
import { SAMPLE_THEME_3D } from "../stage/sample";
import { World3D } from ".";

const TIMES: TimeOfDay[] = ["day", "sunset", "night"];
const LOOKS: Look3D[] = ["blocky", "lowpoly", "toon"];

/** One set, as the stage camera sees it with no actors. */
export const WorldView: React.FC<{
  look: Look3D;
  set: CartoonSet;
  time: TimeOfDay;
  width: number;
  height: number;
  frame: number;
}> = ({ look, set, time, width, height, frame }) => {
  const cl = getCartoonLayout(width, height, "center");
  const cam = stageCamera(width, height, cl.plain);
  const rig = rigAt("static", 0, 90, cam, null);
  const sw = (cl.plain.band.x1 - cl.plain.band.x0) / cam.ppm / 2;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Canvas3D width={width} height={height} rig={rig}>
        <World3D
          look={look}
          set={set}
          time={time}
          stageHalfWidth={sw}
          frame={frame}
          fps={30}
          absFrame={frame}
          seed={7}
          theme={SAMPLE_THEME_3D}
        />
      </Canvas3D>
      <div
        style={{
          position: "absolute",
          left: 16,
          top: 12,
          color: "#fff",
          font: "600 28px Inter, sans-serif",
          textShadow: "0 2px 6px #000",
        }}
      >
        {look} · {set} · {time}
      </div>
    </AbsoluteFill>
  );
};

/** Frame f shows set ⌊f/3⌋ at time f%3 (render stills at chosen frames to make contact sheets). */
const SetSheet: React.FC<{ look: Look3D; width: number; height: number }> = ({ look, width, height }) => {
  const f = useCurrentFrame();
  const set = CARTOON_SETS[Math.floor(f / 3) % CARTOON_SETS.length] as CartoonSet;
  const time = TIMES[f % 3] as TimeOfDay;
  return <WorldView look={look} set={set} time={time} width={width} height={height} frame={f * 10} />;
};

/** One set over time (ambient motion check). */
const SetMotion: React.FC<{
  look: Look3D;
  set: CartoonSet;
  time: TimeOfDay;
  width: number;
  height: number;
}> = (p) => {
  const f = useCurrentFrame();
  return <WorldView {...p} frame={f} />;
};

export const World3DPreviews: React.FC = () => (
  <>
    {LOOKS.map((look) => (
      <React.Fragment key={look}>
        <Composition
          id={`ThreeD-World-${look}-9x16`}
          component={SetSheet}
          defaultProps={{ look, width: 540, height: 960 }}
          width={540}
          height={960}
          fps={30}
          durationInFrames={CARTOON_SETS.length * 3}
        />
        <Composition
          id={`ThreeD-World-${look}-16x9`}
          component={SetSheet}
          defaultProps={{ look, width: 960, height: 540 }}
          width={960}
          height={540}
          fps={30}
          durationInFrames={CARTOON_SETS.length * 3}
        />
      </React.Fragment>
    ))}
    <Composition
      id="ThreeD-World-Motion"
      component={SetMotion}
      defaultProps={{
        look: "lowpoly" as Look3D,
        set: "harbor" as CartoonSet,
        time: "sunset" as TimeOfDay,
        width: 540,
        height: 960,
      }}
      width={540}
      height={960}
      fps={30}
      durationInFrames={150}
    />
  </>
);
