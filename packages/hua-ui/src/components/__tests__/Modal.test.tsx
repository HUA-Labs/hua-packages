import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal } from "../Modal";

describe("Modal", () => {
  it("owns its panel surface independently of root style and CSS resets", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Modal
        isOpen
        onClose={vi.fn()}
        title="Surface"
        ref={ref}
        dot="z-40"
        style={{ zIndex: 61 }}
        size="lg"
        rounded="sm"
        shadow="none"
      >
        Content
      </Modal>,
    );
    const panel = screen.getByRole("dialog", { name: "Surface" });
    expect(ref.current).toBe(panel);
    expect(panel.style.backgroundColor).toBe(
      "var(--modal-bg, var(--color-card, #ffffff))",
    );
    expect(panel.style.border).toBe(
      "var(--modal-border-width, 1px) solid var(--modal-border, var(--color-border, #bac6ca))",
    );
    expect(panel.style.maxWidth).toBe("var(--modal-max-width, 28rem)");
    expect(panel.parentElement?.parentElement?.style.zIndex).toBe("61");
  });
  it("spaces titled content with a collapsible margin that the content slot can override", () => {
    const { rerender } = render(
      <Modal isOpen onClose={vi.fn()} title="Edit">
        <form aria-label="Details" />
      </Modal>,
    );
    const body = () => screen.getByRole("form").parentElement!;
    expect(body()).toHaveStyle({ marginTop: "24px", marginBottom: "24px" });
    expect(screen.getByRole("dialog").parentElement).toHaveStyle({
      alignItems: "safe center",
    });
    expect(body().style.paddingTop).toBe("");

    rerender(
      <Modal
        isOpen
        onClose={vi.fn()}
        title="Edit"
        description="Optional details"
        slotProps={{
          positioner: { dot: "items-start" },
          content: { style: { marginTop: 8 } },
        }}
      >
        <form aria-label="Details" />
      </Modal>,
    );
    expect(body()).toHaveStyle({ marginTop: "8px" });
    expect(screen.getByRole("dialog").parentElement).toHaveStyle({
      alignItems: "flex-start",
    });
  });

  it("allows visual slots while retaining dialog naming, ESC and focus ownership", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <Modal
        isOpen
        onClose={onClose}
        aria-label="Files"
        closable={false}
        slotProps={{
          positioner: { className: "file-positioner", dot: "p-0" },
          panel: {
            className: "file-panel",
            dot: "h-9",
            style: { height: 432 },
          },
          content: { className: "file-content", dot: "p-0 h-full" },
        }}
      >
        <button>Pick files</button>
      </Modal>,
    );
    const panel = screen.getByRole("dialog", { name: "Files" });
    expect(panel).toHaveClass("file-panel");
    expect(panel).toHaveStyle({ height: "432px" });
    expect(panel.parentElement).toHaveClass("file-positioner");
    expect(panel.parentElement).toHaveStyle({ padding: "0px" });
    expect(
      screen.getByRole("button", { name: "Pick files" }).parentElement,
    ).toHaveClass("file-content");
    expect(
      screen.getByRole("button", { name: "Pick files" }).parentElement,
    ).toHaveStyle({ padding: "0px", height: "100%" });
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it("should render when isOpen is true", () => {
    render(
      <Modal isOpen={true} onClose={vi.fn()}>
        <div>Modal content</div>
      </Modal>,
    );

    const content = screen.getByText("Modal content");
    expect(content).toBeInTheDocument();
  });

  it("should not render when isOpen is false", () => {
    render(
      <Modal isOpen={false} onClose={vi.fn()}>
        <div>Modal content</div>
      </Modal>,
    );

    const content = screen.queryByText("Modal content");
    expect(content).not.toBeInTheDocument();
  });

  it("should show title and description", () => {
    render(
      <Modal
        isOpen={true}
        onClose={vi.fn()}
        title="Test Title"
        description="Test Description"
      >
        <div>Content</div>
      </Modal>,
    );

    expect(screen.getByText("Test Title")).toBeInTheDocument();
    expect(screen.getByText("Test Description")).toBeInTheDocument();
  });

  it("should call onClose when close button is clicked", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    render(
      <Modal isOpen={true} onClose={handleClose} title="Test">
        <div>Content</div>
      </Modal>,
    );

    const closeButton = screen.getByRole("button", { name: "닫기" });
    await user.click(closeButton);

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("should call onClose when Escape key is pressed", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    render(
      <Modal isOpen={true} onClose={handleClose}>
        <div>Content</div>
      </Modal>,
    );

    await user.keyboard("{Escape}");

    expect(handleClose).toHaveBeenCalled();
  });

  it("should call onClose when overlay is clicked", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    const { baseElement } = render(
      <Modal isOpen={true} onClose={handleClose} closeOnOverlayClick={true}>
        <div>Content</div>
      </Modal>,
    );

    const dialog = baseElement.querySelector('[role="dialog"]');
    const overlay = dialog?.parentElement;
    if (overlay) {
      await user.click(overlay);
    }

    expect(handleClose).toHaveBeenCalled();
  });

  it("should not call onClose when overlay is clicked if closeOnOverlayClick is false", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    const { baseElement } = render(
      <Modal isOpen={true} onClose={handleClose} closeOnOverlayClick={false}>
        <div>Content</div>
      </Modal>,
    );

    const dialog = baseElement.querySelector('[role="dialog"]');
    const overlay = dialog?.parentElement;
    if (overlay) {
      await user.click(overlay);
    }

    expect(handleClose).not.toHaveBeenCalled();
  });

  it("should render backdrop when showBackdrop is true", () => {
    const { baseElement } = render(
      <Modal isOpen={true} onClose={vi.fn()} showBackdrop={true}>
        <div>Content</div>
      </Modal>,
    );

    const dialog = baseElement.querySelector('[role="dialog"]');
    expect(dialog).toBeInTheDocument();
    const backdrop = dialog?.parentElement?.parentElement
      ?.firstChild as HTMLElement;
    expect(backdrop).toBeInTheDocument();
  });

  it("should not render backdrop when showBackdrop is false", () => {
    const { baseElement } = render(
      <Modal isOpen={true} onClose={vi.fn()} showBackdrop={false}>
        <div>Content</div>
      </Modal>,
    );

    const dialog = baseElement.querySelector('[role="dialog"]');
    const overlay = dialog?.parentElement?.parentElement;
    expect(overlay?.childNodes).toHaveLength(1);
  });

  it("should have correct ARIA attributes", () => {
    const { baseElement } = render(
      <Modal
        isOpen={true}
        onClose={vi.fn()}
        title="Test Title"
        description="Test Description"
      >
        <div>Content</div>
      </Modal>,
    );

    const dialog = baseElement.querySelector('[role="dialog"]');
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-labelledby");
    expect(dialog).toHaveAttribute("aria-describedby");
  });

  it("should render in portal (document.body)", () => {
    render(
      <Modal isOpen={true} onClose={vi.fn()}>
        <div>Modal content</div>
      </Modal>,
    );

    // Modal should be rendered in document.body via portal
    const modalContent = screen.getByText("Modal content");
    expect(modalContent).toBeInTheDocument();

    // Check that it's in the body (via portal)
    expect(document.body).toContainElement(modalContent);
  });

  it("should not show close button when closable is false", () => {
    render(
      <Modal isOpen={true} onClose={vi.fn()} closable={false}>
        <div>Content</div>
      </Modal>,
    );

    const closeButton = screen.queryByRole("button", { name: "닫기" });
    expect(closeButton).not.toBeInTheDocument();
  });

  it("should apply different size styles", () => {
    const { baseElement, rerender } = render(
      <Modal isOpen={true} onClose={vi.fn()} size="sm">
        <div>Content</div>
      </Modal>,
    );

    const dialog = baseElement.querySelector('[role="dialog"]');
    expect(dialog).toHaveStyle({ maxWidth: "var(--modal-max-width, 20rem)" });

    rerender(
      <Modal isOpen={true} onClose={vi.fn()} size="xl">
        <div>Content</div>
      </Modal>,
    );

    const dialogXl = baseElement.querySelector('[role="dialog"]');
    expect(dialogXl).toHaveStyle({ maxWidth: "var(--modal-max-width, 32rem)" });
  });

  it("should apply custom dot style", () => {
    const { baseElement } = render(
      <Modal isOpen={true} onClose={vi.fn()} dot="rounded-lg">
        <div>Content</div>
      </Modal>,
    );

    // Dialog wrapper should still render
    const dialog = baseElement.querySelector('[role="dialog"]');
    expect(dialog).toBeInTheDocument();
  });

  it("should apply custom backdropDot style", () => {
    const { baseElement } = render(
      <Modal isOpen={true} onClose={vi.fn()} backdropDot="opacity-50">
        <div>Content</div>
      </Modal>,
    );

    const dialog = baseElement.querySelector('[role="dialog"]');
    const backdrop = dialog?.parentElement?.parentElement
      ?.firstChild as HTMLElement;
    expect(backdrop).toBeInTheDocument();
  });

  it("contains focus, isolates the background, and restores the trigger", async () => {
    document.body.style.overflow = "clip";
    document.body.style.paddingRight = "7px";
    const trigger = document.createElement("button");
    trigger.textContent = "Open modal";
    trigger.setAttribute("aria-controls", "previous-panel");
    trigger.setAttribute("aria-expanded", "mixed");
    document.body.append(trigger);
    trigger.focus();
    const triggerRef = { current: trigger };
    const initialFocusRef = createRef<HTMLButtonElement>();

    const { unmount } = render(
      <Modal
        id="settings-modal"
        isOpen
        onClose={vi.fn()}
        aria-label="Settings"
        closable={false}
        triggerRef={triggerRef}
        initialFocusRef={initialFocusRef}
      >
        <button ref={initialFocusRef}>First action</button>
        <button>Last action</button>
      </Modal>,
    );

    const dialog = screen.getByRole("dialog", { name: "Settings" });
    const actions = screen.getAllByRole("button");
    await waitFor(() => expect(initialFocusRef.current).toHaveFocus());
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(trigger).toHaveAttribute("aria-controls", "settings-modal");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("aria-hidden", "true");
    expect(trigger.inert).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");

    actions[actions.length - 1]?.focus();
    await userEvent.keyboard("{Tab}");
    expect(initialFocusRef.current).toHaveFocus();

    unmount();
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).not.toHaveAttribute("aria-hidden");
    expect(trigger.inert).toBe(false);
    expect(trigger).toHaveAttribute("aria-controls", "previous-panel");
    expect(trigger).toHaveAttribute("aria-expanded", "mixed");
    expect(document.body.style.overflow).toBe("clip");
    expect(document.body.style.paddingRight).toBe("7px");
    document.body.style.overflow = "";
    document.body.style.paddingRight = "";
    trigger.remove();
  });

  it("isolates and exactly restores a body sibling added while open", async () => {
    const { unmount } = render(
      <Modal isOpen onClose={vi.fn()} aria-label="Live modal">
        <button>Modal action</button>
      </Modal>,
    );
    const lateSibling = document.createElement("button");
    lateSibling.textContent = "Late background action";
    lateSibling.setAttribute("aria-hidden", "false");
    document.body.append(lateSibling);

    await waitFor(() => {
      expect(lateSibling).toHaveAttribute("aria-hidden", "true");
      expect(lateSibling.inert).toBe(true);
    });

    unmount();
    expect(lateSibling).toHaveAttribute("aria-hidden", "false");
    expect(lateSibling).not.toHaveAttribute("inert");
    expect(lateSibling.inert).toBe(false);
    lateSibling.remove();
  });

  it("only lets the topmost nested modal handle Escape", async () => {
    const parentClose = vi.fn();
    const childClose = vi.fn();
    render(
      <>
        <Modal isOpen onClose={parentClose} aria-label="Parent">
          Parent content
        </Modal>
        <Modal isOpen onClose={childClose} aria-label="Child">
          Child content
        </Modal>
      </>,
    );

    await userEvent.keyboard("{Escape}");
    expect(childClose).toHaveBeenCalledTimes(1);
    expect(parentClose).not.toHaveBeenCalled();
  });

  it("removes entrance motion when reduced motion is requested", () => {
    vi.mocked(window.matchMedia).mockImplementation((query) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    render(
      <Modal isOpen onClose={vi.fn()} aria-label="Reduced motion">
        Content
      </Modal>,
    );

    expect(screen.getByRole("dialog", { name: "Reduced motion" })).toHaveStyle({
      animation: "none",
      transitionDuration: "0ms",
    });
  });
});
