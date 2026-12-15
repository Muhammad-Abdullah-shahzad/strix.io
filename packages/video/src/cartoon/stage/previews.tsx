import React from "react";
import { Composition, Still } from "remotion";
import type { ThumbnailProps, VideoProps } from "@strix/shared";
import { StrixVideo, calculateVideoMetadata } from "../../composition/StrixVideo";
import { StrixThumbnail, calculateThumbnailMetadata } from "../../thumbnail/StrixThumbnail";
import { cartoonCrowdProps, cartoonStoryProps, cartoonThumbnailProps } from "../../fixtures/sample-video";

const video = (id: string, props: VideoProps) => (
  <Composition
    key={id}
    id={id}
    component={StrixVideo}
    defaultProps={props}
    calculateMetadata={calculateVideoMetadata}
    width={props.width}
    height={props.height}
    fps={props.fps}
    durationInFrames={props.durationInFrames}
  />
);

const thumb = (id: string, props: ThumbnailProps) => (
  <Still
    key={id}
    id={id}
    component={StrixThumbnail}
    defaultProps={props}
    calculateMetadata={calculateThumbnailMetadata}
    width={props.width}
    height={props.height}
  />
);

/** Studio previews for cartoon/stage: the sample story ("Why Rome fell") in each format and 2D look, and its thumbnails. */
export const StagePreviews: React.FC = () => (
  <>
    {video("Cartoon-Story-9x16", cartoonStoryProps("short"))}
    {video("Cartoon-Story-16x9", cartoonStoryProps("long"))}
    {video("Cartoon-Story-Stick-16x9", cartoonStoryProps("long", "stick"))}
    {video("Cartoon-Story-Pixel-16x9", cartoonStoryProps("long", "pixel"))}
    {video("Cartoon-Story-Stick-9x16", cartoonStoryProps("short", "stick"))}
    {video("Cartoon-Story-Pixel-9x16", cartoonStoryProps("short", "pixel"))}
    {video("Cartoon-Stage-Crowd-9x16", cartoonCrowdProps("short"))}
    {video("Cartoon-Stage-Crowd-16x9", cartoonCrowdProps("long"))}
    {thumb("Thumbnail-Cartoon", cartoonThumbnailProps("short"))}
    {thumb("Thumbnail-Cartoon-16x9", cartoonThumbnailProps("long"))}
  </>
);
