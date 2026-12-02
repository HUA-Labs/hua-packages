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

const children = ["Alpha", "Beta", "Gamma"].map((label) => (
  <label key={label}>
    {label}
    <input aria-label={label} />
  </label>
));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Carousel slide focus ownership", () => {
  it.each(["slide", "fade", "scale"] as const)(
    "exposes only current original content in %s",
    (transition) => {
      render(
        <Carousel transition={transition} transitionDuration={0}>
          {children}
        </Carousel>,
      );
      const region = screen.getByRole("region");
      const slides = () => [
        ...region.querySelectorAll("[data-carousel-slide]"),
      ];
      expect(slides()).toHaveLength(transition === "slide" ? 5 : 3);
      expect(
        slides().filter((slide) => !slide.hasAttribute("inert")),
      ).toHaveLength(1);
      expect(
        screen
          .getAllByRole("textbox")
          .map((node) => node.getAttribute("aria-label")),
      ).toEqual(["Alpha"]);
      fireEvent.click(screen.getByRole("button", { name: "다음 슬라이드" }));
      expect(
        screen
          .getAllByRole("textbox")
          .map((node) => node.getAttribute("aria-label")),
      ).toEqual(["Beta"]);
      expect(
        slides().every(
          (slide) =>
            slide.hasAttribute("inert") ===
            (slide.getAttribute("aria-hidden") === "true"),
        ),
      ).toBe(true);
    },
  );

  it("leaves input arrows to the input and keeps region shortcuts", () => {
    const changed = vi.fn();
    render(
      <Carousel transitionDuration={0} onSlideChange={changed}>
        {children}
      </Carousel>,
    );
    const input = screen.getByRole("textbox", { name: "Alpha" });
    act(() => input.focus());
    fireEvent.keyDown(input, { key: "ArrowRight" });
    expect(changed).not.toHaveBeenCalled();
    expect(input).toHaveFocus();
    const region = screen.getByRole("region");
    act(() => region.focus());
    fireEvent.keyDown(region, { key: "ArrowRight" });
    expect(changed).toHaveBeenCalledExactlyOnceWith(1);
    expect(region).toHaveFocus();
  });

  it("keeps loop clones inert through normalization", () => {
    vi.useFakeTimers();
    render(<Carousel transitionDuration={500}>{children}</Carousel>);
    fireEvent.click(screen.getByRole("button", { name: "이전 슬라이드" }));
    const slides = screen
      .getByRole("region")
      .querySelectorAll("[data-carousel-slide]");
    expect(slides[0]).toHaveAttribute("inert");
    expect(slides[4]).toHaveAttribute("inert");
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    act(() => vi.advanceTimersByTime(500));
    expect(
      screen
        .getAllByRole("textbox")
        .map((node) => node.getAttribute("aria-label")),
    ).toEqual(["Gamma"]);
    expect(slides[3]).not.toHaveAttribute("inert");
  });

  it("stops automatic navigation while content is focused", () => {
    vi.useFakeTimers();
    render(
      <Carousel autoPlay interval={100} transitionDuration={0}>
        {children}
      </Carousel>,
    );
    act(() => screen.getByRole("textbox", { name: "Alpha" }).focus());
    act(() => vi.advanceTimersByTime(100));
    expect(screen.getByRole("textbox", { name: "Alpha" })).toHaveFocus();
    expect(
      screen.queryByRole("textbox", { name: "Beta" }),
    ).not.toBeInTheDocument();
  });
});
