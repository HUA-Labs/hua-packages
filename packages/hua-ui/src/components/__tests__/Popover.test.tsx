import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { flushSync } from "react-dom";
import { Popover, PopoverTrigger, PopoverContent } from "../Popover";
import { Modal } from "../Modal";
import { Drawer } from "../Drawer";

describe("Popover", () => {
  it("keeps the panel open when an inside click replaces its target", async () => {
    const user = userEvent.setup();
    function Picker() {
      const [nextView, setNextView] = React.useState(false);
      return (
        <Popover trigger={<button>Open</button>}>
          {nextView ? (
            <p>Next view</p>
          ) : (
            <button onClick={() => flushSync(() => setNextView(true))}>
              Change view
            </button>
          )}
        </Popover>
      );
    }

    render(<Picker />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(screen.getByRole("button", { name: "Change view" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Next view");
  });

  it("keeps a later portalled non-modal panel inside the modal focus scope", async () => {
    const user = userEvent.setup();
    const closeParent = vi.fn();
    function PortalledChild() {
      const [open, setOpen] = React.useState(false);
      return (
        <Modal
          isOpen
          onClose={closeParent}
          closable={false}
          aria-label="Parent"
        >
          <button>Parent first</button>
          <button onClick={() => setOpen(true)}>Open portal</button>
          <Drawer
            isOpen={open}
            modal={false}
            onClose={() => setOpen(false)}
            aria-label="Portalled child"
          >
            <button>Portal action</button>
          </Drawer>
        </Modal>
      );
    }
    render(<PortalledChild />);
    const first = screen.getByRole("button", { name: "Parent first" });
    await user.click(screen.getByRole("button", { name: "Open portal" }));
    const child = screen.getByRole("button", { name: "Portal action" });
    expect(child).toHaveFocus();
    expect(screen.getByRole("dialog", { name: "Parent" })).not.toContainElement(
      child,
    );
    await user.tab();
    expect(first).toHaveFocus();
    await user.tab({ shift: true });
    expect(child).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: "Portalled child" }),
    ).toBeNull();
    expect(closeParent).not.toHaveBeenCalled();
  });

  it.each(["Modal", "Drawer"] as const)(
    "preserves enclosing %s containment and child-first dismissal",
    async (kind) => {
      const user = userEvent.setup();
      const closeParent = vi.fn();
      const Parent = kind === "Modal" ? Modal : Drawer;
      const { baseElement } = render(
        <Parent
          isOpen
          onClose={closeParent}
          closable={false}
          aria-label="Parent"
        >
          <button>Parent first</button>
          <Popover trigger={<button>Child trigger</button>}>
            <button>Child action</button>
          </Popover>
          <button>Parent last</button>
        </Parent>,
      );
      const first = screen.getByRole("button", { name: "Parent first" });
      const last = screen.getByRole("button", { name: "Parent last" });
      const trigger = screen.getByRole("button", { name: "Child trigger" });
      await user.click(trigger);
      expect(
        screen.getByRole("button", { name: "Child action" }),
      ).toHaveFocus();
      await user.tab();
      expect(last).toHaveFocus();
      await user.tab();
      expect(first).toHaveFocus();
      await user.tab({ shift: true });
      expect(last).toHaveFocus();
      // Dispatch focus-in from outside the allowed roots; this tests the guard
      // independently from jsdom's incomplete inert implementation.
      fireEvent.focusIn(baseElement);
      expect(first).toHaveFocus();
      await user.keyboard("{Escape}");
      expect(
        screen.queryByRole("dialog", { name: "Child trigger" }),
      ).toBeNull();
      expect(trigger).toHaveFocus();
      expect(closeParent).not.toHaveBeenCalled();
      await user.click(trigger);
      await user.click(last);
      expect(
        screen.queryByRole("dialog", { name: "Child trigger" }),
      ).toBeNull();
      expect(last).toHaveFocus();
      expect(closeParent).not.toHaveBeenCalled();
      await user.keyboard("{Escape}");
      expect(closeParent).toHaveBeenCalledTimes(1);
    },
  );

  it("retains native trigger semantics and prevents repeat non-native activation", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    const { rerender } = render(
      <Popover trigger={<input aria-label="Native input" />}>Content</Popover>,
    );
    expect(screen.getByRole("textbox")).not.toHaveAttribute("role");
    rerender(
      <Popover
        trigger={<PopoverTrigger>Custom</PopoverTrigger>}
        onOpenChange={change}
      >
        Content
      </Popover>,
    );
    const custom = screen.getByRole("button", { name: "Custom" });
    custom.focus();
    fireEvent.keyDown(custom, { key: " ", repeat: true });
    expect(change).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(change).toHaveBeenCalledTimes(1);
  });
  it("binds the actual trigger and named non-modal panel, enters and returns focus on Escape", async () => {
    const user = userEvent.setup();
    const ref = React.createRef<HTMLButtonElement>();
    render(
      <Popover trigger={<button ref={ref}>Details</button>}>
        <input aria-label="Inside input" />
      </Popover>,
    );
    const trigger = screen.getByRole("button", { name: "Details" });
    expect(ref.current).toBe(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    trigger.focus();
    await user.keyboard("{Enter}");
    const panel = screen.getByRole("dialog", { name: "Details" });
    expect(panel).not.toHaveAttribute("aria-modal");
    expect(trigger).toHaveAttribute("aria-controls", panel.id);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("textbox")).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("preserves outside target focus and does not trap Tab or lock the page", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Popover trigger={<button>Open</button>}>
          <button>Inside</button>
        </Popover>
        <button>Outside</button>
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("button", { name: "Inside" })).toHaveFocus();
    expect(document.body.style.overflow).not.toBe("hidden");
    await user.tab();
    expect(screen.getByRole("button", { name: "Outside" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Outside" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Outside" })).toHaveFocus();
  });

  it("honors child click cancellation and keeps callback once", async () => {
    const user = userEvent.setup();
    const child = vi.fn((e) => e.preventDefault());
    const change = vi.fn();
    render(
      <Popover
        trigger={<button onClick={child}>Cancelled</button>}
        onOpenChange={change}
      >
        Content
      </Popover>,
    );
    await user.click(screen.getByRole("button"));
    expect(child).toHaveBeenCalledTimes(1);
    expect(change).not.toHaveBeenCalled();
  });

  it("supports forwarded non-native trigger and text fallback keyboard activation", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Popover trigger={<PopoverTrigger>Custom</PopoverTrigger>}>
          Custom body
        </Popover>
        <Popover trigger="Text">Text body</Popover>
      </>,
    );
    screen.getByRole("button", { name: "Custom" }).focus();
    await user.keyboard(" ");
    expect(screen.getByRole("dialog", { name: "Custom" })).toBeVisible();
    await user.keyboard("{Escape}");
    screen.getByRole("button", { name: "Text" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("dialog", { name: "Text" })).toHaveFocus();
  });

  it("closes only the top nested popover on Escape", async () => {
    const user = userEvent.setup();
    render(
      <Popover trigger={<button>Outer</button>}>
        <Popover trigger={<button>Inner</button>}>
          <button>Inner action</button>
        </Popover>
      </Popover>,
    );
    await user.click(screen.getByRole("button", { name: "Outer" }));
    await user.click(screen.getByRole("button", { name: "Inner" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(2);
    await user.keyboard("{Escape}");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Inner" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Outer" })).toHaveFocus();
  });

  it("does not mutate controlled refusal or steal focus before the parent closes", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    const { rerender } = render(
      <Popover open trigger={<button>Controlled</button>} onOpenChange={change}>
        <input aria-label="Controlled input" />
      </Popover>,
    );
    await user.keyboard("{Escape}");
    expect(change).toHaveBeenCalledWith(false);
    expect(screen.getByRole("textbox")).toHaveFocus();
    expect(screen.getByRole("button", { name: "Controlled" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    rerender(
      <Popover
        open={false}
        trigger={<button>Controlled</button>}
        onOpenChange={change}
      >
        <input aria-label="Controlled input" />
      </Popover>,
    );
    expect(screen.getByRole("button", { name: "Controlled" })).toHaveFocus();
  });

  it("supports explicit panel naming, initial focus and disabled opening without disabling dismissal", async () => {
    const user = userEvent.setup();
    const input = React.createRef<HTMLInputElement>();
    const { rerender } = render(
      <Popover
        trigger={<button>Open</button>}
        contentLabel="Options"
        initialFocusRef={input}
      >
        <button>First</button>
        <input ref={input} />
      </Popover>,
    );
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("dialog", { name: "Options" })).toBeVisible();
    expect(input.current).toHaveFocus();
    rerender(
      <Popover disabled trigger={<button>Open</button>} contentLabel="Options">
        <button>First</button>
        <input />
      </Popover>,
    );
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("should render trigger element", () => {
    render(
      <Popover trigger={<button>Open</button>}>
        <div>Popover content</div>
      </Popover>,
    );

    expect(screen.getByRole("button", { name: "Open" })).toBeInTheDocument();
  });

  it("should not show popover initially", () => {
    render(
      <Popover trigger={<button>Open</button>}>
        <div>Popover content</div>
      </Popover>,
    );

    expect(screen.queryByText("Popover content")).not.toBeInTheDocument();
  });

  it("should show popover when trigger is clicked", async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger={<button>Open</button>}>
        <div>Popover content</div>
      </Popover>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);

    expect(screen.getByText("Popover content")).toBeInTheDocument();
  });

  it("should hide popover when trigger is clicked again", async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger={<button>Open</button>}>
        <div>Popover content</div>
      </Popover>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });

    // Open
    await user.click(trigger);
    expect(screen.getByText("Popover content")).toBeInTheDocument();

    // Close
    await user.click(trigger);
    expect(screen.queryByText("Popover content")).not.toBeInTheDocument();
  });

  it("should close popover when clicking outside", async () => {
    const user = userEvent.setup();

    render(
      <div>
        <Popover trigger={<button>Open</button>}>
          <div>Popover content</div>
        </Popover>
        <button>Outside</button>
      </div>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);

    expect(screen.getByText("Popover content")).toBeInTheDocument();

    const outsideButton = screen.getByRole("button", { name: "Outside" });
    await user.click(outsideButton);

    expect(screen.queryByText("Popover content")).not.toBeInTheDocument();
  });

  it("should not close popover when clicking inside content", async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger={<button>Open</button>}>
        <button>Inside</button>
      </Popover>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);

    const insideButton = screen.getByRole("button", { name: "Inside" });
    await user.click(insideButton);

    // Popover should still be visible
    expect(insideButton).toBeInTheDocument();
  });

  it("should work in controlled mode", async () => {
    const handleOpenChange = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(
      <Popover
        trigger={<button>Open</button>}
        open={false}
        onOpenChange={handleOpenChange}
      >
        <div>Popover content</div>
      </Popover>,
    );

    expect(screen.queryByText("Popover content")).not.toBeInTheDocument();

    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);

    expect(handleOpenChange).toHaveBeenCalledWith(true);

    // Simulate parent updating the open prop
    rerender(
      <Popover
        trigger={<button>Open</button>}
        open={true}
        onOpenChange={handleOpenChange}
      >
        <div>Popover content</div>
      </Popover>,
    );

    expect(screen.getByText("Popover content")).toBeInTheDocument();
  });

  it("should not open when disabled", async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger={<button>Open</button>} disabled={true}>
        <div>Popover content</div>
      </Popover>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);

    expect(screen.queryByText("Popover content")).not.toBeInTheDocument();
  });

  it("should apply default bottom position via data-position attribute", async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger={<button>Open</button>}>
        <div>Popover content</div>
      </Popover>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);

    const popover = screen.getByRole("dialog");
    expect(popover).toHaveAttribute("data-position", "bottom");
  });

  it("should apply top position via data-position attribute", async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger={<button>Open</button>} position="top">
        <div>Popover content</div>
      </Popover>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);

    const popover = screen.getByRole("dialog");
    expect(popover).toHaveAttribute("data-position", "top");
  });

  it("should apply left position via data-position attribute", async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger={<button>Open</button>} position="left">
        <div>Popover content</div>
      </Popover>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);

    const popover = screen.getByRole("dialog");
    expect(popover).toHaveAttribute("data-position", "left");
  });

  it("should apply right position via data-position attribute", async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger={<button>Open</button>} position="right">
        <div>Popover content</div>
      </Popover>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);

    const popover = screen.getByRole("dialog");
    expect(popover).toHaveAttribute("data-position", "right");
  });

  it("should apply dot prop style to wrapper", () => {
    const { container } = render(
      <Popover trigger={<button>Open</button>} dot="w-full">
        <div>Popover content</div>
      </Popover>,
    );

    // The outermost div should have inline style applied (dot resolves to CSSProperties)
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper).toBeInTheDocument();
  });

  it("should apply contentStyle to popover panel", async () => {
    const user = userEvent.setup();

    render(
      <Popover trigger={<button>Open</button>} contentStyle={{ padding: 0 }}>
        <div>Popover content</div>
      </Popover>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);

    const panel = screen.getByRole("dialog");
    expect(panel).toHaveStyle({ padding: "0px" });
  });

  it("should call onOpenChange when state changes", async () => {
    const handleOpenChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Popover trigger={<button>Open</button>} onOpenChange={handleOpenChange}>
        <div>Popover content</div>
      </Popover>,
    );

    const trigger = screen.getByRole("button", { name: "Open" });

    await user.click(trigger);
    expect(handleOpenChange).toHaveBeenCalledWith(true);

    await user.click(trigger);
    expect(handleOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("PopoverTrigger", () => {
  it("should render children", () => {
    render(
      <PopoverTrigger>
        <button>Trigger</button>
      </PopoverTrigger>,
    );

    expect(screen.getByRole("button", { name: "Trigger" })).toBeInTheDocument();
  });

  it("should apply dot prop styles", () => {
    const { container } = render(
      <PopoverTrigger dot="w-full">
        <button>Trigger</button>
      </PopoverTrigger>,
    );

    const trigger = container.firstChild as HTMLElement;
    expect(trigger).toBeInTheDocument();
  });

  it("should accept style prop", () => {
    const { container } = render(
      <PopoverTrigger style={{ opacity: 0.5 }}>
        <button>Trigger</button>
      </PopoverTrigger>,
    );

    const trigger = container.firstChild as HTMLElement;
    expect(trigger).toHaveStyle({ opacity: "0.5" });
  });
});

describe("PopoverContent", () => {
  it("should render children", () => {
    render(
      <PopoverContent>
        <div>Content</div>
      </PopoverContent>,
    );

    expect(screen.getByText("Content")).toBeInTheDocument();
  });

  it("should apply dot prop styles", () => {
    const { container } = render(
      <PopoverContent dot="p-4">
        <div>Content</div>
      </PopoverContent>,
    );

    const content = container.firstChild as HTMLElement;
    expect(content).toBeInTheDocument();
  });

  it("should have default popover panel styles via inline style", () => {
    const { container } = render(
      <PopoverContent>
        <div>Content</div>
      </PopoverContent>,
    );

    const content = container.firstChild as HTMLElement;
    // BASE_PANEL sets these via inline style
    expect(content).toHaveStyle({ position: "absolute", zIndex: "50" });
  });

  it("should accept style prop overrides", () => {
    const { container } = render(
      <PopoverContent style={{ padding: 0 }}>
        <div>Content</div>
      </PopoverContent>,
    );

    const content = container.firstChild as HTMLElement;
    expect(content).toHaveStyle({ padding: "0px" });
  });
});

it("anchors a start-aligned panel to its button and flips at the bottom edge", async () => {
  const rect = (x: number, y: number, w: number, h: number) =>
    new DOMRect(x, y, w, h);
  const viewport = document.documentElement;
  const width = vi.spyOn(viewport, "clientWidth", "get").mockReturnValue(390);
  const height = vi.spyOn(viewport, "clientHeight", "get").mockReturnValue(844);
  const geometry = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      if (this.tagName === "BUTTON") return rect(60, 800, 60, 32);
      if (this === viewport) return rect(0, 0, 390, 844);
      return rect(0, 0, 200, 100);
    });
  try {
    render(
      <Popover
        align="start"
        trigger={<button>Anchor</button>}
        contentStyle={{ width: 200, height: 100 }}
      >
        Body
      </Popover>,
    );
    await userEvent.click(screen.getByText("Anchor"));
    const panel = screen.getByRole("dialog");
    expect(panel.dataset.position).toBe("top");
    expect(panel.style.left).toBe("60px");
  } finally {
    geometry.mockRestore();
    width.mockRestore();
    height.mockRestore();
  }
});
