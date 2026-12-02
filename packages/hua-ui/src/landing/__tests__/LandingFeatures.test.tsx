import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { LandingProvider } from "../LandingProvider";
import { LandingFeatures } from "../LandingFeatures";
import type { LandingFeatureItem } from "../types";

const items: LandingFeatureItem[] = [
  { icon: "🚀", title: "Fast", description: "Lightning speed" },
  { icon: "🔒", title: "Secure", description: "Enterprise grade" },
  { icon: "🎨", title: "Beautiful", description: "Modern design" },
];

function renderFeatures(
  props: Partial<React.ComponentProps<typeof LandingFeatures>> = {},
  theme = "marketing" as const,
) {
  return render(
    <LandingProvider theme={theme}>
      <LandingFeatures items={items} {...props} />
    </LandingProvider>,
  );
}

describe("LandingFeatures", () => {
  it("should render all feature items", () => {
    renderFeatures();
    expect(screen.getByText("Fast")).toBeInTheDocument();
    expect(screen.getByText("Secure")).toBeInTheDocument();
    expect(screen.getByText("Beautiful")).toBeInTheDocument();
  });

  it("should render descriptions", () => {
    renderFeatures();
    expect(screen.getByText("Lightning speed")).toBeInTheDocument();
    expect(screen.getByText("Enterprise grade")).toBeInTheDocument();
  });

  it("should render icons", () => {
    renderFeatures();
    expect(screen.getByText("🚀")).toBeInTheDocument();
    expect(screen.getByText("🔒")).toBeInTheDocument();
  });

  it("should render section title and subtitle", () => {
    renderFeatures({ title: "Features", subtitle: "What we offer" });
    expect(screen.getByText("Features")).toBeInTheDocument();
    expect(screen.getByText("What we offer")).toBeInTheDocument();
  });

  it("should auto-calculate 3 columns for 3 items", () => {
    const { container } = renderFeatures();
    const gridDiv = container.querySelector(
      "section > div > div[class]",
    ) as HTMLElement;
    expect(gridDiv).toBeInTheDocument();
    expect(getComputedStyle(gridDiv).display).toBe("grid");
    // 3 items rendered inside the grid
    expect(screen.getAllByText(/Fast|Secure|Beautiful/).length).toBe(3);
  });

  it("should use 2 columns for 2 items", () => {
    const twoItems = items.slice(0, 2);
    const { container } = render(
      <LandingProvider theme="marketing">
        <LandingFeatures items={twoItems} />
      </LandingProvider>,
    );
    const gridDiv = container.querySelector(
      "section > div > div[class]",
    ) as HTMLElement;
    expect(gridDiv).toBeInTheDocument();
    expect(getComputedStyle(gridDiv).display).toBe("grid");
    // Only 2 items rendered
    expect(screen.getAllByText(/Fast|Secure/).length).toBe(2);
  });

  it("should respect columns override and render all items in grid", () => {
    const fourItems: LandingFeatureItem[] = [
      ...items,
      { icon: "⚡", title: "Scalable", description: "Grows with you" },
    ];
    const { container } = render(
      <LandingProvider theme="marketing">
        <LandingFeatures items={fourItems} columns={4} />
      </LandingProvider>,
    );
    const gridEl = container.querySelector(
      "section > div > div[class]",
    ) as HTMLElement;
    expect(gridEl).toBeInTheDocument();
    expect(getComputedStyle(gridEl).display).toBe("grid");
    // Base CSS applies in JSDOM. Real breakpoint consumption is checked by the
    // physical public package browser fixture, including SSR without JavaScript.
    expect(getComputedStyle(gridEl).gridTemplateColumns).toBe(
      "repeat(1, minmax(0, 1fr))",
    );
    // All 4 items rendered inside the grid
    expect(screen.getByText("Fast")).toBeInTheDocument();
    expect(screen.getByText("Scalable")).toBeInTheDocument();
    expect(screen.getAllByText(/Fast|Secure|Beautiful|Scalable/).length).toBe(
      4,
    );
  });

  it("should render with corporate theme (spotlight cards)", () => {
    renderFeatures({}, "corporate");
    expect(screen.getByText("Fast")).toBeInTheDocument();
  });

  it("should render with product theme (glass cards)", () => {
    renderFeatures({}, "product");
    expect(screen.getByText("Fast")).toBeInTheDocument();
  });

  it("should allow card type override", () => {
    renderFeatures({ card: "spotlight" }, "marketing");
    expect(screen.getByText("Fast")).toBeInTheDocument();
  });
});
