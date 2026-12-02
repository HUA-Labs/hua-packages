import { Activity, createElement } from "react";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useGameLoop } from "../../hooks/useGameLoop";
import { useLayoutMotion } from "../../hooks/useLayoutMotion";
import { useSpringMotion } from "../../hooks/useSpringMotion";

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "Date",
      "performance",
      "requestAnimationFrame",
      "cancelAnimationFrame",
    ],
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function advance(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

it("counts frames only while the game loop runs", () => {
  const { result } = renderHook(() => useGameLoop());
  act(() => result.current.start());
  advance(160);
  const count = result.current.frameCount;
  expect(count).toBeGreaterThan(0);
  act(() => result.current.pause());
  advance(160);
  expect(result.current.frameCount).toBe(count);
  act(() => result.current.resume());
  advance(160);
  expect(result.current.frameCount).toBeGreaterThan(count);
});

it("finishes a layout transition once with inline options", () => {
  const onComplete = vi.fn();
  const { result } = renderHook(() =>
    useLayoutMotion({
      from: { width: 20 },
      to: { width: 80 },
      duration: 100,
      autoStart: true,
      onComplete,
    }),
  );
  advance(48);
  expect(result.current.state.progress).toBeGreaterThan(0);
  expect(result.current.state.progress).toBeLessThan(1);
  advance(160);
  expect(result.current.state.currentStyle.width).toBe("80px");
  expect(onComplete).toHaveBeenCalledTimes(1);
});

it("advances the spring from its previous frame and settles on its target", () => {
  const onComplete = vi.fn();
  const { result } = renderHook(() =>
    useSpringMotion({ from: 0, to: 1, autoStart: false, onComplete }),
  );
  act(() => result.current.start());
  advance(32);
  expect(result.current.value).toBeGreaterThan(0);
  act(() => result.current.stop());
  const paused = result.current.value;
  advance(64);
  expect(result.current.value).toBe(paused);
  act(() => result.current.start());
  advance(5000);
  expect(result.current.value).toBe(1);
  expect(result.current.isAnimating).toBe(false);
  expect(onComplete).toHaveBeenCalledTimes(1);
});

it("does not schedule another frame after an update unmounts its root", () => {
  const { result, unmount } = renderHook(() => useGameLoop());
  const update = vi.fn(unmount);
  const draw = vi.fn();
  act(() => {
    result.current.onUpdate(update);
    result.current.onRender(draw);
    result.current.start();
  });
  advance(500);
  expect(update).toHaveBeenCalledTimes(1);
  expect(draw).not.toHaveBeenCalled();
});

it("respects stop after auto-start and batched start/pause until resume", () => {
  const { result } = renderHook(() => useGameLoop({ autoStart: true }));
  advance(160);
  act(() => result.current.stop());
  const count = result.current.frameCount;
  advance(160);
  expect(result.current.isRunning).toBe(false);
  expect(result.current.frameCount).toBe(count);
  act(() => {
    result.current.start();
    result.current.pause();
  });
  advance(160);
  expect(result.current.frameCount).toBe(0);
  act(() => result.current.resume());
  advance(160);
  expect(result.current.frameCount).toBeGreaterThan(0);
});

it("finishes both manually started motions once after an Activity reconnects", () => {
  const layoutDone = vi.fn();
  const springDone = vi.fn();
  let start: () => void;
  function Panel() {
    const layout = useLayoutMotion({
      from: { width: 20 },
      to: { width: 80 },
      duration: 450,
      onComplete: layoutDone,
    });
    const spring = useSpringMotion({
      from: 0,
      to: 1,
      autoStart: false,
      onComplete: springDone,
    });
    start = () => {
      layout.start();
      spring.start();
    };
    return createElement(
      "div",
      { style: layout.state.currentStyle },
      spring.value,
    );
  }
  const tree = (mode: "visible" | "hidden") =>
    createElement(Activity, { mode }, createElement(Panel));
  const view = render(tree("visible"));
  act(() => start());
  advance(100);
  view.rerender(tree("hidden"));
  advance(200);
  expect(layoutDone).not.toHaveBeenCalled();
  expect(springDone).not.toHaveBeenCalled();
  view.rerender(tree("visible"));
  advance(5000);
  expect(view.container.querySelector("div")?.style.width).toBe("80px");
  expect(view.container.textContent).toBe("1");
  expect(layoutDone).toHaveBeenCalledTimes(1);
  expect(springDone).toHaveBeenCalledTimes(1);
});

it.each(["running", "paused"])(
  "preserves a %s game when autoStart is enabled",
  (mode) => {
    const { result, rerender } = renderHook(
      ({ autoStart }) => useGameLoop({ autoStart }),
      { initialProps: { autoStart: false } },
    );
    act(() => result.current.start());
    advance(160);
    if (mode === "paused") act(() => result.current.pause());
    const { frameCount, elapsedTime } = result.current;
    expect(frameCount).toBeGreaterThan(0);
    rerender({ autoStart: true });
    expect(result.current.frameCount).toBe(frameCount);
    expect(result.current.elapsedTime).toBe(elapsedTime);
    advance(160);
    if (mode === "paused") {
      expect(result.current.frameCount).toBe(frameCount);
      expect(result.current.elapsedTime).toBe(elapsedTime);
    } else {
      expect(result.current.frameCount).toBeGreaterThan(frameCount);
      expect(result.current.elapsedTime).toBeGreaterThan(elapsedTime);
    }
    act(() => result.current.stop());
    advance(160);
    expect(result.current.isRunning).toBe(false);
    rerender({ autoStart: false });
    rerender({ autoStart: true });
    advance(160);
    expect(result.current.isRunning).toBe(true);
    expect(result.current.frameCount).toBeGreaterThan(0);
  },
);
