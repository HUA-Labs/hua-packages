import { renderToStaticMarkup } from "react-dom/server";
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
    const css = renderToStaticMarkup(<Skeleton />);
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
  it.each([
    ["text", "4px", "100%", "16px"],
    ["circular", "9999px", "40px", "40px"],
    ["rounded", "8px", "100%", "200px"],
    ["rectangular", "0px", "100%", "200px"],
  ] as const)(
    "emits %s geometry in the matching SSR rule",
    (variant, radius, width, height) => {
      const html = renderToStaticMarkup(<Skeleton variant={variant} />);
      const id = html.match(/class="([^"]+)"/)?.[1];
      expect(id).toBeTruthy();
      const rule = html.split(":where(." + id + "){")[1]?.split("}")[0];
      expect(rule).toContain("border-radius:" + radius);
      expect(rule).toContain("width:" + width);
      expect(rule).toContain("height:" + height);
      expect(rule).toContain("animation:var(--hua-skeleton-pulse");
    },
  );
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

  it.each(["wave", "shimmer"] as const)(
    "shares gradient styles for %s",
    (animation) => {
      const html = renderToStaticMarkup(<Skeleton animation={animation} />);
      expect(html).toContain("background-size:200% 100%");
      expect(html).toContain("animation:var(--hua-skeleton-shimmer");
    },
  );
  it("leaves static shapes and composite layouts open to app classes", () => {
    const { container } = render(
      <>
        <Skeleton className="app" />
        <SkeletonList />
        <SkeletonTable className="table" />
      </>,
    );
    expect(container.querySelectorAll("[style]")).toHaveLength(0);
    expect(container.querySelector(".app")).toHaveAttribute(
      "data-hua-skeleton",
    );
    expect(
      container.querySelectorAll(".table [data-hua-skeleton]"),
    ).toHaveLength(24);
    expect(
      renderToStaticMarkup(<SkeletonTable />).match(
        /@keyframes hua-ui-skeleton-pulse/g,
      ),
    ).toHaveLength(1);
  });
  it("preserves dot precedence, explicit clears and identity", () => {
    const { container, rerender } = render(<Skeleton width={200} dot="w-20" />);
    const node = container.querySelector("div");
    expect(node).toHaveStyle({ width: "80px" });
    rerender(<Skeleton style={{ width: undefined }} />);
    expect(container.querySelector("div")).toBe(node);
    expect(node?.style.width).toBe("");
    expect(node?.style.height).toBe("16px");
  });
});
