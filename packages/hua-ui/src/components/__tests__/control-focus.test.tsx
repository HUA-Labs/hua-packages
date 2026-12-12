import { Select } from "../Select";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WebStylesProvider } from "../WebStylesProvider";
import { Button } from "../Button";
import { Toggle } from "../Toggle";
import { Badge } from "../Badge";

describe("control focus modality", () => {
  it("clears a keyboard ring on the same target and restores it without refocusing", () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const onPointerDown = vi.fn();
    render(
      <Toggle
        label="Pin"
        onFocus={onFocus}
        onBlur={onBlur}
        onPointerDown={onPointerDown}
      />,
    );
    const control = screen.getByRole("button", { name: "Pin" });
    fireEvent.focus(control);
    expect(control.style.boxShadow).toContain("var(--color-ring)");
    fireEvent.pointerDown(control);
    expect(control.style.boxShadow).not.toContain("var(--color-ring)");
    fireEvent.click(control);
    expect(control).toHaveAttribute("aria-pressed", "true");
    fireEvent.keyDown(control, { key: "Shift" });
    expect(control.style.boxShadow).toContain("var(--color-ring)");
    expect(onPointerDown).toHaveBeenCalledTimes(1);
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).not.toHaveBeenCalled();
    fireEvent.blur(control);
    fireEvent.keyDown(control, { key: "Shift" });
    expect(control.style.boxShadow).not.toContain("var(--color-ring)");
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it("keeps pointer focus quiet before the provider stylesheet loads", () => {
    render(
      <WebStylesProvider>
        <Button>Default</Button>
        <Button style={{ outline: "2px solid red" }}>Custom</Button>
        <Button className="external">External</Button>
      </WebStylesProvider>,
    );
    for (const [name, outline] of [
      ["Default", "none"],
      ["Custom", "2px solid red"],
      ["External", ""],
    ]) {
      const button = screen.getByRole("button", { name });
      fireEvent.focus(button);
      fireEvent.pointerDown(button);
      expect(button.style.outline).toBe(outline);
      fireEvent.keyDown(button, { key: "Shift" });
      expect(button.style.outline).not.toBe("none");
    }
  });

  it("leaves explicit styles in control and ignores focus inside a child", () => {
    render(
      <Badge tabIndex={0}>
        <Button style={{ outline: "3px solid red", boxShadow: "none" }}>
          Run
        </Button>
      </Badge>,
    );
    const button = screen.getByRole("button", { name: "Run" });
    fireEvent.focus(button);
    fireEvent.pointerDown(button);
    expect(button.style.outline).toBe("3px solid red");
    expect(button.style.boxShadow).toBe("none");
    expect(button.parentElement?.style.boxShadow).not.toContain(
      "var(--color-ring)",
    );
  });
});

it("keeps the picker modality across a native option focus round trip", () => {
  render(
    <Select error>
      <option>First</option>
    </Select>,
  );
  const trigger = screen.getByRole("combobox");
  const item = screen.getByRole("option");
  fireEvent.focus(trigger);
  fireEvent.pointerDown(trigger);
  fireEvent.blur(trigger, { relatedTarget: item });
  fireEvent.focus(item, { relatedTarget: trigger });
  fireEvent.pointerDown(item);
  fireEvent.blur(item, { relatedTarget: trigger });
  fireEvent.focus(trigger, { relatedTarget: item });
  expect(trigger.style.boxShadow).not.toContain("--hua-select-open-shadow");
  expect(trigger).toHaveAttribute("aria-invalid", "true");
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  expect(trigger.style.boxShadow).toContain("--hua-select-open-shadow");
});
