import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { StatsPanel } from "../StatsPanel";

describe("StatsPanel", () => {
  const items = [
    { label: "Total Users", value: "1,234" },
    { label: "Active", value: "567" },
  ];

  it("should render stat items", () => {
    render(<StatsPanel items={items} />);
    expect(screen.getByText("Total Users")).toBeInTheDocument();
    expect(screen.getByText("1,234")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("567")).toBeInTheDocument();
  });

  it("should render title", () => {
    render(<StatsPanel title="Dashboard Stats" items={items} />);
    expect(screen.getByText("Dashboard Stats")).toBeInTheDocument();
  });

  it("should render trend indicator", () => {
    render(
      <StatsPanel
        items={[
          { label: "Revenue", value: "$10K", trend: "up", trendValue: "+12%" },
        ]}
      />,
    );
    // up trend renders ↑ arrow and trend value
    expect(screen.getByText(/↑/)).toBeInTheDocument();
    expect(screen.getByText(/\+12%/)).toBeInTheDocument();
  });

  it("should render down trend", () => {
    render(
      <StatsPanel
        items={[
          { label: "Churn", value: "5%", trend: "down", trendValue: "-3%" },
        ]}
      />,
    );
    // down trend renders ↓ arrow and trend value
    expect(screen.getByText(/↓/)).toBeInTheDocument();
    expect(screen.getByText(/-3%/)).toBeInTheDocument();
  });

  it("should render description", () => {
    render(
      <StatsPanel
        items={[{ label: "Users", value: "100", description: "Last 30 days" }]}
      />,
    );
    expect(screen.getByText("Last 30 days")).toBeInTheDocument();
  });

  it("should render icon", () => {
    render(
      <StatsPanel
        items={[
          {
            label: "Users",
            value: "100",
            icon: <span data-testid="stat-icon">📊</span>,
          },
        ]}
      />,
    );
    expect(screen.getByTestId("stat-icon")).toBeInTheDocument();
  });

  it("should show loading skeleton", () => {
    const { container } = render(<StatsPanel items={[]} loading columns={3} />);
    const skeletons = container.querySelectorAll("[data-hua-skeleton]");
    expect(skeletons.length).toBeGreaterThanOrEqual(3);
  });

  it("should apply column count", () => {
    const { container } = render(<StatsPanel items={items} columns={2} />);
    // Native responsive layout is supplied by the owned stylesheet, not inline Dot.
    const gridEl = container.querySelector('[style*="grid"]');
    expect(gridEl).toBeInTheDocument();
  });

  it("should render items count", () => {
    render(<StatsPanel items={items} />);
    // Should render all stat items
    expect(screen.getByText("Total Users")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("includes its existing breakpoint policy and instance column values in server markup", () => {
    const markup = renderToStaticMarkup(
      <StatsPanel items={[...items, ...items]} columns={3} />,
    );
    expect(markup).toContain("min-width: 1024px");
    expect(markup).toContain("min-width: 1280px");
    expect(markup).toContain("--hua-ui-stats-panel-large-columns:2");
    expect(markup).toContain("--hua-ui-stats-panel-columns:3");
    expect(markup).toContain('data-hua-stats-panel-columns=""');
  });

  it("delegates loading motion to intrinsic-size Skeleton cards without losing their content", () => {
    const markup = renderToStaticMarkup(
      <StatsPanel items={[]} loading columns={3} />,
    );
    const host = document.createElement("div");
    host.innerHTML = markup;
    const cards = host.querySelectorAll<HTMLElement>("[data-hua-skeleton]");
    expect(cards).toHaveLength(3);
    for (const card of cards) {
      expect(card.style.width).toBe("auto");
      expect(card.style.height).toBe("auto");
      expect(card.children).toHaveLength(3);
    }
    expect(markup).toContain("@keyframes hua-ui-skeleton-pulse");
    expect(markup).toContain("prefers-reduced-motion: reduce");
  });
});

it("uses panel width and populated tracks without changing values", () => {
  const markup = renderToStaticMarkup(
    <StatsPanel columns={4} items={[{ label: "Jobs", value: <b>001</b> }]} />,
  );
  expect(markup).toContain("container-name:hua-stats");
  expect(markup).toContain(
    "@container hua-stats (min-width: calc(24rem + 20px))",
  );
  expect(markup).toContain("--hua-ui-stats-panel-large-columns:1");
  expect(markup).toContain("--hua-ui-stats-panel-columns:1");
  expect(markup).toContain("<b>001</b>");
  const loading = renderToStaticMarkup(
    <StatsPanel loading columns={4} items={[]} />,
  );
  expect(loading).toContain("--hua-ui-stats-panel-columns:4");
});
