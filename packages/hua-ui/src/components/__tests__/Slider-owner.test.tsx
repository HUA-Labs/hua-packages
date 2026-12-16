import React from "react";
import { describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Slider } from "../Slider";

describe("Slider input owner", () => {
  it("keeps first-input callback setup stable while the upper thumb receives focus and changes", () => {
    const cleanup = vi.fn();
    const onValueChange = vi.fn();
    const ref = vi.fn((node: HTMLInputElement | null) => {
      if (!node) return;
      node.focus();
      return cleanup;
    });
    const { unmount } = render(
      <Slider
        ref={ref}
        defaultValue={[20, 80]}
        aria-label="Range"
        onValueChange={onValueChange}
      />,
    );
    const [first, second] = screen.getAllByRole("slider");
    expect(document.activeElement).toBe(first);
    act(() => second.focus());
    expect(document.activeElement).toBe(second);
    fireEvent.change(second, { target: { value: "81" } });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith([20, 81]);
    expect(first).toHaveValue("20");
    expect(second).toHaveValue("81");
    expect(document.activeElement).toBe(second);
    expect(ref).toHaveBeenCalledTimes(1);
    expect(ref).toHaveBeenCalledWith(first);
    expect(cleanup).not.toHaveBeenCalled();
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("replaces a callback ref on the same first native input and cleans each once", () => {
    const firstCleanup = vi.fn();
    const secondCleanup = vi.fn();
    const firstRef = vi.fn((node: HTMLInputElement | null) => {
      if (node) return firstCleanup;
    });
    const secondRef = vi.fn((node: HTMLInputElement | null) => {
      if (node) return secondCleanup;
    });
    const view = (ref: React.Ref<HTMLInputElement>) => (
      <Slider ref={ref} defaultValue={[20, 80]} aria-label="Range" />
    );
    const { rerender, unmount } = render(view(firstRef));
    const first = screen.getAllByRole("slider")[0];
    rerender(view(secondRef));
    expect(screen.getAllByRole("slider")[0]).toBe(first);
    expect(firstRef).toHaveBeenCalledTimes(1);
    expect(firstCleanup).toHaveBeenCalledTimes(1);
    expect(secondRef).toHaveBeenCalledTimes(1);
    expect(secondRef).toHaveBeenCalledWith(first);
    expect(secondCleanup).not.toHaveBeenCalled();
    unmount();
    expect(secondCleanup).toHaveBeenCalledTimes(1);
  });

  it("blocks only range mutation keys when readOnly and preserves caller cancellation", () => {
    const onKeyDown = vi.fn();
    const { rerender } = render(
      <Slider defaultValue={35} readOnly onKeyDown={onKeyDown} />,
    );
    const input = screen.getByRole("slider");
    for (const key of [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Home",
      "End",
      "PageUp",
      "PageDown",
    ]) {
      expect(fireEvent.keyDown(input, { key })).toBe(false);
    }
    expect(fireEvent.keyDown(input, { key: "Tab" })).toBe(true);
    expect(fireEvent.keyDown(input, { key: "Tab", shiftKey: true })).toBe(true);
    expect(fireEvent.keyDown(input, { key: "a" })).toBe(true);
    expect(onKeyDown).toHaveBeenCalledTimes(11);
    expect(input).toHaveValue("35");
    rerender(
      <Slider
        defaultValue={35}
        readOnly
        onKeyDown={(event) => event.preventDefault()}
      />,
    );
    expect(fireEvent.keyDown(input, { key: "Tab" })).toBe(false);
  });

  it("uses uncontrolled defaults, updates once and resets without notifying", async () => {
    const onValueChange = vi.fn();
    render(
      <form>
        <Slider
          defaultValue={40}
          showLabel
          label="Volume"
          onValueChange={onValueChange}
        />
        <button type="reset">Reset</button>
      </form>,
    );
    const input = screen.getByRole("slider", { name: "Volume" });
    expect(input).toHaveValue("40");
    fireEvent.change(input, { target: { value: "41" } });
    expect(input).toHaveValue("41");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(41);
    await act(async () => {
      fireEvent.reset(input.closest("form")!);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(input).toHaveValue("40");
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });
  it("preserves canceled reset and explicit controlled refusal", async () => {
    const { rerender } = render(
      <form onReset={(event) => event.preventDefault()}>
        <Slider defaultValue={40} aria-label="Volume" />
      </form>,
    );
    const input = screen.getByRole("slider");
    fireEvent.change(input, { target: { value: "50" } });
    await act(async () => {
      fireEvent.reset(input.closest("form")!);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(input).toHaveValue("50");
    rerender(<Slider value={30} onValueChange={() => {}} aria-label="Fixed" />);
    fireEvent.change(screen.getByRole("slider"), { target: { value: "40" } });
    expect(screen.getByRole("slider")).toHaveValue("30");
  });
  it("keeps array cardinality, stable native refs and unique IDs", () => {
    const ref = React.createRef<HTMLInputElement>();
    const onValueChange = vi.fn();
    render(
      <Slider
        id="range"
        ref={ref}
        defaultValue={[20, 80]}
        showLabel
        label="Price"
        onValueChange={onValueChange}
      />,
    );
    const inputs = screen.getAllByRole("slider", { name: "Price" });
    expect(ref.current).toBe(inputs[0]);
    expect(inputs[0].id).not.toBe(inputs[1].id);
    fireEvent.change(inputs[0], { target: { value: "30" } });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith([30, 80]);
    expect(inputs[0]).toHaveValue("30");
    expect(inputs[1]).toHaveValue("80");
    expect(inputs[0].style.clipPath).not.toBe(inputs[1].style.clipPath);
  });
  it("composes focus/blur and preserves caller names/key cancellation", () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const onKeyDown = vi.fn((event) => event.preventDefault());
    render(
      <Slider
        label="Visible"
        showLabel
        aria-label="Explicit"
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
      />,
    );
    const input = screen.getByRole("slider", { name: "Explicit" });
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowRight" });
    fireEvent.blur(input);
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });
  it("keeps readOnly and disabled changes non-mutating", () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <Slider defaultValue={35} readOnly onValueChange={onValueChange} />,
    );
    fireEvent.change(screen.getByRole("slider"), { target: { value: "36" } });
    expect(onValueChange).not.toHaveBeenCalled();
    rerender(<Slider value={45} disabled onValueChange={onValueChange} />);
    expect(screen.getByRole("slider")).toBeDisabled();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "46" } });
    expect(onValueChange).not.toHaveBeenCalled();
  });
  it("normalizes the same finite bounds/steps for DOM and visible values", () => {
    const { rerender, container } = render(
      <Slider defaultValue={0.31} min={0.1} max={1} step={0.2} showValue />,
    );
    expect(screen.getByRole("slider")).toHaveValue("0.3");
    expect(screen.getByText("0.3")).toBeInTheDocument();
    rerender(<Slider value={Number.NaN} min={10} max={10} showValue />);
    expect(screen.getByRole("slider")).toHaveValue("10");
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
    rerender(
      <Slider
        value={1000000000001}
        min={1000000000000}
        max={1000000000010}
        step={1}
        showValue
      />,
    );
    expect(screen.getByRole("slider")).toHaveValue("1000000000001");
  });
});

describe("Slider skin slots", () => {
  it("keeps native classes, range hit zones and focus over the skin", () => {
    const { container } = render(
      <Slider
        defaultValue={[20, 80]}
        className="native"
        style={{ width: 240 }}
        slotProps={{
          track: { style: { backgroundColor: "#123456" } },
          fill: { className: "accent" },
          thumb: { style: { boxShadow: "none" } },
          inputArea: { style: { height: 44 } },
          input: { className: "drag", style: { cursor: "ew-resize" } },
        }}
      />,
    );
    const [low, high] = screen.getAllByRole("slider");
    expect(container.firstChild).toHaveStyle({ width: "240px" });
    expect(container.querySelector('[data-slot="track"]')).toHaveStyle({
      backgroundColor: "#123456",
    });
    expect(container.querySelector('[data-slot="fill"].accent')).toHaveStyle({
      left: "20%",
      width: "60%",
    });
    expect(container.querySelector('[data-slot="inputArea"]')).toHaveStyle({
      height: "44px",
    });
    for (const input of [low, high]) {
      expect(input).toHaveAttribute("data-slot", "input");
      expect(input).toHaveClass("native", "drag");
      expect(input).toHaveStyle({ cursor: "ew-resize" });
    }
    expect(low.style.clipPath).not.toBe(high.style.clipPath);
    const thumbs = container.querySelectorAll<HTMLElement>(
      '[data-slot="thumb"]',
    );
    expect(thumbs).toHaveLength(2);
    act(() => high.focus());
    expect(thumbs[0].style.boxShadow).toBe("none");
    expect(thumbs[1].style.boxShadow).toContain("--color-ring");
    act(() => high.blur());
    expect(thumbs[1].style.boxShadow).toBe("none");
  });

  it("keeps vertical endpoints and read-only protection", () => {
    const { container } = render(
      <Slider
        orientation="vertical"
        readOnly
        defaultValue={100}
        slotProps={{
          thumb: { className: "knob" },
          input: { style: { pointerEvents: "auto" } },
        }}
      />,
    );
    expect(container.querySelector('[data-slot="thumb"].knob')).toHaveStyle({
      bottom: "100%",
    });
    expect(screen.getByRole("slider")).toHaveStyle({
      pointerEvents: "none",
      direction: "rtl",
    });
  });
});
