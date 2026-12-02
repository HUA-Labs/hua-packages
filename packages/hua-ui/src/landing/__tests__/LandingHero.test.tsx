import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { LandingProvider } from "../LandingProvider";
import { LandingHero } from "../LandingHero";

function renderHero(
  props: React.ComponentProps<typeof LandingHero>,
  theme = "marketing" as const,
) {
  return render(
    <LandingProvider theme={theme}>
      <LandingHero {...props} />
    </LandingProvider>,
  );
}

describe("LandingHero", () => {
  it("should render title", () => {
    renderHero({ title: "Ship faster" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Ship faster",
    );
  });

  it("should render subtitle", () => {
    renderHero({ title: "Title", subtitle: "Build in minutes" });
    expect(screen.getByText("Build in minutes")).toBeInTheDocument();
  });

  it("should render description", () => {
    renderHero({ title: "Title", description: "Detailed description here" });
    expect(screen.getByText("Detailed description here")).toBeInTheDocument();
  });

  it("should render primary and secondary actions", () => {
    renderHero({
      title: "Title",
      primaryAction: <button>Get Started</button>,
      secondaryAction: <button>Learn More</button>,
    });
    expect(screen.getByText("Get Started")).toBeInTheDocument();
    expect(screen.getByText("Learn More")).toBeInTheDocument();
  });

  it("should render scroll indicator when enabled", () => {
    const { container } = renderHero({ title: "Title", scrollIndicator: true });
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("should not render scroll indicator by default", () => {
    const { container } = renderHero({ title: "Title" });
    // scrollIndicator=false means no svg arrow is rendered
    expect(container.querySelector("svg")).not.toBeInTheDocument();
  });

  it("should apply full size class for marketing theme", () => {
    const { container } = renderHero({ title: "Title" }, "marketing");
    const section = container.querySelector("section");
    expect(section).toBeInTheDocument();
    // marketing theme uses size='full' → dotCSS generates a hash class
    expect(section?.className).toBeTruthy();
    expect(section?.className).toMatch(/^dot-/);
  });

  it("should produce different classes for different sizes", () => {
    const { container: fullContainer } = renderHero(
      { title: "T" },
      "marketing",
    );
    const { container: xlContainer } = renderHero(
      { title: "T", size: "xl" },
      "marketing",
    );
    const fullClass = fullContainer.querySelector("section")?.className || "";
    const xlClass = xlContainer.querySelector("section")?.className || "";
    // Different size → different dotCSS hash → different className
    expect(fullClass).not.toBe(xlClass);
  });

  it("should render different class for corporate vs marketing theme", () => {
    const { container: mktg } = renderHero({ title: "T" }, "marketing");
    const { container: corp } = renderHero({ title: "T" }, "corporate");
    const mktgClass = mktg.querySelector("section")?.className || "";
    const corpClass = corp.querySelector("section")?.className || "";
    // Different themes → different sizing → different hash
    expect(mktgClass).not.toBe(corpClass);
  });

  it("should render dark background for product theme", () => {
    const { container: prodContainer } = renderHero({ title: "T" }, "product");
    const { container: mktgContainer } = renderHero(
      { title: "T" },
      "marketing",
    );
    const prodClass = prodContainer.querySelector("section")?.className || "";
    const mktgClass = mktgContainer.querySelector("section")?.className || "";
    // product=dark bg, marketing=default bg → different class hash
    expect(prodClass).not.toBe(mktgClass);
  });

  it("should accept ReactNode as title", () => {
    renderHero({ title: <span data-testid="custom-title">Custom</span> });
    expect(screen.getByTestId("custom-title")).toBeInTheDocument();
  });

  it("should change section class when dot prop is passed", () => {
    const { container: withDot } = renderHero({
      title: "T",
      dot: "p-8 bg-red-500",
    });
    const { container: noDot } = renderHero({ title: "T" });
    const withDotClass = withDot.querySelector("section")?.className || "";
    const noDotClass = noDot.querySelector("section")?.className || "";
    // dot prop changes the dotCSS input → different hash class
    expect(withDotClass).not.toBe(noDotClass);
    // Both should have a dot- prefixed hash class
    expect(withDotClass).toMatch(/^dot-/);
    expect(noDotClass).toMatch(/^dot-/);
  });
});
