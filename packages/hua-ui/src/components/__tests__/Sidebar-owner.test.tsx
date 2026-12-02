import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DashboardSidebar } from "../dashboard/DashboardSidebar";

const sections = [
  {
    id: "main",
    label: "Workspace",
    items: [
      {
        id: "home",
        label: "Home",
        href: "#home",
        icon: <span aria-hidden>H</span>,
      },
      { id: "run", label: "Run", icon: <span aria-hidden>R</span> },
    ],
  },
];
beforeEach(() => vi.stubGlobal("innerWidth", 1280));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Sidebar owner", () => {
  it("names collapsed native anchors and action buttons without relying on a tooltip", () => {
    render(<DashboardSidebar sections={sections} defaultCollapsed />);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "#home",
    );
    expect(
      screen.getByRole("button", { name: "Run", exact: true }),
    ).toBeInTheDocument();
  });
  it("makes pin actions available from focus and keeps them available while focus remains inside", () => {
    const pinned = vi.fn();
    render(
      <DashboardSidebar
        sections={sections}
        defaultPinnedItems={[]}
        onPinnedChange={pinned}
      />,
    );
    const run = screen.getByRole("button", { name: "Run", exact: true });
    fireEvent.focus(run);
    const pin = screen.getByRole("button", { name: "Pin Run" });
    fireEvent.blur(run, { relatedTarget: pin });
    expect(screen.getByRole("button", { name: "Pin Run" })).toBe(pin);
    fireEvent.click(pin);
    expect(pinned).toHaveBeenCalledExactlyOnceWith(["run"]);
    expect(
      screen.getByRole("button", { name: "Unpin Run" }),
    ).toBeInTheDocument();
  });
  it("preserves controlled collapse and pin refusal", () => {
    const collapse = vi.fn();
    const pinned = vi.fn();
    render(
      <DashboardSidebar
        sections={sections}
        isCollapsed={false}
        onToggleCollapsed={collapse}
        pinnedItems={[]}
        onPinnedChange={pinned}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(collapse).toHaveBeenCalledExactlyOnceWith(true);
    expect(
      screen.getByRole("button", { name: "Collapse sidebar" }),
    ).toBeInTheDocument();
    fireEvent.focus(screen.getByRole("button", { name: "Run", exact: true }));
    fireEvent.click(screen.getByRole("button", { name: "Pin Run" }));
    expect(pinned).toHaveBeenCalledExactlyOnceWith(["run"]);
    expect(screen.getByRole("button", { name: "Pin Run" })).toBeInTheDocument();
  });
  it("uses the existing modal owner, named controls, portal, Escape and returned focus without form submission", () => {
    vi.stubGlobal("innerWidth", 390);
    const submit = vi.fn();
    const { container } = render(
      <form onSubmit={submit}>
        <DashboardSidebar
          sections={sections}
          aria-label="Projects"
          mobileOpenLabel="Open projects"
          mobileCloseLabel="Close projects"
        />
      </form>,
    );
    const open = screen.getByRole("button", { name: "Open projects" });
    expect(open).toHaveAttribute("type", "button");
    open.focus();
    fireEvent.click(open);
    const panel = screen.getByRole("dialog", { name: "Projects" });
    expect(container.contains(panel)).toBe(false);
    expect(open).toHaveAttribute("aria-controls", panel.id);
    expect(open).toHaveAttribute("aria-expanded", "true");
    expect(document.body.style.overflow).toBe("hidden");
    expect(
      screen.getByRole("button", { name: "Close projects" }),
    ).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(open).toHaveFocus();
    expect(open).toHaveAttribute("aria-expanded", "false");
    expect(document.body.style.overflow).not.toBe("hidden");
    expect(submit).not.toHaveBeenCalled();
  });
  it("preserves controlled open and close refusal", () => {
    vi.stubGlobal("innerWidth", 390);
    const change = vi.fn();
    const view = render(
      <DashboardSidebar
        sections={sections}
        isMobileOpen={false}
        onMobileOpenChange={change}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open sidebar" }));
    expect(change).toHaveBeenCalledExactlyOnceWith(true);
    expect(screen.queryByRole("dialog")).toBeNull();
    view.rerender(
      <DashboardSidebar
        sections={sections}
        isMobileOpen
        onMobileOpenChange={change}
      />,
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(change.mock.calls).toEqual([[true], [false]]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    view.unmount();
    expect(document.body.style.overflow).not.toBe("hidden");
  });
  it("releases the modal owner on desktop resize without cancelling state or submitting", () => {
    vi.stubGlobal("innerWidth", 390);
    const change = vi.fn();
    render(
      <DashboardSidebar
        sections={sections}
        isMobileOpen
        onMobileOpenChange={change}
      />,
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    vi.stubGlobal("innerWidth", 1280);
    fireEvent.resize(window);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Collapse sidebar" }),
    ).toBeInTheDocument();
    expect(document.body.style.overflow).not.toBe("hidden");
    expect(change).not.toHaveBeenCalled();
  });
});
