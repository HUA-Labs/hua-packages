import type { SDUIWebStyleHostResolver } from "@hua-labs/ui/sdui";

type Interaction = NonNullable<
  ReturnType<NonNullable<SDUIWebStyleHostResolver["resolveInteractionHost"]>>
>;
type CardInteraction = Extract<Interaction, { family: "Card" }>;
type BoxInteraction = Extract<Interaction, { family: "Box" }>;

// Public consumers must retain the original Card discriminant after expansion.
export const cardState: CardInteraction = { family: "Card", inert: "present" };
export const boxState: BoxInteraction = { family: "Box", inert: "absent" };
export const unresolvedBox: BoxInteraction = {
  family: "Box",
  inert: undefined,
};

// @ts-expect-error A Box state cannot enter a Card-only consumer.
export const notCard: CardInteraction = boxState;
// @ts-expect-error An unknown family is not a verified interaction host.
export const notHost: Interaction = { family: "Custom", inert: "absent" };
