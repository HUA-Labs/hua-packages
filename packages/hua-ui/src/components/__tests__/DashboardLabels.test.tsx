import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ActivityFeed } from "../dashboard/ActivityFeed";
import { NotificationCard } from "../dashboard/NotificationCard";
import { BarChart } from "../dashboard/BarChart";
import { TransactionsTable } from "../dashboard/TransactionsTable";
import { TransactionDetailDrawer } from "../dashboard/TransactionDetailDrawer";
import { SettlementTimeline } from "../dashboard/SettlementTimeline";

const rows = [
  {
    id: "tx_1",
    merchant: "Demo",
    amount: 100,
    status: "approved" as const,
    date: "2026-02-01",
    fee: 4,
  },
];

describe("dashboard copy and accessible names", () => {
  it("keeps decorative grid lines in the plot without accumulating offsets", () => {
    render(<BarChart data={[{ label: "A", value: 5 }]} height={200} />);
    const plot = screen.getByRole("img").querySelector('[aria-hidden="true"]')!;
    const grid = plot.firstElementChild!;
    expect(grid).toHaveStyle({
      pointerEvents: "none",
      justifyContent: "space-between",
    });
    expect(grid.children).toHaveLength(5);
    for (const line of Array.from(grid.children))
      expect((line as HTMLElement).style.marginTop).toBe("");
  });

  it("updates time, hidden counts and chart names on locale changes", () => {
    const items = ["a", "b"].map((id) => ({
      id,
      title: id,
      message: id,
      timestamp: new Date(),
    }));
    const view = (locale?: string) => (
      <>
        <ActivityFeed items={items} maxItems={1} locale={locale} />
        <NotificationCard
          locale={locale}
          items={items}
          maxItems={1}
          onViewAll={() => {}}
        />
        <BarChart locale={locale} data={[{ label: "A", value: 4 }]} />
      </>
    );
    const { rerender } = render(view());
    expect(screen.getAllByText("방금 전")).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: /더 많은 활동 보기 - 1개 더/ }),
    ).toBeInTheDocument();
    rerender(view("en-GB"));
    expect(screen.getAllByText("just now")).toHaveLength(2);
    expect(
      screen.getByRole("img", { name: /Bar chart - items: 1, maximum: 4/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Show more activity - 1 more/ }),
    ).toBeInTheDocument();
  });
  it("keeps caller columns, status and row action above localized defaults", () => {
    render(
      <TransactionsTable
        locale="en-US"
        rows={rows}
        labels={{ fee: "Cost", approved: "Default status" }}
        columns={[
          { key: "amount", label: "Pay" },
          { key: "status", label: "Phase" },
        ]}
        statusLabels={{ approved: "OK" }}
        onRowClick={vi.fn()}
        rowActionLabel={() => "Inspect"}
      />,
    );
    expect(screen.getByText("Cost 4")).toBeVisible();
    expect(screen.getByText("Pay")).toBeVisible();
    expect(screen.getByText("OK")).toBeVisible();
    expect(screen.getByLabelText("Inspect")).toBeInTheDocument();
  });
  it("uses the same override in the visible timeline and list name", () => {
    render(
      <SettlementTimeline
        items={[{ id: "x", title: "Step", status: "pending" }]}
        labels={{ pending: "Queued" }}
        locale="en"
      />,
    );
    expect(screen.getByRole("listitem")).toHaveAccessibleName(
      "Step, Status: Queued",
    );
    expect(screen.getByText("Queued")).toBeVisible();
  });
  it("localizes drawer internals while preserving explicit dialog and button names", () => {
    render(
      <TransactionDetailDrawer
        open
        onClose={vi.fn()}
        transaction={rows[0]}
        settlement={{ status: "processing" }}
        aria-label="Payment"
        locale="en"
        labels={{ close: "Dismiss", approved: "Done" }}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Payment" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeVisible();
    expect(screen.getByText("Processing")).toHaveAttribute(
      "aria-label",
      "Settlement status: Processing",
    );
    expect(screen.getByText("Done")).toBeVisible();
    expect(screen.getByText("No events")).toBeVisible();
  });
});
