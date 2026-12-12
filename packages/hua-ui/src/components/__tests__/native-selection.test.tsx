import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { Checkbox } from "../Checkbox";
import { Switch } from "../Switch";
import { Radio } from "../Radio";

describe("native selection authority", () => {
  it("distinguishes a disabled checkbox without fading the selected mark", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Checkbox
        label="Choice"
        defaultChecked
        disabled
        error
        onChange={onChange}
      />,
    );
    const input = screen.getByRole("checkbox");
    const box = input.nextElementSibling as HTMLElement;
    expect(input).toBeDisabled();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(box.style.opacity).toBe("");
    expect(box).toHaveStyle({
      borderStyle: "dashed",
      backgroundClip: "padding-box",
    });
    expect(box.style.getPropertyValue("--hua-selection-fill")).toContain(
      "--color-destructive",
    );
    fireEvent.click(screen.getByText("Choice"));
    expect(input).toBeChecked();
    expect(onChange).not.toHaveBeenCalled();

    rerender(
      <Checkbox label="Choice" defaultChecked success onChange={onChange} />,
    );
    expect(input).toBeEnabled();
    expect(box.style.borderStyle).toBe("solid");
    expect(box.style.getPropertyValue("--hua-selection-fill")).toContain(
      "--color-success",
    );
    fireEvent.click(input);
    expect(input).not.toBeChecked();
  });

  it("does not shadow native checked state with a default-derived aria value", () => {
    const onChange = vi.fn();
    const ref = React.createRef<HTMLInputElement>();
    render(
      <Checkbox label="Choice" defaultChecked ref={ref} onChange={onChange} />,
    );
    const input = screen.getByRole("checkbox");
    expect(ref.current).toBe(input);
    expect(input).not.toHaveAttribute("aria-checked");
    fireEvent.click(input);
    expect(input).not.toBeChecked();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("keeps controlled input and forwarded focus handlers owned by the caller", () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const { rerender } = render(
      <Radio
        label="Choice"
        checked={false}
        readOnly
        onFocus={onFocus}
        onBlur={onBlur}
      />,
    );
    const input = screen.getByRole("radio");
    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
    rerender(<Radio label="Choice" checked readOnly />);
    expect(input).toBeChecked();
    expect(input).not.toHaveAttribute("aria-checked");
  });

  it("keeps validation and both descriptions through native selection", () => {
    render(
      <>
        <p id="hint">Group hint</p>
        {[Checkbox, Radio, Switch].map((Control, i) => (
          <Control
            key={i}
            label={"Option " + i}
            description="Required"
            aria-describedby="hint"
            aria-invalid={false}
            error
            success
          />
        ))}
      </>,
    );
    for (const role of ["checkbox", "radio", "switch"]) {
      const input = screen.getByRole(role);
      fireEvent.click(input);
      expect(input).toBeChecked();
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAccessibleDescription("Required Group hint");
    }
  });

  it("ships one shared SSR style resource and native checked selectors", () => {
    const html = renderToString(
      <>
        <Checkbox defaultChecked />
        <Radio defaultChecked />
      </>,
    );
    expect(html.match(/data-href="hua-ui-native-selection"/g)).toHaveLength(1);
    expect(html).toContain("[data-hua-checkbox-input]:checked");
    expect(html).toContain("[data-hua-radio-input]:checked");
    expect(html).not.toContain("aria-checked=");
    // Computed CSS, native peer deselection/reset and hydration are exercised
    // by check-packed-selection-consumer.mjs, not claimed from jsdom.
  });
});
