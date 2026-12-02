import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NumberInput } from "../NumberInput";

describe.each(["horizontal", "vertical"] as const)(
  "NumberInput %s event owner",
  (buttonLayout) => {
    it("keeps the Web class on the input and Dot and style on the wrapper", () => {
      render(
        <NumberInput
          aria-label="Quantity"
          buttonLayout={buttonLayout}
          className="owner-number-input"
          dot="p-[37px]"
          style={{ paddingLeft: 53 }}
        />,
      );
      const input = screen.getByRole("textbox", { name: "Quantity" });
      expect(input).toHaveClass("owner-number-input");
      expect(input.parentElement).not.toHaveClass("owner-number-input");
      expect(input.parentElement).toHaveStyle({
        paddingLeft: "53px",
        paddingTop: "37px",
      });
    });

    it("composes focus/blur/key callbacks and updates its own value once", async () => {
      const onFocus = vi.fn();
      const onBlur = vi.fn();
      const onKeyDown = vi.fn();
      const onChange = vi.fn();
      render(
        <NumberInput
          buttonLayout={buttonLayout}
          defaultValue={5}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          onChange={onChange}
        />,
      );
      const input = screen.getByRole("textbox");
      expect(screen.getByRole("button", { name: "Increase" })).toHaveStyle({
        color: "var(--color-foreground)",
      });
      fireEvent.focus(input);
      expect(input.style.boxShadow).not.toBe("");
      fireEvent.keyDown(input, { key: "ArrowUp" });
      expect(input).toHaveValue("6");
      fireEvent.blur(input);
      expect(input.style.boxShadow).toBe("");
      expect(onFocus).toHaveBeenCalledTimes(1);
      expect(onBlur).toHaveBeenCalledTimes(1);
      expect(onKeyDown).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledExactlyOnceWith(6);
    });
    it("honors caller key cancellation without changing values", () => {
      const onChange = vi.fn();
      render(
        <NumberInput
          buttonLayout={buttonLayout}
          defaultValue={5}
          onKeyDown={(event) => event.preventDefault()}
          onChange={onChange}
        />,
      );
      fireEvent.keyDown(screen.getByRole("textbox"), { key: "ArrowUp" });
      expect(screen.getByRole("textbox")).toHaveValue("5");
      expect(onChange).not.toHaveBeenCalled();
    });
    it("keeps readOnly keyboard/buttons/blur non-mutating", async () => {
      const onChange = vi.fn();
      render(
        <NumberInput
          buttonLayout={buttonLayout}
          defaultValue={5}
          min={10}
          readOnly
          onChange={onChange}
        />,
      );
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("readonly");
      for (const button of screen.getAllByRole("button"))
        expect(button).toBeDisabled();
      await userEvent
        .setup()
        .click(screen.getByRole("button", { name: "Increase" }));
      fireEvent.keyDown(input, { key: "ArrowUp" });
      fireEvent.blur(input);
      expect(input).toHaveValue("5");
      expect(onChange).not.toHaveBeenCalled();
    });
    it("hides both controls when showButtons=false", () => {
      render(<NumberInput buttonLayout={buttonLayout} showButtons={false} />);
      expect(screen.queryAllByRole("button")).toHaveLength(0);
    });
  },
);
