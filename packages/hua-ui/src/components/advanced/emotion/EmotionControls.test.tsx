import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmotionButton } from "./EmotionButton";
import { EmotionSelector } from "./EmotionSelector";

afterEach(cleanup);
const emotions = [
  { key: "joy", label: "Bright mood", icon: "smile" },
  { key: "calm", label: "Quiet mood", icon: "heart" },
];
describe("Emotion native selection controls", () => {
  it("uses a non-submit pressed button with content and caller overrides", () => {
    const { rerender } = render(
      <EmotionButton emotion="fallback" isSelected>
        Visible label
      </EmotionButton>,
    );
    expect(
      screen.getByRole("button", { name: "Visible label" }),
    ).toHaveAttribute("type", "button");
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
    rerender(
      <EmotionButton emotion="fallback" type="submit" aria-pressed={false} />,
    );
    expect(screen.getByRole("button", { name: "fallback" })).toHaveAttribute(
      "type",
      "submit",
    );
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
  });
  it.each(["button", "card", "chip"] as const)(
    "%s keeps selection controlled and uses non-submit named buttons",
    (variant) => {
      const select = vi.fn();
      const { rerender } = render(
        <EmotionSelector
          aria-label="Mood"
          emotions={emotions}
          variant={variant}
          selectedEmotion="joy"
          onEmotionSelect={select}
        />,
      );
      const bright = screen.getByRole("button", { name: "Bright mood" });
      const quiet = screen.getByRole("button", { name: "Quiet mood" });
      expect(bright).toHaveAttribute("aria-pressed", "true");
      expect(quiet).toHaveAttribute("type", "button");
      fireEvent.click(quiet);
      expect(select).toHaveBeenCalledExactlyOnceWith("calm");
      expect(quiet).toHaveAttribute("aria-pressed", "false");
      rerender(
        <EmotionSelector
          aria-label="Mood"
          emotions={emotions}
          variant={variant}
          selectedEmotion="calm"
          onEmotionSelect={select}
        />,
      );
      expect(
        screen.getByRole("button", { name: "Quiet mood" }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("group", { name: "Mood" })).toBeInTheDocument();
    },
  );
  it("associates each visible intensity label with its own controlled input", () => {
    const change = vi.fn();
    render(
      <>
        <EmotionSelector
          emotions={emotions}
          selectedEmotion="joy"
          showIntensity
          intensity={30}
          onIntensityChange={change}
        />
        <EmotionSelector
          emotions={emotions}
          selectedEmotion="calm"
          showIntensity
          intensity={70}
        />
      </>,
    );
    const inputs = screen.getAllByRole("slider", { name: "감정 강도" });
    expect(inputs[0].id).not.toBe(inputs[1].id);
    fireEvent.change(inputs[0], { target: { value: "40" } });
    expect(change).toHaveBeenCalledExactlyOnceWith(40);
    expect(inputs[0]).toHaveValue("30");
  });
});
