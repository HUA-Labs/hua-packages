import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { Checkbox } from "../Checkbox";
import { Radio } from "../Radio";

describe("native selection authority", () => {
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
