import { describe, it, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Input } from "../Input";
import type { CSSProperties } from "react";
import { renderToString } from "react-dom/server.node";
import { WebStylesProvider } from "../WebStylesProvider";

describe("Input", () => {
  it.each([false, true])(
    "includes padding and borders in the field width with icon=%s",
    (icon) => {
      const field = <Input leftIcon={icon ? <span>icon</span> : null} />;
      expect(renderToString(field)).toContain("box-sizing:border-box");
      expect(
        renderToString(<WebStylesProvider>{field}</WebStylesProvider>),
      ).toContain("box-sizing: border-box");
    },
  );

  it.each([false, true])(
    "keeps explicit width and box sizing with provider=%s",
    (shared) => {
      const field = (
        <Input dot="w-32" style={{ width: 160, boxSizing: "content-box" }} />
      );
      render(shared ? <WebStylesProvider>{field}</WebStylesProvider> : field);
      expect(screen.getByRole("textbox")).toHaveStyle({
        width: "160px",
        boxSizing: "content-box",
      });
    },
  );

  it("joins a caller class with recipe and Dot classes on the input inside its icon wrapper", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Input
          className="external-field"
          dot="p-[37px]"
          leftIcon={<span>icon</span>}
        />
      </WebStylesProvider>,
    );
    expect(html).toMatch(
      /<input[^>]*class="hua-input-[^"]*dot-c-[^"]* external-field"/,
    );
    expect(html).not.toMatch(/<div[^>]*class="[^"]*external-field/);
  });

  it("should render input element", () => {
    render(<Input type="text" placeholder="Enter text" />);

    const input = screen.getByPlaceholderText("Enter text");
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute("type", "text");
  });

  it("should set aria-invalid when error state", () => {
    render(<Input type="text" aria-invalid={true} />);

    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("should have inline styles applied", () => {
    const { container } = render(<Input type="text" />);

    const input = container.querySelector("input");
    // Standalone Input keeps the inline defaults outside the provider.
    expect(input).toBeInTheDocument();
    expect(input?.style.width).toBe("100%");
  });

  it("shares a low-priority foreground across standalone fields without overriding caller classes", () => {
    const html = renderToString(
      <>
        <Input className="custom" />
        <Input variant="outline" />
        <Input variant="filled" />
      </>,
    );
    const recipe = html.match(/data-href="(hua-input-foreground-[^"]+)"/)?.[1];
    expect(recipe).toBeDefined();
    expect(html).toContain("@layer hua-ui.dot-defaults {");
    expect(html).toContain(`:where(.${recipe}){color:var(--color-foreground)}`);
    expect(html.match(/<input[^>]*class="hua-input-foreground-/g)).toHaveLength(
      3,
    );
    expect(html).toContain(`class="${recipe} custom"`);
    expect(html).not.toMatch(/<input[^>]*style="(?:[^"]*;)?color:/);
  });

  it("keeps glass and caller colors above the default foreground", () => {
    const { rerender } = render(<Input variant="glass" />);
    const field = screen.getByRole("textbox");
    expect(field.style.color).toBe("white");

    rerender(<Input dot="text-[var(--color-primary)]" />);
    expect(field.style.color).toBe("var(--color-primary)");

    rerender(
      <Input dot="text-[var(--color-primary)]" style={{ color: "tomato" }} />,
    );
    expect(field.style.color).toBe("tomato");
  });

  it("shares one recipe on SSR and keeps validation state on the native field", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Input aria-label="Normal" />
        <Input aria-label="Invalid" error />
      </WebStylesProvider>,
    );
    expect(html.match(/<style[^>]+data-href="hua-input-/g)).toHaveLength(1);
    expect(html).toContain("color: var(--color-foreground)");
    expect(html).toContain(
      ":where(:not(:disabled)):where(:focus:not([data-hua-form-tone]))",
    );
    expect(html).toContain('data-hua-form-tone="error"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).not.toMatch(/<input[^>]+style=/);
  });

  it("should handle user input", async () => {
    const user = userEvent.setup();
    render(<Input type="text" />);

    const input = screen.getByRole("textbox");
    await user.type(input, "Hello");

    expect(input).toHaveValue("Hello");
  });

  it("should be disabled when disabled prop is set", () => {
    render(<Input type="text" disabled />);

    const input = screen.getByRole("textbox");
    expect(input).toBeDisabled();
  });

  it.each(["default", "outline", "filled", "glass"] as const)(
    "owns the %s border style without relying on an application reset",
    (variant) => {
      render(<Input aria-label="field" variant={variant} />);

      const field = screen.getByLabelText("field");
      expect(field.style.borderStyle).toBe("solid");
      expect(field.style.borderWidth).toBe("1px");
    },
  );

  it("retains its border style through error, success, focus, and disabled states", () => {
    const { rerender } = render(<Input aria-label="field" />);
    const field = screen.getByLabelText("field");

    for (const state of [
      { error: true },
      { success: true },
      { disabled: true },
    ]) {
      rerender(<Input aria-label="field" {...state} />);
      expect(field.style.borderStyle).toBe("solid");
      fireEvent.focus(field);
      expect(field.style.borderStyle).toBe("solid");
      fireEvent.blur(field);
    }
  });

  it("retains its own border after changing from glass to another variant", () => {
    const { rerender } = render(<Input aria-label="field" variant="glass" />);
    const field = screen.getByLabelText("field");
    for (const variant of ["outline", "default", "filled"] as const) {
      rerender(<Input aria-label="field" variant={variant} />);
      expect(field.style.borderStyle).toBe("solid");
      expect(field.style.borderWidth).toBe("1px");
    }
  });

  it("keeps caller dot and explicit border styles above component states and icon layout", () => {
    const { rerender } = render(
      <Input
        aria-label="field"
        error
        leftIcon={<span>icon</span>}
        dot="border-dashed"
      />,
    );
    const field = screen.getByLabelText("field");
    expect(field.style.borderStyle).toBe("dashed");
    expect(field.style.paddingLeft).toBe("40px");
    fireEvent.focus(field);
    expect(field.style.borderStyle).toBe("dashed");

    rerender(
      <Input
        aria-label="field"
        error
        disabled
        leftIcon={<span>icon</span>}
        dot="border-dashed"
        style={{ borderStyle: "dotted" }}
      />,
    );
    expect(field).toBeDisabled();
    expect(field.style.borderStyle).toBe("dotted");
    expect(field.style.opacity).toBe("0.5");
    expect(field.style.paddingLeft).toBe("40px");
  });

  it("restores its component border after caller border shorthand is removed", () => {
    const { rerender } = render(
      <Input aria-label="field" style={{ border: "3px dashed red" }} />,
    );
    const field = screen.getByLabelText("field");
    // null covers JavaScript callers; the public TypeScript style type stays unchanged.
    for (const border of [undefined, null, ""] as const) {
      rerender(
        <Input aria-label="field" style={{ border: "3px dashed red" }} />,
      );
      expect(field.style.borderWidth).toBe("3px");
      expect(field.style.borderStyle).toBe("dashed");

      rerender(
        <Input aria-label="field" style={{ border } as CSSProperties} />,
      );
      expect(field.style.borderWidth).toBe("");
      expect(field.style.borderStyle).toBe("");

      rerender(<Input aria-label="field" style={{}} />);
      expect(field.style.borderWidth).toBe("1px");
      expect(field.style.borderStyle).toBe("solid");
      expect(field.style.borderColor).toBe("var(--color-input)");
      expect(field.style.borderRadius).toBe("6px");
      expect(screen.getByLabelText("field")).toBe(field);
    }
  });
});
