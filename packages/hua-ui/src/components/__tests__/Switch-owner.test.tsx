import React, { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Switch } from "../Switch";
import { renderToString } from "react-dom/server";

describe("Switch native selection owner", () => {
  it("attaches the Web class to the input and keeps Dot and style on the track", () => {
    const { container } = render(
      <Switch
        label="Enabled"
        className="native-switch"
        dot="p-[37px]"
        style={{ paddingLeft: 53 }}
      />,
    );
    expect(screen.getByRole("switch", { name: "Enabled" })).toHaveClass(
      "native-switch",
    );
    expect(container.querySelectorAll(".native-switch")).toHaveLength(1);
    expect(container.querySelector("[data-hua-switch-track]")).toHaveStyle({
      paddingLeft: "53px",
      paddingTop: "37px",
    });
  });

  it("keeps native reset through unrelated rerenders without a change callback", () => {
    const change = vi.fn();
    const view = render(
      <form>
        <Switch label="Enabled" defaultChecked onChange={change} />
      </form>,
    );
    const input = screen.getByRole("switch") as HTMLInputElement;
    fireEvent.click(input);
    expect(input.checked).toBe(false);
    input.form!.reset();
    expect(input.checked).toBe(true);
    view.rerender(
      <form>
        <Switch label="Renamed" defaultChecked onChange={change} />
      </form>,
    );
    expect(input.checked).toBe(true);
    expect(input).not.toHaveAttribute("aria-checked");
    expect(change).toHaveBeenCalledTimes(1);
  });

  it("honors native canceled reset and controlled refusal", () => {
    const view = render(
      <form onReset={(e) => e.preventDefault()}>
        <Switch label="Enabled" defaultChecked />
      </form>,
    );
    const input = screen.getByRole("switch") as HTMLInputElement;
    fireEvent.click(input);
    input.form!.reset();
    expect(input.checked).toBe(false);
    view.rerender(<Switch label="Fixed" checked={false} onChange={() => {}} />);
    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByRole("switch")).not.toBeChecked();
  });

  it("composes focus/blur once and forwards the native ref", () => {
    const focus = vi.fn(),
      blur = vi.fn(),
      ref = createRef<HTMLInputElement>();
    render(<Switch ref={ref} label="Enabled" onFocus={focus} onBlur={blur} />);
    expect(ref.current).toBe(screen.getByRole("switch"));
    fireEvent.focus(ref.current!);
    fireEvent.blur(ref.current!);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(blur).toHaveBeenCalledTimes(1);
  });

  it("keeps native defaultChecked and form association without imposing checked", () => {
    render(
      <>
        <form id="external" />
        <Switch
          form="external"
          name="option"
          value="yes"
          defaultChecked
          label="Option"
        />
      </>,
    );
    const input = screen.getByRole("switch") as HTMLInputElement;
    expect(new FormData(input.form!).get("option")).toBe("yes");
    fireEvent.click(input);
    expect(new FormData(input.form!).has("option")).toBe(false);
    input.form!.reset();
    expect(input.checked).toBe(true);
  });

  it("preserves explicit track dot/style overrides and native selection CSS", () => {
    const { container } = render(
      <Switch
        label="Override"
        dot="bg-red-500"
        style={{ backgroundColor: "rgb(1, 2, 3)", border: "3px solid blue" }}
      />,
    );
    const track = container.querySelector<HTMLElement>(
      "[data-hua-switch-track]",
    )!;
    expect(track.style.backgroundColor).toBe("rgb(1, 2, 3)");
    expect(track.style.border).toBe("3px solid blue");
    expect(renderToString(<Switch label="Server" />)).toContain(
      "[data-hua-switch-input]:checked",
    );
  });
});
