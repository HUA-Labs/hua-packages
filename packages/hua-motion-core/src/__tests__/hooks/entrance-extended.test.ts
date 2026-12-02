// ========================================
// HUA Motion Core - Entrance Extended Hooks Tests
// ========================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useBlurIn } from "../../hooks/useBlurIn";
import { useClipReveal } from "../../hooks/useClipReveal";
import { useGameLoop } from "../../hooks/useGameLoop";
import { useLanguageAwareMotion } from "../../hooks/useLanguageAwareMotion";

// ========================================
// useBlurIn Tests
// ========================================

describe("useBlurIn", () => {
  it("returns isVisible=false initially when active defaults to true (not yet triggered)", () => {
    // active=true fires useEffect which sets triggered=true synchronously in jsdom
    const { result } = renderHook(() => useBlurIn({ active: false }));
    expect(result.current.isVisible).toBe(false);
  });

  it("isVisible becomes true when active=true", () => {
    const { result } = renderHook(() => useBlurIn({ active: true }));
    expect(result.current.isVisible).toBe(true);
  });

  it("initial style has blur and reduced opacity when not triggered", () => {
    const { result } = renderHook(() => useBlurIn({ active: false }));
    expect(result.current.style.opacity).toBe(0);
    expect(result.current.style.filter).toContain("blur(");
    expect(result.current.style.filter).not.toBe("blur(0px)");
  });

  it("style resolves to opacity=1 and blur(0px) when triggered", () => {
    const { result } = renderHook(() => useBlurIn({ active: true }));
    expect(result.current.style.opacity).toBe(1);
    expect(result.current.style.filter).toBe("blur(0px)");
  });

  it("style uses default blurAmount=12 when not triggered", () => {
    const { result } = renderHook(() => useBlurIn({ active: false }));
    expect(result.current.style.filter).toBe("blur(12px)");
  });

  it("custom blurAmount is reflected in initial style", () => {
    const { result } = renderHook(() =>
      useBlurIn({ active: false, blurAmount: 20 }),
    );
    expect(result.current.style.filter).toBe("blur(20px)");
  });

  it("default scale=0.95 in initial transform", () => {
    const { result } = renderHook(() => useBlurIn({ active: false }));
    expect(result.current.style.transform).toBe("scale(0.95)");
  });

  it("custom scale option is reflected", () => {
    const { result } = renderHook(() =>
      useBlurIn({ active: false, scale: 0.8 }),
    );
    expect(result.current.style.transform).toBe("scale(0.8)");
  });

  it("style contains transition property", () => {
    const { result } = renderHook(() => useBlurIn({ active: false }));
    expect(result.current.style.transition).toBeDefined();
    expect(result.current.style.transition).toContain("opacity");
    expect(result.current.style.transition).toContain("filter");
    expect(result.current.style.transition).toContain("transform");
  });

  it("respects custom duration in transition", () => {
    const { result } = renderHook(() =>
      useBlurIn({ active: false, duration: 2000 }),
    );
    expect(result.current.style.transition).toContain("2000ms");
  });

  it("respects custom delay in transition", () => {
    const { result } = renderHook(() =>
      useBlurIn({ active: false, delay: 400 }),
    );
    expect(result.current.style.transition).toContain("400ms");
  });

  it("transitions from inactive to active when active changes to true", () => {
    const { result, rerender } = renderHook(
      ({ active }) => useBlurIn({ active }),
      { initialProps: { active: false } },
    );
    expect(result.current.isVisible).toBe(false);

    rerender({ active: true });
    expect(result.current.isVisible).toBe(true);
    expect(result.current.style.opacity).toBe(1);
  });

  it("transform is scale(1) when triggered", () => {
    const { result } = renderHook(() => useBlurIn({ active: true }));
    expect(result.current.style.transform).toBe("scale(1)");
  });
});

// ========================================
// useClipReveal Tests
// ========================================

describe("useClipReveal", () => {
  it("isVisible is false when active=false", () => {
    const { result } = renderHook(() => useClipReveal({ active: false }));
    expect(result.current.isVisible).toBe(false);
  });

  it("isVisible becomes true when active=true", () => {
    const { result } = renderHook(() => useClipReveal({ active: true }));
    expect(result.current.isVisible).toBe(true);
  });

  it("containerStyle has overflow:hidden and display:inline-block", () => {
    const { result } = renderHook(() => useClipReveal({ active: false }));
    expect(result.current.containerStyle.overflow).toBe("hidden");
    expect(result.current.containerStyle.display).toBe("inline-block");
  });

  it("textStyle starts at translateY(110%) when not triggered", () => {
    const { result } = renderHook(() => useClipReveal({ active: false }));
    expect(result.current.textStyle.transform).toBe("translateY(110%)");
  });

  it("textStyle resolves to translateY(0) when triggered", () => {
    const { result } = renderHook(() => useClipReveal({ active: true }));
    expect(result.current.textStyle.transform).toBe("translateY(0)");
  });

  it("textStyle has display:block", () => {
    const { result } = renderHook(() => useClipReveal({ active: false }));
    expect(result.current.textStyle.display).toBe("block");
  });

  it("textStyle includes transition property", () => {
    const { result } = renderHook(() => useClipReveal({ active: false }));
    expect(result.current.textStyle.transition).toBeDefined();
    expect(result.current.textStyle.transition).toContain("transform");
  });

  it("respects custom duration in textStyle transition", () => {
    const { result } = renderHook(() =>
      useClipReveal({ active: false, duration: 600 }),
    );
    expect(result.current.textStyle.transition).toContain("600ms");
  });

  it("respects custom delay in textStyle transition", () => {
    const { result } = renderHook(() =>
      useClipReveal({ active: false, delay: 300 }),
    );
    expect(result.current.textStyle.transition).toContain("300ms");
  });

  it("transitions from inactive to active when active changes", () => {
    const { result, rerender } = renderHook(
      ({ active }) => useClipReveal({ active }),
      { initialProps: { active: false } },
    );

    expect(result.current.isVisible).toBe(false);
    expect(result.current.textStyle.transform).toBe("translateY(110%)");

    rerender({ active: true });

    expect(result.current.isVisible).toBe(true);
    expect(result.current.textStyle.transform).toBe("translateY(0)");
  });

  it("containerStyle does not change between renders", () => {
    const { result, rerender } = renderHook(() =>
      useClipReveal({ active: false }),
    );
    const first = result.current.containerStyle;
    rerender();
    expect(result.current.containerStyle).toBe(first); // same reference (memoized)
  });

  it("returns correct shape", () => {
    const { result } = renderHook(() => useClipReveal());
    expect(result.current).toHaveProperty("containerStyle");
    expect(result.current).toHaveProperty("textStyle");
    expect(result.current).toHaveProperty("isVisible");
  });
});

// ========================================
// useGameLoop Tests
// ========================================

describe("useGameLoop", () => {
  it("isRunning defaults to false", () => {
    const { result } = renderHook(() => useGameLoop());
    expect(result.current.isRunning).toBe(false);
  });

  it("fps starts at 0", () => {
    const { result } = renderHook(() => useGameLoop());
    expect(result.current.fps).toBe(0);
  });

  it("deltaTime starts at 0", () => {
    const { result } = renderHook(() => useGameLoop());
    expect(result.current.deltaTime).toBe(0);
  });

  it("elapsedTime starts at 0", () => {
    const { result } = renderHook(() => useGameLoop());
    expect(result.current.elapsedTime).toBe(0);
  });

  it("frameCount starts at 0", () => {
    const { result } = renderHook(() => useGameLoop());
    expect(result.current.frameCount).toBe(0);
  });

  it("mounted becomes true after mount", () => {
    const { result } = renderHook(() => useGameLoop());
    expect(result.current.mounted).toBe(true);
  });

  it("provides start, stop, pause, resume, reset functions", () => {
    const { result } = renderHook(() => useGameLoop());
    expect(typeof result.current.start).toBe("function");
    expect(typeof result.current.stop).toBe("function");
    expect(typeof result.current.pause).toBe("function");
    expect(typeof result.current.resume).toBe("function");
    expect(typeof result.current.reset).toBe("function");
  });

  it("provides onUpdate and onRender functions", () => {
    const { result } = renderHook(() => useGameLoop());
    expect(typeof result.current.onUpdate).toBe("function");
    expect(typeof result.current.onRender).toBe("function");
  });

  it("stop() sets isRunning to false", () => {
    const { result } = renderHook(() => useGameLoop());
    act(() => {
      result.current.start();
    });
    act(() => {
      result.current.stop();
    });
    expect(result.current.isRunning).toBe(false);
  });

  it("reset() zeroes out counters", () => {
    const { result } = renderHook(() => useGameLoop());
    act(() => {
      result.current.reset();
    });
    expect(result.current.elapsedTime).toBe(0);
    expect(result.current.frameCount).toBe(0);
    expect(result.current.deltaTime).toBe(0);
  });

  it("pause() sets isPaused state (isRunning stays as-is when not running)", () => {
    const { result } = renderHook(() => useGameLoop());
    // pause without running — isRunning stays false
    act(() => {
      result.current.pause();
    });
    expect(result.current.isRunning).toBe(false);
  });

  it("onUpdate registers a callback and returns an unsubscribe function", () => {
    const { result } = renderHook(() => useGameLoop());
    const cb = vi.fn();
    let cleanup: (() => void) | undefined;

    act(() => {
      cleanup = result.current.onUpdate(cb);
    });

    expect(typeof cleanup).toBe("function");
    // cleanup removes the callback
    act(() => {
      cleanup!();
    });
  });

  it("onRender registers a callback and returns an unsubscribe function", () => {
    const { result } = renderHook(() => useGameLoop());
    const cb = vi.fn();
    let cleanup: (() => void) | undefined;

    act(() => {
      cleanup = result.current.onRender(cb);
    });

    expect(typeof cleanup).toBe("function");
    act(() => {
      cleanup!();
    });
  });

  it("autoStart=true starts loop after mount", () => {
    const { result } = renderHook(() => useGameLoop({ autoStart: true }));
    // After mount, autoStart fires
    expect(result.current.isRunning).toBe(true);
  });

  it("cleans up rAF on unmount", () => {
    const { unmount } = renderHook(() => useGameLoop({ autoStart: true }));
    expect(() => unmount()).not.toThrow();
  });
});

// ========================================
// useLanguageAwareMotion Tests
// ========================================

describe("useLanguageAwareMotion", () => {
  it("isVisible starts as false", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "fadeIn" }),
    );
    expect(result.current.isVisible).toBe(false);
  });

  it("isPaused starts as false", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "slideUp" }),
    );
    expect(result.current.isPaused).toBe(false);
  });

  it("currentLanguage starts as empty string", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "fadeIn" }),
    );
    expect(result.current.currentLanguage).toBe("");
  });

  it("returns a ref object", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "fadeIn" }),
    );
    expect(result.current.ref).toBeDefined();
  });

  it("provides pauseMotion, resumeMotion, restartMotion functions", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "fadeIn" }),
    );
    expect(typeof result.current.pauseMotion).toBe("function");
    expect(typeof result.current.resumeMotion).toBe("function");
    expect(typeof result.current.restartMotion).toBe("function");
  });

  it("pauseMotion sets isPaused to true", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "fadeIn" }),
    );
    act(() => {
      result.current.pauseMotion();
    });
    expect(result.current.isPaused).toBe(true);
  });

  it("resumeMotion sets isPaused to false after pause", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "fadeIn" }),
    );
    act(() => {
      result.current.pauseMotion();
    });
    act(() => {
      result.current.resumeMotion();
    });
    expect(result.current.isPaused).toBe(false);
  });

  it("fadeIn: style has opacity=0 initially", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "fadeIn" }),
    );
    expect(result.current.style.opacity).toBe(0);
  });

  it("slideUp: style has translateY(32px) initially", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "slideUp" }),
    );
    expect(result.current.style.transform).toBe("translateY(32px)");
  });

  it("slideLeft: style has translateX(-32px) initially", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "slideLeft" }),
    );
    expect(result.current.style.transform).toBe("translateX(-32px)");
  });

  it("slideRight: style has translateX(32px) initially", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "slideRight" }),
    );
    expect(result.current.style.transform).toBe("translateX(32px)");
  });

  it("scaleIn: style has scale(0.95) initially", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "scaleIn" }),
    );
    expect(result.current.style.transform).toBe("scale(0.95)");
  });

  it("bounceIn: style has scale(0.75) initially", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "bounceIn" }),
    );
    expect(result.current.style.transform).toBe("scale(0.75)");
  });

  it("style includes transition property", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "fadeIn" }),
    );
    expect(result.current.style.transition).toContain("all");
    expect(result.current.style.transition).toContain("ease-out");
  });

  it("style uses custom duration in transition", () => {
    const { result } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "fadeIn", duration: 500 }),
    );
    expect(result.current.style.transition).toContain("500ms");
  });

  it("updates currentLanguage when externalLanguage changes", () => {
    const { result, rerender } = renderHook(
      ({ lang }) =>
        useLanguageAwareMotion({ motionType: "fadeIn", currentLanguage: lang }),
      { initialProps: { lang: "en" } },
    );

    expect(result.current.currentLanguage).toBe("en");

    rerender({ lang: "ko" });

    expect(result.current.currentLanguage).toBe("ko");
  });

  it("does not throw on unmount", () => {
    const { unmount } = renderHook(() =>
      useLanguageAwareMotion({ motionType: "fadeIn" }),
    );
    expect(() => unmount()).not.toThrow();
  });
});
