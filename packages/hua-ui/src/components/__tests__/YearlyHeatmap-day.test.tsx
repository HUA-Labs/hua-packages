import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { YearlyHeatmap } from "../dashboard/YearlyHeatmap";

afterEach(() => vi.useRealTimers());

describe("YearlyHeatmap local day window", () => {
  it.each([
    [
      new Date(2026, 9, 25, 12),
      new Date(2026, 9, 26, 12),
      "2026-10-26",
      "Oct 26, 2026",
    ],
    [
      new Date(2026, 11, 31, 12),
      new Date(2027, 0, 1, 12),
      "2027-01-01",
      "Jan 1, 2027",
    ],
    [
      new Date(2028, 1, 28, 12),
      new Date(2028, 1, 29, 12),
      "2028-02-29",
      "Feb 29, 2028",
    ],
  ])(
    "refreshes the date window on the next render at %s → %s",
    (before, after, key, label) => {
      vi.useFakeTimers();
      vi.setSystemTime(before);
      const { container, rerender } = render(
        <YearlyHeatmap data={{}} locale="en-US" />,
      );
      expect(screen.queryByTitle(`${label}: 3`)).not.toBeInTheDocument();
      vi.setSystemTime(after);
      rerender(<YearlyHeatmap data={{ [key]: 3 }} locale="en-US" />);
      const cell = screen.getByTitle(`${label}: 3`);
      expect(cell).toHaveStyle({ borderWidth: "2px" });
      expect(
        [...container.querySelectorAll<HTMLElement>("[title]")].filter(
          (n) => n.style.borderWidth === "2px",
        ),
      ).toEqual([cell]);
      expect(container.querySelectorAll("[title]")).toHaveLength(371);
    },
  );

  it("includes the current Sunday after a leap day in the fixed 53-week window", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 2, 3, 12));
    const { container } = render(
      <YearlyHeatmap
        data={{
          "2023-02-26": 2,
          "2024-02-29": 1,
          "2024-03-03": 3,
          "2024-03-04": 4,
        }}
        locale="en-US"
      />,
    );

    const cells = [...container.querySelectorAll<HTMLElement>("[title]")];
    const today = screen.getByTitle("Mar 3, 2024: 3");
    expect(today).toHaveStyle({
      borderWidth: "2px",
      backgroundColor: "#0891b2",
    });
    expect(cells).toHaveLength(53 * 7);
    expect(cells[0]).toHaveAttribute("title", "Mar 5, 2023: 0");
    expect(cells.filter((cell) => cell.style.borderWidth === "2px")).toEqual([
      today,
    ]);
    expect(screen.getByTitle("Feb 29, 2024: 1")).toBeInTheDocument();

    const rows = [...container.querySelectorAll("details li")].map(
      (row) => row.textContent,
    );
    expect(rows).toEqual(cells.map((cell) => cell.title).filter(Boolean));
    expect(rows.at(-1)).toBe("Mar 3, 2024: 3");
  });

  it("keeps same-day data, labels and caller style current", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 25, 12));
    const { rerender } = render(<YearlyHeatmap data={{ "2026-10-25": 1 }} />);
    expect(screen.getByTitle("Oct 25, 2026: 1")).toBeInTheDocument();
    rerender(
      <YearlyHeatmap
        data={{ "2026-10-25": 3 }}
        labels={{
          title: "Current activity",
          tooltip: (date, count) => `${date}|${count}`,
        }}
        style={{ padding: 12 }}
        data-testid="heatmap"
      />,
    );
    expect(screen.getByTitle("Oct 25, 2026|3")).toHaveStyle({
      borderWidth: "2px",
    });
    expect(screen.getByText("Current activity")).toBeInTheDocument();
    expect(screen.getByTestId("heatmap")).toHaveStyle({ padding: "12px" });
  });

  it("still refreshes localized date text without changing the day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 25, 12));
    const data = { "2026-10-25": 2 };
    const { rerender } = render(<YearlyHeatmap data={data} locale="en-US" />);
    rerender(<YearlyHeatmap data={data} locale="ko-KR" />);
    expect(screen.getByTitle("2026년 10월 25일: 2")).toHaveStyle({
      borderWidth: "2px",
    });
  });
});
