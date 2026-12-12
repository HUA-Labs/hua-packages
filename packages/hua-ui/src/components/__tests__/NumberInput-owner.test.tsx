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

describe.each(["horizontal", "vertical"] as const)(
  "NumberInput %s signed input",
  (buttonLayout) => {
    it.each([0, 2])(
      "rejects minus edits without committing min=%i",
      async (min) => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <NumberInput
            buttonLayout={buttonLayout}
            defaultValue={7}
            min={min}
            onChange={onChange}
          />,
        );
        const input = screen.getByRole("textbox");
        await user.click(input);
        await user.keyboard("{Home}-");
        expect(input).toHaveValue("7");
        await user.keyboard("{Control>}a{/Control}");
        await user.paste("-2.5");
        expect(input).toHaveValue("7");
        fireEvent.change(input, { target: { value: "7-1" } });
        expect(onChange).not.toHaveBeenCalled();
        await user.clear(input);
        await user.type(input, "-");
        expect(input).toHaveValue("");
        expect(onChange).not.toHaveBeenCalled();
        await user.tab();
        expect(input).toHaveValue("7");
      },
    );

    it("keeps a positive minimum from replacing the prefix of 12.5", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <NumberInput
          buttonLayout={buttonLayout}
          defaultValue={7}
          min={2}
          onChange={onChange}
        />,
      );
      const input = screen.getByRole("textbox");
      await user.clear(input);
      await user.type(input, "1");
      expect(input).toHaveValue("1");
      expect(onChange).not.toHaveBeenCalled();
      await user.keyboard("2.5");
      await user.tab();
      expect(input).toHaveValue("12.5");
      expect(onChange).toHaveBeenNthCalledWith(1, 12);
      expect(onChange).toHaveBeenLastCalledWith(12.5);
    });

    it.each(["{Tab}", "{Enter}", "{ArrowDown}", "{ArrowUp}"])(
      "resolves a below-minimum decimal on %s",
      async (key) => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <NumberInput
            buttonLayout={buttonLayout}
            defaultValue={7}
            min={2}
            step={0.5}
            onChange={onChange}
          />,
        );
        const input = screen.getByRole("textbox");
        await user.clear(input);
        await user.type(input, "1.5");
        expect(input).toHaveValue("1.5");
        expect(onChange).not.toHaveBeenCalled();
        await user.keyboard(key);
        const expected = key === "{ArrowUp}" ? 2.5 : 2;
        expect(input).toHaveValue(String(expected));
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expected);
      },
    );

    it.each([undefined, -5])(
      "allows signed decimals with min=%s",
      async (min) => {
        const user = userEvent.setup();
        render(<NumberInput buttonLayout={buttonLayout} min={min} />);
        const input = screen.getByRole("textbox");
        await user.clear(input);
        await user.type(input, "-0.05");
        expect(input).toHaveValue("-0.05");
        expect(input).toBeValid();
        await user.clear(input);
        await user.paste("-3");
        expect(input).toHaveValue("-3");
      },
    );

    it("preserves decimal edits and bounds both forms of stepping", async () => {
      const user = userEvent.setup();
      render(<NumberInput buttonLayout={buttonLayout} min={0} step={0.5} />);
      const input = screen.getByRole("textbox");
      await user.clear(input);
      await user.type(input, "1.25");
      expect(input).toHaveValue("1.25");
      await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
      expect(input).toHaveValue("0");
      expect(screen.getByRole("button", { name: "Decrease" })).toBeDisabled();
      await user.click(screen.getByRole("button", { name: "Increase" }));
      expect(input).toHaveValue("0.5");
    });
  },
);

it("keeps the parent authoritative when editing a controlled decimal", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(
    <NumberInput value={4} min={0} onChange={onChange} />,
  );
  const input = screen.getByRole("textbox");
  await user.clear(input);
  await user.paste("-0.5");
  expect(input).toHaveValue("");
  expect(onChange).not.toHaveBeenCalled();
  await user.type(input, "4.");
  expect(input).toHaveValue("4.");
  rerender(<NumberInput value={8} min={0} onChange={onChange} />);
  expect(input).toHaveValue("8");
  rerender(<NumberInput value={4} min={0} onChange={onChange} />);
  expect(input).toHaveValue("4");
});
