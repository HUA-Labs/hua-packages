import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SettlementTimeline } from "../dashboard/SettlementTimeline";

describe("SettlementTimeline machine-readable date", () => {
  it("normalizes a parsed string and preserves localized text and zero amount", () => {
    const date = "Tue, 02 Jan 2024 03:04:05 GMT";
    const { container } = render(
      <SettlementTimeline
        items={[
          {
            id: "one",
            title: "Request",
            status: "completed",
            amount: 0,
            currency: "USD",
            date,
          },
        ]}
        locale="en-US"
      />,
    );
    const time = container.querySelector("time")!;
    const label = new Date(date).toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    expect(time).toHaveAttribute("datetime", "2024-01-02T03:04:05.000Z");
    expect(time).toHaveTextContent(label);
    expect(screen.getByRole("listitem")).toHaveAccessibleName(
      expect.stringContaining(label),
    );
    expect(screen.getByText("$0.00")).toBeInTheDocument();
  });
  it("updates the shared parsed date without losing Date or ISO input support", () => {
    const { container, rerender } = render(
      <SettlementTimeline
        items={[
          {
            id: "one",
            title: "Request",
            status: "pending",
            date: new Date("2024-01-02T03:04:05Z"),
          },
        ]}
      />,
    );
    expect(container.querySelector("time")).toHaveAttribute(
      "datetime",
      "2024-01-02T03:04:05.000Z",
    );
    rerender(
      <SettlementTimeline
        items={[
          {
            id: "one",
            title: "Request",
            status: "pending",
            date: "2024-01-03T04:05:06.000Z",
          },
        ]}
      />,
    );
    expect(container.querySelector("time")).toHaveAttribute(
      "datetime",
      "2024-01-03T04:05:06.000Z",
    );
    rerender(
      <SettlementTimeline
        items={[
          {
            id: "one",
            title: "Request",
            status: "completed",
            date: "Wed, 03 Jan 2024 04:05:06 GMT",
          },
        ]}
      />,
    );
    expect(container.querySelector("time")).toHaveAttribute(
      "datetime",
      "2024-01-03T04:05:06.000Z",
    );
  });
  it("omits invalid and absent dates and clears them in empty state", () => {
    const { container, rerender } = render(
      <SettlementTimeline
        items={[
          {
            id: "one",
            title: "Invalid string",
            status: "failed",
            date: "not-a-date",
          },
          {
            id: "two",
            title: "Invalid object",
            status: "pending",
            date: new Date(NaN),
          },
          { id: "three", title: "Absent", status: "pending" },
        ]}
      />,
    );
    expect(container.querySelector("time")).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    rerender(
      <SettlementTimeline items={[]} emptyState={<p>No settlements</p>} />,
    );
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByText("No settlements")).toBeInTheDocument();
  });
});
