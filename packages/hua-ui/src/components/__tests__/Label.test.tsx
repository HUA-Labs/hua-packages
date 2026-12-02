import { describe, it, expect } from "vitest";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { render, screen } from "@testing-library/react";
import { Label } from "../Label";
import { WebStylesProvider } from "../../index";

describe("Label", () => {
  it("puts a Web class on the linked label and keeps the required marker separate", () => {
    const ref = createRef<HTMLLabelElement>();
    render(
      <>
        <Label
          ref={ref}
          className="external-label"
          htmlFor="address"
          required
          dot="p-[37px]"
        >
          Address
        </Label>
        <input id="address" />
      </>,
    );
    expect(ref.current).toHaveClass("external-label");
    expect(ref.current?.control).toBe(screen.getByRole("textbox"));
    expect(ref.current).toHaveStyle({ paddingLeft: "37px" });
    expect(screen.getByLabelText("required field")).not.toHaveClass(
      "external-label",
    );
  });

  it("uses conditional CSS on the label without moving legacy inline priority", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Label
          className="external-label"
          dot="p-4 md:p-8 md:text-xl hover:text-blue-500 divide-y-4"
          style={{ paddingLeft: 11 }}
        >
          Name
        </Label>
      </WebStylesProvider>,
    );
    const hostClass = html.match(/class="([^"]+) external-label"/)?.[1];
    expect(hostClass).toBeDefined();
    expect(html).toContain(`--hua-inline-${hostClass}-font-size: 20px`);
    expect(html).toContain(
      `font-size:var(--hua-inline-${hostClass}-font-size, 14px)`,
    );
    expect(html).toContain(`--hua-inline-${hostClass}-padding-right: 32px`);
    expect(html).toContain("padding-left:11px");
    expect(html).toContain(":hover");
    expect(html).not.toContain("> * + *");
  });

  it("should render label text", () => {
    render(<Label>Email</Label>);

    const label = screen.getByText("Email");
    expect(label).toBeInTheDocument();
  });

  it("should associate with input via htmlFor", () => {
    render(<Label htmlFor="email-input">Email</Label>);

    const label = screen.getByText("Email");
    expect(label).toHaveAttribute("for", "email-input");
  });

  it("should show required indicator when required", () => {
    render(<Label required>Name</Label>);

    const indicator = screen.getByLabelText("required field");
    expect(indicator).toBeInTheDocument();
    expect(indicator).toHaveTextContent("*");
  });

  it("should set aria-required when required", () => {
    render(<Label required>Name</Label>);

    const label = screen.getByText("Name");
    expect(label).toHaveAttribute("aria-required", "true");
  });

  it("should apply error color via inline style", () => {
    const { container } = render(<Label error>Error Label</Label>);

    const label = container.querySelector("label");
    // error uses color: var(--color-destructive)
    expect(label?.style.color).toBe("var(--color-destructive)");
  });

  it("should apply disabled color via inline style", () => {
    const { container } = render(<Label disabled>Disabled Label</Label>);

    const label = container.querySelector("label");
    // disabled uses color: var(--color-muted-foreground)
    expect(label?.style.color).toBe("var(--color-muted-foreground)");
  });

  it("should apply glass variant color via inline style", () => {
    const { container } = render(<Label variant="glass">Glass Label</Label>);

    const label = container.querySelector("label");
    // glass variant uses text-white -> color: #ffffff
    expect(label?.style.color).toBe("rgb(255, 255, 255)");
  });

  it("should apply glass variant error color via inline style", () => {
    const { container } = render(
      <Label variant="glass" error>
        Error
      </Label>,
    );

    const label = container.querySelector("label");
    // glass+error uses color: #f87171 (text-red-400)
    expect(label?.style.color).toBeTruthy();
  });

  it("should apply font-size via inline style (text-sm)", () => {
    const { container } = render(<Label>Label</Label>);

    const label = container.querySelector("label");
    // text-sm -> fontSize: 14px
    expect(label?.style.fontSize).toBe("14px");
  });

  it("should forward additional props", () => {
    render(<Label data-testid="my-label">Label</Label>);
    expect(screen.getByTestId("my-label")).toBeInTheDocument();
  });
});
