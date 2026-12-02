import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TransactionDetailDrawer } from "../dashboard/TransactionDetailDrawer";

describe("DetailDrawer accessible naming", () => {
  it("bounds the preset body between its header and actions without replacing caller dot", () => {
    const { rerender } = render(
      <TransactionDetailDrawer
        open
        onClose={vi.fn()}
        actions={<button>Action</button>}
      />,
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveStyle({
      display: "flex",
      flexDirection: "column",
      maxWidth: "100%",
    });
    const header = dialog.firstElementChild as HTMLElement;
    const body = header.nextElementSibling as HTMLElement;
    const footer = body.nextElementSibling as HTMLElement;
    expect(header).toHaveStyle({ flexShrink: 0 });
    expect(body).toHaveStyle({ minHeight: 0, overflowY: "auto" });
    expect(footer).toHaveStyle({ flexShrink: 0 });
    rerender(<TransactionDetailDrawer open onClose={vi.fn()} dot="block" />);
    expect(screen.getByRole("dialog")).toHaveStyle({ display: "block" });
  });
  it("names empty, loading and populated states from the persistent visible title", () => {
    const props = { open: true, onClose: vi.fn() };
    const { rerender } = render(<TransactionDetailDrawer {...props} />);
    const dialog = screen.getByRole("dialog", { name: "거래 상세" });
    const id = dialog.getAttribute("aria-labelledby")!;
    expect(document.getElementById(id)).toHaveTextContent("거래 상세");
    rerender(
      <TransactionDetailDrawer {...props} title="Loading record" loading />,
    );
    expect(
      screen.getByRole("dialog", { name: "Loading record" }),
    ).toHaveAttribute("aria-labelledby", id);
    rerender(
      <TransactionDetailDrawer
        {...props}
        title="Record TX-1"
        transaction={{ id: "TX-1", status: "approved", amount: 10 }}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Record TX-1" })).toHaveAttribute(
      "aria-labelledby",
      id,
    );
  });

  it("preserves explicit label and description without a competing generated name", () => {
    render(
      <TransactionDetailDrawer
        open
        onClose={vi.fn()}
        title="Visible title"
        aria-label="Custom name"
        aria-describedby="detail-description"
        summary={<p id="detail-description">Read-only record</p>}
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "Custom name" });
    expect(dialog).not.toHaveAttribute("aria-labelledby");
    expect(dialog).toHaveAccessibleDescription("Read-only record");
    expect(screen.getByText("Visible title")).toBeVisible();
  });

  it("preserves caller labelledby precedence and caller-owned empty overrides", () => {
    const props = { open: true, onClose: vi.fn() };
    const { rerender } = render(
      <TransactionDetailDrawer
        {...props}
        aria-label="Secondary"
        aria-labelledby="consumer-label"
        summary={<h2 id="consumer-label">Consumer label</h2>}
      />,
    );
    expect(
      screen.getByRole("dialog", { name: "Consumer label" }),
    ).toHaveAttribute("aria-label", "Secondary");
    rerender(<TransactionDetailDrawer {...props} aria-label="" />);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-label", "");
    expect(dialog).not.toHaveAttribute("aria-labelledby");
  });

  it("keeps generated names local to each instance", () => {
    render(
      <>
        <TransactionDetailDrawer open onClose={vi.fn()} title="First" />
        <TransactionDetailDrawer open onClose={vi.fn()} title="Second" />
      </>,
    );
    const dialogs = screen.getAllByRole("dialog", { hidden: true });
    const ids = dialogs.map((dialog) => dialog.getAttribute("aria-labelledby"));
    expect(new Set(ids).size).toBe(2);
    expect(ids.map((id) => document.getElementById(id!)?.textContent)).toEqual([
      "First",
      "Second",
    ]);
  });

  it("does not change the existing close request or controlled refusal", async () => {
    const onClose = vi.fn();
    render(
      <TransactionDetailDrawer open onClose={onClose} title="Kept open" />,
    );
    await userEvent.setup().keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("dialog", { name: "Kept open" })).toBeVisible();
  });
});
