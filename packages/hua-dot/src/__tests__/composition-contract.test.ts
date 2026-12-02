import { afterEach, expect, it } from "vitest";
import { dot, dotMap, createDotConfig } from "../index";
import { dot as nativeDot } from "../native";
import {
  dotCSS,
  dotReset,
  syncClassConfig,
  dotRunInScopeAsync,
} from "../class";

afterEach(() => {
  createDotConfig();
  syncClassConfig();
  dotReset();
});

it("composes ring parts in both orders and across a state without private output", () => {
  for (const s of ["ring-2 ring-blue-500", "ring-blue-500 ring-2"]) {
    expect(dot(s)).toEqual({ boxShadow: "0 0 0 2px #0079b1" });
    expect(JSON.stringify(nativeDot(s))).not.toMatch(/__dot|--dot-c-/);
  }
  const map = dotMap("ring-2 shadow-sm focus:ring-blue-500");
  expect(map.focus?.boxShadow).toContain("0 0 0 2px #0079b1,");
  expect(dot("ring-2 shadow-none").boxShadow).not.toContain(", none");
  expect(dotMap("grid hover:space-y-4").hover?.display).toBe("grid");
});

it("preserves token classes while sharing class-only composite parts", () => {
  const r = dotCSS("ring-2 ring-blue-500 shadow-sm", { naming: "atomic" });
  expect(r.className).toBe("dot-ring-2 dot-ring-blue-500 dot-shadow-sm");
  expect(r.css).toContain("--dot-c-ring-width: 2px");
  expect(r.css).toContain("--dot-c-ring-color: #0079b1");
  expect(r.css).toContain(":where(.dot-ring-2)");
  expect(r.css).not.toContain("__dot_");
});

it("collects independently complete composition defaults in concurrent SSR", async () => {
  const runs = await Promise.all(
    [0, 1].map(async (i) =>
      dotRunInScopeAsync(async () => {
        await Promise.resolve();
        return dotCSS(`ring-2 ring-blue-500 p-${i ? 8 : 4}`, {
          naming: "atomic",
        });
      }),
    ),
  );
  for (const run of runs) {
    expect(run.css).toContain("--dot-c-ring-width: 2px");
    expect(run.css).toContain("--dot-c-ring-color: initial");
  }
  expect(runs[0].css).not.toContain("padding: 32px");
});

it("cached atomic base calls cannot reinsert CSS after a responsive override", async () => {
  const scoped = await dotRunInScopeAsync(async () => {
    dotCSS("ring-2 ring-blue-500", { naming: "atomic" });
    dotCSS("ring-2 ring-blue-500 md:ring-8", { naming: "atomic" });
    dotCSS("ring-2 ring-blue-500", { naming: "atomic" });
  });
  expect(scoped.css.match(/--dot-c-ring-width: 2px/g)).toHaveLength(1);
});

it("keeps pseudo-elements outside :where for the low-priority space fallback", () => {
  const result = dotCSS("before:space-y-4", { naming: "atomic" });
  expect(result.css).toContain(":where(.dot-before-space-y-4)::before");
  expect(result.css).not.toContain("::before)");
});
