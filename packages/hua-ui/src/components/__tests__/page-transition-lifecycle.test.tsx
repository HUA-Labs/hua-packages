import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePageTransition } from "../advanced/usePageTransition";

describe("page transition run ownership", () => {
  let now: number;
  let next: number;
  let frames: Map<number, FrameRequestCallback>;
  beforeEach(() => {
    vi.useFakeTimers();
    now = 0;
    next = 0;
    frames = new Map();
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      const id = next++;
      frames.set(id, callback);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  function step(ms: number) {
    act(() => {
      now += ms;
      vi.advanceTimersByTime(ms);
      const batch = [...frames.values()];
      frames.clear();
      for (const callback of batch) callback(now);
    });
  }
  it("preserves configured completion and settles forward/reverse once", async () => {
    const complete = vi.fn(),
      reverse = vi.fn(),
      start = vi.fn();
    const { result } = renderHook(() =>
      usePageTransition({
        duration: 100,
        onStart: start,
        onComplete: complete,
        onReverse: reverse,
      }),
    );
    let forward!: Promise<void>;
    act(() => {
      forward = result.current[1].start();
    });
    step(0);
    step(100);
    await forward;
    expect(result.current[0]).toMatchObject({
      progress: 1,
      isVisible: true,
      isTransitioning: false,
    });
    let backward!: Promise<void>;
    act(() => {
      backward = result.current[1].reverse();
    });
    step(0);
    step(100);
    await backward;
    expect(result.current[0]).toMatchObject({
      progress: 0,
      currentStep: 0,
      isVisible: false,
      isTransitioning: false,
    });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(start).toHaveBeenCalledTimes(2);
    expect(reverse).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
  });
  it("does not use easing overshoot as the completion clock", async () => {
    const complete = vi.fn();
    const { result } = renderHook(() =>
      usePageTransition({
        duration: 100,
        easing: "elastic",
        onComplete: complete,
      }),
    );
    let promise!: Promise<void>;
    act(() => {
      promise = result.current[1].start();
    });
    step(0);
    step(20);
    expect(result.current[0].isTransitioning).toBe(true);
    expect(complete).not.toHaveBeenCalled();
    step(80);
    await promise;
    expect(complete).toHaveBeenCalledTimes(1);
  });
  it("pauses elapsed time and makes repeated resume a no-op", async () => {
    const { result } = renderHook(() =>
      usePageTransition({ duration: 100, easing: "linear" }),
    );
    let promise!: Promise<void>;
    act(() => {
      promise = result.current[1].start();
    });
    step(0);
    step(40);
    act(() => {
      result.current[1].pause();
      result.current[1].pause();
    });
    step(1000);
    expect(result.current[0].progress).toBe(0.4);
    act(() => {
      result.current[1].resume();
      result.current[1].resume();
    });
    expect(frames.size).toBe(1);
    step(0);
    expect(result.current[0].progress).toBe(0.4);
    step(60);
    await promise;
  });
  it("preserves remaining delay while paused and cancels it on reset", async () => {
    const { result } = renderHook(() =>
      usePageTransition({ duration: 100, delay: 150 }),
    );
    let promise!: Promise<void>;
    act(() => {
      promise = result.current[1].start();
    });
    const outcome = promise.catch((e: Error) => e.name);
    step(50);
    act(() => result.current[1].pause());
    step(500);
    act(() => result.current[1].resume());
    step(99);
    expect(result.current[0].progress).toBe(0);
    expect(frames.size).toBe(0);
    act(() => result.current[1].reset());
    expect(await outcome).toBe("AbortError");
    step(1000);
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.size).toBe(0);
    expect(result.current[0].isTransitioning).toBe(false);
  });
  it("rejects replaced/unmounted runs and ignores cancelled frame callbacks", async () => {
    const complete = vi.fn();
    const { result, unmount } = renderHook(() =>
      usePageTransition({ duration: 100, onComplete: complete }),
    );
    let first!: Promise<void>;
    act(() => {
      first = result.current[1].start();
    });
    const firstOutcome = first.catch((e: Error) => e.name);
    const stale = [...frames.values()][0];
    let second!: Promise<void>;
    act(() => {
      second = result.current[1].start({ delay: 100 });
    });
    const secondOutcome = second.catch((e: Error) => e.name);
    expect(await firstOutcome).toBe("AbortError");
    act(() => stale(1000));
    expect(complete).not.toHaveBeenCalled();
    unmount();
    expect(await secondOutcome).toBe("AbortError");
    step(1000);
    expect(vi.getTimerCount()).toBe(0);
    expect(frames.size).toBe(0);
    await expect(result.current[1].start()).rejects.toMatchObject({
      name: "AbortError",
    });
  });
  it("settles callback throws and allows a callback to start a new run", async () => {
    const failure = new Error("consumer callback");
    const { result } = renderHook(() => usePageTransition({ duration: 0 }));
    let failing!: Promise<void>;
    act(() => {
      failing = result.current[1].start({
        onComplete: () => {
          throw failure;
        },
      });
    });
    const rejected = expect(failing).rejects.toBe(failure);
    step(0);
    await rejected;
    let first!: Promise<void>, nested!: Promise<void>;
    const done = vi.fn();
    act(() => {
      first = result.current[1].start({
        onComplete: () => {
          nested = result.current[1].start({ onComplete: done });
        },
      });
    });
    step(0);
    await first;
    step(0);
    await nested;
    expect(done).toHaveBeenCalledTimes(1);
  });
  it("does not duplicate scheduling when onStart pauses and resumes", async () => {
    const complete = vi.fn();
    const { result } = renderHook(() =>
      usePageTransition({ duration: 100, delay: 50, onComplete: complete }),
    );
    let pending!: Promise<void>;
    act(() => {
      pending = result.current[1].start({
        onStart: () => {
          result.current[1].pause();
          result.current[1].resume();
        },
      });
    });
    expect(vi.getTimerCount()).toBe(1);
    step(50);
    step(100);
    await pending;
    expect(complete).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
  });
  it("rejects invalid timing without replacing an active run", async () => {
    const { result } = renderHook(() => usePageTransition({ duration: 100 }));
    let pending!: Promise<void>;
    act(() => {
      pending = result.current[1].start();
    });
    await expect(
      result.current[1].start({ duration: Infinity }),
    ).rejects.toBeInstanceOf(RangeError);
    step(0);
    step(100);
    await pending;
  });
});
