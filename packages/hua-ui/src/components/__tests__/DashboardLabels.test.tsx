import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ActivityFeed } from "../dashboard/ActivityFeed";
import { NotificationCard } from "../dashboard/NotificationCard";
import { BarChart } from "../dashboard/BarChart";
import { TransactionDetailDrawer } from "../dashboard/TransactionDetailDrawer";
import { SettlementTimeline } from "../dashboard/SettlementTimeline";

import { ProfileCard } from "../dashboard/ProfileCard";
import { Timeline } from "../Timeline";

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

it("does not invent a tier or punctuation and allows a custom badge", () => {
  const { rerender } = render(<ProfileCard name="Alex" />);
  expect(screen.getByText("Alex")).toBeVisible();
  expect(screen.queryByText("Basic")).toBeNull();
  rerender(
    <ProfileCard name="Alex" membershipTier="pro" membershipLabel="Member" />,
  );
  expect(screen.getByText("Member")).toBeVisible();
  rerender(
    <ProfileCard
      name="Alex"
      membershipTier="pro"
      badge={<strong>Author</strong>}
    />,
  );
  expect(screen.getByText("Author")).toBeVisible();
  expect(screen.queryByText("Pro")).toBeNull();
});

it("keeps generic steps separate from settlement defaults and uses a registered empty icon", () => {
  const { rerender } = render(
    <Timeline
      locale="en"
      items={[{ id: "1", title: "Draft", status: "active" }]}
    />,
  );
  expect(screen.getByText("Draft")).toBeVisible();
  expect(screen.queryByText(/settlement/i)).toBeNull();
  rerender(<SettlementTimeline locale="en" items={[]} />);
  expect(screen.getByText("No settlement steps")).toBeVisible();
  expect(screen.queryByLabelText(/아이콘을 찾을 수 없음/)).toBeNull();
});

it("keeps generic detail content and explicit copy without payment placeholders", () => {
  const props = { open: true, onClose: vi.fn(), locale: "en" };
  const { rerender } = render(<TransactionDetailDrawer {...props} />);
  const dialog = screen.getByRole("dialog", { name: "Details" });
  expect(dialog).toHaveTextContent("No details available");
  rerender(
    <TransactionDetailDrawer
      {...props}
      title="Issue"
      summary="Notes"
      metadata={[{ label: "Owner", value: "Alex" }]}
      labels={{ detailsName: "Fields" }}
    />,
  );
  expect(screen.getByRole("region", { name: "Fields" })).toHaveTextContent(
    "Alex",
  );
  expect(dialog).toHaveTextContent("Notes");
  expect(dialog).not.toHaveTextContent(
    /merchant|payment|transaction|approval|settlement|event log/i,
  );
  rerender(<TransactionDetailDrawer {...props} transaction={rows[0]} />);
  expect(dialog).toHaveAccessibleName("Transaction details");
  expect(dialog).toHaveTextContent("Transaction amount");
});
