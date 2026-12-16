import { expect, it } from "vitest";
import { createDotConfig, dot, dotMap, parse } from "../index";
import { dotText } from "../native";
import { dot as flutter } from "../flutter";
import { compileDotWebStyles } from "../web-styles";

it.each(["truncate line-clamp-2", "line-clamp-2 truncate"])(
  "keeps the explicit multiline limit in %s",
  (input) => {
    expect(dot(input)).toEqual(dot("line-clamp-2"));
    expect(dotMap(input).base).toEqual(dot("line-clamp-2"));
    expect(compileDotWebStyles(input).css).not.toContain("nowrap");
    expect(dotText(input).numberOfLines).toBe(2);
    expect(flutter(input).textStyle?.maxLines).toBe(2);
    expect(parse(input).map((token) => token.raw)).toEqual(input.split(" "));
  },
);

it("respects resets, variant boundaries and explicit white space", () => {
  for (const suffix of [
    "line-clamp-2 line-clamp-none",
    "line-clamp-1",
    "md:line-clamp-2",
    "line-clamp-[abc]",
    "line-clamp-2 whitespace-nowrap",
  ]) {
    expect(dot("truncate " + suffix).whiteSpace).toBe("nowrap");
  }
  expect(dot("!truncate line-clamp-2").whiteSpace).toBe("nowrap !important");
  expect(dot("truncate line-clamp-[3]").whiteSpace).toBeUndefined();
});

it("composes single-line ellipsis and lets text-clip remove it", () => {
  const input = "overflow-hidden whitespace-nowrap text-ellipsis";
  expect(dot(input)).toEqual(dot("truncate"));
  expect(compileDotWebStyles(input).css).toMatch(/text-overflow:\s*ellipsis/);
  expect(dotText(input)).toEqual(dotText("truncate"));
  expect(flutter(input).textStyle).toEqual({
    maxLines: 1,
    overflow: "ellipsis",
  });
  for (const token of ["text-ellipsis", "truncate text-clip"]) {
    expect(dotText(token).numberOfLines).toBeUndefined();
    expect(flutter(token).textStyle?.maxLines).toBeUndefined();
  }
  expect(dot("truncate text-clip").textOverflow).toBe("clip");
  expect(dot("text-clip text-ellipsis")).toEqual({ textOverflow: "ellipsis" });
});

it("preserves named text colors and font sizes", () => {
  try {
    createDotConfig({
      theme: {
        colors: { clip: { "500": "#112233" } },
        fontSize: { ellipsis: "18px" },
      },
    });
    expect(dot("text-clip")).toEqual({ color: "#112233" });
    expect(dot("text-ellipsis")).toEqual({ fontSize: "18px" });
  } finally {
    createDotConfig();
  }
});
