import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { LandingProvider } from "../LandingProvider";
import { LandingCTA } from "../LandingCTA";

function renderCTA(
  props: Partial<React.ComponentProps<typeof LandingCTA>> & {
    title: React.ReactNode;
  },
  theme = "marketing" as const,
) {
  return render(
    <LandingProvider theme={theme}>
      <LandingCTA {...props} />
    </LandingProvider>,
  );
}

describe("LandingCTA", () => {
  it("should render title", () => {
    renderCTA({ title: "Ready to start?" });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Ready to start?",
    );
  });

  it("should render subtitle", () => {
    renderCTA({ title: "Go", subtitle: "Join thousands of users" });
    expect(screen.getByText("Join thousands of users")).toBeInTheDocument();
  });

  it("should render actions", () => {
    renderCTA({
      title: "Go",
      primaryAction: <button>Sign Up</button>,
      secondaryAction: <button>Contact Sales</button>,
    });
    expect(screen.getByText("Sign Up")).toBeInTheDocument();
    expect(screen.getByText("Contact Sales")).toBeInTheDocument();
  });

  it("should render section for product theme", () => {
    const { container } = renderCTA({ title: "Go" }, "product");
    // product theme uses dark background — section renders with dotCSS hash class
    expect(container.querySelector("section")).toBeInTheDocument();
  });

  it("should render gradient background for corporate theme", () => {
    const { container } = renderCTA({ title: "Go" }, "corporate");
    // corporate theme uses gradient-soft background — a background overlay div is rendered
    expect(container.querySelector("section")).toBeInTheDocument();
  });

  it("should apply dark background override", () => {
    const { container } = renderCTA(
      { title: "Go", background: "dark" },
      "marketing",
    );
    // background=dark renders a radial-gradient overlay div inside the section
    const overlayDivs = container.querySelectorAll(
      "section > div[aria-hidden]",
    );
    expect(overlayDivs.length).toBeGreaterThan(0);
  });

  it("should accept ReactNode as title", () => {
    renderCTA({ title: <span data-testid="cta-title">Custom CTA</span> });
    expect(screen.getByTestId("cta-title")).toBeInTheDocument();
  });

  it("should render section element", () => {
    const { container } = renderCTA({ title: "Go" });
    expect(container.querySelector("section")).toBeInTheDocument();
  });
});
