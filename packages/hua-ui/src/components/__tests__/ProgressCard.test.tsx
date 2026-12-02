import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProgressCard } from "../dashboard/ProgressCard";

describe("ProgressCard progress semantics", () => {
  it("names and describes progress even with optional visual labels hidden", () => {
    render(
      <ProgressCard
        title="Upload"
        description="This month"
        current={75}
        total={200}
        showLabel={false}
        showPercentage={false}
      />,
    );
    const bar = screen.getByRole("progressbar", { name: "Upload" });
    expect(bar).toHaveAccessibleDescription("This month");
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
    expect(bar).toHaveAttribute("aria-valuenow", "37.5");
  });
  it.each([
    [120, 100, "100"],
    [-5, 100, "0"],
    [7, 0, "0"],
  ])("matches the existing visual clamp for %s/%s", (current, total, now) => {
    render(<ProgressCard title="Quota" current={current} total={total} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      now,
    );
  });
  it("updates name/value and exposes loading without a stale progress value", () => {
    const { rerender, container } = render(
      <ProgressCard title="Before" current={25} total={100} />,
    );
    rerender(<ProgressCard title="After" current={75} total={100} />);
    expect(screen.getByRole("progressbar", { name: "After" })).toHaveAttribute(
      "aria-valuenow",
      "75",
    );
    rerender(<ProgressCard title="After" current={75} total={100} loading />);
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(container.firstChild).toHaveAttribute("aria-busy", "true");
  });
  it("keeps instance IDs unique and container ref/style/ARIA overrides on the container", () => {
    const ref = React.createRef<HTMLDivElement>();
    render(
      <>
        <ProgressCard
          ref={ref}
          title="First"
          current={1}
          total={2}
          aria-busy={false}
          style={{ padding: 13 }}
        />
        <ProgressCard title="Second" current={1} total={4} />
      </>,
    );
    const bars = screen.getAllByRole("progressbar");
    expect(bars[0].getAttribute("aria-labelledby")).not.toBe(
      bars[1].getAttribute("aria-labelledby"),
    );
    expect(ref.current).toHaveAttribute("aria-busy", "false");
    expect(ref.current?.style.padding).toBe("13px");
    expect(bars[0]).not.toHaveAttribute("tabindex");
    expect(bars[1]).not.toHaveAttribute("aria-describedby");
  });
});
