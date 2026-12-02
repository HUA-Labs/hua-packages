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

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe("Carousel focus pause and explicit restart", () => {
  function setup() {
    vi.useFakeTimers();
    const changed = vi.fn();
    const focus = vi.fn();
    const view = render(
      <>
        <button type="button">Outside</button>
        <Carousel
          autoPlay
          showPlayPause
          pauseOnHover={false}
          interval={100}
          transitionDuration={0}
          onSlideChange={changed}
          onFocusCapture={focus}
        >
          {[
            <input
              key="a"
              aria-label="Alpha"
              onFocus={(e) => e.stopPropagation()}
            />,
            <input key="b" aria-label="Beta" />,
          ]}
        </Carousel>
      </>,
    );
    const tick = () => act(() => vi.advanceTimersByTime(100));
    return { ...view, changed, focus, tick };
  }
  it("captures descendant focus once and stays stopped after blur until explicit play", () => {
    const { changed, focus, tick, unmount } = setup();
    act(() => screen.getByRole("textbox", { name: "Alpha" }).focus());
    expect(focus).toHaveBeenCalledTimes(1);
    tick();
    act(() => screen.getByRole("button", { name: "Outside" }).focus());
    tick();
    expect(changed).not.toHaveBeenCalled();
    const play = screen.getByRole("button", { name: "재생" });
    act(() => play.focus());
    fireEvent.click(play, { detail: 0 });
    tick();
    expect(changed).toHaveBeenCalledTimes(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("preserves pointer pause intent across focus then permits explicit restart", () => {
    const { changed, tick } = setup();
    const control = screen.getByRole("button", { name: "일시정지" });
    fireEvent.pointerDown(control, { button: 0 });
    act(() => control.focus());
    fireEvent.click(control, { detail: 1 });
    tick();
    expect(changed).not.toHaveBeenCalled();
    fireEvent.pointerDown(control, { button: 0 });
    fireEvent.click(control, { detail: 1 });
    tick();
    expect(changed).toHaveBeenCalledTimes(1);
  });
  it("does not carry a canceled pointer action into keyboard activation", () => {
    const { changed, tick } = setup();
    const control = screen.getByRole("button", { name: "일시정지" });
    fireEvent.pointerDown(control, { button: 0 });
    act(() => control.focus());
    fireEvent.pointerCancel(control);
    fireEvent.click(control, { detail: 0 });
    tick();
    expect(changed).toHaveBeenCalledTimes(1);
  });
  it("stops again on navigation focus after explicit restart", () => {
    const { changed, tick } = setup();
    const control = screen.getByRole("button", { name: "일시정지" });
    act(() => control.focus());
    fireEvent.click(control);
    tick();
    const previous = changed.mock.calls.length;
    act(() => screen.getByRole("button", { name: "다음 슬라이드" }).focus());
    tick();
    expect(changed).toHaveBeenCalledTimes(previous);
    fireEvent.click(screen.getByRole("button", { name: "다음 슬라이드" }));
    expect(changed).toHaveBeenCalledTimes(previous + 1);
    tick();
    expect(changed).toHaveBeenCalledTimes(previous + 1);
  });
});
