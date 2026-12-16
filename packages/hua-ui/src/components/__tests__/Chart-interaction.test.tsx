import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BarChart } from "../dashboard/BarChart";
import { MiniBarChart } from "../dashboard/MiniBarChart";
import { PieChart } from "../dashboard/PieChart";

const data = [
  { label: "A", value: 12, color: "#5342ab" },
  { label: "B", value: 4 },
];
describe("shared chart values", () => {
  it("keeps units in the title and readings without repeating them above each bar", () => {
    const { rerender } = render(
      <BarChart title="Visits" data={data} unit=" visits" locale="en" />,
    );
    const chart = screen.getByRole("img");
    expect(screen.getByText("(visits)")).toBeVisible();
    expect(screen.getByText("12")).toBeVisible();
    expect(chart).toHaveAccessibleDescription("A: 12 visits, B: 4 visits");
    fireEvent.keyDown(chart, { key: "ArrowLeft" });
    const first = screen.getByText("A");
    fireEvent.mouseEnter(first);
    expect(screen.getByText("B: 4 visits")).toBeVisible();
    fireEvent.mouseMove(first);
    expect(screen.getByText("A: 12 visits")).toBeVisible();
    rerender(<BarChart data={data} unit=" visits" locale="en" />);
    expect(screen.getByText("12 visits")).toBeVisible();
  });

  it("keeps a single tab stop and scrolls in plot coordinates", () => {
    render(<BarChart data={data} />);
    const chart = screen.getByRole("img");
    const last = screen.getByText("B").parentElement!;
    const row = last.parentElement!;
    expect(chart.tabIndex).toBe(0);
    expect(row.tabIndex).toBe(-1);
    Object.defineProperties(row, {
      clientWidth: { value: 100 },
      scrollWidth: { value: 180 },
    });
    Object.defineProperties(last, {
      offsetLeft: { value: 110 },
      offsetWidth: { value: 70 },
    });
    fireEvent.keyDown(chart, { key: "ArrowLeft" });
    expect(row.scrollLeft).toBe(80);
    fireEvent.keyDown(chart, { key: "ArrowRight" });
    expect(row.scrollLeft).toBe(0);
  });

  it("caps the painted bars while preserving responsive columns", () => {
    const { container, rerender } = render(
      <BarChart data={data} maxBarWidth={12} />,
    );
    const bars = (width: number) =>
      container.querySelectorAll(`[style*="max-width: ${width}px"]`);
    expect(bars(12)).toHaveLength(2);
    rerender(<BarChart data={data} maxBarWidth={-1} />);
    expect(bars(48)).toHaveLength(2);
    rerender(<MiniBarChart data={[1, 2]} maxBarWidth={8} />);
    expect(bars(8)).toHaveLength(2);
    rerender(<MiniBarChart data={[1, 2]} maxBarWidth={NaN} />);
    expect(bars(56)).toHaveLength(2);
  });

  it.each([
    { count: 0, enabled: true },
    { count: 2, enabled: true },
    { count: 3, enabled: false },
  ])(
    "discards a bar selection at count=$count, enabled=$enabled",
    ({ count, enabled }) => {
      const original = [...data, { label: "C", value: 4 }];
      const { rerender } = render(<BarChart data={original} />);
      const chart = screen.getByRole("img");
      fireEvent.keyDown(chart, { key: "ArrowLeft" });
      expect(screen.getByText("C: 4")).toBeVisible();
      rerender(
        <BarChart data={original.slice(0, count)} showTooltip={enabled} />,
      );
      expect(screen.queryByText("C: 4")).toBeNull();
      rerender(<BarChart data={[...data, { label: "New", value: 9 }]} />);
      expect(screen.queryByText("New: 9")).toBeNull();
      fireEvent.keyDown(chart, { key: "ArrowRight" });
      expect(screen.getByText("A: 12")).toBeVisible();
    },
  );

  it("ignores mouse entry while bar inspection is disabled", () => {
    const { rerender } = render(<BarChart data={data} showTooltip={false} />);
    fireEvent.mouseEnter(screen.getByText("B"));
    rerender(<BarChart data={data} />);
    expect(screen.queryByText("B: 4")).toBeNull();
  });

  it("inspects bars in both directions and dismisses the tooltip", () => {
    render(<BarChart data={data} locale="en" />);
    const bars = screen.getByRole("img");
    expect(bars).toHaveAccessibleDescription("A: 12, B: 4");
    fireEvent.keyDown(bars, { key: "ArrowRight" });
    expect(screen.getByText("A: 12")).toBeVisible();
    fireEvent.keyDown(bars, { key: "ArrowLeft" });
    expect(screen.getByText("B: 4")).toBeVisible();
    fireEvent.keyDown(bars, { key: "Escape" });
    expect(screen.queryByText("B: 4")).toBeNull();
  });
  it("retains color overrides and switches between total and selected share", () => {
    const { container } = render(<PieChart data={data} donut locale="en" />);
    expect(container.querySelector('use[data-face="top"]')).toHaveAttribute(
      "color",
      "#5342ab",
    );
    const button = screen.getByRole("button", { name: "A 12 75%" });
    expect(screen.getByText("Total")).toBeVisible();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector("svg")?.textContent).toContain("75%");
    fireEvent.click(button);
    expect(screen.getByText("Total")).toBeVisible();
  });
  it("handles one segment, zeros, empty and invalid values", () => {
    const { container, rerender } = render(
      <PieChart data={[...data.slice(0, 1), { label: "B", value: 0 }]} />,
    );
    expect(container.querySelectorAll("circle")).toHaveLength(1);
    expect(container.querySelector("path")).toBeNull();
    rerender(
      <PieChart
        data={[0, -1, NaN, Infinity].map((value) => ({ label: "A", value }))}
      />,
    );
    expect(screen.getByRole("status")).toBeVisible();
    rerender(<PieChart data={[]} locale="en" />);
    expect(screen.getByRole("status")).toHaveTextContent("No data");
  });
  it.each(["select", "hover"])("clears %s when hiding the legend", (action) => {
    const updated = [
      { label: "A", value: 2 },
      { label: "B", value: 98 },
    ];
    const { container, rerender } = render(
      <PieChart data={data} donut locale="en" />,
    );
    const first = screen.getAllByRole("button")[0];
    if (action === "select") fireEvent.click(first);
    else fireEvent.mouseEnter(first);
    const chart = screen.getByRole("img");
    expect(chart).toHaveTextContent("75%12");
    rerender(<PieChart data={data} donut locale="en" showLegend={false} />);
    expect(chart).toHaveTextContent("Total16");
    const slices = container.querySelectorAll('svg use[data-face="top"]');
    expect(slices).toHaveLength(2);
    expect(slices[0]).toHaveAttribute("color", "#5342ab");
    slices.forEach((node) =>
      expect(node.getAttribute("color")).not.toContain("46%"),
    );
    fireEvent.click(slices[1]);
    rerender(<PieChart data={updated} donut locale="en" showLegend={false} />);
    expect(chart).toHaveTextContent("Total100");
    rerender(<PieChart data={updated} donut locale="en" />);
    expect(chart).toHaveTextContent("Total100");
    expect(screen.queryByRole("button", { pressed: true })).toBeNull();
  });
  it("keeps a readable summary when the legend is hidden", () => {
    render(<PieChart data={data} showLegend={false} title="Share" />);
    expect(screen.getByRole("img")).toHaveAccessibleName("Share · A 12, B 4");
    expect(screen.queryByRole("button")).toBeNull();
  });
});

it("keeps the pie amount intact and uses foreground on the active legend", () => {
  const { rerender } = render(<PieChart data={data} />);
  const button = screen.getByRole("button", { name: "A 12 75%" });
  const amount = button.querySelector("strong")!;
  const share = screen.getByText("75%");

  expect(amount.parentElement).toBe(share.parentElement);
  expect(button.style.flexWrap).toBe("wrap");
  fireEvent.click(button);
  expect(share.style.color).toBe(button.style.color);
  rerender(<PieChart data={data} showPercentage={false} showLabels={false} />);
  expect(screen.getByRole("button", { name: "A 12 75%" })).toHaveTextContent(
    /^12$/,
  );
});

it.each([1250000, 123456789012345, 123456789012345.67])(
  "limits the intrinsic width of pie amount %s to its own row",
  (value) => {
    const { container } = render(
      <PieChart data={[{ label: "Sales", value }]} locale="en-US" />,
    );
    const amount = container.querySelector("button strong")!;
    expect(amount.textContent).toBe(value.toLocaleString("en-US"));
    const scope = container.firstElementChild!.classList[0];
    expect(amount).toHaveClass("hua-pie-chart-amount");
    expect(amount).not.toHaveAttribute("style");
    const css = Array.from(
      document.querySelectorAll("style"),
      (node) => node.textContent,
    ).join("\n");
    expect(css).toContain(
      `:where(.${scope} .hua-pie-chart-amount){font-weight:600;width:max-content;max-width:100%;white-space:normal;overflow-wrap:anywhere}`,
    );
  },
);
