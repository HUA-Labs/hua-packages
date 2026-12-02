import { beforeEach, describe, expect, it } from "vitest";
import { createDotConfig } from "../index";
import { dotCSS, dotReset, syncClassConfig } from "../class";

beforeEach(() => {
  createDotConfig();
  syncClassConfig();
  dotReset();
});

describe("hash class utility declaration order", () => {
  it.each([
    ["p-4 pl-0 p-8", "padding-left: 0px", "padding: 32px"],
    ["m-4 ml-0 m-8", "margin-left: 0px", "margin: 32px"],
    [
      "border-2 border-t-0 border-4",
      "border-top-width: 0px",
      "border-width: 4px",
    ],
    [
      "border-[#ff0000] border-t-[#000000] border-[#0000ff]",
      "border-top-color: #000000",
      "border-color: #0000ff",
    ],
    [
      "rounded-lg rounded-tl-none rounded-xl",
      "border-top-left-radius: 0px",
      "border-radius: 12px",
    ],
  ])(
    "keeps the final whole declaration after earlier sides: %s",
    (input, side, whole) => {
      const { css } = dotCSS(input);
      expect(css).toContain(side);
      expect(css).toContain(whole);
      expect(css.indexOf(whole)).toBeGreaterThan(css.indexOf(side));
    },
  );

  it("keeps a later side after the whole declaration", () => {
    const { css } = dotCSS("p-8 pl-0");
    expect(css.indexOf("padding-left: 0px")).toBeGreaterThan(
      css.indexOf("padding: 32px"),
    );
  });

  it("retains cross-property important metadata while preserving declaration order", () => {
    const { css } = dotCSS("p-4 !pl-0 p-8");
    expect(css).toContain("padding-left: 0px !important");
    expect(css.indexOf("padding: 32px")).toBeGreaterThan(
      css.indexOf("padding-left: 0px !important"),
    );
  });

  it.each(["hover:", "md:", "dark:", "dark:md:focus:"])(
    "orders repeated writes within %s bucket",
    (prefix) => {
      const { css } = dotCSS(`${prefix}p-4 ${prefix}pl-0 ${prefix}p-8`);
      expect(css.indexOf("padding: 32px")).toBeGreaterThan(
        css.indexOf("padding-left: 0px"),
      );
    },
  );
});
