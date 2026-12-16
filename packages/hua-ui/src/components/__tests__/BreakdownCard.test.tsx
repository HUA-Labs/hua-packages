import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RoutingBreakdownCard as BreakdownCard } from "../dashboard/RoutingBreakdownCard";

describe("BreakdownCard", () => {
  it("restores dot padding when a side override is removed", () => {
    const card = (style: React.CSSProperties) => (
      <BreakdownCard data-testid="card" dot="p-4" style={style} segments={[]} />
    );
    const { rerender } = render(card({ paddingLeft: 3 }));
    const element = screen.getByTestId("card");
    expect(element).toHaveStyle({ paddingLeft: "3px" });
    rerender(card({}));
    expect(element).toHaveStyle({ paddingLeft: "16px" });
    rerender(card({ paddingLeft: 3 }));
    expect(element).toHaveStyle({ paddingLeft: "3px" });
  });

  it.each([
    ["ko", "항목별 비중", "합계", "표시할 데이터가 없습니다"],
    ["en", "Breakdown", "Total", "No data to display"],
  ])(
    "uses neutral %s defaults and an available empty glyph",
    (locale, title, total, empty) => {
      const { container, rerender } = render(
        <BreakdownCard locale={locale} segments={[]} />,
      );
      expect(screen.getByText(title)).toBeVisible();
      expect(screen.getByText(empty)).toBeVisible();
      expect(container.querySelector("svg")).toBeTruthy();
      expect(container.textContent).not.toMatch(
        /거래|결제|라우팅|payment|transaction|routing/i,
      );
      rerender(
        <BreakdownCard
          locale={locale}
          segments={[{ id: "x", label: "Example", value: 3 }]}
        />,
      );
      expect(screen.getByText(total + ": 3")).toBeVisible();
      expect(screen.getByRole("listitem")).toHaveTextContent("100%");
    },
  );
  it("keeps segment identity, caller content, zero totals and colors", () => {
    const a = {
      id: "a",
      label: "PG A",
      value: 0,
      status: "normal" as const,
      color: "#123456",
    };
    const formatter = vi.fn(() => 0);
    const { container } = render(
      <BreakdownCard
        segments={[a]}
        title="Payments"
        labels={{ normal: "Ready" }}
        totalLabel="Transactions"
        totalValue={0}
        formatter={formatter}
        highlightId="a"
      />,
    );
    expect(formatter).toHaveBeenCalledWith(a, 0);
    expect(screen.getByText("Transactions: 0")).toBeVisible();
    expect(screen.getByText("Ready")).toBeVisible();
    expect(screen.getByText("0")).toBeVisible();
    expect(container.querySelector('[data-slot="segment"]')).toHaveStyle({
      backgroundColor: "#123456",
      width: "0%",
    });
  });
  it("shares finite nonnegative weights and preserves formatter fallback", () => {
    const formatter = vi.fn((s: { id: string }, _percentage: number) =>
      s.id === "b" ? false : null,
    );
    render(
      <BreakdownCard
        segments={[2, 3, -1, NaN].map((value, i) => ({
          id: "abcd"[i]!,
          label: "Row " + i,
          value,
        }))}
        formatter={formatter}
      />,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("40%")).toBeVisible();
    expect(screen.queryByText("60%")).toBeNull();
    expect(formatter.mock.calls.map((c) => c[1])).toEqual([40, 60]);
  });
});
