import { expect, it } from "vitest";
import { dot } from "../index";
import { dot as nativeDot } from "../native";
import { dot as flutterDot } from "../flutter";
import { codegen, ComposeEmitter, SwiftEmitter } from "../codegen";

function generate(input: string) {
  const cards = [{ name: "card", input }];
  return {
    swift: codegen(cards, new SwiftEmitter()).content,
    compose: codegen(cards, new ComposeEmitter()).content,
  };
}

it("keeps the card padding and radius on all five targets", () => {
  const input = "p-4 rounded-lg";
  expect(dot(input)).toEqual({ padding: "16px", borderRadius: "8px" });
  expect(nativeDot(input)).toEqual({ padding: 16, borderRadius: 8 });
  expect(flutterDot(input)).toMatchObject({
    padding: { top: 16, right: 16, bottom: 16, left: 16 },
    decoration: { borderRadius: { topLeft: 8 } },
  });
  const { swift, compose } = generate(input);
  expect(swift).toContain(".padding(16)");
  expect(swift).toContain("cornerRadius: 8");
  expect(compose).toContain(".padding(16.dp)");
  expect(compose).toContain("RoundedCornerShape(8.dp)");
});

it.each(["5ch", "88pt", "1.2.3px", "1e999px", "2oopsrem"])(
  "does not turn %s into an absolute card length",
  (value) => {
    const input = `p-[${value}] w-[${value}] rounded-lg`;
    expect(dot(input).padding).toBe(value);
    const native = nativeDot(input);
    expect(native.padding).toBe(/px|rem/.test(value) ? undefined : value);
    expect(native.width).toBe(native.padding);
    const recipe = flutterDot(input);
    expect(recipe.padding).toBeUndefined();
    expect(recipe.constraints?.width).toBeUndefined();
    const { swift, compose } = generate(input);
    expect(swift).not.toMatch(/\.padding\(|\.frame\(|Infinity|NaN/);
    expect(compose).not.toMatch(/\.padding\(|\.width\(|Infinity|NaN/);
    expect(swift).toContain("cornerRadius: 8");
    expect(compose).toContain("RoundedCornerShape(8.dp)");
  },
);
