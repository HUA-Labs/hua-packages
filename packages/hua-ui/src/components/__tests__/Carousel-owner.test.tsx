import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Carousel, type CarouselProps } from "../advanced/Carousel";

const children = ["Alpha", "Beta", "Gamma"].map((label) => (
  <p key={label}>{label}</p>
));
const selected = () =>
  screen
    .queryAllByRole("button", { name: /^슬라이드 [0-9]+$/ })
    .find((el) => el.getAttribute("aria-current") === "true");
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Carousel current content and control ownership", () => {
  it.each(["dots", "bars", "numbers"] as const)(
    "exposes %s pickers as a named native button group",
    (indicators) => {
      const changed = vi.fn();
      const { rerender } = render(
        <Carousel
          indicators={indicators}
          transitionDuration={0}
          onSlideChange={changed}
        >
          {children}
        </Carousel>,
      );
      const group = screen.getByRole("group", { name: "슬라이드 선택" });
      const pickers = [...group.querySelectorAll("button")];
      expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
      expect(screen.queryAllByRole("tab")).toHaveLength(0);
      expect(pickers.map((picker) => picker.tabIndex)).toEqual([0, 0, 0]);
      expect(pickers[0]).toHaveAttribute("aria-current", "true");
      expect(pickers[0]).toHaveAttribute("aria-disabled", "true");
      expect(pickers[0]).not.toBeDisabled();
      fireEvent.click(pickers[0]);
      expect(changed).not.toHaveBeenCalled();
      act(() => pickers[1].focus());
      fireEvent.click(pickers[1]);
      expect(changed).toHaveBeenCalledExactlyOnceWith(1);
      expect(pickers[1]).toHaveFocus();
      expect(pickers[1]).toHaveAttribute("aria-current", "true");
      expect(pickers[1]).toHaveAttribute("aria-disabled", "true");
      expect(pickers[0]).not.toHaveAttribute("aria-current");
      expect(pickers[0]).toHaveAttribute("aria-disabled", "false");
      rerender(<Carousel indicators="none">{children}</Carousel>);
      expect(
        screen.queryByRole("group", { name: "슬라이드 선택" }),
      ).not.toBeInTheDocument();
    },
  );
  it.each(["fade", "scale", "slide"] as const)(
    "clamps removed selection and restores from empty in %s",
    (transition) => {
      const changed = vi.fn();
      const view = (count: number) => (
        <Carousel
          transition={transition}
          transitionDuration={0}
          onSlideChange={changed}
        >
          {children.slice(0, count)}
        </Carousel>
      );
      const { rerender } = render(view(3));
      fireEvent.click(screen.getByRole("button", { name: "슬라이드 3" }));
      expect(selected()).toHaveAttribute("aria-label", "슬라이드 3");
      rerender(view(1));
      expect(selected()).toHaveAttribute("aria-label", "슬라이드 1");
      expect(
        screen.getByRole("button", { name: "다음 슬라이드" }),
      ).toBeDisabled();
      rerender(view(0));
      expect(selected()).toBeUndefined();
      expect(
        screen.getByRole("button", { name: "이전 슬라이드" }),
      ).toBeDisabled();
      rerender(view(3));
      expect(selected()).toHaveAttribute("aria-label", "슬라이드 1");
      expect(changed).toHaveBeenCalledTimes(1);
      expect(changed).toHaveBeenCalledWith(2);
    },
  );
  it("preserves logical position when clone topology changes", () => {
    const view = (transition: CarouselProps["transition"], loop = true) => (
      <Carousel transition={transition} loop={loop} transitionDuration={0}>
        {children}
      </Carousel>
    );
    const { rerender } = render(view("fade"));
    fireEvent.click(screen.getByRole("button", { name: "슬라이드 2" }));
    rerender(view("slide"));
    expect(selected()).toHaveAttribute("aria-label", "슬라이드 2");
    rerender(view("slide", false));
    expect(selected()).toHaveAttribute("aria-label", "슬라이드 2");
    rerender(view("scale"));
    expect(selected()).toHaveAttribute("aria-label", "슬라이드 2");
  });
  it("cancels an old cloned-slide jump when children change", () => {
    vi.useFakeTimers();
    const view = (count: number) => (
      <Carousel transitionDuration={100}>{children.slice(0, count)}</Carousel>
    );
    const { rerender, unmount } = render(view(3));
    fireEvent.click(screen.getByRole("button", { name: "이전 슬라이드" }));
    act(() => vi.advanceTimersByTime(100));
    rerender(view(1));
    act(() => vi.advanceTimersByTime(500));
    expect(selected()).toHaveAttribute("aria-label", "슬라이드 1");
    rerender(view(3));
    expect(selected()).toHaveAttribute("aria-label", "슬라이드 1");
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each(["previous", "next"] as const)(
    "normalizes %s clone before releasing normal-duration navigation",
    (direction) => {
      vi.useFakeTimers();
      const changed = vi.fn();
      render(
        <Carousel transitionDuration={500} onSlideChange={changed}>
          {children}
        </Carousel>,
      );
      if (direction === "next") {
        fireEvent.click(screen.getByRole("button", { name: "슬라이드 3" }));
        act(() => vi.advanceTimersByTime(600));
        changed.mockClear();
      }
      const arrow = screen.getByRole("button", {
        name: direction === "previous" ? "이전 슬라이드" : "다음 슬라이드",
      });
      fireEvent.click(arrow);
      act(() => vi.advanceTimersByTime(400));
      fireEvent.click(arrow); // still owned by the first transition
      expect(changed).toHaveBeenCalledTimes(1);
      act(() => vi.advanceTimersByTime(200));
      const region = screen.getByRole("region");
      const active = [...region.children].filter(
        (el) => (el as HTMLElement).style.transform === "translateX(0%)",
      );
      expect(active).toHaveLength(1);
      expect(active[0]).toHaveTextContent(
        direction === "previous" ? "Gamma" : "Alpha",
      );
      fireEvent.click(arrow);
      act(() => vi.advanceTimersByTime(1300));
      expect(selected()).toHaveAttribute("aria-label", "슬라이드 2");
      expect(changed.mock.calls.map(([index]) => index)).toEqual(
        direction === "previous" ? [2, 1] : [0, 1],
      );
      expect(vi.getTimerCount()).toBe(0);
    },
  );
  it("keeps immediate zero-duration loop navigation in the real slides", () => {
    vi.useFakeTimers();
    render(<Carousel transitionDuration={0}>{children}</Carousel>);
    fireEvent.click(screen.getByRole("button", { name: "이전 슬라이드" }));
    fireEvent.click(screen.getByRole("button", { name: "이전 슬라이드" }));
    expect(selected()).toHaveAttribute("aria-label", "슬라이드 2");
    expect(vi.getTimerCount()).toBe(0);
  });
  it("settles a loop clone and cancels timers at unmount", () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <Carousel transitionDuration={100}>{children}</Carousel>,
    );
    fireEvent.click(screen.getByRole("button", { name: "이전 슬라이드" }));
    expect(selected()).toHaveAttribute("aria-label", "슬라이드 3");
    act(() => vi.advanceTimersByTime(100));
    act(() => vi.advanceTimersByTime(100));
    act(() => vi.advanceTimersByTime(50));
    expect(selected()).toHaveAttribute("aria-label", "슬라이드 3");
    fireEvent.click(screen.getByRole("button", { name: "다음 슬라이드" }));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each(["dots", "bars", "numbers"] as const)(
    "never submits a surrounding form with %s controls",
    (indicators) => {
      const submit = vi.fn((e: React.FormEvent) => e.preventDefault());
      render(
        <form onSubmit={submit}>
          <Carousel
            transition="fade"
            transitionDuration={0}
            autoPlay
            interval={100000}
            showPlayPause
            indicators={indicators}
          >
            {children}
          </Carousel>
        </form>,
      );
      for (const button of document.querySelectorAll("button")) {
        expect(button).toHaveAttribute("type", "button");
        fireEvent.click(button);
      }
      expect(submit).not.toHaveBeenCalled();
    },
  );
  it("keeps manual pause across child updates and skips empty autoplay", () => {
    vi.useFakeTimers();
    const view = (count: number) => (
      <Carousel
        transition="fade"
        transitionDuration={0}
        autoPlay
        interval={100}
        showPlayPause
      >
        {children.slice(0, count)}
      </Carousel>
    );
    const { rerender } = render(view(3));
    fireEvent.click(screen.getByRole("button", { name: "일시정지" }));
    rerender(view(2));
    act(() => vi.advanceTimersByTime(500));
    expect(selected()).toHaveAttribute("aria-label", "슬라이드 1");
    expect(screen.getByRole("button", { name: "재생" })).toBeInTheDocument();
    rerender(view(0));
    fireEvent.click(screen.getByRole("button", { name: "재생" }));
    act(() => vi.advanceTimersByTime(500));
    expect(selected()).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("preserves non-loop boundaries and caller root ref/styles", () => {
    const ref = React.createRef<HTMLDivElement>();
    render(
      <Carousel
        ref={ref}
        loop={false}
        transitionDuration={0}
        style={{ height: 240 }}
        dot="w-full"
      >
        {children}
      </Carousel>,
    );
    expect(ref.current?.style.height).toBe("240px");
    expect(
      screen.getByRole("button", { name: "이전 슬라이드" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "슬라이드 3" }));
    expect(
      screen.getByRole("button", { name: "다음 슬라이드" }),
    ).toBeDisabled();
  });
});
