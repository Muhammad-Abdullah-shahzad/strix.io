/** The stick-story character: people and animals in the cinematic stick look. */
import React from "react";
import { Animal } from "./animals";
import { Person, type StickCharacterProps } from "./person";

export const StickCharacter: React.FC<StickCharacterProps> = (props) => {
  if (props.member.kind === "person") return <Person {...props} />;
  return <Animal {...props} />;
};
