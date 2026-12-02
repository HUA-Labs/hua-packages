import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Input } from "../Input";
import { Select } from "../Select";

const tokens = [
  undefined,
  false,
  "false",
  true,
  "true",
  "grammar",
  "spelling",
] as const;

describe.each(["Input", "Select"] as const)(
  "%s shared form contract",
  (kind) => {
    const Component = kind === "Input" ? Input : Select;
    for (const error of [undefined, false, true]) {
      it.each(tokens)(
        `error=${String(error)}, aria-invalid=%s follows one DOM/style policy`,
        (token) => {
          render(
            <Component aria-label="field" error={error} aria-invalid={token} />,
          );
          const field = screen.getByLabelText("field");
          const expected = error ? true : token;
          if (expected === undefined)
            expect(field).not.toHaveAttribute("aria-invalid");
          else expect(field).toHaveAttribute("aria-invalid", String(expected));
          const invalid =
            expected === true ||
            expected === "true" ||
            expected === "grammar" ||
            expected === "spelling";
          expect(field.style.borderColor).toBe(
            invalid ? "var(--color-destructive)" : "var(--color-input)",
          );
        },
      );
    }

    it("composes focus/blur and hover callbacks once, including preventDefault", () => {
      const callback = () =>
        vi.fn((event: React.SyntheticEvent) => event.preventDefault());
      const onFocus = callback(),
        onBlur = callback(),
        onMouseEnter = callback(),
        onMouseLeave = callback();
      render(
        <Component
          aria-label="field"
          onFocus={onFocus}
          onBlur={onBlur}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
        />,
      );
      const field = screen.getByLabelText("field");
      fireEvent.focus(field);
      expect(onFocus).toHaveBeenCalledTimes(1);
      expect(field.style.borderColor).toBe("var(--color-ring)");
      fireEvent.blur(field);
      expect(onBlur).toHaveBeenCalledTimes(1);
      expect(field.style.borderColor).toBe("var(--color-input)");
      fireEvent.mouseEnter(field);
      expect(onMouseEnter).toHaveBeenCalledTimes(1);
      expect(field.style.borderColor).toBe("var(--color-accent-foreground)");
      fireEvent.mouseLeave(field);
      expect(onMouseLeave).toHaveBeenCalledTimes(1);
      expect(field.style.borderColor).toBe("var(--color-input)");
    });

    it.each(["default", "outline"] as const)(
      "keeps %s width separate from semantic color",
      (variant) => {
        render(<Component aria-label="field" variant={variant} />);
        const field = screen.getByLabelText("field");
        expect(field.style.borderWidth).toBe("1px");
        expect(field.style.borderColor).toBe("var(--color-input)");
      },
    );

    it("preserves layout → state → dot → explicit style precedence", () => {
      const { rerender } = render(
        <Component
          aria-label="field"
          error
          leftIcon={<span>icon</span>}
          dot="border-success pl-2"
        />,
      );
      const field = screen.getByLabelText("field");
      expect(field).toHaveAttribute("aria-invalid", "true");
      expect(field.style.borderColor).toBe("var(--color-success)");
      expect(field.style.paddingLeft).toBe("8px");
      fireEvent.focus(field);
      expect(field.style.borderColor).toBe("var(--color-success)");
      rerender(
        <Component
          aria-label="field"
          error
          disabled
          leftIcon={<span>icon</span>}
          dot="border-success"
          style={{ borderColor: "rgb(1, 2, 3)" }}
        />,
      );
      expect(field.style.borderColor).toBe("rgb(1, 2, 3)");
      expect(field.style.opacity).toBe("0.5");
      expect(field).toHaveAttribute("aria-invalid", "true");
    });
  },
);
