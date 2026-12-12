import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScrollToTop } from "../ScrollToTop";
import { IconProvider } from "../Icon/IconProvider";

describe("ScrollToTop", () => {
  it("keeps the 20px default and sizes both the wrapper and SVG without changing button size", () => {
    const sample = (iconSize?: number) => (
      <IconProvider set="phosphor" size={48}>
        <ScrollToTop iconSize={iconSize} />
      </IconProvider>
    );
    const { rerender } = render(sample());
    const button = screen.getByLabelText("Scroll to top");
    for (const size of [20, 24, 32]) {
      if (size !== 20) rerender(sample(size));
      expect(button.querySelector("span")).toHaveStyle({
        width: `${size}px`,
        height: `${size}px`,
      });
      expect(button.querySelector("svg")).toHaveAttribute(
        "width",
        String(size),
      );
      expect(button.querySelector("svg")).toHaveAttribute(
        "height",
        String(size),
      );
      expect(button).toHaveStyle({ width: "40px" });
      expect(button).not.toHaveAttribute("iconSize");
    }
  });

  it("should render a button", () => {
    render(<ScrollToTop />);
    expect(screen.getByLabelText("Scroll to top")).toBeInTheDocument();
  });

  it("should have aria-label", () => {
    render(<ScrollToTop />);
    expect(screen.getByLabelText("Scroll to top")).toHaveAttribute(
      "aria-label",
      "Scroll to top",
    );
  });

  it("should apply size variants", () => {
    const { rerender } = render(<ScrollToTop size="sm" />);
    // dot('w-8 h-8') → { width: '32px', height: '32px' }
    expect(screen.getByLabelText("Scroll to top")).toHaveStyle({
      width: "32px",
    });

    rerender(<ScrollToTop size="lg" />);
    // dot('w-12 h-12') → { width: '48px', height: '48px' }
    expect(screen.getByLabelText("Scroll to top")).toHaveStyle({
      width: "48px",
    });
  });

  it("should apply variant styles", () => {
    const { rerender } = render(<ScrollToTop variant="primary" />);
    // primary variant includes 'bg-primary/70' → color-mix — check via getAttribute
    const btn = screen.getByLabelText("Scroll to top");
    expect(btn.getAttribute("style")).toContain("color-mix");

    rerender(<ScrollToTop variant="ghost" />);
    // ghost variant includes 'bg-transparent' → { backgroundColor: 'transparent' }
    // We check via getAttribute since JSDOM may not evaluate transparent properly
    const btn2 = screen.getByLabelText("Scroll to top");
    expect(btn2.getAttribute("style")).toContain(
      "background-color: transparent",
    );
  });

  it("should be hidden by default (not scrolled)", () => {
    render(<ScrollToTop />);
    // Not scrolled → isVisible=false → opacity-0 → { opacity: '0' }
    expect(screen.getByLabelText("Scroll to top")).toHaveStyle({
      opacity: "0",
    });
  });

  it("should apply custom dot prop", () => {
    render(<ScrollToTop dot="m-4" />);
    // dot('m-4') → { margin: '16px' }
    expect(screen.getByLabelText("Scroll to top")).toHaveStyle({
      margin: "16px",
    });
  });

  it("keeps fixed positioning and leaves the default layer to CSS", () => {
    const { rerender } = render(<ScrollToTop />);
    const button = screen.getByLabelText("Scroll to top");
    expect(button.style.position).toBe("fixed");
    expect(button.style.zIndex).toBe("");

    rerender(<ScrollToTop className="custom-layer" />);
    expect(button).toHaveClass("custom-layer");
    expect(button.style.zIndex).toBe("");
  });

  it("uses the dot layer unless style overrides it", () => {
    const { rerender } = render(<ScrollToTop dot="z-10" />);
    const button = screen.getByLabelText("Scroll to top");
    expect(button.style.zIndex).toBe("10");

    rerender(<ScrollToTop dot="z-10" style={{ zIndex: 20 }} />);
    expect(button.style.zIndex).toBe("20");
  });
});
