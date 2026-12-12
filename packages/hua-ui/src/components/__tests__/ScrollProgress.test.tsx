import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScrollProgress } from "../ScrollProgress";

describe("ScrollProgress", () => {
  it("should render progress bar", () => {
    const { container } = render(<ScrollProgress />);

    // Component renders as a div with position: fixed
    const bar = container.firstChild as HTMLElement;
    expect(bar).toBeInTheDocument();
    expect(bar).toHaveStyle({ position: "fixed" });
  });

  it("should use default height of 2px", () => {
    const { container } = render(<ScrollProgress />);

    const bar = container.firstChild as HTMLElement;
    expect(bar.style.height).toBe("2px");
  });

  it("should apply custom height", () => {
    const { container } = render(<ScrollProgress height={4} />);

    const bar = container.firstChild as HTMLElement;
    expect(bar.style.height).toBe("4px");
  });

  it("should position at top by default", () => {
    const { container } = render(<ScrollProgress />);

    const bar = container.firstChild as HTMLElement;
    // dot('top-0 left-0 right-0') → { top: '0px', left: '0px', right: '0px' }
    expect(bar).toHaveStyle({ top: "0px" });
  });

  it("should position at bottom", () => {
    const { container } = render(<ScrollProgress position="bottom" />);

    const bar = container.firstChild as HTMLElement;
    // dot('bottom-0 left-0 right-0') → { bottom: '0px' }
    expect(bar).toHaveStyle({ bottom: "0px" });
  });

  it("should apply gradient color by default", () => {
    const { container } = render(<ScrollProgress />);

    // The fill div uses resolveDot for the gradient color class
    // dot('bg-gradient-to-r from-teal-600 via-cyan-500 to-teal-600') → backgroundImage with gradient
    const children = container.querySelectorAll("div");
    const fillDiv = Array.from(children).find(
      (el) =>
        el.style.backgroundImage &&
        el.style.backgroundImage.includes("gradient"),
    );
    expect(fillDiv).toBeInTheDocument();
  });

  it("should apply primary color", () => {
    const { container } = render(<ScrollProgress color="primary" />);

    // dot('bg-primary') → { backgroundColor: 'var(--color-primary)' }
    const children = container.querySelectorAll("div");
    const fillDiv = Array.from(children).find(
      (el) => el.style.backgroundColor === "var(--color-primary)",
    );
    expect(fillDiv).toBeInTheDocument();
  });

  it("should show percentage when showPercentage is true", () => {
    render(<ScrollProgress showPercentage />);

    expect(screen.getByText("0%")).toBeInTheDocument();
  });

  it("should not show percentage by default", () => {
    render(<ScrollProgress />);

    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });

  it("should apply custom dot prop", () => {
    const { container } = render(<ScrollProgress dot="opacity-50" />);

    const bar = container.firstChild as HTMLElement;
    expect(bar).toHaveStyle({ opacity: "0.5" });
  });

  it("stays below the sidebar portal by default and honors explicit layers", () => {
    const { rerender } = render(<ScrollProgress />);
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveStyle({ position: "fixed", zIndex: "30" });

    rerender(<ScrollProgress dot="z-10" />);
    expect(bar.style.zIndex).toBe("10");

    rerender(<ScrollProgress dot="z-10" style={{ zIndex: 65 }} />);
    expect(bar.style.zIndex).toBe("65");
  });
});
