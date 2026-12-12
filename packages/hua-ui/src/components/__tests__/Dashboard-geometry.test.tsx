import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { TrendChart } from "../dashboard/TrendChart";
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
  expect(container.querySelector("path")).toHaveAttribute(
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
  const { container } = render(
    <MetricCard title="New" value={10} showChart chartData={[2, 8]} />,
  );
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
