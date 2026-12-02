import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

let reduceMotionEnabled = false;
let reduceMotionHandler: ((enabled: boolean) => void) | undefined;
const removeListener = vi.fn();

vi.mock("react-native", () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: vi.fn(async () => reduceMotionEnabled),
    addEventListener: vi.fn(
      (
        eventName: "reduceMotionChanged",
        handler: (enabled: boolean) => void,
      ) => {
        expect(eventName).toBe("reduceMotionChanged");
        reduceMotionHandler = handler;
        return { remove: removeListener };
      },
    ),
  },
}));

import { AccessibilityInfo } from "react-native";
import {
  useReducedMotion,
  useReducedMotionState,
} from "../../hooks-native/useReducedMotion";

describe("native useReducedMotion", () => {
  beforeEach(() => {
    reduceMotionEnabled = false;
    reduceMotionHandler = undefined;
    removeListener.mockClear();
    vi.mocked(AccessibilityInfo.isReduceMotionEnabled)
      .mockReset()
      .mockImplementation(async () => reduceMotionEnabled);
    vi.mocked(AccessibilityInfo.addEventListener).mockClear();
  });

  it("resolves the initial AccessibilityInfo value", async () => {
    reduceMotionEnabled = true;
    const { result } = renderHook(() => useReducedMotionState());

    expect(result.current).toEqual({
      prefersReducedMotion: false,
      isReady: false,
    });

    await waitFor(() => {
      expect(result.current).toEqual({
        prefersReducedMotion: true,
        isReady: true,
      });
    });
    expect(AccessibilityInfo.isReduceMotionEnabled).toHaveBeenCalledTimes(1);
  });

  it("updates when reduceMotionChanged fires", async () => {
    reduceMotionEnabled = false;
    const { result } = renderHook(() => useReducedMotionState());

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });

    act(() => {
      reduceMotionHandler?.(true);
    });

    expect(result.current).toEqual({
      prefersReducedMotion: true,
      isReady: true,
    });
  });

  it("returns the boolean preference from the shorthand hook", async () => {
    reduceMotionEnabled = true;
    const { result } = renderHook(() => useReducedMotion());

    await waitFor(() => {
      expect(result.current).toBe(true);
    });
  });

  it.each([true, false])(
    "keeps the latest event (%s) when the initial query resolves afterward",
    async (latest) => {
      let resolveInitial!: (enabled: boolean) => void;
      vi.mocked(AccessibilityInfo.isReduceMotionEnabled).mockReturnValueOnce(
        new Promise<boolean>((resolve) => {
          resolveInitial = resolve;
        }),
      );
      const { result } = renderHook(() => useReducedMotionState());

      act(() => {
        reduceMotionHandler?.(!latest);
        reduceMotionHandler?.(latest);
      });
      await act(async () => {
        resolveInitial(!latest);
      });

      expect(result.current).toEqual({
        prefersReducedMotion: latest,
        isReady: true,
      });
    },
  );

  it("subscribes before querying the initial snapshot", async () => {
    vi.mocked(AccessibilityInfo.isReduceMotionEnabled).mockImplementationOnce(
      async () => {
        reduceMotionHandler?.(true);
        return false;
      },
    );
    const { result } = renderHook(() => useReducedMotionState());
    await act(async () => {});
    expect(result.current).toEqual({
      prefersReducedMotion: true,
      isReady: true,
    });
  });

  it.each([false, true])(
    "handles initial-query rejection after event=%s",
    async (emitEvent) => {
      let rejectInitial!: (reason: Error) => void;
      vi.mocked(AccessibilityInfo.isReduceMotionEnabled).mockReturnValueOnce(
        new Promise<boolean>((_, reject) => {
          rejectInitial = reject;
        }),
      );
      const { result } = renderHook(() => useReducedMotionState());
      if (emitEvent)
        act(() => {
          reduceMotionHandler?.(true);
        });
      await act(async () => {
        rejectInitial(new Error("unavailable"));
      });
      expect(result.current).toEqual({
        prefersReducedMotion: emitEvent,
        isReady: true,
      });
    },
  );

  it("ignores the previous subscription and query after StrictMode cleanup", async () => {
    let resolveFirst!: (enabled: boolean) => void;
    vi.mocked(AccessibilityInfo.isReduceMotionEnabled)
      .mockReturnValueOnce(
        new Promise<boolean>((resolve) => {
          resolveFirst = resolve;
        }),
      )
      .mockResolvedValueOnce(true);
    const { result } = renderHook(() => useReducedMotionState(), {
      reactStrictMode: true,
    });
    await waitFor(() => expect(result.current.prefersReducedMotion).toBe(true));
    const oldHandler = vi.mocked(AccessibilityInfo.addEventListener).mock
      .calls[0][1];
    await act(async () => {
      oldHandler(false);
      resolveFirst(false);
    });
    expect(result.current).toEqual({
      prefersReducedMotion: true,
      isReady: true,
    });
    expect(removeListener).toHaveBeenCalledTimes(1);
  });

  it("removes the native subscription on unmount", async () => {
    reduceMotionEnabled = false;
    const { unmount } = renderHook(() => useReducedMotionState());

    await waitFor(() => {
      expect(AccessibilityInfo.addEventListener).toHaveBeenCalled();
    });

    unmount();
    expect(removeListener).toHaveBeenCalledTimes(1);
  });
});
