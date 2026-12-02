import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Marquee } from "../Marquee";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup(props: Partial<React.ComponentProps<typeof Marquee>> = {}) {
  const view = render(
    <>
      <Marquee gradient={false} {...props}>
        <a href="#one">One</a>
        <a href="#two">Two</a>
      </Marquee>
      <button>Outside</button>
    </>,
  );
  const outer = view.container.firstElementChild as HTMLDivElement;
  const track = outer.firstElementChild as HTMLDivElement;
  const original = track.firstElementChild!;
  return {
    ...view,
    outer,
    track,
    original,
    links: original.querySelectorAll("a"),
    outside: view.getByRole("button"),
  };
}

describe("Marquee interaction pause ownership", () => {
  it("pauses for original focus and resumes after focus leaves", () => {
    const v = setup({ pauseOnHover: false });
    act(() => v.links[0].focus());
    // jsdom has no geometry: public browser proof owns visibility.
    // Focus still pauses when the measured viewport has no layout yet.
    expect(v.track.style.animationPlayState).toBe("paused");
    act(() => v.outside.focus());
    expect(v.track.style.animationPlayState).toBe("running");
    expect(v.track.style.translate).toBe("");
  });
  it("keeps focus ownership between original links and preserves callbacks", () => {
    const onFocusCapture = vi.fn();
    const onBlurCapture = vi.fn();
    const v = setup({ onFocusCapture, onBlurCapture });
    act(() => v.links[0].focus());
    act(() => v.links[1].focus());
    expect(v.track.style.animationPlayState).toBe("paused");
    expect(onFocusCapture).toHaveBeenCalledTimes(2);
    expect(onBlurCapture).toHaveBeenCalledTimes(1);
  });
  it("preserves focus pause when animation direction and duration change", () => {
    const view = render(
      <Marquee gradient={false} direction="left">
        <a href="#one">One</a>
      </Marquee>,
    );
    const track = view.container.firstElementChild!
      .firstElementChild as HTMLElement;
    const link = track.firstElementChild!.querySelector("a")!;
    act(() => link.focus());
    view.rerender(
      <Marquee gradient={false} direction="right" speed={80} gap={24}>
        <a href="#one">One</a>
      </Marquee>,
    );
    expect(document.activeElement).toBe(link);
    expect(getComputedStyle(track).animationPlayState).toBe("paused");
    expect(track.style.animationName).toBe("marquee-right");
  });
  it("does not discard click pause when hover leaves", () => {
    const v = setup({ pauseOnClick: true });
    fireEvent.mouseEnter(v.outer);
    fireEvent.click(v.outer);
    fireEvent.mouseLeave(v.outer);
    expect(v.track.style.animationPlayState).toBe("paused");
    fireEvent.click(v.outer);
    expect(v.track.style.animationPlayState).toBe("running");
  });
  it("keeps focus paused when click pause is toggled off", () => {
    const v = setup({ pauseOnHover: false, pauseOnClick: true });
    act(() => v.links[0].focus());
    fireEvent.click(v.outer);
    fireEvent.click(v.outer);
    expect(v.track.style.animationPlayState).toBe("paused");
    act(() => v.outside.focus());
    expect(v.track.style.animationPlayState).toBe("running");
  });
  it("holds a mouse target through click even after mouse-up outside", () => {
    vi.useFakeTimers();
    const down = vi.fn();
    const v = setup({ pauseOnHover: false, onMouseDownCapture: down });
    fireEvent.mouseDown(v.links[0]);
    expect(down).toHaveBeenCalledTimes(1);
    expect(v.track.style.animationPlayState).toBe("paused");
    fireEvent.mouseUp(window);
    expect(v.track.style.animationPlayState).toBe("paused");
    act(() => vi.runAllTimers());
    expect(v.track.style.animationPlayState).toBe("running");
  });
  it("keeps clone links outside Tab and rejects explicit hidden focus", () => {
    const v = setup({ pauseOnHover: false });
    const clone = v.track.lastElementChild!;
    const link = clone.querySelector("a")!;
    expect(clone.getAttribute("aria-hidden")).toBe("true");
    expect(link.tabIndex).toBe(-1);
    act(() => link.focus());
    expect(document.activeElement).not.toBe(link);
    expect(v.track.style.animationPlayState).toBe("running");
  });
  it("releases after caller mouseup stops propagation without changing that decision", () => {
    vi.useFakeTimers();
    const bubble = vi.fn();
    window.addEventListener("mouseup", bubble);
    const onMouseUp = vi.fn((event: React.MouseEvent) =>
      event.stopPropagation(),
    );
    const v = setup({ pauseOnHover: false, onMouseUp });
    fireEvent.mouseDown(v.links[0]);
    fireEvent.mouseUp(v.links[0]);
    expect(onMouseUp).toHaveBeenCalledTimes(1);
    expect(bubble).not.toHaveBeenCalled();
    expect(v.track.style.animationPlayState).toBe("paused");
    act(() => vi.runAllTimers());
    expect(v.track.style.animationPlayState).toBe("running");
    window.removeEventListener("mouseup", bubble);
  });
  it("releases after descendant capture stops mouseup", () => {
    vi.useFakeTimers();
    const view = render(
      <Marquee gradient={false} pauseOnHover={false}>
        <a href="#one" onMouseUpCapture={(event) => event.stopPropagation()}>
          One
        </a>
      </Marquee>,
    );
    const track = view.container.firstElementChild!
      .firstElementChild as HTMLElement;
    const link = track.firstElementChild!.querySelector("a")!;
    fireEvent.mouseDown(link);
    fireEvent.mouseUp(link);
    expect(track.style.animationPlayState).toBe("paused");
    act(() => vi.runAllTimers());
    expect(track.style.animationPlayState).toBe("running");
  });
  it("keeps deferred release when caller changes the axis on stopped mouseup", () => {
    vi.useFakeTimers();
    function Caller() {
      const [direction, setDirection] = React.useState<"left" | "up">("left");
      return (
        <Marquee
          direction={direction}
          gradient={false}
          pauseOnHover={false}
          onMouseUp={(event) => {
            event.stopPropagation();
            setDirection("up");
          }}
        >
          <a href="#one">One</a>
        </Marquee>
      );
    }
    const view = render(<Caller />);
    const track = view.container.firstElementChild!
      .firstElementChild as HTMLElement;
    const link = track.firstElementChild!.querySelector("a")!;
    fireEvent.mouseDown(link);
    fireEvent.mouseUp(link);
    expect(track.style.animationName).toBe("marquee-up");
    expect(vi.getTimerCount()).toBe(1);
    act(() => vi.runAllTimers());
    expect(track.style.animationPlayState).toBe("running");
  });
  it("cancels captured release when caller unmounts during stopped mouseup", () => {
    vi.useFakeTimers();
    const release = vi.fn();
    function Caller() {
      const [show, setShow] = React.useState(true);
      return (
        show && (
          <Marquee
            ref={() => release}
            gradient={false}
            pauseOnHover={false}
            onMouseUp={(event) => {
              event.stopPropagation();
              setShow(false);
            }}
          >
            <a href="#one">One</a>
          </Marquee>
        )
      );
    }
    const view = render(<Caller />);
    const link = view.container.querySelector("a")!;
    fireEvent.mouseDown(link);
    fireEvent.mouseUp(link);
    expect(release).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    fireEvent.mouseUp(window);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("preserves the stable outer React19 ref and returned cleanup", () => {
    const release = vi.fn();
    const ref = vi.fn(() => release);
    const v = setup({ ref });
    act(() => v.links[0].focus());
    act(() => v.outside.focus());
    expect(ref).toHaveBeenCalledTimes(1);
    v.unmount();
    expect(release).toHaveBeenCalledTimes(1);
  });
  it("removes pending pointer release and listeners on unmount", () => {
    vi.useFakeTimers();
    const v = setup({ pauseOnHover: false });
    fireEvent.mouseDown(v.links[0]);
    fireEvent.mouseUp(window);
    expect(vi.getTimerCount()).toBe(1);
    v.unmount();
    expect(vi.getTimerCount()).toBe(0);
    fireEvent.mouseUp(window);
    expect(vi.getTimerCount()).toBe(0);
  });
});
