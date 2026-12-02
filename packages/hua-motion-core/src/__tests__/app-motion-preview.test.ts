import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { appMotionCatalog, validateAppMotionRecipe } from "../preview/contract";
import { useAppMotionRecipe } from "../preview/web";
import { useAppMotionList } from "../preview/list";

describe("app motion recipe preview", () => {
  const { fade, press, stagger } = appMotionCatalog.examples;
  it("uses the profile's defaults and accepts explicit zero timing", () => {
    expect(
      validateAppMotionRecipe(
        { schema: press.schema, motion: { ...press.motion, profile: "hua" } },
        "native",
      ),
    ).toMatchObject({
      ok: true,
      plan: { durationMs: 180, pressedScale: 0.97 },
    });
    expect(
      validateAppMotionRecipe(
        { ...stagger, durationMs: 0, staggerDelayMs: 0 },
        "web",
      ),
    ).toMatchObject({ ok: true, plan: { durationMs: 0, staggerDelayMs: 0 } });
  });
  it("points to the rejected target, trigger, fields and units", () => {
    const result = validateAppMotionRecipe(
      {
        ...fade,
        motion: { ...fade.motion, target: "native", trigger: "tap" },
        durationMs: -1,
        seconds: 1,
      },
      "web",
    );
    expect(result).toMatchObject({
      ok: false,
      issues: [
        { path: "recipe.motion.trigger", allowed: ["mount"] },
        { path: "recipe.seconds" },
        { path: "recipe.motion.target", allowed: ["web"] },
        { path: "recipe.durationMs" },
      ],
    });
    expect(
      validateAppMotionRecipe({ ...press, pressedScale: 0 }, "native"),
    ).toMatchObject({ ok: false, issues: [{ path: "recipe.pressedScale" }] });
    expect(validateAppMotionRecipe(fade, "unknown")).toMatchObject({
      ok: false,
      issues: [{ path: "target", allowed: ["web", "native"] }],
    });
  });
  it("samples entrance timing on host attachment rather than on recipe edits", () => {
    const media = new EventTarget();
    vi.stubGlobal("matchMedia", () => media);
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    const makeRow = () =>
      Object.assign(document.createElement("li"), { animate });
    const { result, rerender, unmount } = renderHook(
      ({ durationMs }) =>
        useAppMotionRecipe<HTMLLIElement>({ ...stagger, durationMs }),
      { initialProps: { durationMs: 80 } },
    );
    try {
      act(() => result.current.ref(makeRow()));
      expect(animate).toHaveBeenCalledTimes(1);
      rerender({ durationMs: 2000 });
      expect(animate).toHaveBeenCalledTimes(1);
      act(() => result.current.ref(makeRow()));
      expect(animate).toHaveBeenCalledTimes(2);
      expect(animate).toHaveBeenLastCalledWith(
        expect.any(Array),
        expect.objectContaining({ duration: 2000 }),
      );
    } finally {
      unmount();
      vi.unstubAllGlobals();
    }
  });
  it("assigns delays only within each new batch and resets removed keys", () => {
    const { result, rerender } = renderHook(
      ({ keys }) => useAppMotionList(keys),
      { initialProps: { keys: ["a", "b"] } },
    );
    expect([...result.current.values()]).toEqual([0, 1]);
    rerender({ keys: ["b", "c", "a", "d"] });
    expect([...result.current]).toEqual([
      ["b", 1],
      ["c", 0],
      ["a", 0],
      ["d", 1],
    ]);
    rerender({ keys: ["b"] });
    rerender({ keys: ["d", "b"] });
    expect([...result.current]).toEqual([
      ["d", 0],
      ["b", 1],
    ]);
  });
});
