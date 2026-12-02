import { describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  renderHook,
  act,
} from "@testing-library/react";
import { FormControl, useFormValidation } from "../FormControl";
import React from "react";

describe("FormControl", () => {
  it("connects a single direct field to stable unique labels and messages", () => {
    const { rerender } = render(
      <>
        <FormControl label="First" description="Hint">
          <input />
        </FormControl>
        <FormControl label="Second" error="Bad second">
          <input />
        </FormControl>
      </>,
    );
    const first = screen.getByLabelText("First");
    const second = screen.getByLabelText("Second");
    const firstId = first.id;
    expect(firstId).toBeTruthy();
    expect(second.id).not.toBe(firstId);
    expect(first).toHaveAccessibleDescription("Hint");
    expect(second).toHaveAccessibleDescription("Bad second");
    rerender(
      <>
        <FormControl label="First" description="Hint" error="Bad first">
          <input />
        </FormControl>
        <FormControl label="Second" error="Bad second">
          <input />
        </FormControl>
      </>,
    );
    expect(screen.getByLabelText("First").id).toBe(firstId);
    expect(screen.getByLabelText("First")).toHaveAccessibleDescription(
      "Bad first",
    );
  });

  it("preserves existing IDs and composes caller descriptions through error changes", () => {
    const field = (
      <input
        id="owned"
        aria-invalid="grammar"
        aria-describedby="external external"
      />
    );
    const ui = (error?: string) => (
      <>
        <p id="external">Outside</p>
        <FormControl
          htmlFor="other"
          label="Name"
          description="Hint"
          error={error}
        >
          {field}
        </FormControl>
      </>
    );
    const { rerender } = render(ui());
    expect(screen.getByLabelText("Name").id).toBe("owned");
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription(
      "Outside Hint",
    );
    expect(screen.getByLabelText("Name")).toHaveAttribute(
      "aria-invalid",
      "grammar",
    );
    rerender(ui("Error"));
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription(
      "Outside Error",
    );
    expect(screen.getByLabelText("Name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    rerender(ui());
    expect(screen.getByLabelText("Name")).toHaveAttribute(
      "aria-invalid",
      "grammar",
    );
  });

  it.each([false, "false", true, "true", "grammar", "spelling"] as const)(
    "retains the child invalid token %s without a wrapper error",
    (token) => {
      render(
        <FormControl>
          <input aria-invalid={token} />
        </FormControl>,
      );
      expect(screen.getByRole("textbox")).toHaveAttribute(
        "aria-invalid",
        String(token),
      );
    },
  );

  it("keeps grouped and nested field identity consumer-owned", () => {
    const { rerender } = render(
      <FormControl label="Group" htmlFor="one" error="Group error">
        <input id="one" />
        <input id="two" />
      </FormControl>,
    );
    expect(screen.getByLabelText("Group").id).toBe("one");
    expect(screen.getAllByRole("textbox").map((n) => n.id)).toEqual([
      "one",
      "two",
    ]);
    rerender(
      <FormControl label="Nested">
        <div>
          <input id="nested" />
        </div>
      </FormControl>,
    );
    expect(screen.getByRole("textbox").id).toBe("nested");
    expect(screen.getByText("Nested")).not.toHaveAttribute("for");
    rerender(
      <FormControl>
        <>
          <input aria-invalid="spelling" />
        </>
      </FormControl>,
    );
    expect(screen.getByRole("textbox")).toHaveAttribute(
      "aria-invalid",
      "spelling",
    );
  });

  it("preserves ref and native invalid policy while required stays an indicator", () => {
    const ref = React.createRef<HTMLInputElement>();
    const invalid = vi.fn((event: React.FormEvent) =>
      expect(event.defaultPrevented).toBe(false),
    );
    render(
      <FormControl label="Native" required suppressBrowserValidation={false}>
        <input ref={ref} onInvalid={invalid} />
      </FormControl>,
    );
    expect(ref.current).toBe(screen.getByRole("textbox", { name: "Native" }));
    expect(ref.current).not.toBeRequired();
    fireEvent.invalid(ref.current!);
    expect(invalid).toHaveBeenCalledTimes(1);
  });

  it("should render children", () => {
    render(
      <FormControl>
        <input data-testid="input" />
      </FormControl>,
    );
    expect(screen.getByTestId("input")).toBeInTheDocument();
  });

  it("should render label", () => {
    render(
      <FormControl label="Email">
        <input />
      </FormControl>,
    );
    expect(screen.getByText("Email")).toBeInTheDocument();
  });

  it("should show required asterisk", () => {
    render(
      <FormControl label="Name" required>
        <input />
      </FormControl>,
    );
    expect(screen.getByText("*")).toBeInTheDocument();
  });

  it("should render description when no error", () => {
    render(
      <FormControl description="Enter your email address">
        <input />
      </FormControl>,
    );
    expect(screen.getByText("Enter your email address")).toBeInTheDocument();
  });

  it("should hide description when error exists", () => {
    render(
      <FormControl description="Help text" error="Something went wrong">
        <input />
      </FormControl>,
    );
    expect(screen.queryByText("Help text")).not.toBeInTheDocument();
  });

  it("should render error message with alert role", () => {
    render(
      <FormControl error="Invalid email">
        <input />
      </FormControl>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email");
  });

  it("should set aria-invalid on child when error", () => {
    render(
      <FormControl error="Bad value" htmlFor="test">
        <input data-testid="input" />
      </FormControl>,
    );
    expect(screen.getByTestId("input")).toHaveAttribute("aria-invalid", "true");
  });

  it("should set aria-describedby pointing to error", () => {
    render(
      <FormControl error="Err" htmlFor="myfield">
        <input data-testid="input" />
      </FormControl>,
    );
    expect(screen.getByTestId("input")).toHaveAttribute(
      "aria-describedby",
      "myfield-error",
    );
  });

  it("should render without errors", () => {
    const { container } = render(
      <FormControl>
        <input />
      </FormControl>,
    );
    // FormControl renders a div wrapper — it should be present
    expect(container.querySelector("div")).toBeInTheDocument();
  });

  it("keeps opaque root classes while unstyled removes only root layout defaults", () => {
    const onInvalid = vi.fn((event: React.FormEvent<HTMLInputElement>) => {
      expect(event.defaultPrevented).toBe(true);
    });
    const rawClassName = "legacy-form  css-module_hash";
    const { container } = render(
      <>
        <style>{`.legacy-form { display: grid; row-gap: 1px; }`}</style>
        <FormControl
          className={rawClassName}
          unstyled
          dot="opacity-50"
          style={{ paddingTop: "3px" }}
          label="Email"
          error="Invalid email"
          htmlFor="email"
        >
          <input data-testid="compat-input" onInvalid={onInvalid} />
        </FormControl>
      </>,
    );

    const root = container.querySelector(".legacy-form") as HTMLElement;
    expect(root).not.toBeNull();
    expect(root.getAttribute("class")).toBe(rawClassName);
    expect(getComputedStyle(root).display).toBe("grid");
    expect(getComputedStyle(root).rowGap).toBe("1px");
    expect(root.style.opacity).toBe("0.5");
    expect(root.style.paddingTop).toBe("3px");

    const input = screen.getByTestId("compat-input");
    expect(input.parentElement?.style.position).toBe("relative");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "email-error");
    fireEvent.invalid(input);
    expect(onInvalid).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email");
    expect(root).not.toHaveAttribute("unstyled");
  });
});

describe("useFormValidation", () => {
  it("validates zero through required, range and custom rules", () => {
    const { result } = renderHook(() => useFormValidation());
    const custom = vi.fn(() => "Custom zero");
    act(() =>
      expect(
        result.current.validate({ count: { value: 0, required: true } }),
      ).toBe(true),
    );
    act(() =>
      expect(result.current.validate({ count: { value: 0, min: 1 } })).toBe(
        false,
      ),
    );
    expect(result.current.errors.count).toBe("Must be at least 1");
    act(() =>
      expect(result.current.validate({ count: { value: 0, max: -1 } })).toBe(
        false,
      ),
    );
    act(() =>
      expect(result.current.validate({ count: { value: 0, custom } })).toBe(
        false,
      ),
    );
    expect(custom).toHaveBeenCalledWith(0);
    expect(result.current.errors.count).toBe("Custom zero");
  });

  it("retains empty text, NaN and unchecked-consent behavior", () => {
    const { result } = renderHook(() => useFormValidation());
    const custom = vi.fn();
    act(() =>
      expect(
        result.current.validate({
          text: { value: " ", required: true },
          consent: { value: false, required: true },
          invalidNumber: { value: NaN, required: true },
          optional: { value: false, custom },
        }),
      ).toBe(false),
    );
    expect(result.current.errors).toEqual({
      text: "This field is required",
      consent: "This field is required",
      invalidNumber: "This field is required",
    });
    expect(custom).not.toHaveBeenCalled();
  });

  it.each([/^ok$/g, /^ok$/y])(
    "does not consume matcher state for %s",
    (pattern) => {
      const { result } = renderHook(() => useFormValidation());
      pattern.lastIndex = 1;
      const rules = { field: { value: "ok", pattern } };
      act(() => expect(result.current.validate(rules)).toBe(true));
      act(() => expect(result.current.validate(rules)).toBe(true));
      expect(pattern.lastIndex).toBe(1);
      act(() =>
        expect(
          result.current.validate({ field: { value: "no", pattern } }),
        ).toBe(false),
      );
      expect(pattern.lastIndex).toBe(1);
    },
  );

  function TestComponent() {
    const { errors, validate, clearError, clearAllErrors } =
      useFormValidation();

    return (
      <div>
        <button
          onClick={() =>
            validate({
              email: { value: "", required: true },
              name: { value: "ab", minLength: 3 },
            })
          }
        >
          Validate
        </button>
        <button onClick={() => clearError("email")}>Clear email</button>
        <button onClick={() => clearAllErrors()}>Clear all</button>
        {errors.email && <span data-testid="email-error">{errors.email}</span>}
        {errors.name && <span data-testid="name-error">{errors.name}</span>}
      </div>
    );
  }

  it("should validate required fields", () => {
    render(<TestComponent />);
    fireEvent.click(screen.getByText("Validate"));
    expect(screen.getByTestId("email-error")).toHaveTextContent(
      "This field is required",
    );
  });

  it("should validate minLength", () => {
    render(<TestComponent />);
    fireEvent.click(screen.getByText("Validate"));
    expect(screen.getByTestId("name-error")).toHaveTextContent(
      "Must be at least 3 characters",
    );
  });

  it("should clear specific error", () => {
    render(<TestComponent />);
    fireEvent.click(screen.getByText("Validate"));
    expect(screen.getByTestId("email-error")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Clear email"));
    expect(screen.queryByTestId("email-error")).not.toBeInTheDocument();
  });

  it("should clear all errors", () => {
    render(<TestComponent />);
    fireEvent.click(screen.getByText("Validate"));
    fireEvent.click(screen.getByText("Clear all"));
    expect(screen.queryByTestId("email-error")).not.toBeInTheDocument();
    expect(screen.queryByTestId("name-error")).not.toBeInTheDocument();
  });
});
