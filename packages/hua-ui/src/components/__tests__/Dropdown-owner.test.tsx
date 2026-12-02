import React, { createRef } from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { it, expect, vi } from "vitest";
import { Dropdown, DropdownItem } from "../Dropdown";
import { Popover } from "../Popover";

for (const cancelAt of ["item", "caller", "none"] as const) {
  it(`admits nested Escape after ${cancelAt} cancellation and returns focus once`, async () => {
    const user = userEvent.setup(),
      caller = vi.fn(),
      childChange = vi.fn(),
      parentChange = vi.fn();
    render(
      <Popover
        trigger={<button>Outer</button>}
        onOpenChange={parentChange}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          caller();
          if (cancelAt === "caller") event.preventDefault();
        }}
      >
        <Dropdown trigger={<button>Menu</button>} onOpenChange={childChange}>
          <DropdownItem
            onKeyDown={(event) => {
              if (event.key === "Escape" && cancelAt === "item")
                event.preventDefault();
            }}
          >
            Action
          </DropdownItem>
        </Dropdown>
      </Popover>,
    );
    await user.click(screen.getByRole("button", { name: "Outer" }));
    await user.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(screen.getByRole("menuitem", { name: "Action" })).toHaveFocus(),
    );
    childChange.mockClear();
    parentChange.mockClear();
    await user.keyboard("{Escape}");
    expect(caller).toHaveBeenCalledOnce();
    expect(parentChange).not.toHaveBeenCalled();
    if (cancelAt === "none") {
      expect(childChange).toHaveBeenCalledExactlyOnceWith(false);
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Menu" })).toHaveFocus(),
      );
      await user.keyboard("{Escape}");
      expect(parentChange).toHaveBeenCalledExactlyOnceWith(false);
      expect(screen.getByRole("button", { name: "Outer" })).toHaveFocus();
    } else {
      expect(childChange).not.toHaveBeenCalled();
      expect(screen.getByRole("menuitem", { name: "Action" })).toHaveFocus();
    }
  });
}

it("carries scoped menu tokens across the portal without restyling its trigger", async () => {
  const user = userEvent.setup();
  render(
    <Dropdown
      trigger={<button>Scoped menu</button>}
      style={{ "--color-popover": "pink" } as React.CSSProperties}
      portalStyle={
        {
          "--color-popover": "navy",
          "--color-foreground": "white",
        } as React.CSSProperties
      }
    >
      <DropdownItem>Open</DropdownItem>
    </Dropdown>,
  );
  const trigger = screen.getByRole("button", { name: "Scoped menu" });
  await user.click(trigger);
  const menu = screen.getByRole("menu");
  expect(menu.style.getPropertyValue("--color-popover")).toBe("navy");
  expect(menu.style.getPropertyValue("--color-foreground")).toBe("white");
  expect(trigger.parentElement!.style.getPropertyValue("--color-popover")).toBe(
    "pink",
  );
  await user.keyboard("{Escape}");
  await waitFor(() => expect(trigger).toHaveFocus());
});

it("binds native trigger ref/ARIA and menu keyboard to enabled items", async () => {
  const user = userEvent.setup(),
    ref = createRef<HTMLButtonElement>();
  render(
    <Dropdown trigger={<button ref={ref}>Actions</button>}>
      <DropdownItem>Alpha</DropdownItem>
      <DropdownItem disabled>Beta</DropdownItem>
      <DropdownItem>Gamma</DropdownItem>
    </Dropdown>,
  );
  const trigger = screen.getByRole("button", { name: "Actions" });
  expect(ref.current).toBe(trigger);
  expect(trigger).toHaveAttribute("aria-haspopup", "menu");
  trigger.focus();
  await user.keyboard("{ArrowDown}");
  await waitFor(() =>
    expect(screen.getByRole("menuitem", { name: "Alpha" })).toHaveFocus(),
  );
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("menuitem", { name: "Gamma" })).toHaveFocus();
  await user.keyboard("{Home}");
  expect(screen.getByRole("menuitem", { name: "Alpha" })).toHaveFocus();
  await user.keyboard("{End}");
  expect(screen.getByRole("menuitem", { name: "Gamma" })).toHaveFocus();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

it("preserves cancelled trigger intent and controlled refusal", async () => {
  const user = userEvent.setup(),
    click = vi.fn((e: React.MouseEvent) => e.preventDefault()),
    change = vi.fn();
  const view = render(
    <Dropdown
      onOpenChange={change}
      trigger={<button onClick={click}>Cancel</button>}
    >
      <DropdownItem>Alpha</DropdownItem>
    </Dropdown>,
  );
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(click).toHaveBeenCalledTimes(1);
  expect(change).not.toHaveBeenCalled();
  view.rerender(
    <Dropdown
      open={false}
      onOpenChange={change}
      trigger={<button>Reject</button>}
    >
      <DropdownItem>Alpha</DropdownItem>
    </Dropdown>,
  );
  await user.click(screen.getByRole("button", { name: "Reject" }));
  expect(change).toHaveBeenCalledWith(true);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

it("composes standalone item callbacks and keeps button type/overrides", () => {
  const focus = vi.fn(),
    blur = vi.fn(),
    enter = vi.fn(),
    leave = vi.fn();
  const view = render(
    <DropdownItem
      onFocus={focus}
      onBlur={blur}
      onMouseEnter={enter}
      onMouseLeave={leave}
    >
      Action
    </DropdownItem>,
  );
  const item = screen.getByRole("button");
  expect(item).toHaveAttribute("type", "button");
  fireEvent.focus(item);
  expect(focus).toHaveBeenCalledTimes(1);
  expect(item.style.backgroundColor).toBe("var(--color-muted)");
  fireEvent.blur(item);
  fireEvent.mouseEnter(item);
  fireEvent.mouseLeave(item);
  expect(blur).toHaveBeenCalledTimes(1);
  expect(enter).toHaveBeenCalledTimes(1);
  expect(leave).toHaveBeenCalledTimes(1);
  view.rerender(
    <DropdownItem type="submit" style={{ backgroundColor: "red" }}>
      Action
    </DropdownItem>,
  );
  fireEvent.focus(item);
  expect(item.style.backgroundColor).toBe("red");
  expect(item).toHaveAttribute("type", "submit");
});

it("keeps controlled content open after item action and skips variant-disabled", async () => {
  const user = userEvent.setup(),
    action = vi.fn();
  render(
    <Dropdown trigger={<button>Menu</button>}>
      <DropdownItem variant="disabled">Blocked</DropdownItem>
      <DropdownItem onClick={action}>Accepted</DropdownItem>
    </Dropdown>,
  );
  screen.getByRole("button", { name: "Menu" }).focus();
  await user.keyboard("{ArrowDown}");
  await waitFor(() =>
    expect(screen.getByRole("menuitem", { name: "Accepted" })).toHaveFocus(),
  );
  await user.keyboard("{Enter}");
  expect(action).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("menu")).toBeInTheDocument();
});
