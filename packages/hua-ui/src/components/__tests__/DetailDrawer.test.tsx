import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DetailDrawer } from "../dashboard/DetailDrawer";
import { TransactionDetailDrawer } from "../dashboard/TransactionDetailDrawer";

describe("DetailDrawer composition", () => {
  it("renders a plain project without transaction fields or fallback copy", async () => {
    const onClose = vi.fn();
    render(
      <DetailDrawer
        open
        onClose={onClose}
        title="Project"
        titleAccessory="P-12"
        headerContent={<span>Draft</span>}
        actions={<button>Archive</button>}
        closeButtonLabel="Close project"
        dot="w-64"
        style={{ width: 292 }}
        className="project"
      >
        <p>Project notes</p>
      </DetailDrawer>,
    );
    const dialog = screen.getByRole("dialog", { name: "Project" });
    expect(dialog).toHaveClass("project");
    expect(dialog).toHaveStyle({ width: "292px" });
    expect(dialog).toHaveTextContent("P-12");
    expect(dialog).toHaveTextContent("Draft");
    expect(dialog).toHaveTextContent("Project notes");
    expect(dialog).not.toHaveTextContent(
      /transaction|merchant|settlement|거래|결제/iu,
    );
    expect(screen.getByRole("button", { name: "Archive" })).toBeVisible();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Close project" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps the title link stable and removes optional content on reuse", () => {
    const props = { open: true, onClose: vi.fn() };
    const { rerender } = render(
      <DetailDrawer {...props} title="First" actions="Move">
        A
      </DetailDrawer>,
    );
    const dialog = screen.getByRole("dialog", { name: "First" });
    const id = dialog.getAttribute("aria-labelledby");
    rerender(
      <DetailDrawer {...props} title="Second">
        B
      </DetailDrawer>,
    );
    expect(screen.getByRole("dialog", { name: "Second" })).toBe(dialog);
    expect(dialog).toHaveAttribute("aria-labelledby", id);
    expect(dialog.querySelector(".hua-detail-footer")).toBeNull();
    expect(dialog).toHaveTextContent("B");
  });
});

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
    // jsdom does not resolve nested cascade layers. Check the scoped resource
    // and its attachment here, and the computed layout in the packed browser.
    const css = Array.from(
      document.querySelectorAll("style"),
      (s) => s.textContent,
    ).join("");
    const scope = Array.from(dialog.classList).find((c) =>
      c.startsWith("hua-detail-drawer"),
    );
    expect(scope).toBeTruthy();
    for (const [element, part, rule] of [
      [header, "header", "flex-shrink:0"],
      [body, "body", "min-height:0"],
      [footer, "footer", "flex-shrink:0"],
    ] as const) {
      expect(element).toHaveClass("hua-detail-" + part);
      expect(
        css
          .split("." + scope + " .hua-detail-" + part + "){")[1]
          ?.split("}")[0],
      ).toContain(rule);
    }
    expect(body).toHaveStyle({ overflowY: "auto" });
    rerender(<TransactionDetailDrawer open onClose={vi.fn()} dot="block" />);
    expect(screen.getByRole("dialog")).toHaveStyle({ display: "block" });
  });
  it("names empty, loading and populated states from the persistent visible title", () => {
    const props = { open: true, onClose: vi.fn() };
    const { rerender } = render(<TransactionDetailDrawer {...props} />);
    const dialog = screen.getByRole("dialog", { name: "세부 정보" });
    const id = dialog.getAttribute("aria-labelledby")!;
    expect(document.getElementById(id)).toHaveTextContent("세부 정보");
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

it("clears transaction-only content when reusing a drawer for a record", () => {
  const props = {
    open: true,
    onClose: vi.fn(),
    locale: "en",
    className: "custom",
  };
  const { rerender } = render(
    <TransactionDetailDrawer
      {...props}
      transaction={{ id: "TX-9", status: "approved", amount: 11 }}
    />,
  );
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveTextContent("TX-9");
  rerender(
    <TransactionDetailDrawer
      {...props}
      metadata={[{ label: "Owner", value: "Alex" }]}
      summary="Report"
    />,
  );
  expect(dialog).toHaveClass("custom");
  expect(dialog).toHaveAccessibleName("Details");
  expect(dialog).toHaveTextContent("Alex");
  expect(dialog).not.toHaveTextContent(
    /TX-9|approved|payment|transaction|settlement|merchant|event log/i,
  );
  expect(dialog.querySelector("section [style],section[style]")).toBeNull();
});

it("makes the header a named keyboard stop only while it overflows", () => {
  const props = { open: true, onClose: vi.fn(), locale: "en" };
  const { rerender } = render(<TransactionDetailDrawer {...props} />);
  const header = screen.getByText("Details").closest(".hua-detail-stack")!;
  expect(header).not.toHaveAttribute("tabindex");
  Object.defineProperties(header, {
    clientHeight: { value: 170 },
    scrollHeight: {
      get: () => (header.textContent?.includes("Project-") ? 240 : 80),
    },
  });
  rerender(
    <TransactionDetailDrawer
      {...props}
      transaction={{
        id: "Project-".repeat(20),
        amount: 250,
        status: "approved",
      }}
    />,
  );
  expect(screen.getByRole("region", { name: "Transaction details" })).toBe(
    header,
  );
  expect(header).toHaveAttribute("tabindex", "0");
  rerender(<TransactionDetailDrawer {...props} />);
  expect(header).not.toHaveAttribute("tabindex");
  expect(header).not.toHaveAttribute("role");
});
