import React, { useLayoutEffect } from "react";
import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useScrollProgress } from "../useScrollProgress";

let resizeCallback: ResizeObserverCallback;
let disconnect: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1000);
  disconnect = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = disconnect;
      constructor(callback: ResizeObserverCallback) {
        resizeCallback = callback;
      }
    },
  );
  Object.defineProperties(window, {
    scrollY: { configurable: true, value: 0 },
    scrollX: { configurable: true, value: 0 },
    innerHeight: { configurable: true, value: 800 },
  });
  Object.defineProperty(document.documentElement, "scrollHeight", {
    configurable: true,
    value: 2000,
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function scroll(y: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: y });
  act(() => window.dispatchEvent(new Event("scroll")));
}
describe("useScrollProgress geometry and event lifetime", () => {
  it("initially samples without inventing scrolling or direction", () => {
    Object.defineProperty(window, "scrollY", {
      configurable: true,
      value: 120,
    });
    const { result } = renderHook(() => useScrollProgress({ throttle: 0 }));
    expect(result.current.scrollY).toBe(120);
    expect(result.current.progress).toBe(0.1);
    expect(result.current.isScrolling).toBe(false);
    expect(result.current.direction).toBeNull();
  });
  it("delivers the last position inside a throttle window", () => {
    const { result } = renderHook(() => useScrollProgress({ throttle: 100 }));
    act(() => vi.advanceTimersByTime(10));
    scroll(100);
    act(() => vi.advanceTimersByTime(10));
    scroll(240);
    act(() => vi.advanceTimersByTime(80));
    expect(result.current.scrollY).toBe(240);
    expect(result.current.progress).toBe(0.2);
    expect(result.current.direction).toBe("down");
    act(() => vi.advanceTimersByTime(150));
    expect(result.current.isScrolling).toBe(false);
  });
  it("does not label geometry-only refresh as a new scroll", () => {
    const { result } = renderHook(() => useScrollProgress({ throttle: 0 }));
    scroll(240);
    act(() => vi.advanceTimersByTime(151));
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 3200,
    });
    act(() => window.dispatchEvent(new Event("resize")));
    expect(result.current.progress).toBe(0.1);
    expect(result.current.direction).toBe("down");
    expect(result.current.isScrolling).toBe(false);
  });
  it("samples an element at mount and on content resize", () => {
    let height = 1000;
    function Probe() {
      const state = useScrollProgress<HTMLDivElement>({
        target: "element",
        throttle: 0,
      });
      useLayoutEffect(() => {
        Object.defineProperties(state.ref.current!, {
          scrollTop: { configurable: true, value: 200 },
          clientHeight: { configurable: true, value: 200 },
          scrollHeight: { configurable: true, get: () => height },
        });
      }, [state.ref]);
      return (
        <div ref={state.ref}>
          <div>Content</div>
          <output>{state.progress}</output>
        </div>
      );
    }
    render(<Probe />);
    expect(screen.getByRole("status")).toHaveTextContent("0.25");
    height = 1800;
    act(() => resizeCallback([], {} as ResizeObserver));
    expect(screen.getByRole("status")).toHaveTextContent("0.125");
  });
  it("clamps overscroll and empty extents to a finite ratio", () => {
    const { result } = renderHook(() => useScrollProgress({ throttle: 0 }));
    scroll(-10);
    expect(result.current.progress).toBe(0);
    scroll(5000);
    expect(result.current.progress).toBe(1);
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 800,
    });
    act(() => window.dispatchEvent(new Event("resize")));
    expect(result.current.progress).toBe(0);
  });
  it("clears pending sampling and ignores observer callbacks after unmount", () => {
    const { unmount } = renderHook(() => useScrollProgress({ throttle: 100 }));
    scroll(100);
    unmount();
    const callback = resizeCallback;
    act(() => {
      callback([], {} as ResizeObserver);
      vi.runAllTimers();
    });
    expect(disconnect).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
