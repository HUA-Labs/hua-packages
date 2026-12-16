import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { EntityList } from "../dashboard/EntityList";

const items = [{ id: "one", name: "One", approvalRate: 98.5 }];
describe("EntityList public item contract", () => {
  it("keeps each native card button inside a list item", () => {
    const select = vi.fn();
    render(<EntityList items={items} onMerchantSelect={select} />);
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
      <EntityList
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
      <EntityList items={items} onMerchantSelect={() => {}} />,
    );
    rerender(<EntityList items={items} />);
    expect(screen.getByRole("button", { name: /One/ })).toBeDisabled();
    rerender(<EntityList items={items} isLoading />);
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
    rerender(<EntityList items={[]} emptyState={<p>Nothing here</p>} />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });
});

it("keeps zero, extra fields and metadata without merchant placeholders", () => {
  const legacy = vi.fn();
  const select = vi.fn();
  const projects = [
    {
      id: "1",
      name: "Atlas",
      description: "Platform",
      value: 0,
      volume: 100,
      slug: "atlas",
      metadata: [{ label: "Owner", value: "Lee" }],
    },
  ] as const;
  render(
    <EntityList
      locale="en"
      items={projects}
      onItemSelect={(project) => select(project.slug)}
      onMerchantSelect={legacy}
    />,
  );
  const row = screen.getByRole("button", { name: "Atlas, Platform, 0" });
  expect(row).toHaveAccessibleDescription("Owner Lee");
  expect(row).toHaveTextContent("0");
  expect(row).not.toHaveTextContent(/100|region|category/);
  fireEvent.click(row);
  expect(select).toHaveBeenCalledWith("atlas");
  expect(legacy).not.toHaveBeenCalled();
});
it("localizes empty copy and respects explicit list labels", () => {
  const { rerender } = render(<EntityList locale="en" items={[]} />);
  expect(screen.getByText("No items")).toBeInTheDocument();
  rerender(<EntityList items={items} labels={{ list: "Projects" }} />);
  expect(screen.getByRole("list", { name: "Projects" })).toBeInTheDocument();
});
