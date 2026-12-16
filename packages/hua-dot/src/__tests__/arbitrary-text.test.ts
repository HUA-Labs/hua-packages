import { expect, it } from "vitest";
import { dot, dotMap } from "../index";
import { dot as native } from "../native";
import { dot as flutter } from "../flutter";
import { resolveToIR } from "../codegen";

it.each([
  "16px",
  "1.25rem",
  ".875em",
  "clamp(1rem,min(2vw,3rem),var(--cap,2rem))",
  "120%",
  "0",
  "2VW",
  "clamp(1rem,2.5vw,2rem)",
])("resolves text-[%s] as a size", (size) => {
  expect(dot(`text-[${size}] text-[var(--ink)]`)).toEqual({
    fontSize: size,
    color: "var(--ink)",
  });
});
it.each([
  "#123",
  "#12345678",
  "rgb(0,0,0)",
  "hsl(0,50%,50%)",
  "var(--ink,#abc)",
  "red",
  "currentColor",
])("keeps %s as color", (color) => {
  expect(dot(`text-base text-[${color}]`)).toEqual({ fontSize: "16px", color });
});
it.each([
  "-2px",
  "3.2.1px",
  "20pxoops",
  "14",
  "1e999px",
  "NaNpx",
  "12deg",
  "#xyz",
  "clamp(12px)",
  "clamp(var(--min,1rem),2rem)",
  "clamp(1px,2px,3px,4px)",
  "min(12px,)",
  "max(,12px)",
  "min(1px,,2px)",
  "calc(12px)(1px)",
  "calc(1px,2px)",
  "calc()",
  "var(--bad",
  "url(x)",
  "16px;color:red",
])("does not replace existing styles with %s", (bad) => {
  expect(dot(`text-[#abc] text-base text-[${bad}]`)).toEqual({
    fontSize: "16px",
    color: "#abc",
  });
});
it("carries the size through variants and numeric targets", () => {
  expect(dotMap("text-base hover:text-[1.25rem]")).toEqual({
    base: { fontSize: "16px" },
    hover: { fontSize: "1.25rem" },
  });
  const input = "text-[1.25rem]";
  expect(native(input)).toEqual({ fontSize: 20 });
  expect(flutter(input).textStyle).toEqual({ fontSize: 20 });
  expect(resolveToIR([{ name: "title", input }])[0].typography).toEqual({
    fontSize: 20,
  });
});
it("preserves opacity modifiers on arbitrary text colors", () => {
  expect(dot("text-[16px] text-[#abc]/50")).toEqual({
    fontSize: "16px",
    color: "color-mix(in srgb, #abc 50%, transparent)",
  });
});
