import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ActivityHeatmap } from "../dashboard/ActivityHeatmap";

const colors = ["transparent", "red", "blue"];

describe("ActivityHeatmap", () => {
  it("renders the palette indexes in column order with a named grid and a legend", () => {
    render(
      <ActivityHeatmap
        columns={[
          [2, 0],
          [1, 2],
        ]}
        colors={colors}
        gridLabel="Activity"
        labels={{
          start: "August",
          less: "Less",
          more: "More",
          end: "February",
        }}
      />,
    );
    const grid = screen.getByRole("img", { name: "Activity" });
    expect(grid.children).toHaveLength(2);
    expect(grid.children[0].children).toHaveLength(2);
    expect(getComputedStyle(grid.children[0].children[0]).backgroundColor).toBe(
      "rgb(0, 0, 255)",
    );
    expect(getComputedStyle(grid.children[1].children[0]).backgroundColor).toBe(
      "rgb(255, 0, 0)",
    );
    for (const label of ["August", "Less", "More", "February"])
      expect(screen.getByText(label)).toBeInTheDocument();
  });

  it.each([
    ["more than 64 columns", Array.from({ length: 65 }, () => [0])],
    ["more than seven rows", [Array.from({ length: 8 }, () => 0)]],
    ["uneven rows", [[1, 2], [0]]],
    ["unknown palette index", [[3]]],
    ["fractional palette index", [[1.5]]],
    ["unpopulated row", [new Array<number>(1)]],
  ] as const)("omits a malformed matrix with %s", (_reason, columns) => {
    const { container } = render(
      <ActivityHeatmap columns={columns} colors={colors} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
