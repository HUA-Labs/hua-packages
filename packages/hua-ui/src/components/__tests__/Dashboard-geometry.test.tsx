import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { TrendChart } from "../dashboard/TrendChart";
import { MiniBarChart } from "../dashboard/MiniBarChart";
import { MetricCard } from "../dashboard/MetricCard";
import { StatCard } from "../dashboard/StatCard";
import { ActionToolbar } from "../ActionToolbar";

it("scales the line geometry without scaling stroke width or marker radii", () => {
  const { container, rerender } = render(
    <TrendChart
      series={[{ label: "New", data: [0, 9, 20] }]}
      categories={["Mon", "Tue", "Wed"]}
    />,
  );
  expect(container.querySelector('path[fill="none"]')).toHaveAttribute(
    "vector-effect",
    "non-scaling-stroke",
  );
  const markers = [...container.querySelectorAll("circle")];
  expect(markers.map((p) => p.getAttribute("cx"))).toEqual([
    "0%",
    "50%",
    "100%",
  ]);
  expect(markers[0].ownerSVGElement).not.toHaveAttribute("viewBox");
  rerender(
    <TrendChart series={[{ label: "New", data: [3] }]} categories={["Only"]} />,
  );
  expect(container.querySelector("circle")).toHaveAttribute("cx", "50%");
});
it("anchors the marker to its own bar before hover", () => {
  const { container } = render(<MiniBarChart data={[2, 8]} />);
  const markers = [...container.querySelectorAll("div")].filter(
    (n) => n.style.top === "-4px",
  );
  expect(markers.map((n) => n.parentElement?.style.position)).toEqual([
    "relative",
    "relative",
  ]);
});
it("keeps custom StatCard theme tokens with standalone defaults", () => {
  const { container } = render(
    <StatCard title="Open" value={7} color="blue" variant="gradient" />,
  );
  expect(container.firstElementChild?.getAttribute("style")).toContain(
    "var(--stat-card-blue-gradient-from,",
  );
});
it("keeps the empty bulk action disabled and announces the selection count", () => {
  render(
    <ActionToolbar
      lang="en"
      isSelectMode
      actions={[]}
      totalCount={0}
      selectedCount={0}
      onToggleSelectAll={() => {}}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("0 / 0");
  expect(screen.getByText("Select all").closest("button")).toBeDisabled();
});

it.each(["default", "gradient"] as const)(
  "keeps %s metric bars plain with distinct emphasis",
  (variant) => {
    const { container } = render(
      <MetricCard
        title="New"
        variant={variant}
        color="orange"
        value={10}
        showChart
        chartData={[0, 1, 100]}
      />,
    );
    const nodes = [...container.querySelectorAll("div")];
    expect(nodes.some((n) => n.style.top === "-4px")).toBe(false);
    const bars = nodes.filter((n) => n.style.maxWidth === "32px");
    expect(bars.map((n) => n.style.height)).toEqual(["0px", "8px", "56px"]);
    expect(bars[1].style.backgroundColor).toMatch(/#ea580c|234, 88, 12/);
    expect(bars[2].style.backgroundColor).not.toEqual(
      bars[1].style.backgroundColor,
    );
  },
);
it("wraps the mobile action label and keeps caller sizing last", () => {
  const { container } = render(
    <ActionToolbar
      actions={[
        {
          label: "Export selected transactions",
          dot: "min-h-[52px]",
          onClick: () => {},
        },
      ]}
    />,
  );
  const button = container.querySelector("button")!;
  expect(button.style.minHeight).toBe("52px");
  expect(button.querySelector("span")?.style.overflowWrap).toBe("anywhere");
});

it("uses a light fallback on gradient trends without losing the token", () => {
  const { container } = render(
    <StatCard
      title="Open"
      value={7}
      variant="gradient"
      trend={{ positive: false, value: 1, label: "Yesterday" }}
    />,
  );
  expect(container.innerHTML).toContain("var(--stat-card-trend-neg, white)");
});

it("keeps explicit line and marker colors", () => {
  const { container } = render(
    <TrendChart
      categories={["a", "b"]}
      series={[{ label: "custom", color: "#123456", data: [1, 2] }]}
    />,
  );
  expect(container.querySelector('path[fill="none"]')).toHaveAttribute(
    "stroke",
    "#123456",
  );
  expect(container.querySelector("circle")).toHaveAttribute("fill", "#123456");
});
