import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { MerchantList } from "../dashboard/MerchantList";

const items = [{ id: "one", name: "One", approvalRate: 98.5 }];
describe("MerchantList public item contract", () => {
  it("keeps each native card button inside a list item", () => {
    const select = vi.fn();
    render(<MerchantList items={items} onMerchantSelect={select} />);
    const list = screen.getByRole("list");
    const item = within(list).getByRole("listitem");
    const button = within(item).getByRole("button", { name: /One.*98.5%/ });
    expect(button).toHaveAttribute("type", "button");
    fireEvent.click(button);
    expect(select).toHaveBeenCalledTimes(1);
    expect(select).toHaveBeenCalledWith(items[0]);
  });
  it("retains percentage units and absent-value behavior", () => {
    render(
      <MerchantList
        items={[
          ...items,
          { id: "ratio", name: "Ratio", approvalRate: 0.985 },
          { id: "zero", name: "Zero", approvalRate: 0 },
          { id: "absent", name: "Absent" },
        ]}
      />,
    );
    expect(screen.getByRole("button", { name: /Ratio.*1.0%/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Zero.*0.0%/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Absent" })).toBeDisabled();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });
  it("keeps disabled, loading and empty states without stale list items", () => {
    const { rerender } = render(
      <MerchantList items={items} onMerchantSelect={() => {}} />,
    );
    rerender(<MerchantList items={items} />);
    expect(screen.getByRole("button", { name: /One/ })).toBeDisabled();
    rerender(<MerchantList items={items} isLoading />);
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
    rerender(<MerchantList items={[]} emptyState={<p>Nothing here</p>} />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });
});
