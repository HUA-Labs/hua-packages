import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Drawer, DrawerHeader, DrawerContent, DrawerFooter } from "../Drawer";

describe("Drawer", () => {
  it("exposes truthful non-modal semantics when requested", () => {
    render(
      <Drawer
        isOpen
        onClose={vi.fn()}
        modal={false}
        aria-label="Project navigation"
        aria-describedby="drawer-description"
      >
        <p id="drawer-description">Select a project destination.</p>
      </Drawer>,
    );

    const dialog = screen.getByRole("dialog", { name: "Project navigation" });
    expect(dialog).toHaveAttribute("aria-describedby", "drawer-description");
    expect(dialog).not.toHaveAttribute("aria-modal");
  });

  it("should render when isOpen is true", () => {
    render(
      <Drawer isOpen={true} onClose={vi.fn()}>
        <DrawerContent>Drawer content</DrawerContent>
      </Drawer>,
    );

    expect(screen.getByText("Drawer content")).toBeInTheDocument();
  });

  it("should not render when isOpen is false", () => {
    render(
      <Drawer isOpen={false} onClose={vi.fn()}>
        <DrawerContent>Drawer content</DrawerContent>
      </Drawer>,
    );

    expect(screen.queryByText("Drawer content")).not.toBeInTheDocument();
  });

  it("should render content from children", () => {
    render(
      <Drawer isOpen={true} onClose={vi.fn()}>
        <DrawerHeader>Header</DrawerHeader>
        <DrawerContent>Content</DrawerContent>
        <DrawerFooter>Footer</DrawerFooter>
      </Drawer>,
    );

    expect(screen.getByText("Header")).toBeInTheDocument();
    expect(screen.getByText("Content")).toBeInTheDocument();
    expect(screen.getByText("Footer")).toBeInTheDocument();
  });

  it.each([DrawerHeader, DrawerContent, DrawerFooter])(
    "applies caller class, inline Dot and explicit style to its own div",
    (Part) => {
      const ref = createRef<HTMLDivElement>();
      render(
        <Drawer isOpen aria-label="Navigation">
          <Part
            ref={ref}
            className="caller-part"
            dot="p-2"
            style={{ paddingLeft: 20 }}
          >
            Content
          </Part>
        </Drawer>,
      );

      const part = ref.current!;
      expect(part.tagName).toBe("DIV");
      expect(part).toHaveClass("caller-part");
      expect(part).toHaveStyle({ paddingTop: "8px", paddingLeft: "20px" });
      expect(screen.getByRole("dialog")).toContainElement(part);
    },
  );

  it("uses the drawer close callback for the header X when provided only on the drawer", async () => {
    const onClose = vi.fn();
    render(
      <Drawer isOpen onClose={onClose} aria-label="Navigation">
        <DrawerHeader closeButtonLabel="Close navigation">Menu</DrawerHeader>
      </Drawer>,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Close navigation" }),
    );
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("should call onClose when backdrop is clicked", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup({ pointerEventsCheck: 0 });

    render(
      <Drawer isOpen={true} onClose={handleClose} closeOnBackdropClick={true}>
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    const outerDiv = screen.getByRole("dialog").parentElement;
    const backdrop = outerDiv?.firstChild as HTMLElement;
    if (backdrop) {
      await user.click(backdrop);
      expect(handleClose).toHaveBeenCalled();
    }
  });

  it("should not call onClose when backdrop is clicked if closeOnBackdropClick is false", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    render(
      <Drawer isOpen={true} onClose={handleClose} closeOnBackdropClick={false}>
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    const outerDiv = screen.getByRole("dialog").parentElement;
    const backdrop = outerDiv?.firstChild as HTMLElement;
    if (backdrop) {
      await user.click(backdrop);
      expect(handleClose).not.toHaveBeenCalled();
    }
  });

  it("should call onClose when Escape key is pressed", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    render(
      <Drawer isOpen={true} onClose={handleClose} closeOnEscape={true}>
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    await user.keyboard("{Escape}");

    expect(handleClose).toHaveBeenCalled();
  });

  it("should not call onClose when Escape key is pressed if closeOnEscape is false", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    render(
      <Drawer isOpen={true} onClose={handleClose} closeOnEscape={false}>
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    await user.keyboard("{Escape}");

    expect(handleClose).not.toHaveBeenCalled();
  });

  it("should render backdrop when showBackdrop is true", () => {
    render(
      <Drawer isOpen={true} onClose={vi.fn()} showBackdrop={true}>
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    const outerDiv = screen.getByRole("dialog").parentElement;
    expect(outerDiv?.childNodes).toHaveLength(2);
  });

  it("should not render backdrop when showBackdrop is false", () => {
    render(
      <Drawer isOpen={true} onClose={vi.fn()} showBackdrop={false}>
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    const outerDiv = screen.getByRole("dialog").parentElement;
    expect(outerDiv?.childNodes).toHaveLength(1);
  });

  it("should apply right side position by default", () => {
    render(
      <Drawer isOpen={true} onClose={vi.fn()}>
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    const drawer = screen.getByRole("dialog");
    expect(drawer).toHaveStyle({ right: "0px" });
  });

  it("should apply left side position", () => {
    render(
      <Drawer isOpen={true} onClose={vi.fn()} side="left">
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    const drawer = screen.getByRole("dialog");
    expect(drawer).toHaveStyle({ left: "0px" });
  });

  it("should apply top side position", () => {
    render(
      <Drawer isOpen={true} onClose={vi.fn()} side="top">
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    const drawer = screen.getByRole("dialog");
    expect(drawer).toHaveStyle({ top: "0px" });
  });

  it("should apply bottom side position", () => {
    render(
      <Drawer isOpen={true} onClose={vi.fn()} side="bottom">
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    const drawer = screen.getByRole("dialog");
    expect(drawer).toHaveStyle({ bottom: "0px" });
  });

  it("should apply different size styles", () => {
    const { rerender } = render(
      <Drawer isOpen={true} onClose={vi.fn()} size="sm">
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    let drawer = screen.getByRole("dialog");
    // sm right/left drawer = width 20rem (320px)
    expect(drawer).toHaveStyle({ width: "20rem" });

    rerender(
      <Drawer isOpen={true} onClose={vi.fn()} size="lg">
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    drawer = screen.getByRole("dialog");
    // lg right/left drawer = width 28rem
    expect(drawer).toHaveStyle({ width: "28rem" });
  });

  it("should apply custom dot style", () => {
    render(
      <Drawer isOpen={true} onClose={vi.fn()} dot="rounded-lg">
        <DrawerContent>Content</DrawerContent>
      </Drawer>,
    );

    const drawer = screen.getByRole("dialog");
    expect(drawer).toBeInTheDocument();
  });

  it("contains initial focus and isolates background in modal mode", async () => {
    const outside = document.createElement("main");
    document.body.append(outside);
    const initialFocusRef = createRef<HTMLButtonElement>();
    render(
      <Drawer
        isOpen
        onClose={vi.fn()}
        aria-label="Account settings"
        initialFocusRef={initialFocusRef}
      >
        <button ref={initialFocusRef}>Save</button>
        <button>Cancel</button>
      </Drawer>,
    );

    const dialog = screen.getByRole("dialog", { name: "Account settings" });
    await waitFor(() => expect(initialFocusRef.current).toHaveFocus());
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(outside).toHaveAttribute("aria-hidden", "true");
    expect(outside.inert).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    outside.remove();
  });

  it("moves initial focus when a closed drawer opens", async () => {
    const trigger = document.createElement("button");
    trigger.textContent = "Open settings";
    document.body.append(trigger);
    trigger.focus();
    const initialFocusRef = createRef<HTMLButtonElement>();
    const handleClose = vi.fn();

    const { rerender } = render(
      <Drawer
        isOpen={false}
        onClose={handleClose}
        aria-label="Settings"
        initialFocusRef={initialFocusRef}
      >
        <button ref={initialFocusRef}>Save settings</button>
      </Drawer>,
    );
    expect(trigger).toHaveFocus();

    rerender(
      <Drawer
        isOpen
        onClose={handleClose}
        aria-label="Settings"
        initialFocusRef={initialFocusRef}
      >
        <button ref={initialFocusRef}>Save settings</button>
      </Drawer>,
    );

    await waitFor(() => expect(initialFocusRef.current).toHaveFocus());
    trigger.remove();
  });

  it("keeps background and focus available for a non-modal drawer", () => {
    const outside = document.createElement("button");
    outside.textContent = "Outside action";
    document.body.append(outside);
    render(
      <Drawer isOpen modal={false} onClose={vi.fn()} aria-label="Inspector">
        <button>Inside action</button>
      </Drawer>,
    );

    const dialog = screen.getByRole("dialog", { name: "Inspector" });
    expect(dialog).not.toHaveAttribute("aria-modal");
    expect(outside).not.toHaveAttribute("aria-hidden");
    expect(document.body.style.overflow).toBe("");
    outside.focus();
    expect(outside).toHaveFocus();
    outside.remove();
  });

  it.each([true, false])(
    "lets pointer interaction reach the background when non-modal with showBackdrop=%s",
    async (showBackdrop) => {
      const outsideClick = vi.fn();
      const handleClose = vi.fn();
      const outside = document.createElement("button");
      outside.textContent = "Outside action";
      outside.addEventListener("click", outsideClick);
      document.body.append(outside);
      const user = userEvent.setup();

      render(
        <Drawer
          isOpen
          modal={false}
          showBackdrop={showBackdrop}
          onClose={handleClose}
          aria-label="Inspector"
        >
          <button>Inside action</button>
        </Drawer>,
      );

      const dialog = screen.getByRole("dialog", { name: "Inspector" });
      const root = dialog.parentElement as HTMLElement;
      expect(root).toHaveStyle({ pointerEvents: "none" });
      expect(dialog).toHaveStyle({ pointerEvents: "auto" });
      if (showBackdrop) {
        expect(root.firstElementChild).toHaveStyle({ pointerEvents: "none" });
      }

      await user.click(outside);
      expect(outsideClick).toHaveBeenCalledTimes(1);
      expect(handleClose).toHaveBeenCalledTimes(showBackdrop ? 1 : 0);

      await user.click(screen.getByRole("button", { name: "Inside action" }));
      expect(handleClose).toHaveBeenCalledTimes(showBackdrop ? 1 : 0);
      outside.remove();
    },
  );

  it("keeps lower non-modal drawers open when interacting with the top drawer", async () => {
    const parentClose = vi.fn();
    const childClose = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <Drawer
          isOpen
          modal={false}
          onClose={parentClose}
          aria-label="Parent inspector"
        >
          <button>Parent action</button>
        </Drawer>
        <Drawer
          isOpen
          modal={false}
          onClose={childClose}
          aria-label="Child inspector"
        >
          <button>Child action</button>
        </Drawer>
      </>,
    );

    await user.click(screen.getByRole("button", { name: "Child action" }));
    expect(parentClose).not.toHaveBeenCalled();
    expect(childClose).not.toHaveBeenCalled();
  });

  it("keeps a non-modal parent open when interacting with a top modal drawer", async () => {
    const parentClose = vi.fn();
    const childClose = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <Drawer
          isOpen
          modal={false}
          onClose={parentClose}
          aria-label="Parent inspector"
        >
          <button>Parent action</button>
        </Drawer>
        <Drawer isOpen onClose={childClose} aria-label="Child dialog">
          <button>Child action</button>
        </Drawer>
      </>,
    );

    await user.click(screen.getByRole("button", { name: "Child action" }));
    expect(parentClose).not.toHaveBeenCalled();
    expect(childClose).not.toHaveBeenCalled();
  });

  it("binds its trigger and returns focus after closing", async () => {
    const trigger = document.createElement("button");
    trigger.textContent = "Open navigation";
    document.body.append(trigger);
    trigger.focus();
    const triggerRef = { current: trigger };

    const { rerender } = render(
      <Drawer
        id="navigation-drawer"
        isOpen
        onClose={vi.fn()}
        aria-label="Navigation"
        triggerRef={triggerRef}
      >
        <button>Destination</button>
      </Drawer>,
    );
    await waitFor(() => expect(screen.getByText("Destination")).toHaveFocus());
    expect(trigger).toHaveAttribute("aria-controls", "navigation-drawer");
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    rerender(
      <Drawer
        id="navigation-drawer"
        isOpen={false}
        onClose={vi.fn()}
        aria-label="Navigation"
        triggerRef={triggerRef}
      >
        <button>Destination</button>
      </Drawer>,
    );
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    trigger.remove();
  });

  it("keeps the parent modal active while a nested drawer closes", async () => {
    const parentClose = vi.fn();
    const childClose = vi.fn();
    const { rerender } = render(
      <>
        <Drawer isOpen onClose={parentClose} aria-label="Parent drawer">
          Parent
        </Drawer>
        <Drawer isOpen onClose={childClose} aria-label="Child drawer">
          Child
        </Drawer>
      </>,
    );

    await userEvent.keyboard("{Escape}");
    expect(childClose).toHaveBeenCalledTimes(1);
    expect(parentClose).not.toHaveBeenCalled();
    const hiddenParent = screen.getByRole("dialog", {
      name: "Parent drawer",
      hidden: true,
    });
    expect(hiddenParent.parentElement).toHaveAttribute("aria-hidden", "true");

    rerender(
      <Drawer isOpen onClose={parentClose} aria-label="Parent drawer">
        Parent
      </Drawer>,
    );
    expect(document.body.style.overflow).toBe("hidden");
    expect(
      screen.getByRole("dialog", { name: "Parent drawer" }).parentElement,
    ).not.toHaveAttribute("aria-hidden");
  });

  it("removes its exit delay when reduced motion is requested", async () => {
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
    const { rerender } = render(
      <Drawer isOpen onClose={vi.fn()} aria-label="Motion drawer">
        Content
      </Drawer>,
    );
    expect(screen.getByRole("dialog")).toHaveStyle({
      transitionDuration: "0ms",
    });

    rerender(
      <Drawer isOpen={false} onClose={vi.fn()} aria-label="Motion drawer">
        Content
      </Drawer>,
    );
    await waitFor(() =>
      expect(screen.queryByText("Content")).not.toBeInTheDocument(),
    );
  });
});

describe("DrawerHeader", () => {
  it("gives the close control a deterministic accessible name", () => {
    render(
      <DrawerHeader onClose={vi.fn()} closeButtonLabel="Close navigation">
        <h2>Navigation</h2>
      </DrawerHeader>,
    );

    expect(
      screen.getByRole("button", { name: "Close navigation" }),
    ).toBeInTheDocument();
  });

  it("should render header with children", () => {
    render(
      <DrawerHeader>
        <h2>Header Title</h2>
      </DrawerHeader>,
    );

    expect(screen.getByText("Header Title")).toBeInTheDocument();
  });

  it("should render close button by default", () => {
    const { container } = render(
      <DrawerHeader onClose={vi.fn()}>
        <h2>Header</h2>
      </DrawerHeader>,
    );

    const closeButton = container.querySelector("button");
    expect(closeButton).toBeInTheDocument();
  });

  it("should call onClose when close button is clicked", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    const { container } = render(
      <DrawerHeader onClose={handleClose}>
        <h2>Header</h2>
      </DrawerHeader>,
    );

    const closeButton = container.querySelector("button");
    if (closeButton) {
      await user.click(closeButton);
      expect(handleClose).toHaveBeenCalledTimes(1);
    }
  });

  it("should not render close button when showCloseButton is false", () => {
    const { container } = render(
      <DrawerHeader showCloseButton={false}>
        <h2>Header</h2>
      </DrawerHeader>,
    );

    const closeButton = container.querySelector("button");
    expect(closeButton).not.toBeInTheDocument();
  });
});

describe("DrawerContent", () => {
  it("should render content", () => {
    render(
      <DrawerContent>
        <p>Drawer content text</p>
      </DrawerContent>,
    );

    expect(screen.getByText("Drawer content text")).toBeInTheDocument();
  });

  it("should apply custom style", () => {
    const { container } = render(
      <DrawerContent style={{ padding: "2rem" }}>
        <p>Content</p>
      </DrawerContent>,
    );

    const content = container.firstChild as HTMLElement;
    expect(content).toHaveStyle({ padding: "2rem" });
  });
});

describe("DrawerFooter", () => {
  it("should render footer with children", () => {
    render(
      <DrawerFooter>
        <button>Action</button>
      </DrawerFooter>,
    );

    expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument();
  });

  it("should apply custom style", () => {
    const { container } = render(
      <DrawerFooter style={{ padding: "2rem" }}>
        <button>Action</button>
      </DrawerFooter>,
    );

    const footer = container.firstChild as HTMLElement;
    expect(footer).toHaveStyle({ padding: "2rem" });
  });
});
