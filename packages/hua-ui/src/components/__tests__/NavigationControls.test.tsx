import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Sidebar } from "../Sidebar";
import { Toolbar } from "../Toolbar";
import { DashboardSidebar } from "../dashboard/DashboardSidebar";
import { DashboardToolbar } from "../dashboard/DashboardToolbar";

it("keeps the former dashboard imports on the same controls", () => {
  expect(DashboardSidebar).toBe(Sidebar);
  expect(DashboardToolbar).toBe(Toolbar);
  const { container } = render(
    <>
      <Sidebar sections={[]} mobileBreakpoint={0} />
      <Toolbar title="Workspace" />
    </>,
  );
  expect(
    screen.getByRole("navigation", { name: "Navigation" }),
  ).not.toHaveAttribute("style");
  expect(container).not.toHaveTextContent("HUA Labs");
  expect(screen.getByText("Workspace")).not.toHaveAttribute("style");
});

it("opens the complete mobile menu even when the desktop rail is collapsed", () => {
  vi.stubGlobal("innerWidth", 320);
  try {
    render(
      <Sidebar
        defaultCollapsed
        defaultPinnedItems={[]}
        sections={[{ id: "a", items: [{ id: "b", label: "Settings" }] }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open sidebar" }));
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("dismisses the period list on selection and on a custom request", async () => {
  const preset = { label: "Today", value: "day" },
    select = vi.fn(),
    custom = vi.fn();
  render(
    <Toolbar
      lang="en"
      dateRange={{
        value: null,
        presets: [preset],
        onSelectPreset: select,
        onCustomRange: custom,
      }}
    />,
  );
  const toggle = screen.getByRole("button", { name: /Select date range/ });
  for (const name of ["Today", "Custom..."]) {
    fireEvent.click(toggle);
    fireEvent.click(await screen.findByRole("menuitem", { name }));
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  }
  expect(select).toHaveBeenCalledExactlyOnceWith(preset);
  expect(custom).toHaveBeenCalledTimes(1);
});
