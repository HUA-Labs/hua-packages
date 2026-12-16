import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { YearlyHeatmap } from "../dashboard/YearlyHeatmap";

describe("YearlyHeatmap daily text alternative", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 25, 12));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("starts collapsed and includes only the same dated calendar cells", () => {
    const { container } = render(
      <YearlyHeatmap data={{ "2026-10-25": 2, "2026-10-26": 9 }} />,
    );
    const details = container.querySelector("details")!;
    expect(details.open).toBe(false);
    expect(details.querySelector("summary")?.textContent).toBe("Daily data");
    const cells = [...container.querySelectorAll("[title]")]
      .map((cell) => cell.getAttribute("title"))
      .filter(Boolean);
    const rows = [...details.querySelectorAll("li")].map(
      (row) => row.textContent,
    );
    expect(rows).toEqual(cells);
    expect(rows.at(-1)).toBe("Oct 25, 2026: 2");
    expect(rows).not.toContain("Oct 26, 2026: 9");
  });

  it("keeps disclosure state and updates existing tooltip text with live data and locale", () => {
    const labels = {
      details: "날짜별 활동",
      tooltip: (date: string, count: number) => `${date}|${count}`,
    };
    const { container, rerender } = render(
      <YearlyHeatmap data={{ "2026-10-25": 2 }} labels={labels} />,
    );
    const details = container.querySelector("details")!;
    details.open = true;
    rerender(
      <YearlyHeatmap
        data={{ "2026-10-25": 3 }}
        locale="ko-KR"
        labels={labels}
      />,
    );
    expect(details.open).toBe(true);
    expect(screen.getByText("날짜별 활동")).toBeTruthy();
    const expected =
      new Date(2026, 9, 25).toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }) + "|3";
    expect(details.querySelector("li:last-child")?.textContent).toBe(expected);
    expect(
      [...container.querySelectorAll("[title]")].some(
        (cell) => cell.getAttribute("title") === expected,
      ),
    ).toBe(true);
  });

  it("reflects removed data as zero without adding per-day tab stops", () => {
    const { container, rerender } = render(
      <YearlyHeatmap data={{ "2026-10-25": 2 }} />,
    );
    rerender(<YearlyHeatmap data={{}} />);
    expect(container.querySelector("li:last-child")?.textContent).toBe(
      "Oct 25, 2026: 0",
    );
    expect(
      container.querySelectorAll("li[tabindex], [title][tabindex]").length,
    ).toBe(0);
  });
});

it("contains the year strip in a shrinkable card while retaining caller rules", () => {
  const { container, rerender } = render(
    <YearlyHeatmap
      data={{}}
      className="client"
      style={{ width: "100%" }}
      labels={{ title: "Activity".repeat(15), more: "More".repeat(20) }}
    />,
  );
  const card = container.querySelector(".client")!;
  const scope = Array.from(card.classList).find((name) =>
    name.startsWith("hua-year-"),
  );
  expect(scope).toBeTruthy();
  const css = Array.from(
    document.querySelectorAll("style"),
    (sheet) => sheet.textContent,
  ).join("");
  const frame = css.split(":where(." + scope + "){")[1]?.split("}")[0];
  expect(frame).toContain("min-width:0");
  expect(frame).toContain("box-sizing:border-box");
  expect(card).toHaveStyle({ width: "100%" });
  expect(card.querySelector("details")?.previousElementSibling).toHaveClass(
    "hua-year-scroll",
  );
  expect(card.querySelector("h3")).not.toHaveAttribute("style");
  rerender(
    <YearlyHeatmap
      data={{}}
      className="client"
      dot="p-4"
      style={{ paddingLeft: 3 }}
    />,
  );
  expect(card).toHaveStyle({ paddingLeft: "3px" });
  rerender(<YearlyHeatmap data={{}} className="client" dot="p-4" />);
  expect(card).toHaveStyle({ paddingLeft: "16px" });
});
