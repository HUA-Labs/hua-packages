import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  horizontalPath,
  projectedGaps,
  roundedSector,
} from "../dashboard/paths";
import { TrendChart } from "../dashboard/TrendChart";
import { PieChart } from "../dashboard/PieChart";
import { BarChart } from "../dashboard/BarChart";
import { MiniBarChart } from "../dashboard/MiniBarChart";

it("keeps equal horizontal handles through a rising middle point", () => {
  const points = [
    { x: 0, y: 4 },
    { x: 100, y: 6 },
    { x: 200, y: 12 },
  ];
  expect(horizontalPath(points, 0.74)).toBe(
    "M0 4C37 4 63 6 100 6C137 6 163 12 200 12",
  );
  expect(horizontalPath(points, 0)).toBe("M0 4L100 6L200 12");
});
it.each(["horizontal", "linear", "flow", "ripple"] as const)(
  "keeps %s markers, guides and a bounded fade",
  (curve) => {
    const { container } = render(
      <TrendChart
        categories={["a", "b", "c"]}
        series={[{ curve, label: "X", data: [2, 9, 3], unit: "회", fade: 1 }]}
      />,
    );
    expect(container.querySelector("stop")).toHaveAttribute(
      "stop-opacity",
      "0.4",
    );
    const chart = screen.getByRole("img");
    fireEvent.focus(chart);
    fireEvent.keyDown(chart, { key: "ArrowRight" });
    expect(chart).toHaveAccessibleDescription("b · X: 9회");
    expect(screen.getByText("9회")).toBeVisible();
    expect(container.querySelectorAll("circle")[1]).toHaveAttribute(
      "cx",
      "50%",
    );
  },
);
it("compensates for both foreshortening and the projected side wall", () => {
  const sectors = [
    { start: 0, end: 0.54 },
    { start: 0.54, end: 0.85 },
    { start: 0.85, end: 1 },
  ];
  const angle = (28 * Math.PI) / 180,
    sy = Math.cos(angle),
    rise = 32 * Math.sin(angle);
  for (const rotation of [0, 20, 90, 160]) {
    const gaps = projectedGaps(sectors, 63, 4, rotation, sy, rise);
    sectors.forEach(({ start }, i) => {
      const a = (start + rotation / 360) * 2 * Math.PI;
      expect(
        (gaps[i] * sy - rise * Math.abs(Math.sin(a))) /
          Math.hypot(Math.sin(a), sy * Math.cos(a)),
      ).toBeCloseTo(4, 6);
    });
  }
  for (const r of [0, 63, 86])
    for (const f of [0.000001, 0.5, 0.999999])
      expect(roundedSector(0, f, r, 20, 15)).not.toMatch(/NaN|Infinity/);
});
it("caps tilt and keeps the amount and units when inspecting a donut", () => {
  const { container } = render(
    <PieChart
      donut
      tilt={72}
      unit="회"
      data={[
        { label: "A", value: 3 },
        { label: "B", value: 1 },
      ]}
    />,
  );
  expect(
    container.querySelector("use")?.parentElement?.getAttribute("transform"),
  ).toContain("scale(1 " + Math.cos((28 * Math.PI) / 180) + ")");
  expect(container.querySelector("svg")).toHaveTextContent("4회");
  fireEvent.click(screen.getAllByRole("button")[0]);
  expect(container.querySelector("svg")).toHaveTextContent("75%3회");
});
it("supports flat bars and an explicit unit on both sizes", () => {
  const { container } = render(
    <>
      <BarChart depth={0} data={[{ label: "A", value: 5 }]} unit="회" />
      <MiniBarChart data={[5]} unit="회" />
    </>,
  );
  expect(container.querySelector('[style*="clip-path"]')).toBeNull();
  expect(
    screen
      .getAllByRole("img")
      .every((e) => e.getAttribute("aria-label")?.includes("5회")),
  ).toBe(true);
});

it("fits the last value with a localized unit without a fixed edge allowance", () => {
  const data = [0, 10, 20, 30, 40, 50, 60, 1234567];
  render(
    <TrendChart
      locale="en"
      categories={data.map(String)}
      series={[{ label: "X", data, unit: " requests" }]}
    />,
  );
  fireEvent.keyDown(screen.getByRole("img"), { key: "End" });
  const label = screen.getByText("1,234,567 requests");
  expect(label.style.width).toBe("max-content");
  expect(label.style.left).toBe("93.75%");
  expect(label.style.transform).toContain("translate(-93.75%");
});
it.each([
  [-7e307, 9e307],
  [0, 1e307],
  [-Number.MAX_VALUE, Number.MAX_VALUE],
])("keeps finite guides and distinct points for %s and %s", (min, max) => {
  const { container } = render(
    <TrendChart
      categories={["A", "B"]}
      series={[{ label: "X", data: [min, max] }]}
    />,
  );
  const chart = screen.getByRole("img");
  const points = container.querySelectorAll("circle");
  for (const [i, key] of ["Home", "End"].entries()) {
    fireEvent.keyDown(chart, { key });
    const guide = container.querySelector<HTMLElement>(
      '[style*="border-left"]',
    )!;
    expect(parseFloat(guide.style.top)).toBeCloseTo(
      parseFloat(points[i].getAttribute("cy")!),
      3,
    );
  }
  expect(points[0].getAttribute("cy")).toBe("100%");
  expect(parseFloat(points[1].getAttribute("cy")!)).toBeLessThan(50);
  expect(container.innerHTML).not.toMatch(/NaN|∞|Infinity/);
});
