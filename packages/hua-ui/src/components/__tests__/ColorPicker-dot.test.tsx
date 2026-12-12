import { createDot } from "@hua-labs/dot";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ColorPicker } from "../ColorPicker";

it("keeps the two original tabs by default and falls back when DOT is removed", () => {
  const props = { value: "transparent", onChange: vi.fn() };
  const { rerender } = render(<ColorPicker {...props} />);
  expect(screen.queryByText("DOT")).toBeNull();
  rerender(<ColorPicker {...props} showDotPalette />);
  fireEvent.click(screen.getByText("DOT"));
  expect(screen.getAllByRole("option")).toHaveLength(26);
  rerender(<ColorPicker {...props} />);
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.getByText("Tailwind")).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByText("Custom"));
  expect(screen.getByRole("textbox")).toHaveValue("transparent");
  expect(props.onChange).not.toHaveBeenCalled();
});

it("proposes DOT hex values and waits for the owner before selecting", () => {
  const props = { value: "#3b82f6", onChange: vi.fn(), showDotPalette: true };
  const { rerender } = render(<ColorPicker {...props} />);
  fireEvent.click(screen.getByText("DOT"));
  const select = screen.getByRole("combobox");
  fireEvent.change(select, { target: { value: "blue" } });
  expect(props.onChange).not.toHaveBeenCalled();
  const hex = String(createDot().dot("bg-blue-500").backgroundColor);
  const blue = screen.getByRole("button", { name: "blue-500 " + hex });
  fireEvent.click(blue);
  expect(props.onChange).toHaveBeenCalledWith(hex);
  expect(blue).toHaveAttribute("aria-pressed", "false");
  rerender(<ColorPicker {...props} value={hex.toUpperCase()} disabled />);
  expect(blue).toHaveAttribute("aria-pressed", "true");
  expect(blue).toBeDisabled();
  expect(select).toBeDisabled();
  fireEvent.click(blue);
  expect(props.onChange).toHaveBeenCalledTimes(1);
});

it.each(["tab", "family", "shade", "external", "custom"])(
  "only restores focus when removing a focused DOT control (%s)",
  (target) => {
    const props = { value: "#0079b1", onChange: vi.fn() };
    const view = (showDotPalette: boolean) => (
      <>
        <button>Settings</button>
        <ColorPicker {...props} showDotPalette={showDotPalette} />
      </>
    );
    const { rerender } = render(view(true));
    const tab = screen.getByText("DOT");
    fireEvent.click(tab);
    const controls = {
      tab,
      family: screen.getByRole("combobox"),
      shade: screen.getByText("500"),
      external: screen.getByText("Settings"),
      custom: screen.getByText("Custom"),
    };
    const focused = controls[target as keyof typeof controls];
    if (target === "custom") fireEvent.click(focused);
    focused.focus();
    expect(focused).toHaveFocus();
    rerender(view(false));
    expect(
      target === "external" || target === "custom"
        ? focused
        : screen.getByText("Tailwind"),
    ).toHaveFocus();
    expect(props.onChange).not.toHaveBeenCalled();
  },
);
