import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { StatCard } from "../dashboard/StatCard";
import { MetricCard } from "../dashboard/MetricCard";
import { ProgressCard } from "../dashboard/ProgressCard";
import { SummaryCard } from "../dashboard/SummaryCard";
import { StatsPanel } from "../StatsPanel";

it("retains numeric formatting, custom panel content and trend semantics", () => {
  const trend = { value: -12, positive: false, label: "Last week" };
  render(
    <>
      <StatCard title="Open" value={0} trend={trend} />
      <MetricCard title="Closed" value={12345} trend={trend} />
      <StatsPanel items={[{ label: "Custom", value: <strong>0123</strong> }]} />
    </>,
  );
  expect(screen.getByText("0").tagName).toBe("H3");
  expect(screen.getByText((12345).toLocaleString()).tagName).toBe("H3");
  expect(screen.getByText("0123").tagName).toBe("STRONG");
  expect(screen.getAllByText("↓ 12%")).toHaveLength(2);
});

it("marks loading cards busy and hides pending values", () => {
  const props = { title: "Pending", value: "Hidden", loading: true };
  const { container } = render(
    <>
      <StatCard {...props} />
      <SummaryCard {...props} />
      <MetricCard {...props} />
      <ProgressCard title="Pending" current={1} total={2} loading />
      <StatsPanel items={[{ label: "Custom", value: "Hidden" }]} loading />
    </>,
  );
  expect(
    container.querySelectorAll(':scope > [aria-busy="true"]'),
  ).toHaveLength(5);
  expect(screen.queryByText("Hidden")).toBeNull();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

it("respects summary overrides, footer and action", () => {
  const hit = vi.fn();
  const { container } = render(
    <SummaryCard
      title="Open"
      value={12}
      style={{ backgroundColor: "navy" }}
      onClick={hit}
      actionLabel="View"
      footer="Recent"
    />,
  );
  expect(
    (container.firstElementChild as HTMLElement).style.backgroundColor,
  ).toBe("navy");
  screen.getByRole("button", { name: "View" }).click();
  expect(hit).toHaveBeenCalledOnce();
  expect(screen.getByText("Recent")).toBeInTheDocument();
});

it("keeps custom icons, raw panel strings and the summary action separate", () => {
  const props = { title: "Queue", value: 12345, icon: <strong>Custom</strong> };
  render(
    <>
      <StatCard {...props} />
      <MetricCard {...props} chartData={[]} showChart />
      <SummaryCard
        {...props}
        subtitle="Open"
        href="/queue"
        actionLabel="Inspect"
      />
      <StatsPanel items={[{ label: "Queue", value: "001", icon: "home" }]} />
    </>,
  );
  expect(screen.getAllByText("Custom")).toHaveLength(3);
  expect(
    screen.getAllByText((12345).toLocaleString()).map((n) => n.tagName),
  ).toEqual(["H3", "H3", "DIV"]);
  expect(screen.getByText("home")).toBeInTheDocument();
  expect(screen.getByText("001")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Inspect" })).toHaveAttribute(
    "href",
    "/queue",
  );
  expect(screen.queryByRole("img")).toBeNull();
});

it("gives loading priority over an empty value and hides only the summary subtitle", () => {
  const props = { title: "Queue", value: "", loading: true };
  render(
    <>
      <StatCard {...props} emptyState="Nothing" description="Current" />
      <MetricCard {...props} description="Current" />
      <SummaryCard {...props} subtitle="Pending subtitle" footer="Footer" />
    </>,
  );
  expect(screen.queryByText("Nothing")).toBeNull();
  expect(screen.getAllByText("Current")).toHaveLength(2);
  expect(screen.queryByText("Pending subtitle")).toBeNull();
  expect(screen.getByText("Footer")).toBeInTheDocument();
});
