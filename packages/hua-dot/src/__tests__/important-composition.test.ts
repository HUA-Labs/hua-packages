import { afterEach, expect, it } from "vitest";
import { createDotConfig, dot, dotMap } from "../index";
import { dotCSS, dotReset, syncClassConfig } from "../class";

afterEach(() => {
  createDotConfig();
  syncClassConfig();
  dotReset();
});

it.each([
  ["!rotate-45 translate-x-4", "transform", "rotate(45deg) translateX(16px)"],
  ["!rotate-45 !translate-x-4", "transform", "rotate(45deg) translateX(16px)"],
  ["rotate-45 !translate-x-4", "transform", "rotate(45deg) translateX(16px)"],
  ["!blur-sm brightness-110", "filter", "blur(4px) brightness(1.1)"],
  [
    "!backdrop-blur-sm backdrop-brightness-110",
    "backdropFilter",
    "blur(4px) brightness(1.1)",
  ],
])("keeps priority outside the accumulated value: %s", (input, key, body) => {
  expect(dot(input)[key]).toBe(`${body} !important`);
  const { css } = dotCSS(input);
  const property = key === "backdropFilter" ? "backdrop-filter" : key;
  expect(css).toContain(`${property}: ${body} !important`);
});

it.each([
  [
    "!bg-gradient-to-r from-[#ff0000] to-[#0000ff]",
    "linear-gradient(to right, #ff0000, #0000ff) !important",
  ],
  [
    "bg-gradient-to-r from-[#ff0000] !from-25% via-[#00ff00] !via-50% to-[#0000ff] !to-90%",
    "linear-gradient(to right, #ff0000 25%, #00ff00 50%, #0000ff 90%) !important",
  ],
  [
    "bg-gradient-to-r !from-[#ff0000] to-[#0000ff]",
    "linear-gradient(to right, #ff0000, #0000ff) !important",
  ],
])(
  "keeps gradient component priority outside the function: %s",
  (input, expected) => {
    expect(dot(input).backgroundImage).toBe(expected);
  },
);

it("preserves replacement at selected layers and composes within each state", () => {
  expect(
    dot("rotate-45 md:!translate-x-4 md:scale-110", { breakpoint: "md" })
      .transform,
  ).toBe("translateX(16px) scale(1.1) !important");
  expect(
    dotMap("rotate-45 hover:!translate-x-4 hover:scale-110").hover?.transform,
  ).toBe("translateX(16px) scale(1.1) !important");
  expect(
    dotMap("bg-gradient-to-r from-[#ff0000] to-[#0000ff] hover:!from-25%").hover
      ?.backgroundImage,
  ).toBe("linear-gradient(to right, #ff0000 25%, #0000ff) !important");
});

it("keeps ordinary composition and scalar last-write behavior", () => {
  expect(dot("rotate-45 translate-x-4").transform).toBe(
    "rotate(45deg) translateX(16px)",
  );
  expect(dot("!p-4 p-8").padding).toBe("32px");
});
