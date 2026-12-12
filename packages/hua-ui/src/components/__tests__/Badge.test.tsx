import { describe, it, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Badge } from "../Badge";

describe("Badge", () => {
  it("should render with text content", () => {
    render(<Badge>New</Badge>);

    const badge = screen.getByText("New");
    expect(badge).toBeInTheDocument();
  });

  it("should apply default variant styles", () => {
    const { container } = render(<Badge>Default</Badge>);

    const badge = container.querySelector("div");
    // CSS variable values can't be resolved by JSDOM — check via getAttribute
    expect(badge).toBeInTheDocument();
    expect(badge?.getAttribute("style")).toContain(
      "var(--badge-default-bg,var(--color-foreground,#0a161a))",
    );
    expect(badge?.getAttribute("style")).toContain(
      "var(--badge-default-text,var(--color-background,#fff))",
    );
  });

  it("should apply secondary variant styles", () => {
    const { container } = render(<Badge variant="secondary">Secondary</Badge>);

    const badge = container.querySelector("div");
    expect(badge).toBeInTheDocument();
    expect(badge?.getAttribute("style")).toContain(
      "var(--badge-secondary-bg,var(--color-secondary,#dae2e5))",
    );
    expect(badge?.getAttribute("style")).toContain(
      "var(--badge-secondary-text,var(--color-secondary-foreground,#0a161a))",
    );
  });

  it("should apply destructive variant styles", () => {
    const { container } = render(<Badge variant="destructive">Error</Badge>);

    const badge = container.querySelector("div");
    expect(badge).toBeInTheDocument();
    expect(badge?.getAttribute("style")).toContain(
      "var(--badge-destructive-bg,var(--color-destructive,#ca2c22))",
    );
  });

  it("should apply error variant styles", () => {
    const { container } = render(<Badge variant="error">Error</Badge>);

    const badge = container.querySelector("div");
    expect(badge).toBeInTheDocument();
    expect(badge?.getAttribute("style")).toContain(
      "var(--badge-destructive-bg,var(--color-destructive,#ca2c22))",
    );
  });

  it("should apply outline variant styles", () => {
    const { container } = render(<Badge variant="outline">Outline</Badge>);

    const badge = container.querySelector("div");
    expect(badge).toBeInTheDocument();
    const style = badge?.getAttribute("style") || "";
    expect(style).toContain("transparent");
    expect(style).toContain(
      "var(--badge-outline-text,var(--color-foreground,#0a161a))",
    );
  });

  it("should apply glass variant styles", () => {
    const { container } = render(<Badge variant="glass">Glass</Badge>);

    const badge = container.querySelector("div");
    expect(badge).toBeInTheDocument();
    const style = badge?.getAttribute("style") || "";
    expect(style).toContain("--badge-glass-bg");
    expect(style).toContain("--badge-glass-border");
    expect(style).toContain("backdrop-filter");
  });

  it.each(["outline", "glass"] as const)(
    "keeps the %s border visible without a reset and honors its token on hover",
    (variant) => {
      render(<Badge variant={variant}>Status</Badge>);
      const badge = screen.getByText("Status");
      for (const event of [fireEvent.mouseEnter, fireEvent.mouseLeave]) {
        event(badge);
        expect(badge.style.borderWidth).toBe("1px");
        expect(badge.style.borderStyle).toBe("solid");
        expect(badge.style.borderColor).toContain(
          `var(--badge-${variant}-border,`,
        );
      }
    },
  );

  it("keeps the caller's glass border shorthand across hover changes", () => {
    render(
      <Badge variant="glass" style={{ border: "3px solid purple" }}>
        Shorthand
      </Badge>,
    );
    const badge = screen.getByText("Shorthand");
    expect(badge.style.borderColor).toBe("purple");
    fireEvent.mouseEnter(badge);
    expect(badge.style.borderColor).toBe("purple");
    fireEvent.mouseLeave(badge);
    expect(badge.style.borderColor).toBe("purple");
  });

  it("preserves caller border overrides on a hovered glass badge", () => {
    render(
      <Badge
        variant="glass"
        className="custom"
        dot="border-2"
        style={{ borderColor: "red" }}
      >
        Custom
      </Badge>,
    );
    const badge = screen.getByText("Custom");
    fireEvent.mouseEnter(badge);
    expect(badge).toHaveClass("custom");
    expect(badge.style.borderWidth).toBe("2px");
    expect(badge.style.borderColor).toBe("red");
  });

  it("should render with inline styles (no className)", () => {
    const { container } = render(<Badge>Badge</Badge>);

    const badge = container.querySelector("div");
    // Badge uses dot engine — inline styles, no class-based styling
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveStyle({ display: "inline-flex" });
  });
});
