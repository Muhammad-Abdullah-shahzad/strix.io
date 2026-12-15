import React from "react";
import { Composition, Folder, Still } from "remotion";
import { KINETIC_COMPONENTS, type ThumbnailProps, type VideoProps } from "@strix/shared";
import { StrixVideo, calculateVideoMetadata } from "./composition/StrixVideo";
import { StrixThumbnail, calculateThumbnailMetadata } from "./thumbnail/StrixThumbnail";
import {
  captionPreviewProps,
  componentPreviewProps,
  hostLandscapePreviewProps,
  hostThumbnailProps,
  hostPosesPreviewProps,
  hostPreviewProps,
  landscapePreviewProps,
  sampleThumbnailLandscapeProps,
  sampleThumbnailProps,
  sampleVideoProps,
} from "./fixtures/sample-video";
import { CartoonPreviews } from "./cartoon/previews";
import { ThreePreviews } from "./three/previews";
import "./fonts";

const videoComp = (id: string, defaultProps: VideoProps) => (
  <Composition
    key={id}
    id={id}
    component={StrixVideo}
    defaultProps={defaultProps}
    calculateMetadata={calculateVideoMetadata}
    width={defaultProps.width}
    height={defaultProps.height}
    fps={defaultProps.fps}
    durationInFrames={defaultProps.durationInFrames}
  />
);

const thumbComp = (id: string, defaultProps: ThumbnailProps) => (
  <Still
    key={id}
    id={id}
    component={StrixThumbnail}
    defaultProps={defaultProps}
    calculateMetadata={calculateThumbnailMetadata}
    width={defaultProps.width}
    height={defaultProps.height}
  />
);

export const Root: React.FC = () => (
  <>
    {videoComp("StrixVideo", sampleVideoProps)}
    {thumbComp("StrixThumbnail", sampleThumbnailProps)}
    <Folder name="Components">
      {KINETIC_COMPONENTS.map((c, i) => videoComp(`Preview-${c}`, componentPreviewProps(c, i)))}
      {videoComp("Preview-Landscape-16x9", landscapePreviewProps)}
    </Folder>
    <Folder name="Captions">
      {videoComp("Preview-Captions-bold-pop", captionPreviewProps("bold-pop"))}
      {videoComp("Preview-Captions-minimal", captionPreviewProps("minimal"))}
      {videoComp("Preview-Captions-karaoke", captionPreviewProps("karaoke"))}
      {videoComp("Preview-Captions-single-word", captionPreviewProps("single-word"))}
      {videoComp("Preview-Captions-two-word", captionPreviewProps("two-word"))}
    </Folder>
    <Folder name="Host">
      {videoComp("Preview-Host-Owl", hostPreviewProps)}
      {videoComp("Preview-Host-Poses", hostPosesPreviewProps)}
      {videoComp("Preview-Host-Landscape", hostLandscapePreviewProps)}
    </Folder>
    <Folder name="Thumbnails">
      {thumbComp("Thumbnail-Landscape", sampleThumbnailLandscapeProps)}
      {thumbComp("Thumbnail-Host", hostThumbnailProps)}
    </Folder>
    <CartoonPreviews />
    <ThreePreviews />
  </>
);
