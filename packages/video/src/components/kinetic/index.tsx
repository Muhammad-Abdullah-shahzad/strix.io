import React from "react";
import type { KineticVisual } from "@strix/shared";
import type { SceneContext } from "./types";
import { TitleCard } from "./TitleCard";
import { BigNumber } from "./BigNumber";
import { BulletReveal } from "./BulletReveal";
import { QuoteCard } from "./QuoteCard";
import { Comparison } from "./Comparison";
import { Timeline } from "./Timeline";
import { MapPin } from "./MapPin";
import { BarChart } from "./BarChart";
import { IconGrid } from "./IconGrid";
import { ImageFrame } from "./ImageFrame";
import { Outro } from "./Outro";

export {
  TitleCard,
  BigNumber,
  BulletReveal,
  QuoteCard,
  Comparison,
  Timeline,
  MapPin,
  BarChart,
  IconGrid,
  ImageFrame,
  Outro,
};
export type { SceneContext, KineticSceneProps } from "./types";

/** Renders any validated KineticVisual with the scene context (type-safe dispatch). */
export const KineticVisualView: React.FC<{ visual: KineticVisual } & SceneContext> = ({ visual, ...ctx }) => {
  switch (visual.component) {
    case "TitleCard":
      return <TitleCard {...visual.props} {...ctx} />;
    case "BigNumber":
      return <BigNumber {...visual.props} {...ctx} />;
    case "BulletReveal":
      return <BulletReveal {...visual.props} {...ctx} />;
    case "QuoteCard":
      return <QuoteCard {...visual.props} {...ctx} />;
    case "Comparison":
      return <Comparison {...visual.props} {...ctx} />;
    case "Timeline":
      return <Timeline {...visual.props} {...ctx} />;
    case "MapPin":
      return <MapPin {...visual.props} {...ctx} />;
    case "BarChart":
      return <BarChart {...visual.props} {...ctx} />;
    case "IconGrid":
      return <IconGrid {...visual.props} {...ctx} />;
    case "ImageFrame":
      return <ImageFrame {...visual.props} {...ctx} />;
    case "Outro":
      return <Outro {...visual.props} {...ctx} />;
    default:
      return null;
  }
};
