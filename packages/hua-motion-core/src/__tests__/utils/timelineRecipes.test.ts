import { describe, expect, it, vi } from "vitest";

import {
  createParallelTimeline,
  createSequenceTimeline,
  createStaggerTimeline,
} from "../../utils/timelineRecipes";
import type { TimelineRecipeItem } from "../../utils/timelineRecipes";

describe("timeline recipe helpers", () => {
  it("creates sequential timeline steps with cumulative offsets", () => {
    expect(
      createSequenceTimeline(["title", "body", "cta"], {
        duration: 0.3,
        gap: 0.1,
      }),
    ).toEqual([
      { id: "title", duration: 0.3, delay: 0 },
      { id: "body", duration: 0.3, delay: 0.4 },
      { id: "cta", duration: 0.3, delay: 0.8 },
    ]);
  });

  it("creates staggered timeline steps with overlapping start offsets", () => {
    expect(
      createStaggerTimeline(["one", "two", "three"], {
        duration: 0.3,
        staggerDelay: 0.08,
        ease: "ease-out",
      }),
    ).toEqual([
      { id: "one", duration: 0.3, delay: 0, ease: "ease-out" },
      { id: "two", duration: 0.3, delay: 0.08, ease: "ease-out" },
      { id: "three", duration: 0.3, delay: 0.16, ease: "ease-out" },
    ]);
  });

  it("creates parallel timeline steps with a shared offset", () => {
    expect(
      createParallelTimeline(["image", "caption"], {
        duration: 0.45,
        delay: 0.2,
      }),
    ).toEqual([
      { id: "image", duration: 0.45, delay: 0.2 },
      { id: "caption", duration: 0.45, delay: 0.2 },
    ]);
  });

  it("preserves per-item duration, delay, easing, and callbacks", () => {
    const onStart = vi.fn();
    const onUpdate = vi.fn();
    const onComplete = vi.fn();
    const onError = vi.fn();
    const items: TimelineRecipeItem[] = [
      {
        id: "custom",
        duration: 1.2,
        delay: 0.5,
        ease: "elastic",
        onStart,
        onUpdate,
        onComplete,
        onError,
      },
    ];

    expect(createParallelTimeline(items)).toEqual([
      {
        id: "custom",
        duration: 1.2,
        delay: 0.5,
        ease: "elastic",
        onStart,
        onUpdate,
        onComplete,
        onError,
      },
    ]);
  });

  it("returns an empty timeline for empty input", () => {
    expect(createSequenceTimeline([])).toEqual([]);
    expect(createStaggerTimeline([])).toEqual([]);
    expect(createParallelTimeline([])).toEqual([]);
  });

  it("throws for blank ids", () => {
    expect(() => createSequenceTimeline([" "])).toThrow(
      "timeline item at index 0 must have an id.",
    );
  });

  it("throws for negative timing values", () => {
    expect(() => createSequenceTimeline(["a"], { duration: -1 })).toThrow(
      "duration must be a finite non-negative number.",
    );
    expect(() => createSequenceTimeline(["a"], { gap: -1 })).toThrow(
      "gap must be a finite non-negative number.",
    );
    expect(() =>
      createStaggerTimeline(["a"], { staggerDelay: Number.NaN }),
    ).toThrow("staggerDelay must be a finite non-negative number.");
    expect(() => createParallelTimeline(["a"], { delay: -0.1 })).toThrow(
      "delay must be a finite non-negative number.",
    );
  });
});
