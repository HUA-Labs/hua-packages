import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { Divider } from "../Divider";

describe("Divider", () => {
  it("should render horizontal by default", () => {
    const { container } = render(<Divider />);

    const divider = container.querySelector("div");
    expect(divider).toHaveStyle({ width: "100%" });
  });

  it("should render vertical orientation", () => {
    const { container } = render(<Divider orientation="vertical" />);

    const divider = container.querySelector("div");
    expect(divider).toHaveStyle({ height: "100%" });
  });

  it("should apply solid variant by default", () => {
    const { container } = render(<Divider />);

    const divider = container.querySelector("div");
    // solid default uses bg-border -> backgroundColor: var(--color-border)
    expect(divider).toHaveStyle({ backgroundColor: "var(--color-border)" });
  });

  it("should apply dashed variant", () => {
    const { container } = render(<Divider variant="dashed" />);

    const divider = container.querySelector("div");
    expect(divider).toHaveStyle({ borderStyle: "dashed" });
  });

  it("should apply dotted variant", () => {
    const { container } = render(<Divider variant="dotted" />);

    const divider = container.querySelector("div");
    expect(divider).toHaveStyle({ borderStyle: "dotted" });
  });

  it("should apply gradient variant for horizontal", () => {
    const { container } = render(<Divider variant="gradient" />);

    const divider = container.querySelector("div");
    // gradient uses backgroundImage: linear-gradient(to right, ...)
    expect(divider?.style.backgroundImage).toContain(
      "linear-gradient(to right",
    );
  });

  it("should apply gradient variant for vertical", () => {
    const { container } = render(
      <Divider variant="gradient" orientation="vertical" />,
    );

    const divider = container.querySelector("div");
    expect(divider?.style.backgroundImage).toContain(
      "linear-gradient(to bottom",
    );
  });

  it("should apply glass variant", () => {
    const { container } = render(<Divider variant="glass" />);

    const divider = container.querySelector("div");
    // glass uses via-white/30 in a gradient
    expect(divider?.style.backgroundImage).toContain(
      "linear-gradient(to right",
    );
    expect(divider?.style.backgroundImage).toContain("0.3");
  });

  it("should apply small size", () => {
    const { container } = render(<Divider size="sm" />);

    const divider = container.querySelector("div");
    expect(divider).toHaveStyle({ height: "1px" });
  });

  it("should apply medium size", () => {
    const { container } = render(<Divider size="md" />);

    const divider = container.querySelector("div");
    // h-0.5 -> 2px
    expect(divider).toHaveStyle({ height: "2px" });
  });

  it("should apply large size", () => {
    const { container } = render(<Divider size="lg" />);

    const divider = container.querySelector("div");
    // h-1 -> 4px
    expect(divider).toHaveStyle({ height: "4px" });
  });

  it("should apply default color", () => {
    const { container } = render(<Divider color="default" />);

    const divider = container.querySelector("div");
    expect(divider).toHaveStyle({ backgroundColor: "var(--color-border)" });
  });

  it("should apply primary color", () => {
    const { container } = render(<Divider color="primary" />);

    const divider = container.querySelector("div");
    // bg-primary/30 -> color-mix(in srgb, var(--color-primary) 30%, transparent)
    expect(divider?.style.backgroundColor).toContain("var(--color-primary)");
  });

  it("should apply spacing for horizontal", () => {
    const { container } = render(<Divider spacing="lg" />);

    const divider = container.querySelector("div");
    // my-8 -> marginTop: 32px, marginBottom: 32px
    expect(divider).toHaveStyle({ marginTop: "32px", marginBottom: "32px" });
  });

  it("should apply spacing for vertical", () => {
    const { container } = render(
      <Divider orientation="vertical" spacing="lg" />,
    );

    const divider = container.querySelector("div");
    // mx-8 -> marginLeft: 32px, marginRight: 32px
    expect(divider).toHaveStyle({ marginLeft: "32px", marginRight: "32px" });
  });

  it("should render with flex-shrink-0 and forward additional props", () => {
    const { container } = render(<Divider data-testid="my-divider" />);

    const divider = container.querySelector("div");
    expect(divider).toHaveStyle({ flexShrink: "0" });
    expect(divider).toHaveAttribute("data-testid", "my-divider");
  });
});
