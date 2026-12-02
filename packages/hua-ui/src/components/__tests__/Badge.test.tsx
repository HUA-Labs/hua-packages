import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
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
    expect(badge?.getAttribute("style")).toContain("var(--badge-default-bg)");
    expect(badge?.getAttribute("style")).toContain("var(--badge-default-text)");
  });

  it("should apply secondary variant styles", () => {
    const { container } = render(<Badge variant="secondary">Secondary</Badge>);

    const badge = container.querySelector("div");
    expect(badge).toBeInTheDocument();
    expect(badge?.getAttribute("style")).toContain("var(--badge-secondary-bg)");
    expect(badge?.getAttribute("style")).toContain(
      "var(--badge-secondary-text)",
    );
  });

  it("should apply destructive variant styles", () => {
    const { container } = render(<Badge variant="destructive">Error</Badge>);

    const badge = container.querySelector("div");
    expect(badge).toBeInTheDocument();
    expect(badge?.getAttribute("style")).toContain(
      "var(--badge-destructive-bg)",
    );
  });

  it("should apply error variant styles", () => {
    const { container } = render(<Badge variant="error">Error</Badge>);

    const badge = container.querySelector("div");
    expect(badge).toBeInTheDocument();
    expect(badge?.getAttribute("style")).toContain(
      "var(--badge-destructive-bg)",
    );
  });

  it("should apply outline variant styles", () => {
    const { container } = render(<Badge variant="outline">Outline</Badge>);

    const badge = container.querySelector("div");
    expect(badge).toBeInTheDocument();
    const style = badge?.getAttribute("style") || "";
    expect(style).toContain("transparent");
    expect(style).toContain("var(--badge-outline-text)");
  });

  it("should apply glass variant styles", () => {
    const { container } = render(<Badge variant="glass">Glass</Badge>);

    const badge = container.querySelector("div");
    expect(badge).toBeInTheDocument();
    const style = badge?.getAttribute("style") || "";
    // glass uses createGlassStyle which resolves to rgba values
    expect(style).toContain("backdrop-filter");
  });

  it("should render with inline styles (no className)", () => {
    const { container } = render(<Badge>Badge</Badge>);

    const badge = container.querySelector("div");
    // Badge uses dot engine — inline styles, no class-based styling
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveStyle({ display: "inline-flex" });
  });
});
