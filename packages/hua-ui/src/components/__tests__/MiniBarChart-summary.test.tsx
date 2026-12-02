import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { MiniBarChart } from "../dashboard/MiniBarChart";

describe("MiniBarChart data summaries", () => {
  it("server-renders zero statistics and no bars for empty data", () => {
    const html = renderToString(<MiniBarChart data={[]} labels={["Stale"]} />);
    expect(html).toContain("0개 항목, 최대값 0, 평균 0");
    expect(html).not.toMatch(/Infinity|∞/);
    const { container } = render(<MiniBarChart data={[]} />);
    expect(screen.getByText("최고: 0")).toBeInTheDocument();
    expect(
      container.firstElementChild?.firstElementChild?.children.length,
    ).toBe(1);
  });
  it.each([undefined, ["Monday"], ["One", "Two", "Three", "Unused"]])(
    "counts data independently of optional labels %j",
    (labels) => {
      render(<MiniBarChart data={[10, 20, 30]} labels={labels} />);
      expect(screen.getByRole("img")).toHaveAccessibleName(
        "미니 막대 그래프 - 3개 항목, 최대값 30, 평균 20",
      );
      expect(screen.getByText("총: 60")).toBeInTheDocument();
    },
  );
  it("updates the summary when data becomes empty then populated", () => {
    const { rerender } = render(
      <MiniBarChart data={[4, 9]} labels={["One"]} />,
    );
    rerender(<MiniBarChart data={[]} labels={["Stale"]} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(
      "미니 막대 그래프 - 0개 항목, 최대값 0, 평균 0",
    );
    rerender(<MiniBarChart data={[5]} labels={[]} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(
      "미니 막대 그래프 - 1개 항목, 최대값 5, 평균 5",
    );
  });
  it("preserves negative finite maximum and rounded average", () => {
    render(<MiniBarChart data={[-4, -1]} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(
      "미니 막대 그래프 - 2개 항목, 최대값 -1, 평균 -2",
    );
    expect(screen.getByText("최고: -1")).toBeInTheDocument();
  });
  it("preserves caller name, ref, hidden statistics and style precedence", () => {
    const ref = React.createRef<HTMLDivElement>();
    render(
      <MiniBarChart
        ref={ref}
        data={[]}
        showStats={false}
        aria-label="Caller"
        dot="p-2"
        style={{ padding: 13 }}
      />,
    );
    expect(screen.getByRole("img", { name: "Caller" })).toBe(ref.current);
    expect(ref.current).toHaveStyle({ padding: "13px" });
    expect(screen.queryByText(/최고:/)).not.toBeInTheDocument();
  });
});
