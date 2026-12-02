import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDotConfig, dot, dotMap } from "../index";

describe("public border kind and state layer contract", () => {
  beforeEach(() => createDotConfig());

  it("keeps semantic input and legacy width variables, without guessing variable names", () => {
    expect(dot("border border-input")).toEqual({
      borderWidth: "1px",
      borderColor: "var(--color-input)",
    });
    expect(dot("border-[var(--color-input)]")).toEqual({
      borderWidth: "var(--color-input)",
    });
    expect(dot("border-[var(--size)]")).toEqual({ borderWidth: "var(--size)" });
  });

  it("accepts explicit color/width variables in the public parser and all side mappings", () => {
    expect(dot("border-width-[var(--size)] border-color-[var(--ink)]")).toEqual(
      { borderWidth: "var(--size)", borderColor: "var(--ink)" },
    );
    expect(
      dot("border-x-color-[var(--x)] border-t-width-[var(--size)]"),
    ).toEqual({
      borderLeftColor: "var(--x)",
      borderRightColor: "var(--x)",
      borderTopWidth: "var(--size)",
    });
    expect(dotMap("focus:border-b-color-[var(--focus)]").focus).toEqual({
      borderBottomColor: "var(--focus)",
    });
    expect(dot("border-color-[hsl(30,50%,50%)]")).toEqual({
      borderColor: "hsl(30,50%,50%)",
    });
  });

  it("does not bypass arbitrary validation or turn incomplete explicit values into widths", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      for (const value of [
        "border-color-[url(evil)]",
        "border-width-[expression(x)]",
        "border-color-[red;bad]",
        "border-color-[]",
        "border-color-[var(--ink)",
      ]) {
        expect(dot(value)).toEqual({});
      }
    } finally {
      warn.mockRestore();
    }
  });

  it("cascades responsive and dark state layers independently of token ordering", () => {
    const tokens = [
      "hover:p-2",
      "sm:hover:p-4",
      "md:hover:p-8",
      "dark:hover:p-10",
      "dark:md:hover:p-12",
    ];
    for (const input of [tokens.join(" "), [...tokens].reverse().join(" ")]) {
      expect(dotMap(input).hover).toEqual({ padding: "8px" });
      expect(dotMap(input, { breakpoint: "sm" }).hover).toEqual({
        padding: "16px",
      });
      expect(dotMap(input, { breakpoint: "md" }).hover).toEqual({
        padding: "32px",
      });
      expect(dotMap(input, { breakpoint: "sm", dark: true }).hover).toEqual({
        padding: "40px",
      });
      expect(dotMap(input, { breakpoint: "md", dark: true }).hover).toEqual({
        padding: "48px",
      });
    }
  });

  it("preserves same-layer last wins, accumulators, other states and explicit consumer overrides", () => {
    const map = dotMap(
      "p-1 hover:p-2 hover:p-4 hover:translate-x-2 hover:rotate-45 focus:p-8",
    );
    expect(map.base).toEqual({ padding: "4px" });
    expect(map.hover?.padding).toBe("16px");
    expect(map.hover?.transform).toContain("translateX(");
    expect(map.hover?.transform).toContain("rotate(");
    expect(map.focus).toEqual({ padding: "32px" });
    expect({
      ...map.base,
      ...map.focus,
      ...dot("p-10"),
      padding: "7px",
    }).toEqual({ padding: "7px" });
  });
});
