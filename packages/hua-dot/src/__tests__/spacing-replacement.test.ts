import { afterEach, describe, expect, it } from "vitest";
import { createDotConfig, dot, dotMap } from "../index";

afterEach(() => createDotConfig());

describe("physical spacing shorthand replacement", () => {
  it.each([
    ["p-4 pl-0 p-8", "padding", "paddingLeft"],
    ["m-4 mt-0 m-8", "margin", "marginTop"],
    ["pl-0 p-8", "padding", "paddingLeft"],
    ["mt-0 m-8", "margin", "marginTop"],
  ])(
    "drops an earlier side when %s replaces the shorthand",
    (input, all, side) => {
      expect(dot(input)).toEqual({ [all]: "32px" });
      expect(dot(input, { target: "native" })).toEqual({ [all]: 32 });
      expect(dot(input)).not.toHaveProperty(side);
    },
  );

  it.each([
    ["p-4 pl-0 md:p-8", { breakpoint: "md" }],
    ["p-4 pl-0 dark:p-8", { dark: true }],
    ["dark:md:p-8 p-4 pl-0 md:p-6 dark:p-7", { breakpoint: "md", dark: true }],
  ])(
    "applies the same replacement at the selected layer: %s",
    (input, options) => {
      expect(dot(input, options)).toEqual({ padding: "32px" });
      expect(dotMap(input, options).base).toEqual({ padding: "32px" });
    },
  );

  it.each([
    ["hover:p-4 hover:pl-0 hover:p-8", {}],
    ["hover:p-4 hover:pl-0 md:hover:p-8", { breakpoint: "md" }],
  ])("replaces within one selected state delta: %s", (input, options) => {
    expect(dotMap(input, options).hover).toEqual({ padding: "32px" });
  });

  it("retains following sides and the other spacing family", () => {
    expect(dot("m-4 ml-0 p-4 pl-0 p-8 pr-2")).toEqual({
      margin: "16px",
      marginLeft: "0px",
      padding: "32px",
      paddingRight: "8px",
    });
  });

  it("retains same-layer accumulation and whole-layer replacement", () => {
    expect(dot("rotate-6 rotate-12").transform).toBe(
      "rotate(6deg) rotate(12deg)",
    );
    expect(dot("rotate-6 md:rotate-12", { breakpoint: "md" }).transform).toBe(
      "rotate(12deg)",
    );
    expect(
      dotMap("hover:rotate-6 md:hover:rotate-12", { breakpoint: "md" }).hover
        ?.transform,
    ).toBe("rotate(12deg)");
  });

  it("does not restore removed sides on a cache hit", () => {
    const first = dot("p-4 pl-0 p-8");
    expect(dot("p-4 pl-0 p-8")).toBe(first);
    expect(first).toEqual({ padding: "32px" });
  });
});
