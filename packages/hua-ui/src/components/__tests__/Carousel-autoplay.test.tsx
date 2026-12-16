import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Carousel } from "../advanced/Carousel";
const children = [
  <p key="a">Alpha</p>,
  <p key="b">Beta</p>,
  <p key="c">Gamma</p>,
];
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe("Carousel live autoplay inputs", () => {
  it("starts after enabling the initially disabled prop and stops on withdrawal", () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const view = (enabled: boolean) => (
      <Carousel
        autoPlay={enabled}
        interval={100}
        transitionDuration={0}
        onSlideChange={changed}
      >
        {children}
      </Carousel>
    );
    const { rerender, unmount } = render(view(false));
    act(() => vi.advanceTimersByTime(100));
    expect(changed).not.toHaveBeenCalled();
    rerender(view(true));
    act(() => vi.advanceTimersByTime(100));
    expect(changed).toHaveBeenCalledTimes(1);
    rerender(view(false));
    act(() => vi.advanceTimersByTime(300));
    expect(changed).toHaveBeenCalledTimes(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each([true, false])(
    "uses the current pause option after entering with %s",
    (initialPause) => {
      vi.useFakeTimers();
      const changed = vi.fn();
      const view = (pause: boolean) => (
        <Carousel
          autoPlay
          pauseOnHover={pause}
          interval={100}
          transitionDuration={0}
          onSlideChange={changed}
        >
          {children}
        </Carousel>
      );
      const { rerender } = render(view(initialPause));
      fireEvent.pointerOver(screen.getByRole("region"), {
        pointerType: "mouse",
      });
      act(() => vi.advanceTimersByTime(100));
      expect(changed).toHaveBeenCalledTimes(initialPause ? 0 : 1);
      changed.mockClear();
      rerender(view(!initialPause));
      act(() => vi.advanceTimersByTime(100));
      expect(changed).toHaveBeenCalledTimes(initialPause ? 1 : 0);
      changed.mockClear();
      fireEvent.pointerOut(screen.getByRole("region"), {
        pointerType: "mouse",
      });
      act(() => vi.advanceTimersByTime(100));
      expect(changed).toHaveBeenCalledTimes(1);
    },
  );
  it("does not latch hover on a touch tap followed by compatibility mouse events", () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    render(
      <Carousel
        autoPlay
        interval={100}
        transitionDuration={0}
        onSlideChange={changed}
      >
        {children}
      </Carousel>,
    );
    const region = screen.getByRole("region");
    fireEvent.pointerOver(region, { pointerType: "touch" });
    fireEvent.pointerOut(region, { pointerType: "touch" });
    fireEvent.mouseEnter(region);
    act(() => vi.advanceTimersByTime(100));
    expect(changed).toHaveBeenCalledTimes(1);
  });
  it("keeps explicit manual pause through the autoplay prop cycle", () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const view = (enabled: boolean) => (
      <Carousel
        autoPlay={enabled}
        showPlayPause
        interval={100}
        transitionDuration={0}
        onSlideChange={changed}
      >
        {children}
      </Carousel>
    );
    const { rerender } = render(view(true));
    fireEvent.click(screen.getByRole("button", { name: "일시정지" }));
    rerender(view(false));
    rerender(view(true));
    act(() => vi.advanceTimersByTime(300));
    expect(changed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "재생" }));
    act(() => vi.advanceTimersByTime(100));
    expect(changed).toHaveBeenCalledTimes(1);
  });
});
