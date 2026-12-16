import { describe, it, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { BarChart } from "../dashboard/BarChart";
import { TrendChart } from "../dashboard/TrendChart";

describe("chart data summaries", () => {
  it("keeps BarChart's explicit ceiling separate from its highest value", () => {
    const { container } = render(
      <BarChart
        title="Sales"
        data={[{ label: "A", value: 20 }]}
        maxValue={100}
      />,
    );
    expect(screen.getByRole("img")).toHaveAccessibleName(
      "Sales 차트 - 총 1개 항목, 최대값 20",
    );
    expect(screen.getByText("최고: 20")).toBeInTheDocument();
    expect(
      [...container.querySelectorAll("div")].find(
        (n) => n.style.minHeight === "4px",
      ),
    ).toHaveStyle({ height: "32px" });
  });
  it.each([
    [0.5, "0.5"],
    [-2, "-2"],
    [0, "0"],
  ])("reports a BarChart maximum below the scale floor: %s", (value, label) => {
    render(<BarChart data={[{ label: "A", value }]} />);
    expect(screen.getByText(`최고: ${label}`)).toBeInTheDocument();
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain(
      `최대값 ${label}`,
    );
  });
  it("updates BarChart through an empty data set without adding a statistics footer", () => {
    const { rerender } = render(
      <BarChart data={[{ label: "A", value: 20 }]} maxValue={100} />,
    );
    rerender(<BarChart data={[]} maxValue={100} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(
      "막대 그래프 차트 - 총 0개 항목, 최대값 0",
    );
    expect(screen.queryByText(/최고:/)).not.toBeInTheDocument();
    rerender(<BarChart data={[{ label: "B", value: 50 }]} maxValue={200} />);
    expect(screen.getByText("최고: 50")).toBeInTheDocument();
  });
  it("reports TrendChart data maximum while preserving its existing SVG scale", () => {
    const { container } = render(
      <TrendChart
        series={[{ label: "S", data: [1, 3] }]}
        categories={["A", "B"]}
      />,
    );
    expect(screen.getByRole("img")).toHaveAccessibleName(
      "트렌드 차트 - 1개 시리즈, 2개 카테고리, 최대값 3",
    );
    expect(container.querySelector('path[fill="none"]')).toHaveAttribute(
      "d",
      "M0 90C37 90 63 70 100 70",
    );
  });
  it("does not count the empty category placeholder as supplied data", () => {
    render(<TrendChart series={[{ label: "S", data: [] }]} categories={[]} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(
      "트렌드 차트 - 1개 시리즈, 0개 카테고리, 최대값 0",
    );
    expect(screen.getByText("—")).toBeInTheDocument();
  });
  it("updates the TrendChart summary when series and categories are removed", () => {
    const { rerender } = render(
      <TrendChart series={[{ label: "S", data: [4] }]} categories={["A"]} />,
    );
    rerender(<TrendChart series={[]} categories={[]} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(
      "트렌드 차트 - 0개 카테고리",
    );
  });
  it("server-renders the same escaped SVG tooltip text used by the client", () => {
    const props = {
      series: [{ label: "S & T", data: [3] }],
      categories: ["A"],
      showTooltip: true,
    };
    const html = renderToString(<TrendChart {...props} />);
    expect(html).toContain("<title>S &amp; T · A: 3</title>");
    const { container } = render(<TrendChart {...props} />);
    expect(container.querySelector("title")).toHaveTextContent("S & T · A: 3");
  });
  it("preserves caller accessible names for both charts", () => {
    render(
      <>
        <BarChart data={[]} aria-label="Custom bars" />
        <TrendChart series={[]} categories={[]} aria-label="Custom trend" />
      </>,
    );
    expect(
      screen.getByRole("img", { name: "Custom bars" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Custom trend" }),
    ).toBeInTheDocument();
  });
});

it("keeps zero at the baseline and exposes a full long label on hover", () => {
  const label = "QuarterlyRevenue".repeat(6);
  render(
    <BarChart
      data={[
        { label, value: 0 },
        { label: "B", value: 10 },
      ]}
    />,
  );
  const caption = screen.getByTitle(label);
  const column = caption.parentElement!;
  const scope = column.closest('[role="img"]')!.classList[0];
  expect(column).toHaveClass("hua-bar-chart-column");
  expect(column).not.toHaveAttribute("style");
  const css = Array.from(
    document.querySelectorAll("style"),
    (node) => node.textContent,
  ).join("\n");
  expect(css).toContain(
    `:where(.${scope} .hua-bar-chart-column){display:flex;flex-direction:column;align-items:center;min-width:0}`,
  );
  expect(caption.previousElementSibling?.firstElementChild).toHaveStyle({
    height: "0px",
  });
  expect(screen.queryByText(label + ": 0")).not.toBeInTheDocument();
  fireEvent.mouseEnter(column);
  expect(screen.getByText(label + ": 0")).toBeVisible();
  fireEvent.mouseLeave(column);
  expect(screen.queryByText(label + ": 0")).not.toBeInTheDocument();
});
