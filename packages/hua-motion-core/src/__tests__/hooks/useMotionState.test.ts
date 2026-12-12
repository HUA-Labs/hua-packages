import { StrictMode, useEffect, useRef } from "react";
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useMotionState } from "../../hooks/useMotionState";
import { flushRAF, rafCallbacks } from "../setup";

function clock() {
  const now = vi.spyOn(performance, "now").mockReturnValue(0);
  return (time: number) => {
    now.mockReturnValue(time);
    act(flushRAF);
  };
}

it("advances on first play, freezes on pause and replays after completion", () => {
  const frame = clock();
  const { result, unmount } = renderHook(() =>
    useMotionState({ duration: 200 }),
  );
  act(() => result.current.play());
  frame(0);
  frame(50);
  expect(result.current.progress).toBe(25);
  act(() => result.current.play());
  expect(rafCallbacks.size).toBe(1);
  frame(100);
  expect(result.current.elapsed).toBe(100);
  act(() => result.current.pause());
  expect(rafCallbacks.size).toBe(0);
  frame(600);
  expect(result.current.progress).toBe(50);
  act(() => result.current.play());
  frame(650);
  expect(result.current.remaining).toBe(50);
  frame(700);
  expect(result.current).toMatchObject({ state: "completed", progress: 100 });
  expect(rafCallbacks.size).toBe(0);
  act(() => result.current.play());
  frame(750);
  frame(800);
  expect(result.current.progress).toBe(25);
  unmount();
  expect(rafCallbacks.size).toBe(0);
});

it("uses one current frame across direct state changes, options and stop", () => {
  const frame = clock();
  const { result, rerender } = renderHook(
    (duration) =>
      useMotionState({ duration, delay: 20, direction: "reverse", loop: true }),
    { initialProps: 200 },
  );
  act(() => result.current.setState("playing"));
  frame(10);
  frame(20);
  expect(result.current.progress).toBe(100);
  rerender(100);
  expect(rafCallbacks.size).toBe(1);
  frame(80);
  expect(result.current.progress).toBe(50);
  frame(130);
  expect(result.current.progress).toBe(100);
  expect(rafCallbacks.size).toBe(1);
  act(() => result.current.setState("error"));
  expect(rafCallbacks.size).toBe(0);
  act(() => result.current.play());
  frame(150);
  act(() => result.current.stop());
  expect(result.current).toMatchObject({
    state: "idle",
    progress: 0,
    elapsed: 0,
  });
  expect(rafCallbacks.size).toBe(0);
});

it("cancels auto playback on reset and respects a paused seek", () => {
  const frame = clock();
  const { result } = renderHook(() =>
    useMotionState({ autoStart: true, duration: 200, delay: 20 }),
  );
  frame(10);
  frame(70);
  act(() => result.current.pause());
  frame(110);
  act(() => result.current.seek(60));
  act(() => result.current.play());
  frame(130);
  expect(result.current.progress).toBe(70);
  act(() => result.current.reset());
  expect(result.current.state).toBe("idle");
  expect(rafCallbacks.size).toBe(0);
});

it("retires the old callback on direction change and ignores it after unmount", () => {
  const frame = clock();
  const { result, unmount } = renderHook(() =>
    useMotionState({
      initialState: "playing",
      showOnMount: true,
      duration: 200,
    }),
  );
  frame(10);
  frame(60);
  const [previous] = rafCallbacks.values();
  act(() => result.current.reverse());
  act(() => previous(80));
  expect(rafCallbacks.size).toBe(1);
  frame(80);
  expect(result.current.progress).toBe(15);
  const [pending] = rafCallbacks.values();
  unmount();
  act(() => pending(90));
  expect(rafCallbacks.size).toBe(0);
});

it("honors playing from the first mount effect exactly once in StrictMode", () => {
  const frame = clock();
  const { result, unmount } = renderHook(
    () => {
      const motion = useMotionState({ duration: 500 });
      const initial = useRef(motion.setState);
      useEffect(() => initial.current("playing"), []);
      return motion;
    },
    { wrapper: StrictMode },
  );
  expect(rafCallbacks.size).toBe(1);
  frame(0);
  frame(150);
  expect(result.current).toMatchObject({ state: "playing", progress: 30 });
  expect(rafCallbacks.size).toBe(1);
  unmount();
  expect(rafCallbacks.size).toBe(0);
});

it("anchors reversal at the paused seek position until reverse completion", () => {
  const frame = clock();
  const { result } = renderHook(() =>
    useMotionState({ duration: 1000, delay: 20 }),
  );
  act(() => result.current.play());
  frame(0);
  frame(100);
  act(() => {
    result.current.pause();
    result.current.seek(20);
    result.current.reverse();
  });
  frame(600);
  expect(result.current).toMatchObject({
    state: "paused",
    direction: "reverse",
    progress: 20,
    elapsed: 800,
    remaining: 200,
  });
  act(() => result.current.play());
  frame(650);
  expect(result.current.progress).toBe(15);
  frame(800);
  expect(result.current).toMatchObject({ state: "completed", progress: 0 });
  expect(rafCallbacks.size).toBe(0);
});
