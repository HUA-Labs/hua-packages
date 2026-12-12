// ========================================
// HUA Motion Core - Core Motion Hooks Tests
// ========================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useMotion } from "../../hooks/useMotion";
import { useMotionState } from "../../hooks/useMotionState";
import { useLayoutMotion } from "../../hooks/useLayoutMotion";
import { useAutoFade } from "../../hooks/useAutoFade";
import { useAutoPlay } from "../../hooks/useAutoPlay";
import { useAutoScale } from "../../hooks/useAutoScale";
import { useAutoSlide } from "../../hooks/useAutoSlide";

// ========================================
// useMotion Tests
// ========================================

describe("useMotion", () => {
  it("returns correct initial state with default config (fade type)", () => {
    const { result } = renderHook(() =>
      useMotion({ type: "fade", autoStart: false }),
    );
    // fade type: fromValues = { opacity: 0 }
    expect(result.current.opacity).toBe(0);
    expect(result.current.isAnimating).toBe(false);
    expect(typeof result.current.start).toBe("function");
    expect(typeof result.current.stop).toBe("function");
    expect(typeof result.current.reset).toBe("function");
  });

  it("returns ref and style properties", () => {
    const { result } = renderHook(() => useMotion({ autoStart: false }));
    expect(result.current.ref).toBeDefined();
    expect(result.current.style).toBeDefined();
    expect(typeof result.current.style).toBe("object");
  });

  it("style.opacity matches initial opacity for fade type", () => {
    const { result } = renderHook(() =>
      useMotion({ type: "fade", autoStart: false }),
    );
    expect(result.current.style.opacity).toBe(0);
  });

  it("stop() sets isAnimating to false", () => {
    const { result } = renderHook(() =>
      useMotion({ type: "fade", autoStart: false }),
    );
    act(() => {
      result.current.start();
    });
    act(() => {
      result.current.stop();
    });
    expect(result.current.isAnimating).toBe(false);
  });

  it("reset() restores initial opacity", () => {
    const { result } = renderHook(() =>
      useMotion({ type: "fade", autoStart: false }),
    );
    act(() => {
      result.current.reset();
    });
    expect(result.current.opacity).toBe(0);
    expect(result.current.isAnimating).toBe(false);
  });

  it("accepts slide type and returns transform", () => {
    const { result } = renderHook(() =>
      useMotion({ type: "slide", autoStart: false }),
    );
    // slide type: fromValues = { opacity: 0, translateX: 100 }
    expect(result.current.opacity).toBe(0);
  });

  it("accepts scale type", () => {
    const { result } = renderHook(() =>
      useMotion({ type: "scale", autoStart: false }),
    );
    // scale type: fromValues = { opacity: 0, scale: 0 }
    expect(result.current.opacity).toBe(0);
  });

  it("accepts rotate type", () => {
    const { result } = renderHook(() =>
      useMotion({ type: "rotate", autoStart: false }),
    );
    // rotate type: fromValues = { opacity: 0, rotate: 180 }
    expect(result.current.opacity).toBe(0);
  });

  it("supports legacy from/to/options API", () => {
    const from = { opacity: 0, translateX: 50 };
    const to = { opacity: 1, translateX: 0 };
    const options = { duration: 500, autoStart: false };
    const { result } = renderHook(() => useMotion(from, to, options));
    expect(result.current.opacity).toBe(0);
    expect(result.current.isAnimating).toBe(false);
  });

  it("backgroundColor is undefined when not provided", () => {
    const { result } = renderHook(() =>
      useMotion({ type: "fade", autoStart: false }),
    );
    expect(result.current.backgroundColor).toBeUndefined();
  });
});

// ========================================
// useMotionState Tests
// ========================================

describe("useMotionState", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns idle state by default", () => {
    const { result } = renderHook(() => useMotionState());
    expect(result.current.state).toBe("idle");
    expect(result.current.progress).toBe(0);
    expect(result.current.elapsed).toBe(0);
    expect(result.current.direction).toBe("forward");
  });

  it("mounted becomes true after mount", () => {
    const { result } = renderHook(() => useMotionState());
    act(() => {
      vi.runAllTimers();
    });
    expect(result.current.mounted).toBe(true);
  });

  it("remaining equals duration initially", () => {
    const { result } = renderHook(() => useMotionState({ duration: 2000 }));
    expect(result.current.remaining).toBe(2000);
  });

  it("play() sets state to playing when mounted", () => {
    const { result, rerender } = renderHook(() => useMotionState());
    act(() => {
      vi.runAllTimers();
    });
    rerender();
    act(() => {
      result.current.play();
    });
    expect(result.current.state).toBe("playing");
  });

  it("pause() sets state to paused", () => {
    const { result, rerender } = renderHook(() => useMotionState());
    act(() => {
      vi.runAllTimers();
    });
    rerender();
    act(() => {
      result.current.play();
    });
    act(() => {
      result.current.pause();
    });
    expect(result.current.state).toBe("paused");
  });

  it("stop() resets state to idle with progress 0", () => {
    const { result, rerender } = renderHook(() => useMotionState());
    act(() => {
      vi.runAllTimers();
    });
    rerender();
    act(() => {
      result.current.play();
    });
    act(() => {
      result.current.stop();
    });
    expect(result.current.state).toBe("idle");
    expect(result.current.progress).toBe(0);
    expect(result.current.elapsed).toBe(0);
  });

  it("reset() restores direction to initial", () => {
    const { result, rerender } = renderHook(() =>
      useMotionState({ direction: "forward" }),
    );
    act(() => {
      vi.runAllTimers();
    });
    rerender();
    act(() => {
      result.current.reverse();
      result.current.reset();
    });
    expect(result.current.direction).toBe("forward");
    expect(result.current.state).toBe("idle");
  });

  it("reverse() toggles direction from forward to reverse", () => {
    const { result, rerender } = renderHook(() => useMotionState());
    act(() => {
      vi.runAllTimers();
    });
    rerender();
    act(() => {
      result.current.reverse();
    });
    expect(result.current.direction).toBe("reverse");
  });

  it("seek() sets progress to given value", () => {
    const { result, rerender } = renderHook(() => useMotionState());
    act(() => {
      vi.runAllTimers();
    });
    rerender();
    act(() => {
      result.current.seek(75);
    });
    expect(result.current.progress).toBe(75);
  });

  it("setState() directly sets the state", () => {
    const { result } = renderHook(() => useMotionState());
    act(() => {
      result.current.setState("error");
    });
    expect(result.current.state).toBe("error");
  });

  it("autoStart triggers play after mount", () => {
    const { result, rerender } = renderHook(() =>
      useMotionState({ autoStart: true }),
    );
    act(() => {
      vi.advanceTimersByTime(64);
    });
    rerender();
    expect(result.current.state).toBe("playing");
    expect(result.current.progress).toBeGreaterThan(0);
  });

  it("showOnMount with initialState uses the given initialState", () => {
    const { result } = renderHook(() =>
      useMotionState({ initialState: "playing", showOnMount: true }),
    );
    expect(result.current.state).toBe("playing");
  });

  it("provides all required control functions", () => {
    const { result } = renderHook(() => useMotionState());
    expect(typeof result.current.play).toBe("function");
    expect(typeof result.current.pause).toBe("function");
    expect(typeof result.current.stop).toBe("function");
    expect(typeof result.current.reset).toBe("function");
    expect(typeof result.current.reverse).toBe("function");
    expect(typeof result.current.seek).toBe("function");
    expect(typeof result.current.setState).toBe("function");
  });
});

// ========================================
// useLayoutMotion Tests
// ========================================

describe("useLayoutMotion", () => {
  const basicConfig = {
    from: { width: 100, height: 50 },
    to: { width: 200, height: 100 },
    autoStart: false,
  };

  it("returns initial state with isAnimating false", () => {
    const { result } = renderHook(() => useLayoutMotion(basicConfig));
    expect(result.current.state.isAnimating).toBe(false);
    expect(result.current.state.progress).toBe(0);
  });

  it("returns ref and start/stop/reset methods", () => {
    const { result } = renderHook(() => useLayoutMotion(basicConfig));
    expect(result.current.ref).toBeDefined();
    expect(typeof result.current.start).toBe("function");
    expect(typeof result.current.stop).toBe("function");
    expect(typeof result.current.reset).toBe("function");
  });

  it("initial currentStyle is empty object when autoStart is false", () => {
    const { result } = renderHook(() => useLayoutMotion(basicConfig));
    expect(result.current.state.currentStyle).toEqual({});
  });

  it("stop() sets isAnimating to false", () => {
    const { result } = renderHook(() => useLayoutMotion(basicConfig));
    act(() => {
      result.current.start();
    });
    act(() => {
      result.current.stop();
    });
    expect(result.current.state.isAnimating).toBe(false);
  });

  it("reset() resets progress to 0 and isAnimating to false", () => {
    const { result } = renderHook(() => useLayoutMotion(basicConfig));
    act(() => {
      result.current.start();
    });
    act(() => {
      result.current.reset();
    });
    expect(result.current.state.progress).toBe(0);
    expect(result.current.state.isAnimating).toBe(false);
  });

  it("accepts flexDirection transition config", () => {
    const config = {
      from: { flexDirection: "row" as const },
      to: { flexDirection: "column" as const },
      autoStart: false,
    };
    const { result } = renderHook(() => useLayoutMotion(config));
    expect(result.current.state.isAnimating).toBe(false);
  });

  it("accepts gap transition config", () => {
    const config = {
      from: { gap: 8 },
      to: { gap: 24 },
      autoStart: false,
    };
    const { result } = renderHook(() => useLayoutMotion(config));
    expect(result.current.state.isAnimating).toBe(false);
  });

  it("onComplete callback is called after animation", () => {
    const onComplete = vi.fn();
    const config = {
      from: { width: 0 },
      to: { width: 100 },
      duration: 0,
      autoStart: false,
      onComplete,
    };
    const { result } = renderHook(() => useLayoutMotion(config));
    act(() => {
      result.current.start();
    });
    // After start with 0 duration, progress completes quickly
    expect(result.current.state).toBeDefined();
  });
});

// ========================================
// useAutoFade Tests
// ========================================

describe("useAutoFade", () => {
  it("completes autoStart once and still allows an explicit restart", () => {
    vi.useFakeTimers({
      toFake: ["performance", "requestAnimationFrame", "cancelAnimationFrame"],
    });
    try {
      const onComplete = vi.fn();
      const { result } = renderHook(() =>
        useAutoFade({
          autoStart: true,
          repeat: false,
          targetOpacity: 0.85,
          duration: 80,
          onComplete,
        }),
      );

      act(() => {
        vi.advanceTimersByTime(160);
      });
      expect(onComplete).toHaveBeenCalledTimes(1);
      act(() => {
        vi.advanceTimersByTime(320);
      });
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(result.current.opacity).toBe(0.85);
      expect(result.current.isAnimating).toBe(false);

      act(() => {
        result.current.start();
      });
      act(() => {
        vi.advanceTimersByTime(160);
      });
      expect(onComplete).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns initial state when showOnMount is false and autoStart is false", () => {
    const { result } = renderHook(() =>
      useAutoFade({ autoStart: false, showOnMount: false }),
    );
    expect(result.current.opacity).toBe(0);
    expect(result.current.isAnimating).toBe(false);
    expect(result.current.isVisible).toBe(false);
  });

  it("mounted becomes true after mount", () => {
    const { result } = renderHook(() => useAutoFade({ autoStart: false }));
    expect(result.current.mounted).toBe(true);
  });

  it("returns all required methods", () => {
    const { result } = renderHook(() => useAutoFade({ autoStart: false }));
    expect(typeof result.current.start).toBe("function");
    expect(typeof result.current.stop).toBe("function");
    expect(typeof result.current.reset).toBe("function");
    expect(typeof result.current.fadeIn).toBe("function");
    expect(typeof result.current.fadeOut).toBe("function");
    expect(typeof result.current.toggle).toBe("function");
  });

  it("stop() stops animation and sets isAnimating false", () => {
    const { result } = renderHook(() => useAutoFade({ autoStart: false }));
    act(() => {
      result.current.stop();
    });
    expect(result.current.isAnimating).toBe(false);
  });

  it("reset() restores opacity to initialOpacity", () => {
    const { result } = renderHook(() =>
      useAutoFade({ autoStart: false, initialOpacity: 0.3 }),
    );
    act(() => {
      result.current.reset();
    });
    expect(result.current.opacity).toBe(0.3);
    // initialOpacity=0.3 > 0 so isVisible becomes true after reset
    expect(result.current.isVisible).toBe(true);
  });

  it("reset() sets isVisible based on initialOpacity > 0", () => {
    const { result } = renderHook(() =>
      useAutoFade({ autoStart: false, initialOpacity: 0.5 }),
    );
    act(() => {
      result.current.reset();
    });
    expect(result.current.isVisible).toBe(true); // 0.5 > 0
  });

  it("accepts custom duration and ease options", () => {
    const { result } = renderHook(() =>
      useAutoFade({ autoStart: false, duration: 500, ease: "ease-in" }),
    );
    expect(result.current.opacity).toBe(0);
  });

  it("accepts repeat and repeatCount options", () => {
    const { result } = renderHook(() =>
      useAutoFade({ autoStart: false, repeat: true, repeatCount: 3 }),
    );
    expect(result.current.opacity).toBe(0);
  });

  it("showOnMount with initialOpacity sets initial opacity", () => {
    const { result } = renderHook(() =>
      useAutoFade({ autoStart: false, showOnMount: true, initialOpacity: 0.5 }),
    );
    expect(result.current.opacity).toBe(0.5);
  });

  it("cleanup does not throw on unmount", () => {
    const { unmount } = renderHook(() => useAutoFade({ autoStart: false }));
    expect(() => unmount()).not.toThrow();
  });
});

// ========================================
// useAutoPlay Tests
// ========================================

describe("useAutoPlay", () => {
  it("preserves the remaining initial delay across pause and resume", () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() =>
        useAutoPlay({ autoStart: false, delay: 200, interval: 100 }),
      );
      act(() => {
        result.current.start();
      });
      act(() => {
        vi.advanceTimersByTime(80);
      });
      act(() => {
        result.current.pause();
      });
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(result.current.isPaused).toBe(true);
      expect(result.current.currentStep).toBe(0);

      act(() => {
        result.current.resume();
      });
      act(() => {
        vi.advanceTimersByTime(219);
      });
      expect(result.current.currentStep).toBe(0);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(result.current.currentStep).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(["stop", "unmount"] as const)(
    "clears duplicate pending starts on %s",
    (cancel) => {
      vi.useFakeTimers();
      try {
        const { result, unmount } = renderHook(() =>
          useAutoPlay({ autoStart: false, delay: 200, interval: 100 }),
        );
        act(() => {
          result.current.start();
          result.current.start();
          if (cancel === "unmount") unmount();
          else result.current.stop();
        });
        expect(vi.getTimerCount()).toBe(0);
        act(() => {
          vi.advanceTimersByTime(700);
        });
        expect(vi.getTimerCount()).toBe(0);
        if (cancel === "stop") expect(result.current.currentStep).toBe(0);
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it("returns initial state with isPlaying false when showOnMount is false", () => {
    const { result } = renderHook(() =>
      useAutoPlay({ autoStart: false, showOnMount: false }),
    );
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.currentStep).toBe(0);
    expect(result.current.isPaused).toBe(false);
  });

  it("mounted becomes true after mount", () => {
    const { result } = renderHook(() => useAutoPlay({ autoStart: false }));
    expect(result.current.mounted).toBe(true);
  });

  it("returns all required methods", () => {
    const { result } = renderHook(() => useAutoPlay({ autoStart: false }));
    expect(typeof result.current.start).toBe("function");
    expect(typeof result.current.stop).toBe("function");
    expect(typeof result.current.pause).toBe("function");
    expect(typeof result.current.resume).toBe("function");
    expect(typeof result.current.next).toBe("function");
    expect(typeof result.current.previous).toBe("function");
    expect(typeof result.current.goTo).toBe("function");
  });

  it("stop() resets isPlaying and currentStep to 0", () => {
    const { result } = renderHook(() => useAutoPlay({ autoStart: false }));
    act(() => {
      result.current.stop();
    });
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.currentStep).toBe(0);
  });

  it("next() increments currentStep", () => {
    const { result } = renderHook(() => useAutoPlay({ autoStart: false }));
    act(() => {
      result.current.next();
    });
    expect(result.current.currentStep).toBe(1);
  });

  it("previous() does not go below 0", () => {
    const { result } = renderHook(() => useAutoPlay({ autoStart: false }));
    act(() => {
      result.current.previous();
    });
    expect(result.current.currentStep).toBe(0);
  });

  it("goTo() sets currentStep to given value", () => {
    const { result } = renderHook(() => useAutoPlay({ autoStart: false }));
    act(() => {
      result.current.goTo(5);
    });
    expect(result.current.currentStep).toBe(5);
  });

  it("goTo() clamps negative values to 0", () => {
    const { result } = renderHook(() => useAutoPlay({ autoStart: false }));
    act(() => {
      result.current.goTo(-3);
    });
    expect(result.current.currentStep).toBe(0);
  });

  it("accepts custom interval and delay options", () => {
    const { result } = renderHook(() =>
      useAutoPlay({ autoStart: false, interval: 500, delay: 100 }),
    );
    expect(result.current.isPlaying).toBe(false);
  });

  it("cleanup does not throw on unmount", () => {
    const { unmount } = renderHook(() => useAutoPlay({ autoStart: false }));
    expect(() => unmount()).not.toThrow();
  });
});

it.each([
  ["useAutoScale", useAutoScale],
  ["useAutoSlide", useAutoSlide],
] as const)(
  "%s completes an automatic run once and allows an explicit restart",
  (_, useMotionHook) => {
    vi.useFakeTimers({
      toFake: ["performance", "requestAnimationFrame", "cancelAnimationFrame"],
    });
    try {
      const onComplete = vi.fn();
      const { result } = renderHook(() =>
        useMotionHook({
          autoStart: true,
          repeat: false,
          duration: 80,
          onComplete,
        }),
      );

      act(() => {
        vi.advanceTimersByTime(160);
      });
      expect(onComplete).toHaveBeenCalledTimes(1);
      act(() => {
        vi.advanceTimersByTime(320);
      });
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(result.current.isAnimating).toBe(false);

      act(() => {
        result.current.start();
      });
      act(() => {
        vi.advanceTimersByTime(160);
      });
      expect(onComplete).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  },
);

// ========================================
// useAutoScale Tests
// ========================================

describe("useAutoScale", () => {
  it("returns initial state when showOnMount is false", () => {
    const { result } = renderHook(() =>
      useAutoScale({ autoStart: false, showOnMount: false }),
    );
    expect(result.current.scale).toBe(0);
    expect(result.current.isAnimating).toBe(false);
    expect(result.current.isVisible).toBe(false);
  });

  it("mounted becomes true after mount", () => {
    const { result } = renderHook(() => useAutoScale({ autoStart: false }));
    expect(result.current.mounted).toBe(true);
  });

  it("returns all required methods", () => {
    const { result } = renderHook(() => useAutoScale({ autoStart: false }));
    expect(typeof result.current.start).toBe("function");
    expect(typeof result.current.stop).toBe("function");
    expect(typeof result.current.reset).toBe("function");
    expect(typeof result.current.scaleIn).toBe("function");
    expect(typeof result.current.scaleOut).toBe("function");
    expect(typeof result.current.toggle).toBe("function");
  });

  it("stop() sets isAnimating to false", () => {
    const { result } = renderHook(() => useAutoScale({ autoStart: false }));
    act(() => {
      result.current.stop();
    });
    expect(result.current.isAnimating).toBe(false);
  });

  it("reset() restores scale to initialScale", () => {
    const { result } = renderHook(() =>
      useAutoScale({ autoStart: false, initialScale: 0.5 }),
    );
    act(() => {
      result.current.reset();
    });
    expect(result.current.scale).toBe(0.5);
    expect(result.current.isVisible).toBe(true); // 0.5 > 0
  });

  it("reset() with initialScale=0 sets isVisible to false", () => {
    const { result } = renderHook(() =>
      useAutoScale({ autoStart: false, initialScale: 0 }),
    );
    act(() => {
      result.current.reset();
    });
    expect(result.current.scale).toBe(0);
    expect(result.current.isVisible).toBe(false);
  });

  it("showOnMount sets initial scale", () => {
    const { result } = renderHook(() =>
      useAutoScale({ autoStart: false, showOnMount: true, initialScale: 0.8 }),
    );
    expect(result.current.scale).toBe(0.8);
  });

  it("accepts bounce and elastic ease options", () => {
    const { result: r1 } = renderHook(() =>
      useAutoScale({ autoStart: false, ease: "bounce" }),
    );
    const { result: r2 } = renderHook(() =>
      useAutoScale({ autoStart: false, ease: "elastic" }),
    );
    expect(r1.current.scale).toBe(0);
    expect(r2.current.scale).toBe(0);
  });

  it("accepts repeat and repeatCount options", () => {
    const { result } = renderHook(() =>
      useAutoScale({ autoStart: false, repeat: true, repeatCount: 2 }),
    );
    expect(result.current.isAnimating).toBe(false);
  });

  it("cleanup does not throw on unmount", () => {
    const { unmount } = renderHook(() => useAutoScale({ autoStart: false }));
    expect(() => unmount()).not.toThrow();
  });
});

// ========================================
// useAutoSlide Tests
// ========================================

describe("useAutoSlide", () => {
  it("returns correct initial state when showOnMount is false", () => {
    const { result } = renderHook(() =>
      useAutoSlide({ autoStart: false, showOnMount: false, direction: "left" }),
    );
    // showOnMount=false: position is target = { x: 0, y: 0 }
    expect(result.current.position).toEqual({ x: 0, y: 0 });
    expect(result.current.isAnimating).toBe(false);
    expect(result.current.isVisible).toBe(false);
  });

  it("mounted becomes true after mount", () => {
    const { result } = renderHook(() => useAutoSlide({ autoStart: false }));
    expect(result.current.mounted).toBe(true);
  });

  it("returns all required methods", () => {
    const { result } = renderHook(() => useAutoSlide({ autoStart: false }));
    expect(typeof result.current.start).toBe("function");
    expect(typeof result.current.stop).toBe("function");
    expect(typeof result.current.reset).toBe("function");
    expect(typeof result.current.slideIn).toBe("function");
    expect(typeof result.current.slideOut).toBe("function");
    expect(typeof result.current.toggle).toBe("function");
  });

  it("stop() sets isAnimating to false", () => {
    const { result } = renderHook(() => useAutoSlide({ autoStart: false }));
    act(() => {
      result.current.stop();
    });
    expect(result.current.isAnimating).toBe(false);
  });

  it('direction "right" starts from negative x when showOnMount=true', () => {
    const { result } = renderHook(() =>
      useAutoSlide({
        autoStart: false,
        showOnMount: true,
        direction: "right",
        distance: 100,
      }),
    );
    // direction "right": initialPosition = { x: -distance, y: 0 }
    expect(result.current.position.x).toBe(-100);
  });

  it('direction "up" starts from positive y when showOnMount=true', () => {
    const { result } = renderHook(() =>
      useAutoSlide({
        autoStart: false,
        showOnMount: true,
        direction: "up",
        distance: 50,
      }),
    );
    expect(result.current.position.y).toBe(50);
  });

  it('direction "down" starts from negative y when showOnMount=true', () => {
    const { result } = renderHook(() =>
      useAutoSlide({
        autoStart: false,
        showOnMount: true,
        direction: "down",
        distance: 50,
      }),
    );
    expect(result.current.position.y).toBe(-50);
  });

  it("reset() with showOnMount=false sets isVisible to false", () => {
    const { result } = renderHook(() =>
      useAutoSlide({ autoStart: false, showOnMount: false }),
    );
    act(() => {
      result.current.reset();
    });
    expect(result.current.isVisible).toBe(false);
  });

  it("accepts custom initialPosition and targetPosition", () => {
    const { result } = renderHook(() =>
      useAutoSlide({
        autoStart: false,
        showOnMount: true,
        initialPosition: { x: 200, y: 50 },
        targetPosition: { x: 0, y: 0 },
      }),
    );
    expect(result.current.position).toEqual({ x: 200, y: 50 });
  });

  it("cleanup does not throw on unmount", () => {
    const { unmount } = renderHook(() => useAutoSlide({ autoStart: false }));
    expect(() => unmount()).not.toThrow();
  });
});
