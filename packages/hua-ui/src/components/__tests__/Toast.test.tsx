import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { ToastProvider, useToast, useToastSafe } from "../Toast";

// Helper component to trigger toast actions
function ToastTrigger({
  type = "success",
  message = "Test message",
  title,
  duration,
  action,
}: {
  type?: "success" | "error" | "warning" | "info";
  message?: string;
  title?: string;
  duration?: number;
  action?: { label: string; onClick: () => void };
}) {
  const { addToast, removeToast, clearToasts, toasts } = useToast();

  return (
    <div>
      <button
        onClick={() => addToast({ type, message, title, duration, action })}
      >
        Add Toast
      </button>
      <button onClick={() => clearToasts()}>Clear All</button>
      {toasts.map((t) => (
        <button key={t.id} onClick={() => removeToast(t.id)}>
          Remove {t.id}
        </button>
      ))}
    </div>
  );
}

// Helper for useToastSafe
function SafeToastConsumer() {
  const { addToast } = useToastSafe();

  return (
    <button onClick={() => addToast({ type: "info", message: "safe toast" })}>
      Safe Add
    </button>
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("ToastProvider", () => {
  it("keeps action and close buttons out of ancestor form submission", async () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    const onAction = vi.fn();
    function Inside() {
      const { addToast } = useToast();
      return (
        <button
          type="button"
          onClick={() =>
            addToast({
              type: "info",
              message: "Notice",
              duration: 0,
              action: { label: "Undo", onClick: onAction },
            })
          }
        >
          Notify
        </button>
      );
    }
    render(
      <form onSubmit={onSubmit}>
        <ToastProvider>
          <Inside />
        </ToastProvider>
      </form>,
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByText("Notify"));
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await user.click(screen.getByRole("button", { name: "닫기" }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(300));
    expect(screen.queryByText("Notice")).not.toBeInTheDocument();
  });
  it("should render children", () => {
    render(
      <ToastProvider>
        <div>App Content</div>
      </ToastProvider>,
    );

    expect(screen.getByText("App Content")).toBeInTheDocument();
  });

  it("should throw when useToast is used outside provider", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    function BadComponent() {
      useToast();
      return null;
    }

    expect(() => render(<BadComponent />)).toThrow(
      "useToast must be used within a ToastProvider",
    );

    consoleError.mockRestore();
  });

  it("should return no-op functions from useToastSafe without provider", () => {
    render(<SafeToastConsumer />);

    // Should not throw
    const button = screen.getByText("Safe Add");
    expect(button).toBeInTheDocument();
  });
});

describe("Toast - Adding", () => {
  it.each([
    ["success", "status", "polite"],
    ["info", "status", "polite"],
    ["warning", "alert", "assertive"],
    ["error", "alert", "assertive"],
  ] as const)(
    "maps %s to role=%s and aria-live=%s with an atomic announcement",
    async (type, role, live) => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      render(
        <ToastProvider>
          <ToastTrigger type={type} message={`${type} semantics`} />
        </ToastProvider>,
      );

      await user.click(screen.getByText("Add Toast"));

      const toast = screen.getByRole(role);
      expect(toast).toHaveAttribute("aria-live", live);
      expect(toast).toHaveAttribute("aria-atomic", "true");
      expect(toast).toHaveTextContent(`${type} semantics`);
    },
  );

  it("should add a success toast", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <ToastTrigger type="success" message="Saved!" />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    expect(screen.getByText("Saved!")).toBeInTheDocument();
  });

  it("should add an error toast", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <ToastTrigger type="error" message="Failed!" />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    expect(screen.getByText("Failed!")).toBeInTheDocument();
  });

  it("should add a warning toast", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <ToastTrigger type="warning" message="Caution!" />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    expect(screen.getByText("Caution!")).toBeInTheDocument();
  });

  it("should add an info toast", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <ToastTrigger type="info" message="Notice" />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    expect(screen.getByText("Notice")).toBeInTheDocument();
  });

  it("should display title and message", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <ToastTrigger title="Success" message="Operation completed" />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    expect(screen.getByText("Success")).toBeInTheDocument();
    expect(screen.getByText("Operation completed")).toBeInTheDocument();
  });

  it("should render action button", async () => {
    const handleAction = vi.fn();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <ToastTrigger
          message="Deleted"
          action={{ label: "Undo", onClick: handleAction }}
        />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    const undoButton = screen.getByText("Undo");
    expect(undoButton).toBeInTheDocument();

    await user.click(undoButton);
    expect(handleAction).toHaveBeenCalledTimes(1);
  });

  it("exposes the exact styled slot and state hooks without changing defaults", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    const { container } = render(
      <ToastProvider>
        <ToastTrigger
          type="success"
          title="Saved"
          message="Styled toast"
          duration={0}
          action={{ label: "Undo", onClick: vi.fn() }}
        />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    const expectedSlots = [
      "container",
      "item",
      "icon",
      "content",
      "title",
      "message",
      "action",
      "close",
    ];
    expect(
      Array.from(container.querySelectorAll("[data-slot]")).map((element) =>
        element.getAttribute("data-slot"),
      ),
    ).toEqual(expectedSlots);

    const item = screen.getByRole("status");
    expect(item).toHaveAttribute("data-type", "success");
    expect(item).toHaveAttribute("data-state", "open");
    expect(item.style.padding).toBe("16px");
    expect(item.style.borderRadius).toBe("12px");
    expect(item.style.transform).toBe("translateX(0)");
  });

  it.each(["success", "error", "warning", "info"] as const)(
    "falls back to a themed surface for %s without private CSS",
    async (type) => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const { container } = render(
        <ToastProvider>
          <ToastTrigger type={type} duration={0} />
        </ToastProvider>,
      );
      await user.click(screen.getByText("Add Toast"));

      const item = container.querySelector<HTMLElement>('[data-slot="item"]')!;
      expect(item.style.backgroundColor).toBe(
        `var(--toast-${type}-bg, var(--color-popover, #fff))`,
      );
      expect(item.style.color).toBe(
        `var(--toast-${type}-text, var(--color-popover-foreground, #111))`,
      );
      expect(item.style.boxShadow).toContain("rgba(0, 0, 0,");
      expect(item.style.overflowWrap).toBe("anywhere");
    },
  );

  it("keeps slot precedence and provider-owned structure in unstyled mode", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    const { container } = render(
      <ToastProvider
        unstyled
        slotProps={{
          container: {
            className: "consumer-container",
            style: { position: "static", gap: "7px" },
          },
          item: {
            dot: "p-8",
            className: "consumer-item",
            style: {
              padding: "3px",
              border: "2px solid purple",
              backgroundColor: "rgb(1, 2, 3)",
              transform: "rotate(4deg)",
            },
          },
          icon: { className: "consumer-icon" },
          content: { className: "consumer-content" },
          title: { className: "consumer-title" },
          message: { className: "consumer-message" },
          action: { className: "consumer-action" },
          close: {
            className: "consumer-close",
            style: { backgroundColor: "rgb(4, 5, 6)" },
          },
        }}
      >
        <ToastTrigger
          type="error"
          title="Custom"
          message="Unstyled toast"
          duration={0}
          action={{ label: "Retry", onClick: vi.fn() }}
        />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    const toastContainer = container.querySelector(
      '[data-slot="container"]',
    ) as HTMLElement;
    expect(toastContainer).toHaveClass("consumer-container");
    expect(toastContainer.style.position).toBe("fixed");
    expect(toastContainer.style.gap).toBe("7px");

    const item = screen.getByRole("alert");
    expect(item).toHaveClass("consumer-item");
    expect(item.style.padding).toBe("3px");
    expect(item.style.border).toBe("2px solid purple");
    expect(item.style.backgroundColor).toBe("rgb(1, 2, 3)");
    expect(item.style.borderRadius).toBe("");
    expect(item.style.boxShadow).toBe("");
    expect(item.style.transform).toBe("translateX(0)");
    expect(item.style.transition).not.toBe("");

    expect(container.querySelector('[data-slot="icon"]')).toHaveClass(
      "consumer-icon",
    );
    expect(container.querySelector('[data-slot="content"]')).toHaveClass(
      "consumer-content",
    );
    expect(container.querySelector('[data-slot="title"]')).toHaveClass(
      "consumer-title",
    );
    expect(container.querySelector('[data-slot="message"]')).toHaveClass(
      "consumer-message",
    );
    expect(container.querySelector('[data-slot="action"]')).toHaveClass(
      "consumer-action",
    );

    const close = screen.getByRole("button", { name: "닫기" });
    expect(close).toHaveClass("consumer-close");
    expect(close.style.backgroundColor).toBe("rgb(4, 5, 6)");
    await user.hover(close);
    expect(close.style.backgroundColor).toBe("rgb(4, 5, 6)");

    await user.click(close);
    expect(item).toHaveAttribute("data-state", "closing");
    expect(item.style.backgroundColor).toBe("rgb(1, 2, 3)");
    expect(item.style.transform).toBe("translateX(100%)");

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.queryByText("Unstyled toast")).not.toBeInTheDocument();
  });

  it("should limit toasts to maxToasts", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider maxToasts={2}>
        <ToastTrigger duration={0} />
      </ToastProvider>,
    );

    const addButton = screen.getByText("Add Toast");

    await user.click(addButton);
    await user.click(addButton);
    await user.click(addButton);

    // Only 2 toasts should be visible (maxToasts=2)
    const messages = screen.getAllByText("Test message");
    expect(messages).toHaveLength(2);
  });

  it("keeps the queue empty when the caller sets maxToasts to zero", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <ToastProvider maxToasts={0}>
        <ToastTrigger duration={0} />
      </ToastProvider>,
    );
    const add = screen.getByText("Add Toast");
    await user.click(add);
    await user.click(add);
    await user.click(add);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText("Test message")).not.toBeInTheDocument();
    expect(screen.queryByText(/^Remove /)).not.toBeInTheDocument();
  });
});

describe("Toast - Auto Close", () => {
  it("should auto-remove after duration", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <ToastTrigger duration={3000} message="Temporary" />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));
    expect(screen.getByText("Temporary")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3500);
    });

    expect(screen.queryByText("Temporary")).not.toBeInTheDocument();
  });

  it("should not auto-remove when duration is 0", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <ToastTrigger duration={0} message="Persistent" />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    act(() => {
      vi.advanceTimersByTime(10000);
    });

    expect(screen.getByText("Persistent")).toBeInTheDocument();
  });
});

describe("Toast - Manual Close", () => {
  it("should close on close button click", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <ToastTrigger duration={0} message="Closeable" />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));
    expect(screen.getByText("Closeable")).toBeInTheDocument();

    const closeButton = screen.getByRole("button", { name: "닫기" });
    await user.click(closeButton);

    // Wait for exit animation (300ms)
    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(screen.queryByText("Closeable")).not.toBeInTheDocument();
  });

  it("should clear all toasts", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <ToastTrigger duration={0} message="Toast A" />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));
    expect(screen.getByText("Toast A")).toBeInTheDocument();

    await user.click(screen.getByText("Clear All"));
    expect(screen.queryByText("Toast A")).not.toBeInTheDocument();
  });
});

describe("Toast - Position", () => {
  it("should render in top-right by default", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    const { container } = render(
      <ToastProvider>
        <ToastTrigger duration={0} />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    const toastContainer = container.querySelector("[data-toast-container]");
    expect(toastContainer).toBeTruthy();
    expect(toastContainer?.getAttribute("data-position")).toBe("top-right");
    const s = (toastContainer as HTMLElement)?.style;
    expect(s.top).toBe("1rem");
    expect(s.right).toBe("1rem");
  });

  it("sizes a centered stack to its content within both viewport gutters", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { container } = render(
      <ToastProvider position="top-center">
        <ToastTrigger duration={0} />
      </ToastProvider>,
    );
    await user.click(screen.getByText("Add Toast"));
    const stack = container.querySelector<HTMLElement>(
      "[data-toast-container]",
    )!;
    expect(stack.style.width).toBe("max-content");
    expect(stack.style.maxWidth).toContain("100% - 2rem");
  });

  it("should render in specified position", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    const { container } = render(
      <ToastProvider position="bottom-left">
        <ToastTrigger duration={0} />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Add Toast"));

    const toastContainer = container.querySelector("[data-toast-container]");
    expect(toastContainer).toBeTruthy();
    expect(toastContainer?.getAttribute("data-position")).toBe("bottom-left");
    const s = (toastContainer as HTMLElement)?.style;
    expect(s.bottom).toBe("1rem");
    expect(s.left).toBe("1rem");
  });
});
