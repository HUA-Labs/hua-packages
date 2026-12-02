import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ColorPicker } from "../ColorPicker";
import { Textarea } from "../Textarea";

describe("color value authority and remaining form semantics", () => {
  it("displays exact selected HEX without a lossy HSL round trip", () => {
    render(<ColorPicker value="#3b82f6" onChange={vi.fn()} />);
    expect(screen.getByText("#3b82f6")).toBeInTheDocument();
    expect(screen.queryByText("#3c83f6")).toBeNull();
  });
  it("does not apply palette, valid HEX or hue proposals rejected by its owner", () => {
    const onChange = vi.fn();
    render(<ColorPicker value="#ff0000" onChange={onChange} />);
    fireEvent.click(screen.getByTitle("#000000"));
    expect(onChange).toHaveBeenLastCalledWith("#000000");
    expect(screen.getByText("#ff0000")).toBeInTheDocument();
    expect(screen.getByTitle("#000000")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    const hex = screen.getByRole("textbox", { name: "HEX color" });
    fireEvent.change(hex, { target: { value: "#000000" } });
    expect(hex).toHaveValue("#ff0000");
    const hue = screen.getByRole("slider", { name: "Hue" });
    fireEvent.change(hue, { target: { value: "120" } });
    expect(onChange).toHaveBeenLastCalledWith("#00ff00");
    expect(hue).toHaveValue("0");
    expect(hex).toHaveValue("#ff0000");
  });
  it("keeps incomplete HEX as invalid draft, resets on external selection without resurrection", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <ColorPicker value="#ff0000" onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    const hex = screen.getByRole("textbox", { name: "HEX color" });
    fireEvent.change(hex, { target: { value: "#xyz" } });
    expect(hex).toHaveAttribute("aria-invalid", "true");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("#ff0000")).toBeInTheDocument();
    rerender(<ColorPicker value="#00ff00" onChange={onChange} />);
    expect(hex).toHaveValue("#00ff00");
    expect(hex).toHaveAttribute("aria-invalid", "false");
    rerender(<ColorPicker value="#ff0000" onChange={onChange} />);
    expect(hex).toHaveValue("#ff0000");
  });
  it("preserves an achromatic hue choice without changing selected color", () => {
    const onChange = vi.fn();
    render(<ColorPicker value="#000000" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    const hue = screen.getByRole("slider", { name: "Hue" });
    fireEvent.change(hue, { target: { value: "120" } });
    expect(hue).toHaveValue("120");
    expect(hue).toHaveAttribute("aria-valuetext", "120 degrees");
    expect(onChange).toHaveBeenLastCalledWith("#000000");
    expect(screen.getByRole("textbox", { name: "HEX color" })).toHaveValue(
      "#000000",
    );
  });
  it("uses actual palette shade names and selected semantics", () => {
    render(<ColorPicker value="#ef4444" onChange={vi.fn()} />);
    expect(screen.getByTitle("red-50")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByTitle("red-500")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Tailwind" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    expect(screen.getByRole("button", { name: "Custom" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
  it("Textarea default and outline keep semantic color distinct from width", () => {
    const { container } = render(
      <>
        <Textarea />
        <Textarea variant="outline" />
      </>,
    );
    const nodes = container.querySelectorAll("textarea");
    expect(nodes[0].style.borderWidth).toBe("1px");
    expect(nodes[1].style.borderWidth).toBe("1px");
    for (const node of nodes)
      expect(node.style.borderColor).toBe("var(--color-input)");
  });
});
