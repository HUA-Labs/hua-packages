import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { defaultRegistry } from "../registry";
import { SDUIFromJSON } from "../SDUIRenderer";

describe("SDUI form adapter value ownership", () => {
  for (const name of ["Input", "Textarea"] as const) {
    it(`${name} preserves a controlled value, empty updates and callback refusal`, () => {
      const Component = defaultRegistry[name];
      const onChange = vi.fn();
      const { rerender } = render(
        <Component aria-label={name} value="Bound" onChange={onChange} />,
      );
      const input = screen.getByRole("textbox", { name });
      expect(input).toHaveValue("Bound");
      fireEvent.change(input, { target: { value: "Proposal" } });
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(input).toHaveValue("Bound");
      rerender(<Component aria-label={name} value="" onChange={onChange} />);
      expect(input).toHaveValue("");
    });
    it(`${name} preserves editable local default state`, () => {
      const Component = defaultRegistry[name];
      const onChange = vi.fn();
      render(
        <Component
          aria-label={name}
          defaultValue="Initial"
          onChange={onChange}
        />,
      );
      const input = screen.getByRole("textbox", { name });
      fireEvent.change(input, { target: { value: "Edited" } });
      expect(input).toHaveValue("Edited");
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  }
  for (const name of ["Checkbox", "Switch"] as const) {
    it(`${name} preserves controlled true/false and callback refusal`, () => {
      const Component = defaultRegistry[name];
      const onChange = vi.fn();
      const { rerender } = render(
        <Component aria-label={name} checked onChange={onChange} />,
      );
      const input = screen.getByLabelText(name);
      expect(input).toBeChecked();
      fireEvent.click(input);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(input).toBeChecked();
      rerender(
        <Component aria-label={name} checked={false} onChange={onChange} />,
      );
      expect(input).not.toBeChecked();
    });
    it(`${name} preserves editable local default state`, () => {
      const Component = defaultRegistry[name];
      const onChange = vi.fn();
      render(
        <Component aria-label={name} defaultChecked onChange={onChange} />,
      );
      const input = screen.getByLabelText(name);
      fireEvent.click(input);
      expect(input).not.toBeChecked();
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  }
  it("keeps JSON syntax diagnostics wrapping within their surface", () => {
    const { container } = render(<SDUIFromJSON json="{" />);
    expect(screen.getByText("SDUI Parse Error")).toBeVisible();
    expect(container.querySelector("pre")).toHaveStyle({
      whiteSpace: "pre-wrap",
      overflowWrap: "anywhere",
    });
  });
});
