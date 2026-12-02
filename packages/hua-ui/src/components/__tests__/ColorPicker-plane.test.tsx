import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ColorPicker } from "../ColorPicker";

function pointer(
  node: Element,
  type: string,
  fields: Record<string, number | boolean> = {},
) {
  fireEvent(
    node,
    Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 50,
      ...fields,
    }),
  );
}
function planeSetup() {
  const onChange = vi.fn();
  const view = render(<ColorPicker value="#ff0000" onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "Custom" }));
  const plane = view.container.querySelector('[data-slot="color-plane"]')!;
  const capture = new Set<number>();
  const release = vi.fn((id: number) => capture.delete(id));
  Object.defineProperties(plane, {
    getBoundingClientRect: {
      value: () => ({ left: 0, top: 0, width: 200, height: 100 }),
    },
    setPointerCapture: { value: (id: number) => capture.add(id) },
    hasPointerCapture: { value: (id: number) => capture.has(id) },
    releasePointerCapture: { value: release },
  });
  return { ...view, plane, onChange, capture, release };
}
describe("ColorPicker HSL plane owner", () => {
  it("captures the primary pointer, clamps outside geometry and ends on cancel", () => {
    const { plane, onChange, capture, release } = planeSetup();
    pointer(plane, "pointerdown");
    expect(onChange).toHaveBeenLastCalledWith("#bf4040");
    expect(capture.has(1)).toBe(true);
    pointer(plane, "pointermove", { pointerId: 2, clientX: 0 });
    expect(onChange).toHaveBeenCalledTimes(1);
    pointer(plane, "pointermove", { clientX: 300, clientY: -10 });
    expect(onChange).toHaveBeenLastCalledWith("#ffffff");
    pointer(plane, "pointercancel");
    expect(release).toHaveBeenCalledWith(1);
    pointer(plane, "pointermove");
    expect(onChange).toHaveBeenCalledTimes(2);
  });
  it("ignores secondary input and loses the gesture on capture loss", () => {
    const { plane, onChange } = planeSetup();
    pointer(plane, "pointerdown", { button: 2 });
    pointer(plane, "pointerdown", { isPrimary: false });
    expect(onChange).not.toHaveBeenCalled();
    pointer(plane, "pointerdown");
    pointer(plane, "lostpointercapture");
    pointer(plane, "pointermove");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it("clears capture when disabled and does not resume stale drag when enabled", () => {
    const { plane, onChange, rerender, capture } = planeSetup();
    pointer(plane, "pointerdown");
    rerender(<ColorPicker value="#ff0000" onChange={onChange} disabled />);
    expect(capture.size).toBe(0);
    pointer(plane, "pointermove");
    pointer(plane, "pointerdown");
    rerender(<ColorPicker value="#ff0000" onChange={onChange} />);
    pointer(plane, "pointermove");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it("exposes native named S/L equivalents and truthful percentages", () => {
    const { onChange, rerender } = planeSetup();
    const saturation = screen.getByRole("slider", { name: "Saturation" });
    const lightness = screen.getByRole("slider", { name: "Lightness" });
    expect(saturation).toHaveValue("100");
    expect(lightness).toHaveAttribute("aria-valuetext", "50%");
    fireEvent.change(saturation, { target: { value: "0" } });
    expect(onChange).toHaveBeenLastCalledWith("#808080");
    fireEvent.change(lightness, { target: { value: "100" } });
    expect(onChange).toHaveBeenLastCalledWith("#ffffff");
    rerender(<ColorPicker value="#ffffff" onChange={onChange} disabled />);
    expect(saturation).toBeDisabled();
    expect(lightness).toBeDisabled();
  });
});
