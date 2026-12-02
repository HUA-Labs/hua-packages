import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  useSequence,
  type OrchestrationConfig,
  type SequenceConfig,
  type SequenceOrchestrationConfig,
} from "../../index";
import type { MotionElement } from "../../types/common";

function createMotion() {
  return {
    start: vi.fn(),
    stop: vi.fn(),
    reset: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    ref: { current: null as MotionElement | null },
  };
}

describe("useSequence compatibility", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      vi.runOnlyPendingTimers();
    });
    vi.useRealTimers();
  });

  it("keeps the published 2.x public import surface available", () => {
    const sequenceOptions: SequenceConfig = { autoStart: false, loop: false };
    const orchestrationOptions: SequenceOrchestrationConfig = {
      sequence: "stagger",
      staggerDelay: 120,
      staggerDuration: 300,
    };
    const rootAliasOptions: OrchestrationConfig = orchestrationOptions;

    expect(typeof useSequence).toBe("function");
    expect(sequenceOptions.autoStart).toBe(false);
    expect(orchestrationOptions.sequence).toBe("stagger");
    expect(rootAliasOptions.staggerDelay).toBe(120);
  });

  it("starts the first motion and delayed motions", () => {
    const first = createMotion();
    const second = createMotion();
    const { result } = renderHook(() =>
      useSequence([{ hook: () => first }, { hook: () => second, delay: 250 }], {
        autoStart: false,
      }),
    );

    expect(result.current.totalMotions).toBe(2);
    expect(result.current.ref).toBe(first.ref);

    act(() => {
      result.current.start();
    });

    expect(first.start).toHaveBeenCalledTimes(1);
    expect(second.start).not.toHaveBeenCalled();
    expect(result.current.isPlaying).toBe(true);

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(second.start).toHaveBeenCalledTimes(1);
    expect(result.current.currentIndex).toBe(1);
  });

  it("stops and resets all started motions", () => {
    const first = createMotion();
    const second = createMotion();
    const { result } = renderHook(() =>
      useSequence([{ hook: () => first }, { hook: () => second, delay: 10 }], {
        autoStart: false,
      }),
    );

    act(() => {
      result.current.start();
    });

    act(() => {
      result.current.stop();
    });

    expect(first.stop).toHaveBeenCalledTimes(1);
    expect(second.stop).toHaveBeenCalledTimes(1);
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.currentIndex).toBe(0);

    act(() => {
      result.current.reset();
    });

    expect(first.reset).toHaveBeenCalledTimes(1);
    expect(second.reset).toHaveBeenCalledTimes(1);
  });

  it("pauses and resumes the current motion when supported", () => {
    const first = createMotion();
    const { result } = renderHook(() =>
      useSequence([{ hook: () => first }], { autoStart: false }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      result.current.pause();
    });

    expect(first.pause).toHaveBeenCalledTimes(1);
    expect(result.current.isPlaying).toBe(false);

    act(() => {
      result.current.resume();
    });

    expect(first.resume).toHaveBeenCalledTimes(1);
    expect(result.current.isPlaying).toBe(true);
  });
});
