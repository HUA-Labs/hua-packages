import React, { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmotionButton } from "../EmotionButton";
import { EmotionSelector } from "../EmotionSelector";
import { EmotionMeter } from "../EmotionMeter";
import { EmotionAnalysis } from "../EmotionAnalysis";

describe("legacy Emotion native controls", () => {
  it("uses children and pressed state without submitting the containing form", async () => {
    const submit = vi.fn((event) => event.preventDefault());
    render(
      <form onSubmit={submit}>
        <EmotionButton emotion="🙂" isSelected>
          평온
        </EmotionButton>
      </form>,
    );
    await userEvent.click(screen.getByRole("button", { name: "평온" }));
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
    expect(submit).not.toHaveBeenCalled();
  });

  it("preserves explicit submit and caller ARIA overrides", async () => {
    const submit = vi.fn((event) => event.preventDefault());
    render(
      <form onSubmit={submit}>
        <EmotionButton emotion="保存" type="submit" aria-pressed="mixed" />
      </form>,
    );
    await userEvent.click(screen.getByRole("button"));
    expect(submit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "mixed");
  });

  it("preserves disabled and click cancellation", async () => {
    const submit = vi.fn();
    const click = vi.fn((event) => event.preventDefault());
    const view = render(
      <form onSubmit={submit}>
        <EmotionButton emotion="save" type="submit" disabled onClick={click} />
      </form>,
    );
    await userEvent.click(screen.getByRole("button"));
    expect(click).not.toHaveBeenCalled();
    view.rerender(
      <form onSubmit={submit}>
        <EmotionButton emotion="save" type="submit" onClick={click} />
      </form>,
    );
    await userEvent.click(screen.getByRole("button"));
    expect(click).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
  });

  it("keeps the caller ref, cleanup and style winner", () => {
    const cleanup = vi.fn();
    const ref = vi.fn(() => cleanup);
    const view = render(
      <EmotionButton
        ref={ref}
        emotion="calm"
        dot="w-8"
        style={{ width: 70 }}
      />,
    );
    expect(ref).toHaveBeenCalledWith(screen.getByRole("button"));
    expect(screen.getByRole("button")).toHaveStyle({ width: "70px" });
    view.unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  for (const variant of ["button", "card", "chip"] as const) {
    it(`${variant} supports controlled keyboard selection without submit`, async () => {
      const submit = vi.fn((event) => event.preventDefault());
      function Example() {
        const [selected, setSelected] = useState("calm");
        return (
          <form onSubmit={submit}>
            <EmotionSelector
              variant={variant}
              selectedEmotion={selected}
              onEmotionSelect={setSelected}
              emotions={[
                { key: "calm", label: "평온" },
                { key: "focused", label: "집중" },
              ]}
            />
          </form>
        );
      }
      render(<Example />);
      const group = screen.getByRole("group");
      const first = within(group).getByRole("button", { name: "평온" });
      const second = within(group).getByRole("button", { name: "집중" });
      const user = userEvent.setup();
      await user.tab();
      await user.tab();
      await user.keyboard("{Enter}");
      expect(second).toHaveAttribute("aria-pressed", "true");
      await user.tab({ shift: true });
      await user.keyboard(" ");
      expect(first).toHaveAttribute("aria-pressed", "true");
      expect(second).toHaveAttribute("aria-pressed", "false");
      expect(submit).not.toHaveBeenCalled();
    });
  }

  it("associates each visible intensity label with its own controlled slider", () => {
    const change = vi.fn();
    render(
      <>
        <EmotionSelector
          selectedEmotion="calm"
          showIntensity
          onIntensityChange={change}
        />
        <EmotionSelector selectedEmotion="calm" showIntensity />
      </>,
    );
    const sliders = screen.getAllByRole("slider", { name: "감정 강도" });
    expect(sliders[0].id).not.toBe(sliders[1].id);
    fireEvent.change(sliders[0], { target: { value: "70" } });
    expect(change).toHaveBeenCalledWith(70);
  });

  it("reports custom max and bounds the numeric meter value with the fill", () => {
    const view = render(<EmotionMeter value={250} max={200} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "200");
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuemax", "200");
    expect(screen.getByRole("meter").firstChild).toHaveStyle({ width: "100%" });
    view.rerender(<EmotionMeter value={-5} max={200} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "0");
  });

  it("keeps the meter caller name and style", () => {
    render(
      <EmotionMeter value={50} aria-label="Energy" style={{ height: 20 }} />,
    );
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveStyle({
      height: "20px",
    });
  });

  for (const layout of ["detailed", "compact", "card"] as const) {
    it(`exposes the composed primary meter in ${layout} Analysis`, () => {
      render(
        <EmotionAnalysis
          primaryEmotion={{ name: "평온", intensity: 65 }}
          layout={layout}
        />,
      );
      expect(
        screen.getByRole("meter", { name: "Emotion intensity" }),
      ).toHaveAttribute("aria-valuenow", "65");
    });
  }

  it("preserves the Analysis showMeter opt-out", () => {
    render(
      <EmotionAnalysis
        primaryEmotion={{ name: "평온", intensity: 65 }}
        showMeter={false}
      />,
    );
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
    expect(screen.getByText("평온")).toBeInTheDocument();
  });
});
