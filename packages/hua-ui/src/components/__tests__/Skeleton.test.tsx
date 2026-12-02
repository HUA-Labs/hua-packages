import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import {
  Skeleton,
  SkeletonText,
  SkeletonCircle,
  SkeletonList,
  SkeletonTable,
} from "../Skeleton";

describe("Skeleton", () => {
  it("includes scoped pulse and gradient rules with a pre-hydration motion preference", () => {
    const { container } = render(<Skeleton />);
    const css = container.querySelector("style")?.textContent ?? "";
    expect(css).toContain("@keyframes hua-ui-skeleton-pulse");
    expect(css).toContain("@keyframes hua-ui-skeleton-shimmer");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("--hua-skeleton-pulse: none");
    expect(css).toContain("--hua-skeleton-shimmer: none");
    expect(container.querySelector("div")).toHaveAttribute(
      "data-hua-skeleton",
      "",
    );
  });

  it("keeps caller animation and dimensions after defaults and dot", () => {
    const { container } = render(
      <Skeleton
        width={160}
        dot="w-20"
        style={{ width: 96, animation: "none" }}
      />,
    );
    const node = container.querySelector("div");
    expect(node).toHaveStyle({ width: "96px", animation: "none" });
  });

  it("forwards aliases and preserves fixed composite counts", () => {
    const { container } = render(
      <>
        <SkeletonText data-testid="text" width="75%" />
        <SkeletonCircle data-testid="circle" width={64} height={64} />
        <SkeletonList data-testid="list" />
        <SkeletonTable data-testid="table" />
      </>,
    );
    expect(container.querySelector('[data-testid="text"]')).toHaveStyle({
      width: "75%",
    });
    expect(container.querySelector('[data-testid="circle"]')).toHaveStyle({
      width: "64px",
      height: "64px",
    });
    expect(
      container.querySelector('[data-testid="list"]')?.children,
    ).toHaveLength(3);
    expect(
      container.querySelector('[data-testid="table"]')?.children,
    ).toHaveLength(6);
  });
  it("should render with animation style", () => {
    const { container } = render(<Skeleton />);

    // dot resolves animate-pulse -> animation: pulse 2s ... — inline style, not class
    const skeleton = container.querySelector("div");
    expect(skeleton).toBeInTheDocument();
    expect(skeleton?.style.animation).toContain("pulse");
  });

  it("should apply text variant by default", () => {
    const { container } = render(<Skeleton />);

    const skeleton = container.querySelector("div");
    // text: rounded w-full h-4 → { borderRadius: '4px', width: '100%', height: '16px' }
    expect(skeleton).toHaveStyle({ width: "100%" });
    expect(skeleton).toHaveStyle({ height: "16px" });
  });

  it("should apply circular variant", () => {
    const { container } = render(<Skeleton variant="circular" />);

    const skeleton = container.querySelector("div");
    // rounded-full w-10 h-10 → borderRadius: 9999px, width: 40px, height: 40px
    expect(skeleton).toHaveStyle({ borderRadius: "9999px" });
    expect(skeleton).toHaveStyle({ width: "40px" });
    expect(skeleton).toHaveStyle({ height: "40px" });
  });

  it("should apply rectangular variant", () => {
    const { container } = render(<Skeleton variant="rectangular" />);

    const skeleton = container.querySelector("div");
    // rounded-none → borderRadius: 0px
    expect(skeleton).toHaveStyle({ borderRadius: "0px" });
  });

  it("should apply rounded variant", () => {
    const { container } = render(<Skeleton variant="rounded" />);

    const skeleton = container.querySelector("div");
    // rounded-lg → borderRadius: 8px
    expect(skeleton).toHaveStyle({ borderRadius: "8px" });
  });

  it("should apply custom width as number", () => {
    const { container } = render(<Skeleton width={100} />);

    const skeleton = container.querySelector("div");
    expect(skeleton).toHaveStyle({ width: "100px" });
  });

  it("should apply custom width as string", () => {
    const { container } = render(<Skeleton width="50%" />);

    const skeleton = container.querySelector("div");
    expect(skeleton).toHaveStyle({ width: "50%" });
  });

  it("should apply custom height as number", () => {
    const { container } = render(<Skeleton height={50} />);

    const skeleton = container.querySelector("div");
    expect(skeleton).toHaveStyle({ height: "50px" });
  });

  it("should apply custom height as string", () => {
    const { container } = render(<Skeleton height="100px" />);

    const skeleton = container.querySelector("div");
    expect(skeleton).toHaveStyle({ height: "100px" });
  });

  it("should apply pulse animation by default", () => {
    const { container } = render(<Skeleton animation="pulse" />);

    const skeleton = container.querySelector("div");
    // PULSE_STYLE sets animation inline
    expect(skeleton?.style.animation).toContain("pulse");
  });

  it("should apply wave animation styles", () => {
    const { container } = render(<Skeleton animation="wave" />);

    const skeleton = container.querySelector("div");
    expect(skeleton).toHaveStyle({ backgroundSize: "200% 100%" });
  });

  it("should apply shimmer animation styles", () => {
    const { container } = render(<Skeleton animation="shimmer" />);

    const skeleton = container.querySelector("div");
    expect(skeleton).toHaveStyle({ backgroundSize: "200% 100%" });
  });

  it("should render skeleton element", () => {
    // Skeleton omits className from props — styles are inline only
    const { container } = render(<Skeleton />);

    const skeleton = container.querySelector("div");
    expect(skeleton).toBeInTheDocument();
    // Verify it has inline style set (animation + background color)
    expect(skeleton?.getAttribute("style")).toContain("animation");
  });
});
