import type { CartoonSet } from "@strix/shared";
import { withEverydaySets } from "@strix/shared";
import { classroom, factory, home, lab, office, palace } from "./interiors";
import { battlefield, countryside, desert, forest, mountains } from "./nature";
import { space } from "./space";
import { ancientCity, market, modernCity, village } from "./town";
import type { SetBuilder } from "./types";
import { harbor, ocean } from "./water";

export const SET_BUILDERS: Record<CartoonSet, SetBuilder> = withEverydaySets({
  "ancient-city": ancientCity,
  palace,
  battlefield,
  countryside,
  village,
  desert,
  ocean,
  harbor,
  forest,
  mountains,
  market,
  "modern-city": modernCity,
  office,
  classroom,
  lab,
  factory,
  space,
  home,
});
