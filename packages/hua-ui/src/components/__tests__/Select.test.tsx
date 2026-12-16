import { describe, it, expect, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Select } from "../Select";
import { IconProvider } from "../Icon/IconProvider";
import { WebStylesProvider } from "../WebStylesProvider";

describe("Select", () => {
  it("keeps the typed Web class on the native trigger and retains inline compatibility", () => {
    const { container } = render(
      <WebStylesProvider>
        <Select
          aria-label="Raw field"
          className="external-select"
          dot="p-[37px]"
        >
          <option value="one">One</option>
        </Select>
      </WebStylesProvider>,
    );
    const select = screen.getByRole("combobox", { name: "Raw field" });
    expect(select).toHaveClass("external-select");
    expect(select).toHaveStyle({ paddingLeft: "37px" });
    expect(select).not.toHaveAttribute("data-hua-select-web");
    expect(container.querySelectorAll(".external-select")).toHaveLength(1);
  });

  it("emits responsive Dot rules alongside the mixed-input inline cascade", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Select
          aria-label="Mixed field"
          className="pl-[7px]"
          dot="p-4 md:mt-8 divide-y-4 md:divide-y-8"
          multiple
        >
          <option value="one">One</option>
          <option value="two">Two</option>
        </Select>
      </WebStylesProvider>,
    );
    expect(html).toMatch(/@media \(min-width: 768px\)[^\n]*margin-top: 32px/);
    expect(html).not.toContain("> * + *");
    const select = html.match(/<select[^>]+>/)?.[0];
    expect(select).toContain("pl-[7px]");
    expect(select).toContain("padding-left:16px");
    expect(select).not.toContain("margin-top:");
    expect(select).not.toContain("data-hua-select-web");
  });

  it("keeps the existing child rule for Dot-only Select", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Select aria-label="Dot-only field" dot="divide-y-4" multiple>
          <option value="one">One</option>
          <option value="two">Two</option>
        </Select>
      </WebStylesProvider>,
    );
    expect(html).toContain("> * + * { border-top-width: 4px");
  });

  it("keeps caller style and picker variables on the native host under the Web provider", () => {
    render(
      <WebStylesProvider>
        <Select
          aria-label="Recipient"
          error
          name="recipient"
          indicatorSize={24}
          dot="h-8 md:h-12"
          style={{ color: "purple" }}
        >
          <option value="one">One</option>
        </Select>
      </WebStylesProvider>,
    );
    const select = screen.getByRole("combobox", { name: "Recipient" });
    expect(select).toHaveAttribute("data-hua-select-web");
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(select).toHaveAttribute("name", "recipient");
    expect(select.className).toMatch(/^hua-select-/);
    expect(select.style.color).toBe("purple");
    expect(select.style.height).toBe("");
    expect(
      select.style.getPropertyValue("--hua-select-trigger-padding-right"),
    ).toBe("48px");
    expect(select.style.getPropertyValue("--hua-select-anchor")).toMatch(
      /^--hua-select-/,
    );
  });

  it("keeps a decorative 16px default and reserves space for a larger provider indicator", () => {
    const sample = (indicatorSize?: number) => (
      <IconProvider set="phosphor" size={32}>
        <Select aria-label="Indicator" indicatorSize={indicatorSize}>
          <option value="1">Long option</option>
        </Select>
      </IconProvider>
    );
    const { container, rerender } = render(sample());
    const select = screen.getByRole("combobox");
    expect(select).toHaveStyle({ paddingRight: "40px" });
    expect(
      container.querySelector("[data-hua-select-indicator] svg"),
    ).toHaveAttribute("width", "16");
    rerender(sample(24));
    expect(select).toHaveStyle({ paddingRight: "48px" });
    expect(select).not.toHaveAttribute("indicatorSize");
    expect(
      container.querySelector("[data-hua-select-indicator] svg"),
    ).toHaveAttribute("width", "24");
    expect(
      container
        .querySelector("[data-hua-select-indicator] svg")
        ?.closest("div[aria-hidden]"),
    ).toHaveStyle({ pointerEvents: "none" });
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it.each([
    ["sm", 32, 36],
    ["md", 40, 40],
    ["lg", 48, 48],
  ] as const)(
    "centers the %s indicator and separates long values",
    (size, width, padding) => {
      const { container } = render(
        <Select aria-label="Size" size={size}>
          <option>Long option</option>
        </Select>,
      );
      expect(screen.getByRole("combobox").style.paddingRight).toBe(
        `${padding}px`,
      );
      expect(
        container.querySelector("[data-hua-select-indicator]"),
      ).toHaveStyle({
        width: `${width}px`,
        justifyContent: "center",
        alignItems: "center",
      });
    },
  );

  it.each(["ghost", "filled"] as const)(
    "supplies a visible open edge for %s",
    (variant) => {
      const html = renderToString(
        <Select variant={variant}>
          <option>Option</option>
        </Select>,
      );
      expect(html).toContain("var(--hua-select-open-edge, transparent)");
      expect(html).toContain(
        "--hua-select-open-edge: var(--color-input, #71717a)",
      );
    },
  );

  it("joins the picker without an extra stroke and keeps custom trigger edges", () => {
    const html = renderToString(
      <Select style={{ borderRadius: 10, paddingRight: 52 }}>
        <option>Long option</option>
      </Select>,
    );
    expect(html).toContain("--hua-select-open-shadow: none");
    expect(html).toContain("border-block-start-width: 0");
    expect(html).toContain("0 0 var(--radius-sm, 4px) var(--radius-sm, 4px)");
    expect(html).toContain("border-radius:10px");
    expect(html).toContain("padding-right:52px");
  });

  it("should render select element with options", () => {
    render(
      <Select aria-label="Choose option">
        <option value="1">Option 1</option>
        <option value="2">Option 2</option>
        <option value="3">Option 3</option>
      </Select>,
    );

    const select = screen.getByRole("combobox", { name: "Choose option" });
    expect(select).toBeInTheDocument();
    expect(select.querySelectorAll("option")).toHaveLength(3);
  });

  it("should render with placeholder", () => {
    render(
      <Select placeholder="Select an option">
        <option value="1">Option 1</option>
      </Select>,
    );

    const select = screen.getByRole("combobox");
    const placeholderOption = select.querySelector('option[value=""]');
    expect(placeholderOption).toBeInTheDocument();
    expect(placeholderOption).toHaveTextContent("Select an option");
    expect(placeholderOption).toHaveAttribute("disabled");
  });

  it("should fire onChange with selected value", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Select onChange={handleChange} aria-label="Select">
        <option value="1">Option 1</option>
        <option value="2">Option 2</option>
      </Select>,
    );

    const select = screen.getByRole("combobox");
    await user.selectOptions(select, "2");

    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(select).toHaveValue("2");
  });

  it("should be disabled when disabled prop is set", () => {
    render(
      <Select disabled aria-label="Disabled select">
        <option value="1">Option 1</option>
      </Select>,
    );

    const select = screen.getByRole("combobox");
    expect(select).toBeDisabled();
  });

  it("should apply size variants via inline style", () => {
    const { container } = render(
      <Select size="lg" aria-label="Large select">
        <option value="1">Option 1</option>
      </Select>,
    );

    const select = container.querySelector("select");
    // h-12 = 48px (dot engine produces px values)
    expect(select).toHaveStyle({ height: "48px" });
  });

  it("should have error state with aria-invalid", () => {
    render(
      <Select error aria-label="Error select">
        <option value="1">Option 1</option>
      </Select>,
    );

    const select = screen.getByRole("combobox");
    expect(select).toHaveAttribute("aria-invalid", "true");
  });

  it("should apply success state styles via inline style", () => {
    const { container } = render(
      <Select success aria-label="Success select">
        <option value="1">Option 1</option>
      </Select>,
    );

    const select = container.querySelector("select");
    // success state sets borderColor via FORM_BORDER_SUCCESS — check via getAttribute
    expect(select).toBeInTheDocument();
    expect(select?.getAttribute("style")).toContain("var(--color-success)");
  });
});
