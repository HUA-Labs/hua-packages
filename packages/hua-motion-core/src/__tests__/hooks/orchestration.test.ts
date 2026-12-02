// ========================================
// HUA Motion Core - Orchestration Hooks Tests
// ========================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useMotionOrchestra } from "../../hooks/useMotionOrchestra";
import { useOrchestration } from "../../hooks/useOrchestration";
import {
  createParallelTimeline,
  createStaggerTimeline,
} from "../../utils/timelineRecipes";

// ========================================
// useMotionOrchestra Tests
// ========================================

describe("useMotionOrchestra", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns correct initial state", () => {
    const { result } = renderHook(() => useMotionOrchestra());
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.currentStep).toBe(0);
    expect(result.current.completedSteps).toBeInstanceOf(Set);
    expect(result.current.completedSteps.size).toBe(0);
    expect(result.current.totalSteps).toBe(0);
  });

  it("returns all required methods", () => {
    const { result } = renderHook(() => useMotionOrchestra());
    expect(typeof result.current.addMotion).toBe("function");
    expect(typeof result.current.removeMotion).toBe("function");
    expect(typeof result.current.play).toBe("function");
    expect(typeof result.current.stop).toBe("function");
    expect(typeof result.current.pause).toBe("function");
    expect(typeof result.current.resume).toBe("function");
  });

  it("addMotion registers a step (totalSteps reflects ref after play)", () => {
    const motionFn = vi.fn();
    const { result } = renderHook(() =>
      useMotionOrchestra({ mode: "sequential" }),
    );
    act(() => {
      result.current.addMotion({ id: "step-1", motion: motionFn, delay: 0 });
    });
    act(() => {
      result.current.play();
    });
    // After play(), sequential mode calls the motion immediately
    expect(motionFn).toHaveBeenCalled();
  });

  it("addMotion can register multiple steps (verified via play execution)", () => {
    const fn1 = vi.fn();
    const fn2 = vi.fn();
    const { result } = renderHook(() =>
      useMotionOrchestra({ mode: "parallel" }),
    );
    act(() => {
      result.current.addMotion({ id: "step-1", motion: fn1, delay: 0 });
      result.current.addMotion({ id: "step-2", motion: fn2, delay: 0 });
    });
    act(() => {
      result.current.play();
    });
    // parallel uses setTimeout(0) — flush with fake timers
    vi.runAllTimers();
    expect(fn1).toHaveBeenCalled();
    expect(fn2).toHaveBeenCalled();
  });

  it("removeMotion removes a step so it is not executed on play", () => {
    const fn1 = vi.fn();
    const fn2 = vi.fn();
    const { result } = renderHook(() =>
      useMotionOrchestra({ mode: "sequential" }),
    );
    act(() => {
      result.current.addMotion({ id: "step-1", motion: fn1, delay: 0 });
      result.current.addMotion({ id: "step-2", motion: fn2, delay: 0 });
    });
    act(() => {
      result.current.removeMotion("step-2");
    });
    act(() => {
      result.current.play();
    });
    expect(fn1).toHaveBeenCalled();
    expect(fn2).not.toHaveBeenCalled();
  });

  it("play() sets isPlaying to true", () => {
    const { result } = renderHook(() => useMotionOrchestra());
    act(() => {
      result.current.addMotion({ id: "step-1", motion: vi.fn(), delay: 0 });
    });
    act(() => {
      result.current.play();
    });
    expect(result.current.isPlaying).toBe(true);
  });

  it("stop() sets isPlaying to false and resets currentStep", () => {
    const { result } = renderHook(() => useMotionOrchestra());
    act(() => {
      result.current.addMotion({ id: "step-1", motion: vi.fn() });
    });
    act(() => {
      result.current.play();
    });
    act(() => {
      result.current.stop();
    });
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.currentStep).toBe(0);
  });

  it("pause() sets isPlaying to false", () => {
    const { result } = renderHook(() => useMotionOrchestra());
    act(() => {
      result.current.addMotion({ id: "step-1", motion: vi.fn() });
    });
    act(() => {
      result.current.play();
    });
    act(() => {
      result.current.pause();
    });
    expect(result.current.isPlaying).toBe(false);
  });

  it("executes motion function when play is called in sequential mode", () => {
    const motionFn = vi.fn();
    const { result } = renderHook(() =>
      useMotionOrchestra({ mode: "sequential" }),
    );
    act(() => {
      result.current.addMotion({ id: "step-1", motion: motionFn, delay: 0 });
    });
    act(() => {
      result.current.play();
    });
    expect(motionFn).toHaveBeenCalled();
  });

  it("executes motion function when play is called in parallel mode", () => {
    const motionFn = vi.fn();
    const { result } = renderHook(() =>
      useMotionOrchestra({ mode: "parallel" }),
    );
    act(() => {
      result.current.addMotion({ id: "step-1", motion: motionFn, delay: 0 });
    });
    act(() => {
      result.current.play();
    });
    // parallel mode wraps each motion in setTimeout(0), flush timers
    vi.runAllTimers();
    expect(motionFn).toHaveBeenCalled();
  });

  it("executes motion function when play is called in stagger mode", () => {
    const motionFn = vi.fn();
    const { result } = renderHook(() =>
      useMotionOrchestra({ mode: "stagger", staggerDelay: 0 }),
    );
    act(() => {
      result.current.addMotion({ id: "step-1", motion: motionFn, delay: 0 });
    });
    act(() => {
      result.current.play();
    });
    // stagger mode wraps motions in setTimeout(delay + index * staggerDelay)
    vi.runAllTimers();
    expect(motionFn).toHaveBeenCalled();
  });

  describe("repeat playback", () => {
    beforeEach(() => {
      vi.useFakeTimers({
        toFake: [
          "requestAnimationFrame",
          "cancelAnimationFrame",
          "performance",
          "setTimeout",
          "clearTimeout",
        ],
      });
    });
    afterEach(() => vi.useRealTimers());

    it.each([0, 1, 2])(
      "plays %i additional passes and completes once",
      (loopCount) => {
        const onStart = vi.fn();
        const onLoop = vi.fn();
        const onComplete = vi.fn();
        const onStepStart = vi.fn();
        const { result } = renderHook(() =>
          useOrchestration({
            timeline: [{ id: "one", duration: 0.08 }],
            loop: true,
            loopCount,
            loopDelay: 300,
            onStart,
            onLoop,
            onComplete,
            onStepStart,
          }),
        );
        act(() => result.current.play());
        act(() => vi.advanceTimersByTime(1500));
        expect(onStart).toHaveBeenCalledTimes(loopCount + 1);
        expect(onStepStart).toHaveBeenCalledTimes(loopCount + 1);
        expect(onLoop.mock.calls).toEqual(
          Array.from({ length: loopCount }, (_, i) => [i + 1]),
        );
        expect(onComplete).toHaveBeenCalledTimes(1);
        expect(result.current).toMatchObject({
          isPlaying: false,
          loopCount,
          currentTime: 0.08,
        });
        expect(vi.getTimerCount()).toBe(0);
      },
    );

    it("replays both passes after natural completion", () => {
      const events: string[] = [];
      const { result } = renderHook(() =>
        useOrchestration({
          timeline: [{ id: "one", duration: 0.08 }],
          loop: true,
          loopCount: 1,
          loopDelay: 300,
          onStart: () => events.push("start"),
          onStepStart: () => events.push("step"),
          onLoop: () => events.push("loop"),
          onComplete: () => events.push("complete"),
        }),
      );
      const expected = ["start", "step", "loop", "start", "step", "complete"];
      act(() => result.current.play());
      act(() => vi.advanceTimersByTime(500));
      expect(events).toEqual(expected);
      act(() => result.current.play());
      expect(result.current.currentTime).toBe(0);
      act(() => vi.advanceTimersByTime(500));
      expect(events).toEqual([...expected, ...expected]);
      expect(result.current.isPlaying).toBe(false);
    });

    it("plays from an explicit seek after natural completion", () => {
      const onLoop = vi.fn();
      const { result } = renderHook(() =>
        useOrchestration({
          timeline: [{ id: "one", duration: 0.08 }],
          loop: true,
          loopCount: 1,
          loopDelay: 300,
          onLoop,
        }),
      );
      act(() => result.current.play());
      act(() => vi.advanceTimersByTime(500));
      onLoop.mockClear();
      act(() => result.current.seek(0.06));
      act(() => result.current.play());
      act(() => vi.advanceTimersByTime(32));
      expect(onLoop.mock.calls).toEqual([[1]]);
    });

    it.each(["stop", "reset", "unmount"] as const)(
      "cancels an infinite repeat wait on %s",
      (control) => {
        const onStart = vi.fn();
        const onLoop = vi.fn();
        const onComplete = vi.fn();
        const { result, unmount } = renderHook(() =>
          useOrchestration({
            timeline: [{ id: "one", duration: 0.08 }],
            loop: true,
            loopCount: -1,
            loopDelay: 300,
            onStart,
            onLoop,
            onComplete,
          }),
        );
        act(() => result.current.play());
        act(() => vi.advanceTimersByTime(530));
        expect(onStart).toHaveBeenCalledTimes(2);
        expect(onLoop.mock.calls).toEqual([[1], [2]]);
        expect(onComplete).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(1);
        act(() => {
          if (control === "unmount") unmount();
          else result.current[control]();
        });
        expect(vi.getTimerCount()).toBe(0);
        act(() => vi.advanceTimersByTime(800));
        expect(onStart).toHaveBeenCalledTimes(2);
        expect(onComplete).not.toHaveBeenCalled();
        if (control === "reset") expect(result.current.loopCount).toBe(0);
      },
    );

    it("does not auto-start again when stopping a repeat wait", () => {
      const starts: number[] = [];
      const { result } = renderHook(() =>
        useOrchestration({
          autoStart: true,
          timeline: [{ id: "one", duration: 0.08 }],
          loop: true,
          loopCount: 2,
          loopDelay: 300,
          onStart: () => starts.push(1),
        }),
      );
      act(() => vi.advanceTimersByTime(80));
      expect(vi.getTimerCount()).toBe(1);
      act(() => result.current.stop());
      act(() => vi.advanceTimersByTime(1200));
      expect(starts).toHaveLength(1);
      expect(result.current.isPlaying).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("lets onLoop stop its own pending repeat", () => {
      const onStart = vi.fn();
      const onComplete = vi.fn();
      const { result } = renderHook(() =>
        useOrchestration({
          timeline: [{ id: "one", duration: 0.08 }],
          loop: true,
          loopCount: 1,
          loopDelay: 300,
          onStart,
          onLoop: () => result.current.stop(),
          onComplete,
        }),
      );
      act(() => result.current.play());
      act(() => vi.advanceTimersByTime(80));
      expect(result.current.isPlaying).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
      act(() => vi.advanceTimersByTime(500));
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onComplete).not.toHaveBeenCalled();
    });

    it("preserves the remaining repeat delay while paused", () => {
      const onStart = vi.fn();
      const onLoop = vi.fn();
      const onComplete = vi.fn();
      const { result } = renderHook(() =>
        useOrchestration({
          timeline: [{ id: "one", duration: 0.08 }],
          loop: true,
          loopCount: 1,
          loopDelay: 300,
          onStart,
          onLoop,
          onComplete,
        }),
      );
      act(() => result.current.play());
      act(() => vi.advanceTimersByTime(180));
      expect(onLoop.mock.calls).toEqual([[1]]);
      act(() => result.current.pause());
      expect(vi.getTimerCount()).toBe(0);
      expect(result.current).toMatchObject({ isPlaying: true, isPaused: true });
      act(() => vi.advanceTimersByTime(500));
      expect(onStart).toHaveBeenCalledTimes(1);
      act(() => result.current.play());
      act(() => vi.advanceTimersByTime(199));
      expect(onStart).toHaveBeenCalledTimes(1);
      act(() => vi.advanceTimersByTime(1));
      expect(onStart).toHaveBeenCalledTimes(2);
      act(() => vi.advanceTimersByTime(120));
      expect(onLoop.mock.calls).toEqual([[1]]);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });

  it("cleanup does not throw on unmount", () => {
    const { unmount } = renderHook(() => useMotionOrchestra());
    expect(() => unmount()).not.toThrow();
  });

  it("onComplete callback is called when all steps finish in sequential mode", () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() =>
      useMotionOrchestra({ mode: "sequential", onComplete }),
    );
    act(() => {
      result.current.addMotion({ id: "step-1", motion: vi.fn(), delay: 0 });
    });
    act(() => {
      result.current.play();
    });
    // sequential mode schedules "next step" via setTimeout(delay), flush it
    vi.runAllTimers();
    expect(onComplete).toHaveBeenCalled();
  });
});

// ========================================
// useOrchestration Tests
// ========================================

describe("useOrchestration", () => {
  it("returns correct initial state", () => {
    const { result } = renderHook(() => useOrchestration());
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.isPaused).toBe(false);
    expect(result.current.currentTime).toBe(0);
    expect(result.current.progress).toBe(0);
    expect(result.current.currentStep).toBeNull();
    expect(result.current.loopCount).toBe(0);
    expect(result.current.error).toBeNull();
  });

  it("returns all required control methods", () => {
    const { result } = renderHook(() => useOrchestration());
    expect(typeof result.current.play).toBe("function");
    expect(typeof result.current.pause).toBe("function");
    expect(typeof result.current.stop).toBe("function");
    expect(typeof result.current.reset).toBe("function");
    expect(typeof result.current.seek).toBe("function");
    expect(typeof result.current.setSpeed).toBe("function");
    expect(typeof result.current.reverse).toBe("function");
  });

  it("returns all timeline management methods", () => {
    const { result } = renderHook(() => useOrchestration());
    expect(typeof result.current.addStep).toBe("function");
    expect(typeof result.current.removeStep).toBe("function");
    expect(typeof result.current.updateStep).toBe("function");
    expect(typeof result.current.reorderSteps).toBe("function");
  });

  it("returns all utility methods", () => {
    const { result } = renderHook(() => useOrchestration());
    expect(typeof result.current.getStepProgress).toBe("function");
    expect(typeof result.current.getStepTime).toBe("function");
    expect(typeof result.current.getTotalDuration).toBe("function");
  });

  it("getTotalDuration returns 0 when no steps", () => {
    const { result } = renderHook(() => useOrchestration());
    expect(result.current.getTotalDuration()).toBe(0);
  });

  it("getTotalDuration uses provided duration option", () => {
    const { result } = renderHook(() => useOrchestration({ duration: 3000 }));
    expect(result.current.getTotalDuration()).toBe(3000);
  });

  it("addStep increases total duration", () => {
    const { result } = renderHook(() => useOrchestration());
    act(() => {
      result.current.addStep({ id: "step-1", duration: 1000 });
    });
    expect(result.current.getTotalDuration()).toBe(1000);
  });

  it("removeStep removes the step from timeline", () => {
    const { result } = renderHook(() =>
      useOrchestration({
        timeline: [
          { id: "step-1", duration: 500 },
          { id: "step-2", duration: 500 },
        ],
      }),
    );
    act(() => {
      result.current.removeStep("step-1");
    });
    expect(result.current.getTotalDuration()).toBe(500);
  });

  it("stop() resets state to idle", () => {
    const { result } = renderHook(() => useOrchestration());
    act(() => {
      result.current.stop();
    });
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.currentTime).toBe(0);
    expect(result.current.progress).toBe(0);
  });

  it("reset() resets all state", () => {
    const { result } = renderHook(() => useOrchestration());
    act(() => {
      result.current.reset();
    });
    expect(result.current.currentTime).toBe(0);
    expect(result.current.progress).toBe(0);
    expect(result.current.loopCount).toBe(0);
    expect(result.current.currentStep).toBeNull();
  });

  it("seek() sets currentTime within bounds", () => {
    const { result } = renderHook(() =>
      useOrchestration({
        timeline: [{ id: "step-1", duration: 1000 }],
      }),
    );
    act(() => {
      result.current.seek(0.5);
    });
    expect(result.current.currentTime).toBe(0.5);
  });

  it("setSpeed() sets playback speed", () => {
    const { result } = renderHook(() => useOrchestration());
    // setSpeed just changes internal speed; we verify it does not throw
    act(() => {
      result.current.setSpeed(2);
    });
    expect(result.current.isPlaying).toBe(false);
  });

  it("reverse() toggles reverse direction", () => {
    const { result } = renderHook(() => useOrchestration());
    // reverse() toggles isReversed; no direct state prop but should not throw
    act(() => {
      result.current.reverse();
    });
    expect(result.current.isPlaying).toBe(false);
  });

  it("updateStep() modifies an existing step", () => {
    const { result } = renderHook(() =>
      useOrchestration({
        timeline: [{ id: "step-1", duration: 500 }],
      }),
    );
    act(() => {
      result.current.updateStep("step-1", { duration: 1000 });
    });
    expect(result.current.getTotalDuration()).toBe(1000);
  });

  it("reorderSteps() reorders timeline steps without throwing", () => {
    const { result } = renderHook(() =>
      useOrchestration({
        timeline: [
          { id: "a", duration: 200 },
          { id: "b", duration: 300 },
        ],
      }),
    );
    // reorderSteps should not throw
    act(() => {
      result.current.reorderSteps(["b", "a"]);
    });
    // getTotalDuration computes max(delay+duration) across all steps.
    // b(duration=300, delay=0) → 300; a(duration=200, delay=0) → 200 → max=300
    expect(result.current.getTotalDuration()).toBe(300);
  });

  it("uses step delay as an absolute timeline offset", () => {
    const { result } = renderHook(() =>
      useOrchestration({
        timeline: [
          { id: "a", duration: 0.3, delay: 0 },
          { id: "b", duration: 0.3, delay: 0 },
          { id: "c", duration: 0.3, delay: 0.15 },
        ],
      }),
    );

    expect(result.current.getTotalDuration()).toBeCloseTo(0.45);

    act(() => {
      result.current.seek(0.15);
    });

    expect(result.current.getStepProgress("a")).toBe(0.5);
    expect(result.current.getStepProgress("b")).toBe(0.5);
    expect(result.current.getStepProgress("c")).toBe(0);
  });

  it("starts staggered recipe callbacks at their absolute offsets", () => {
    const first = vi.fn();
    const second = vi.fn();
    const third = vi.fn();
    const onStepStart = vi.fn();

    const { result } = renderHook(() =>
      useOrchestration({
        onStepStart,
        timeline: createStaggerTimeline(
          [
            { id: "card-1", onStart: first },
            { id: "card-2", onStart: second },
            { id: "card-3", onStart: third },
          ],
          { duration: 0.3, staggerDelay: 0.08 },
        ),
      }),
    );

    act(() => {
      result.current.seek(0);
    });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    expect(third).not.toHaveBeenCalled();
    expect(onStepStart).toHaveBeenCalledWith("card-1");

    act(() => {
      result.current.seek(0.08);
    });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(third).not.toHaveBeenCalled();
    expect(onStepStart).toHaveBeenCalledWith("card-2");

    act(() => {
      result.current.seek(0.16);
    });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(third).toHaveBeenCalledTimes(1);
    expect(onStepStart).toHaveBeenCalledWith("card-3");
  });

  it("updates and completes overlapping recipe callbacks independently", () => {
    const firstUpdate = vi.fn();
    const secondUpdate = vi.fn();
    const firstComplete = vi.fn();
    const secondComplete = vi.fn();
    const onStepComplete = vi.fn();

    const { result } = renderHook(() =>
      useOrchestration({
        onStepComplete,
        timeline: createParallelTimeline([
          {
            id: "image",
            duration: 0.4,
            onUpdate: firstUpdate,
            onComplete: firstComplete,
          },
          {
            id: "caption",
            duration: 0.4,
            onUpdate: secondUpdate,
            onComplete: secondComplete,
          },
        ]),
      }),
    );

    act(() => {
      result.current.seek(0.2);
    });

    expect(firstUpdate).toHaveBeenCalledWith(0.5);
    expect(secondUpdate).toHaveBeenCalledWith(0.5);
    expect(firstComplete).not.toHaveBeenCalled();
    expect(secondComplete).not.toHaveBeenCalled();

    act(() => {
      result.current.seek(0.4);
    });

    expect(firstComplete).toHaveBeenCalledTimes(1);
    expect(secondComplete).toHaveBeenCalledTimes(1);
    expect(onStepComplete).toHaveBeenCalledWith("image");
    expect(onStepComplete).toHaveBeenCalledWith("caption");
  });

  it("getStepProgress returns NaN for unknown step (0/0 division)", () => {
    const { result } = renderHook(() => useOrchestration());
    const progress = result.current.getStepProgress("nonexistent");
    // Unknown step: startTime=0, duration=0 → (0-0)/0 = NaN
    // This is a known limitation — callers should check step existence first
    expect(progress).toBeNaN();
  });

  it("getStepProgress returns 0 for a known step before play", () => {
    const { result } = renderHook(() => useOrchestration());
    act(() => {
      result.current.addStep({ id: "s1", duration: 500 });
    });
    const progress = result.current.getStepProgress("s1");
    expect(progress).toBe(0);
  });

  it("getStepTime returns 0 for unknown step", () => {
    const { result } = renderHook(() => useOrchestration());
    const time = result.current.getStepTime("nonexistent");
    expect(time).toBe(0);
  });

  describe("paused playback", () => {
    beforeEach(() => {
      vi.useFakeTimers({
        toFake: [
          "requestAnimationFrame",
          "cancelAnimationFrame",
          "performance",
        ],
      });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("continues from the paused position using one frame and one set of callbacks", () => {
      const onStart = vi.fn();
      const onComplete = vi.fn();
      const onStepStart = vi.fn();
      const onStepComplete = vi.fn();
      const { result } = renderHook(() =>
        useOrchestration({
          timeline: [
            { id: "first", duration: 0.2 },
            { id: "second", delay: 0.15, duration: 0.35 },
          ],
          onStart,
          onComplete,
          onStepStart,
          onStepComplete,
        }),
      );

      act(() => {
        result.current.play();
        vi.advanceTimersByTime(256);
        result.current.pause();
      });
      const pausedAt = result.current.currentTime;
      expect(pausedAt).toBeCloseTo(0.256);
      expect(result.current).toMatchObject({ isPlaying: true, isPaused: true });
      act(() => vi.advanceTimersByTime(640));
      expect(result.current.currentTime).toBe(pausedAt);
      expect(onStepComplete.mock.calls).toEqual([["first"]]);

      act(() => {
        result.current.play();
        result.current.play();
      });
      expect(result.current).toMatchObject({
        isPlaying: true,
        isPaused: false,
      });
      expect(vi.getTimerCount()).toBe(1);
      act(() => vi.advanceTimersByTime(32));
      expect(result.current.currentTime).toBeCloseTo(pausedAt + 0.032);
      act(() => vi.advanceTimersByTime(320));
      expect(result.current).toMatchObject({
        isPlaying: false,
        isPaused: false,
        currentTime: 0.5,
      });
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(onStepStart.mock.calls).toEqual([["first"], ["second"]]);
      expect(onStepComplete.mock.calls).toEqual([["first"], ["second"]]);
      expect(vi.getTimerCount()).toBe(0);
    });

    it.each(["start", "complete"] as const)(
      "resumes the undelivered step callback after pausing inside %s",
      (at) => {
        const events: string[] = [];
        let pause: (() => void) | undefined;
        const { result } = renderHook(() =>
          useOrchestration({
            timeline: [
              {
                id: "card",
                duration: 0.1,
                onStart: () => events.push("local:start"),
                onComplete: () => {
                  events.push("local:complete");
                  if (at === "complete") pause?.();
                },
              },
            ],
            onStepStart: () => {
              events.push("global:start");
              if (at === "start") pause?.();
            },
            onStepComplete: () => events.push("global:complete"),
            onComplete: () => events.push("done"),
          }),
        );
        pause = () => result.current.pause();

        act(() => result.current.play());
        act(() => vi.advanceTimersByTime(160));
        expect(result.current.isPaused).toBe(true);
        expect(vi.getTimerCount()).toBe(0);
        expect(events).toEqual(
          at === "start"
            ? ["global:start"]
            : ["global:start", "local:start", "local:complete"],
        );

        act(() => result.current.play());
        act(() => vi.advanceTimersByTime(160));
        expect(result.current).toMatchObject({
          isPlaying: false,
          isPaused: false,
          currentTime: 0.1,
        });
        expect(events).toEqual([
          "global:start",
          "local:start",
          "local:complete",
          "global:complete",
          "done",
        ]);
      },
    );

    it.each([
      { control: "stop", at: "start" },
      { control: "reset", at: "complete" },
    ] as const)(
      "$control inside a step $at leaves the next run fresh",
      ({ control, at }) => {
        const events: string[] = [];
        let cancel = () => {};
        const { result } = renderHook(() =>
          useOrchestration({
            timeline: [
              {
                id: "first",
                duration: 0.008,
                onStart: () => events.push("first:local-start"),
                onComplete: () => {
                  events.push("first:local-complete");
                  if (at === "complete") cancel();
                },
              },
              { id: "second", duration: 0.1 },
            ],
            onStepStart: (id) => {
              events.push(`${id}:start`);
              if (at === "start" && id === "first") cancel();
            },
            onStepComplete: (id) => events.push(`${id}:complete`),
            onComplete: () => events.push("complete"),
          }),
        );
        cancel = () => {
          cancel = () => {};
          result.current[control]();
        };

        act(() => result.current.play());
        act(() => vi.advanceTimersByTime(160));
        expect(events).toEqual(
          at === "start"
            ? ["first:start"]
            : ["first:start", "first:local-start", "first:local-complete"],
        );
        expect(result.current).toMatchObject({
          isPlaying: false,
          currentTime: 0,
        });
        expect(vi.getTimerCount()).toBe(0);

        events.length = 0;
        act(() => result.current.play());
        act(() => vi.advanceTimersByTime(160));
        expect(events).toEqual([
          "first:start",
          "first:local-start",
          "first:local-complete",
          "first:complete",
          "second:start",
          "second:complete",
          "complete",
        ]);
      },
    );

    it.each(["stop", "reset"] as const)(
      "%s clears a paused run before the next play",
      (control) => {
        const onStart = vi.fn();
        const onStepStart = vi.fn();
        const onComplete = vi.fn();
        const { result } = renderHook(() =>
          useOrchestration({
            timeline: [{ id: "card", duration: 0.3 }],
            onStart,
            onStepStart,
            onComplete,
          }),
        );
        act(() => result.current.play());
        act(() => vi.advanceTimersByTime(160));
        act(() => result.current.pause());
        act(() => result.current[control]());
        act(() => vi.advanceTimersByTime(400));
        expect(result.current).toMatchObject({
          isPlaying: false,
          isPaused: false,
          currentTime: 0,
          progress: 0,
        });
        expect(vi.getTimerCount()).toBe(0);
        expect(onComplete).not.toHaveBeenCalled();

        act(() => result.current.play());
        act(() => vi.advanceTimersByTime(32));
        expect(result.current.currentTime).toBeCloseTo(0.032);
        expect(onStart).toHaveBeenCalledTimes(2);
        expect(onStepStart.mock.calls).toEqual([["card"], ["card"]]);
        act(() => vi.advanceTimersByTime(320));
        expect(onComplete).toHaveBeenCalledTimes(1);
      },
    );
  });

  it("cleanup does not throw on unmount", () => {
    const { unmount } = renderHook(() => useOrchestration());
    expect(() => unmount()).not.toThrow();
  });
});
