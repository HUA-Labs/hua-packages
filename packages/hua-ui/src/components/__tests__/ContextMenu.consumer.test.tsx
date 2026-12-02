import React, { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ContextMenu, ContextMenuItem, ContextMenuGroup } from "../ContextMenu";
import { Menu, MenuItem } from "../Menu";

describe("Context menu public consumer", () => {
  it("composes a single native trigger ref/handler and opens by Shift+F10", async () => {
    const ref = React.createRef<HTMLButtonElement>(),
      key = vi.fn();
    render(
      <ContextMenu
        aria-label="File actions"
        trigger={
          <button ref={ref} onKeyDown={key}>
            Target
          </button>
        }
      >
        <ContextMenuItem>Action</ContextMenuItem>
      </ContextMenu>,
    );
    const trigger = screen.getByRole("button", { name: "Target" });
    expect(ref.current).toBe(trigger);
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    fireEvent.keyDown(trigger, { key: "F10", shiftKey: true });
    expect(key).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.getByRole("menuitem")).toHaveFocus());
    expect(
      screen.getByRole("menu", { name: "File actions" }),
    ).toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });
  it("supports the context-menu key on a focusable non-button target", async () => {
    render(
      <ContextMenu trigger={<div>Target</div>}>
        <ContextMenuItem>Action</ContextMenuItem>
      </ContextMenu>,
    );
    const trigger = screen.getByRole("button", { name: "Target" });
    expect(trigger).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(trigger, { key: "ContextMenu" });
    await waitFor(() => expect(screen.getByRole("menuitem")).toHaveFocus());
  });
  it("cancels trigger context/key open before internal effects", () => {
    const open = vi.fn();
    render(
      <ContextMenu
        onOpenChange={open}
        trigger={
          <button
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => e.preventDefault()}
          >
            Target
          </button>
        }
      >
        <ContextMenuItem>A</ContextMenuItem>
      </ContextMenu>,
    );
    const trigger = screen.getByRole("button");
    fireEvent.contextMenu(trigger);
    fireEvent.keyDown(trigger, { key: "F10", shiftKey: true });
    expect(open).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
  });
  it("does not suppress native context menu when disabled", () => {
    const open = vi.fn();
    render(
      <ContextMenu
        disabled
        open
        onOpenChange={open}
        trigger={<div>Target</div>}
      >
        <ContextMenuItem>A</ContextMenuItem>
      </ContextMenu>,
    );
    const event = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
    });
    fireEvent(screen.getByRole("button"), event);
    expect(event.defaultPrevented).toBe(false);
    expect(open).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
  });
  it("uses nested DOM order and skips disabled/hidden actions", async () => {
    render(
      <ContextMenu trigger={<button>Target</button>}>
        <ContextMenuGroup>
          <ContextMenuItem>A</ContextMenuItem>
          <ContextMenuItem disabled>B</ContextMenuItem>
          <ContextMenuItem hidden>C</ContextMenuItem>
          <ContextMenuItem>D</ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenu>,
    );
    fireEvent.keyDown(screen.getByRole("button"), { key: "ContextMenu" });
    const a = screen.getByRole("menuitem", { name: "A" }),
      d = screen.getByRole("menuitem", { name: "D" });
    await waitFor(() => expect(a).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    expect(d).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(a).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(d).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(a).toHaveFocus();
  });
  it("runs action once and requests close once without submitting its form", async () => {
    const submit = vi.fn((e: React.FormEvent) => e.preventDefault()),
      click = vi.fn(),
      close = vi.fn();
    render(
      <form onSubmit={submit}>
        <ContextMenu
          open
          onOpenChange={close}
          trigger={<button>Target</button>}
        >
          <ContextMenuItem onClick={click}>Action</ContextMenuItem>
        </ContextMenu>
      </form>,
    );
    await userEvent.click(screen.getByRole("menuitem"));
    expect(click).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledExactlyOnceWith(false);
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });
  it("lets an action cancel selection closure", async () => {
    const close = vi.fn();
    render(
      <ContextMenu open onOpenChange={close}>
        <ContextMenuItem onClick={(e) => e.preventDefault()}>
          Action
        </ContextMenuItem>
      </ContextMenu>,
    );
    await userEvent.click(screen.getByRole("menuitem"));
    expect(close).not.toHaveBeenCalled();
  });
  it("restores trigger focus after Escape and does not lock background scrolling", async () => {
    render(
      <ContextMenu trigger={<button>Target</button>}>
        <ContextMenuItem>Action</ContextMenuItem>
      </ContextMenu>,
    );
    const trigger = screen.getByRole("button");
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "F10", shiftKey: true });
    await waitFor(() => expect(screen.getByRole("menuitem")).toHaveFocus());
    expect(document.body.style.overflow).not.toBe("hidden");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });
  it("preserves standalone native props/ref/explicit submit and final style", async () => {
    const ref = React.createRef<HTMLButtonElement>(),
      submit = vi.fn((e: React.FormEvent) => e.preventDefault()),
      click = vi.fn();
    render(
      <form onSubmit={submit}>
        <ContextMenuItem
          ref={ref}
          onClick={click}
          dot="text-red-500"
          style={{ color: "rgb(1, 2, 3)" }}
        >
          Action
        </ContextMenuItem>
        <ContextMenuItem type="submit">Submit</ContextMenuItem>
      </form>,
    );
    expect(ref.current).toBe(screen.getByRole("button", { name: "Action" }));
    expect(ref.current?.style.color).toBe("rgb(1, 2, 3)");
    await userEvent.click(ref.current!);
    expect(click).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(submit).toHaveBeenCalledOnce();
  });
  it("disables the variant action and keeps hidden visually hidden", () => {
    render(
      <>
        <ContextMenuItem variant="disabled">Disabled</ContextMenuItem>
        <ContextMenuItem hidden style={{ display: "flex" }}>
          Hidden
        </ContextMenuItem>
      </>,
    );
    expect(screen.getByRole("button", { name: "Disabled" })).toBeDisabled();
    expect(screen.getByText("Hidden").closest("button")).toHaveStyle({
      display: "none",
    });
  });
  it("keeps controlled open request/refusal separate", async () => {
    function Example() {
      const [open, setOpen] = useState(false);
      return (
        <ContextMenu
          open={open}
          onOpenChange={(v) => {
            if (v) setOpen(true);
          }}
          trigger={<button>Target</button>}
        >
          <ContextMenuItem>A</ContextMenuItem>
        </ContextMenu>
      );
    }
    render(<Example />);
    fireEvent.keyDown(screen.getByRole("button"), { key: "ContextMenu" });
    await waitFor(() => expect(screen.getByRole("menuitem")).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });
});

describe("Menu is a native action group, not an implicit form submit", () => {
  it("keeps native Enter/focus callbacks once and explicit submit opt-in", async () => {
    const click = vi.fn(),
      focus = vi.fn(),
      blur = vi.fn(),
      submit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={submit}>
        <Menu>
          <MenuItem onClick={click} onFocus={focus} onBlur={blur}>
            Action
          </MenuItem>
          <MenuItem type="submit">Submit</MenuItem>
        </Menu>
      </form>,
    );
    const action = screen.getByRole("button", { name: "Action" });
    await userEvent.tab();
    expect(action).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(click).toHaveBeenCalledOnce();
    expect(focus).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(blur).toHaveBeenCalledOnce();
    await userEvent.keyboard("{Enter}");
    expect(submit).toHaveBeenCalledOnce();
  });
});
