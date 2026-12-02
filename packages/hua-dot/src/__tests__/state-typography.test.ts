import { afterEach, describe, expect, it } from "vitest";
import { createDotConfig, dotMap } from "../index";
import { dotMap as nativeMap } from "../native";
import { dotMap as flutterMap } from "../flutter";

afterEach(() => createDotConfig());
function configure(remBase = 16) {
  createDotConfig({
    remBase,
    theme: {
      fontSize: { policy: "1.5rem", large: "2rem" },
      lineHeight: { policy: "2rem" },
    },
  });
}

describe("state typography conversion context", () => {
  it.each([16, 20])(
    "uses base font size for state leading at remBase %s without copying it",
    (remBase) => {
      configure(remBase);
      const input = "text-policy hover:leading-normal focus:leading-policy";
      expect(nativeMap(input)).toEqual({
        base: { fontSize: remBase * 1.5 },
        hover: { lineHeight: remBase * 2.25 },
        focus: { lineHeight: remBase * 2 },
      });
      expect(flutterMap(input)).toEqual({
        base: { textStyle: { fontSize: remBase * 1.5 } },
        hover: { textStyle: { height: 1.5 } },
        focus: { textStyle: { height: 4 / 3 } },
      });
      expect(dotMap(input)).toEqual({
        base: { fontSize: "1.5rem" },
        hover: { lineHeight: "1.5" },
        focus: { lineHeight: "2rem" },
      });
    },
  );

  it.each(["normal", "policy"])(
    "recomputes leading-%s when a state changes only font size",
    (leading) => {
      configure();
      const input = `text-policy leading-${leading} hover:text-large`;
      expect(nativeMap(input).hover).toEqual({
        fontSize: 32,
        lineHeight: leading === "normal" ? 48 : 32,
      });
      expect(flutterMap(input).hover?.textStyle).toEqual({
        fontSize: 32,
        height: leading === "normal" ? 1.5 : 1,
      });
      expect(dotMap(input).hover).toEqual({ fontSize: "2rem" });
    },
  );

  it("uses the selected dark/breakpoint base and state cascade in either token order", () => {
    configure();
    const tokens =
      "text-policy md:text-large dark:md:text-policy leading-normal dark:md:hover:text-large hover:text-policy".split(
        " ",
      );
    for (const input of [tokens.join(" "), tokens.reverse().join(" ")]) {
      expect(nativeMap(input, { dark: true, breakpoint: "md" })).toEqual({
        base: { fontSize: 24, lineHeight: 36 },
        hover: { fontSize: 32, lineHeight: 48 },
      });
      expect(nativeMap(input, { breakpoint: "md" })).toEqual({
        base: { fontSize: 32, lineHeight: 48 },
        hover: { fontSize: 24, lineHeight: 36 },
      });
    }
  });

  it("retains explicit state pairs and does not copy unrelated base properties", () => {
    configure();
    const input =
      "p-4 text-policy leading-normal hover:text-large hover:leading-policy focus:opacity-50";
    expect(nativeMap(input).hover).toEqual({ fontSize: 32, lineHeight: 32 });
    expect(nativeMap(input).focus).toEqual({ opacity: 0.5 });
    expect(flutterMap(input).hover).toEqual({
      textStyle: { fontSize: 32, height: 1 },
    });
    expect(flutterMap(input).focus).toEqual({ opacity: 0.5 });
  });

  it("preserves missing font/leading fallbacks and does not mutate cached base or other targets", () => {
    configure();
    expect(nativeMap("hover:leading-normal")).toEqual({
      base: {},
      hover: { lineHeight: 24 },
    });
    expect(nativeMap("text-policy hover:text-large")).toEqual({
      base: { fontSize: 24 },
      hover: { fontSize: 32 },
    });
    const input = "text-policy leading-normal hover:text-large";
    const first = nativeMap(input);
    expect(nativeMap(input)).toBe(first);
    expect(first.base).toEqual({ fontSize: 24, lineHeight: 36 });
    expect(dotMap(input).hover).toEqual({ fontSize: "2rem" });
    expect(dotMap(input, { target: "flutter" })).toEqual(flutterMap(input));
    expect(dotMap(input, { target: "native" })).toEqual(first);
    configure(20);
    expect(nativeMap(input)).toEqual({
      base: { fontSize: 30, lineHeight: 45 },
      hover: { fontSize: 40, lineHeight: 60 },
    });
  });
});
