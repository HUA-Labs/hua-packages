import { describe, expect, it } from "vitest";
import { findDotRegions } from "../dot-regions.js";

describe("dot region offsets", () => {
  it.each(["", "d", "dot", "p-4"])(
    "locates content %j after each supported opening delimiter",
    (content) => {
      for (const [prefix, suffix] of [
        ['dot("', '")'],
        ["dot('", "')"],
        ["dot(`", "`)"],
        ['dot="', '"'],
        ["dot='", "'"],
        ['dot={"', '"}'],
        ["dot={'", "'}"],
        ["dot={`", "`}"],
      ]) {
        const before = "const view = ";
        const text = before + prefix + content + suffix;
        const start = before.length + prefix.length;
        expect(findDotRegions(text)).toEqual([
          {
            kind: prefix.includes("=") ? "prop" : "call",
            content,
            contentStart: start,
            contentEnd: start + content.length,
          },
        ]);
      }
    },
  );
});
