import React from "react";
import { it, expect } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { TrendChart } from "../dashboard/TrendChart";
import { MiniBarChart } from "../dashboard/MiniBarChart";

it("reads columns without dots and respects hidden tooltips", () => {
  const { getAllByRole, rerender } = render(
    <>
      <TrendChart
        categories={["A", "B"]}
        series={[{ label: "Visits", data: [4, 8] }]}
        showDots={false}
        showTooltip
        locale="en"
      />
      <MiniBarChart data={[4, 8]} labels={["A", "B"]} locale="en" />
    </>,
  );
  for (const chart of getAllByRole("img")) {
    fireEvent.focus(chart);
    expect(chart).toHaveAccessibleDescription(/^A.*4$/);
    fireEvent.keyDown(chart, { key: "ArrowRight" });
    expect(chart).toHaveAccessibleDescription(/^B.*8$/);
    fireEvent.keyDown(chart, { key: "Escape" });
    expect(chart).not.toHaveAttribute("aria-description");
  }
  rerender(
    <>
      <TrendChart
        categories={["A"]}
        showTooltip={false}
        series={[{ label: "Visits", data: [4] }]}
      />
      <MiniBarChart data={[4]} showTooltip={false} />
    </>,
  );
  for (const chart of getAllByRole("img"))
    expect(chart).not.toHaveAttribute("tabindex");
});

it.each([
  { data: [], enabled: true },
  { data: [1], enabled: true },
  { data: [1, 2, 3], enabled: false },
])(
  "discards an invalidated inspection for $data with enabled=$enabled",
  ({ data, enabled }) => {
    const charts = (values: number[], showTooltip = true) => (
      <>
        <TrendChart
          categories={["A", "B", "C"].slice(0, values.length)}
          series={[{ label: "S", data: values }]}
          showTooltip={showTooltip}
        />
        <MiniBarChart data={values} showTooltip={showTooltip} />
      </>
    );
    const { getAllByRole, rerender } = render(charts([1, 2, 3]));
    for (const chart of getAllByRole("img")) {
      fireEvent.keyDown(chart, { key: "End" });
      expect(chart).toHaveAccessibleDescription(/: 3$/);
    }
    rerender(charts(data, enabled));
    rerender(charts([11, 22, 33]));
    for (const chart of getAllByRole("img")) {
      expect(chart).not.toHaveAttribute("aria-description");
      fireEvent.focus(chart);
      expect(chart).toHaveAccessibleDescription(/: 11$/);
    }
  },
);
