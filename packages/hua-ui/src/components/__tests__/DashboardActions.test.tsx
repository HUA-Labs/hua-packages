import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NotificationCard } from "../dashboard/NotificationCard";
import { QuickActionCard } from "../dashboard/QuickActionCard";

const notice = {
  id: "notice",
  title: "Review notice",
  message: "A new update",
  timestamp: "2020-01-01T00:00:00Z",
};

describe("dashboard native action ownership", () => {
  it("allows Tab, Enter and Space on callback-only notifications without submitting", async () => {
    const user = userEvent.setup();
    const action = vi.fn();
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={submit}>
        <NotificationCard items={[{ ...notice, onClick: action }]} />
      </form>,
    );
    const button = screen.getByRole("button", { name: /Review notice/ });
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard("{Enter} ");
    await user.click(button);
    expect(action).toHaveBeenCalledTimes(3);
    expect(submit).not.toHaveBeenCalled();
  });

  it("keeps notification links and static items distinct from actions", async () => {
    const action = vi.fn();
    render(
      <NotificationCard
        items={[
          { ...notice, href: "#destination", onClick: action },
          { ...notice, id: "static", title: "Static notice" },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: /Review notice/ })).toHaveAttribute(
      "href",
      "#destination",
    );
    fireEvent.click(screen.getByRole("link"));
    expect(action).not.toHaveBeenCalled();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("Static notice").closest("[tabindex]")).toBeNull();
  });

  it("uses the current callback and removes action semantics when it is withdrawn", () => {
    const first = vi.fn();
    const latest = vi.fn();
    const { rerender } = render(
      <NotificationCard items={[{ ...notice, onClick: first }]} />,
    );
    rerender(<NotificationCard items={[{ ...notice, onClick: latest }]} />);
    fireEvent.click(screen.getByRole("button"));
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledOnce();
    rerender(<NotificationCard items={[notice]} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("does not submit when viewing all notifications", async () => {
    const view = vi.fn();
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={submit}>
        <NotificationCard
          items={[notice, { ...notice, id: "second" }]}
          maxItems={1}
          onViewAll={view}
          viewAllLabel="View all"
        />
      </form>,
    );
    await userEvent.click(screen.getByRole("button", { name: /View all/ }));
    expect(view).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
  });

  it("defaults quick actions to non-submit while retaining forwarded attributes", async () => {
    const action = vi.fn();
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const ref = React.createRef<HTMLButtonElement>();
    const { rerender } = render(
      <form onSubmit={submit}>
        <QuickActionCard
          title="Run"
          onClick={action}
          ref={ref}
          style={{ padding: 17 }}
        />
      </form>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    expect(action).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
    expect(ref.current?.style.padding).toBe("17px");
    const nativeAttributes: React.ButtonHTMLAttributes<HTMLButtonElement> = {
      type: "submit",
    };
    rerender(
      <form onSubmit={submit}>
        <QuickActionCard title="Explicit" {...nativeAttributes} />
      </form>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Explicit" }));
    expect(submit).toHaveBeenCalledOnce();
  });

  it("preserves quick-action href precedence and anchor ref", () => {
    const action = vi.fn();
    const ref = React.createRef<HTMLAnchorElement>();
    render(
      <QuickActionCard
        title="Linked"
        href="#destination"
        onClick={action}
        ref={ref}
      />,
    );
    const link = screen.getByRole("link", { name: "Linked" });
    fireEvent.click(link);
    expect(ref.current).toBe(link);
    expect(link).toHaveAttribute("href", "#destination");
    expect(action).not.toHaveBeenCalled();
    expect(link).not.toHaveAttribute("type");
  });
});
