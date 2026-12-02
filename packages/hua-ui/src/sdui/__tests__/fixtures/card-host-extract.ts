import type { SDUIWebStyleHostResolver } from "../../index";

type Hosts = NonNullable<ReturnType<SDUIWebStyleHostResolver>>;
type BoxHost = Extract<Hosts, { host: "Box" }>;
type CardHost = Extract<Hosts, { host: "Card" }>;

// Keep public literal discriminants independently extractable for SDK callers.
export const existingBox: BoxHost = { host: "Box", mode: "css", tag: "div" };
export const newCard: CardHost = { host: "Card", mode: "css", tag: "div" };
