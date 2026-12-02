import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Container } from "../Container";

describe("Container", () => {
  it("should render children", () => {
    render(<Container>Container content</Container>);

    const content = screen.getByText("Container content");
    expect(content).toBeInTheDocument();
  });

  it("should apply full width by default via inline style", () => {
    const { container } = render(<Container>Content</Container>);

    const containerEl = container.querySelector("div");
    expect(containerEl).toHaveStyle({ width: "100%" });
  });

  it("should apply default max-width (lg) via inline style", () => {
    const { container } = render(<Container>Content</Container>);

    const containerEl = container.querySelector("div");
    // max-w-6xl = 1152px (dot engine produces px values)
    expect(containerEl).toHaveStyle({ maxWidth: "1152px" });
  });

  it("should apply small max-width via inline style", () => {
    const { container } = render(<Container size="sm">Content</Container>);

    const containerEl = container.querySelector("div");
    // max-w-2xl = 672px
    expect(containerEl).toHaveStyle({ maxWidth: "672px" });
  });

  it("should apply medium max-width via inline style", () => {
    const { container } = render(<Container size="md">Content</Container>);

    const containerEl = container.querySelector("div");
    // max-w-4xl = 896px
    expect(containerEl).toHaveStyle({ maxWidth: "896px" });
  });

  it("should apply extra large max-width via inline style", () => {
    const { container } = render(<Container size="xl">Content</Container>);

    const containerEl = container.querySelector("div");
    // max-w-7xl = 1280px
    expect(containerEl).toHaveStyle({ maxWidth: "1280px" });
  });

  it("should apply full size via inline style", () => {
    const { container } = render(<Container size="full">Content</Container>);

    const containerEl = container.querySelector("div");
    expect(containerEl).toHaveStyle({ maxWidth: "100%" });
  });

  it("should apply default padding (md) via inline style", () => {
    const { container } = render(<Container>Content</Container>);

    const containerEl = container.querySelector("div");
    // padding md = px-6 py-12 → paddingLeft: 24px, paddingRight: 24px
    expect(containerEl).toHaveStyle({ paddingLeft: "24px" });
    expect(containerEl).toHaveStyle({ paddingRight: "24px" });
  });

  it("should apply no padding", () => {
    const { container } = render(<Container padding="none">Content</Container>);

    const containerEl = container.querySelector("div");
    // padding none = no paddingLeft/paddingRight
    expect(containerEl).not.toHaveStyle({ paddingLeft: "24px" });
  });

  it("should apply large padding via inline style", () => {
    const { container } = render(<Container padding="lg">Content</Container>);

    const containerEl = container.querySelector("div");
    // padding lg = px-8 py-16 → paddingLeft: 32px
    expect(containerEl).toHaveStyle({ paddingLeft: "32px" });
  });

  it("should center by default via inline style", () => {
    const { container } = render(<Container>Content</Container>);

    const containerEl = container.querySelector("div");
    expect(containerEl).toHaveStyle({ marginLeft: "auto" });
    expect(containerEl).toHaveStyle({ marginRight: "auto" });
  });

  it("should not center when centered is false", () => {
    const { container } = render(
      <Container centered={false}>Content</Container>,
    );

    const containerEl = container.querySelector("div");
    expect(containerEl).not.toHaveStyle({ marginLeft: "auto" });
  });

  it("should apply fluid mode via inline style", () => {
    const { container } = render(<Container fluid>Content</Container>);

    const containerEl = container.querySelector("div");
    expect(containerEl).toHaveStyle({ maxWidth: "100%" });
  });

  it("should render content (no className — uses inline styles)", () => {
    const { container } = render(<Container>Content</Container>);

    const containerEl = container.querySelector("div");
    // Container uses dot engine — no className. Verify it renders correctly.
    expect(containerEl).toBeInTheDocument();
    expect(containerEl).toHaveStyle({ width: "100%" });
  });
});
