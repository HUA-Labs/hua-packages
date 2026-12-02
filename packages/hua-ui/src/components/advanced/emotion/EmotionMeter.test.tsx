import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EmotionMeter } from "./EmotionMeter";

afterEach(cleanup);
describe("EmotionMeter numeric display", () => {
  it("exposes its named value and default range", () => {
    render(<EmotionMeter value={75} />);
    const meter = screen.getByRole("meter", { name: "Emotion intensity" });
    expect(meter).toHaveAttribute("aria-valuenow", "75");
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "100");
    expect(meter.firstElementChild).toHaveStyle({ width: "75%" });
  });
  it("retains the numeric value with a custom maximum", () => {
    render(<EmotionMeter value={50} max={200} aria-label="Mood score" />);
    const meter = screen.getByRole("meter", { name: "Mood score" });
    expect(meter).toHaveAttribute("aria-valuenow", "50");
    expect(meter).toHaveAttribute("aria-valuemax", "200");
    expect(meter.firstElementChild).toHaveStyle({ width: "25%" });
  });
  it.each([
    [-10, 0],
    [125, 100],
  ])("matches the existing clamped visual for value%s", (value, bounded) => {
    render(<EmotionMeter value={value} />);
    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("aria-valuenow", String(bounded));
    expect(meter.firstElementChild).toHaveStyle({ width: `${bounded}%` });
  });
  it("updates the value while preserving ref, external naming and text overrides", () => {
    const ref = React.createRef<HTMLDivElement>();
    const { rerender } = render(
      <>
        <span id="mood-title">Current mood</span>
        <EmotionMeter
          value={75}
          ref={ref}
          aria-labelledby="mood-title"
          aria-valuetext="Steady"
        />
      </>,
    );
    const meter = screen.getByRole("meter", { name: "Current mood" });
    expect(ref.current).toBe(meter);
    expect(meter).toHaveAttribute("aria-valuetext", "Steady");
    rerender(
      <>
        <span id="mood-title">Current mood</span>
        <EmotionMeter
          value={30}
          ref={ref}
          aria-labelledby="mood-title"
          aria-valuetext="Lower"
        />
      </>,
    );
    expect(meter).toHaveAttribute("aria-valuenow", "30");
    expect(meter).toHaveAttribute("aria-valuetext", "Lower");
  });
});
