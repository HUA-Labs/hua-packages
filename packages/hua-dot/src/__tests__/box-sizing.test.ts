import { expect, it } from "vitest";
import { dot } from "../index";
import { dot as native } from "../native";
import { dot as flutter } from "../flutter";
import { ComposeEmitter, resolveToIR, SwiftEmitter } from "../codegen";

const card = "w-full max-w-64 h-16 p-4 bg-white";

it("only applies explicit web box sizing, with the last token winning", () => {
  expect(dot(card)).not.toHaveProperty("boxSizing");
  expect(dot("box-content box-border")).toEqual({ boxSizing: "border-box" });
  expect(dot("box-border box-content")).toEqual({ boxSizing: "content-box" });
});

it.each(["box-border", "box-content"])("keeps %s web-only", (token) => {
  const input = `${token} ${card}`;
  expect(native(input)).toEqual(native(card));
  expect(flutter(input)).toEqual({ ...flutter(card), _dropped: ["boxSizing"] });
  const [base, explicit] = resolveToIR([
    { name: "card", input: card },
    { name: "card", input },
  ]);
  for (const emitter of [new ComposeEmitter(), new SwiftEmitter()]) {
    expect(emitter.emit(explicit).replace(input, card)).toBe(emitter.emit(base));
  }
});
