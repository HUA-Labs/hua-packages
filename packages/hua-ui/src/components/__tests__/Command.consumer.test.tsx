import React, { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Command,
  CommandInput,
  CommandList,
  CommandGroup,
  CommandItem,
} from "../Command";

describe("Command public composition owner", () => {
  it.each([false, true])(
    "preserves stable cleanup-returning input refs (context=%s)",
    (contextual) => {
      const cleanup = vi.fn();
      const ref = vi.fn((node: HTMLInputElement | null) => {
        if (node) return cleanup;
      });
      const body = (search: string) =>
        contextual ? (
          <Command open searchValue={search}>
            <CommandInput ref={ref} aria-label="Search cleanup" />
            <CommandItem>Action</CommandItem>
          </Command>
        ) : (
          <CommandInput
            ref={ref}
            aria-label="Search cleanup"
            value={search}
            readOnly
          />
        );
      const { rerender, unmount } = render(body(""));
      const input = screen.getByRole(contextual ? "combobox" : "textbox");
      expect(ref).toHaveBeenCalledExactlyOnceWith(input);
      rerender(body("updated"));
      expect(ref).toHaveBeenCalledOnce();
      expect(cleanup).not.toHaveBeenCalled();
      expect(input).toHaveValue("updated");
      if (contextual) expect(input).toHaveFocus();
      unmount();
      expect(cleanup).toHaveBeenCalledOnce();
      expect(ref).toHaveBeenCalledOnce();
    },
  );
  it("gives an unlabeled declared input the palette placeholder fallback", () => {
    render(
      <Command open placeholder="Find command">
        <CommandInput />
        <CommandItem>A</CommandItem>
      </Command>,
    );
    expect(
      screen.getByRole("combobox", { name: "Find command" }),
    ).toHaveAttribute("placeholder", "Find command");
  });
  it("preserves standalone input semantics and final styling overrides", () => {
    render(
      <CommandInput
        aria-label="Standalone"
        aria-activedescendant="external-item"
        aria-controls="external-list"
        dot="text-red-500"
        style={{ color: "rgb(1, 2, 3)" }}
      />,
    );
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("aria-activedescendant", "external-item");
    expect(input).toHaveAttribute("aria-controls", "external-list");
    expect(input.style.color).toBe("rgb(1, 2, 3)");
  });
  it("controls open independently from uncontrolled search", async () => {
    const change = vi.fn();
    render(
      <Command open onSearchChange={change}>
        <CommandItem>A</CommandItem>
      </Command>,
    );
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "hello");
    expect(input).toHaveValue("hello");
    expect(change.mock.calls.map(([v]) => v)).toEqual([
      "h",
      "he",
      "hel",
      "hell",
      "hello",
    ]);
  });
  it("preserves a refused controlled search request", async () => {
    const change = vi.fn();
    render(
      <Command open searchValue="fixed" onSearchChange={change}>
        <CommandItem>A</CommandItem>
      </Command>,
    );
    await userEvent.type(screen.getByRole("combobox"), "x");
    expect(screen.getByRole("combobox")).toHaveValue("fixed");
    expect(change).toHaveBeenCalledOnce();
  });
  it("uses one declared fragment input and composes change/ref/focus once", async () => {
    const ref = React.createRef<HTMLInputElement>(),
      change = vi.fn(),
      focus = vi.fn();
    render(
      <Command open>
        <>
          <CommandInput
            ref={ref}
            aria-label="Search files"
            onChange={change}
            onFocus={focus}
          />
        </>
        <CommandList>
          <CommandItem>A</CommandItem>
        </CommandList>
      </Command>,
    );
    const input = screen.getByRole("combobox", { name: "Search files" });
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
    expect(ref.current).toBe(input);
    expect(input).toHaveFocus();
    expect(focus).toHaveBeenCalledOnce();
    await userEvent.type(input, "x");
    expect(change).toHaveBeenCalledOnce();
    expect(input).toHaveValue("x");
  });
  it("connects nested items, skips disabled/hidden and reconciles removal", async () => {
    const close = vi.fn(),
      select = vi.fn();
    const body = (second: boolean) => (
      <Command open onOpenChange={close}>
        <CommandList>
          <CommandGroup heading="Actions">
            <CommandItem id="a">A</CommandItem>
            <CommandItem id="disabled" disabled>
              Disabled
            </CommandItem>
            <CommandItem hidden id="hidden">
              Hidden
            </CommandItem>
            {second && (
              <CommandItem id="b" onSelect={select}>
                B
              </CommandItem>
            )}
          </CommandGroup>
        </CommandList>
      </Command>
    );
    const { rerender } = render(body(true));
    const input = screen.getByRole("combobox");
    expect(input).toHaveAttribute("aria-activedescendant", "a");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", "b");
    expect(screen.getByRole("option", { name: "B" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    fireEvent.keyDown(input, { key: "Enter" });
    expect(select).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledExactlyOnceWith(false);
    rerender(body(false));
    await waitFor(() =>
      expect(input).toHaveAttribute("aria-activedescendant", "a"),
    );
  });
  it("does not select when empty, repeat Enter or composing", () => {
    const select = vi.fn();
    const { rerender } = render(
      <Command open>
        <CommandList />
      </Command>,
    );
    const input = screen.getByRole("combobox");
    for (const key of ["ArrowDown", "ArrowUp", "Home", "End", "Enter"])
      fireEvent.keyDown(input, { key });
    expect(input).not.toHaveAttribute("aria-activedescendant");
    rerender(
      <Command open>
        <CommandItem onSelect={select}>Action</CommandItem>
      </Command>,
    );
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.keyDown(input, { key: "Enter", repeat: true });
    expect(select).not.toHaveBeenCalled();
  });
  it("composes item click once; cancellation blocks select and close", async () => {
    const click = vi.fn((event: React.MouseEvent) => event.preventDefault()),
      select = vi.fn(),
      close = vi.fn();
    render(
      <Command open onOpenChange={close}>
        <CommandList>
          <CommandItem onClick={click} onSelect={select}>
            Action
          </CommandItem>
        </CommandList>
      </Command>,
    );
    await userEvent.click(screen.getByRole("option"));
    expect(click).toHaveBeenCalledOnce();
    expect(select).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });
  it("honors consumer input keyboard cancellation", () => {
    render(
      <Command open>
        <CommandInput onKeyDown={(e) => e.preventDefault()} />
        <CommandItem id="a">A</CommandItem>
        <CommandItem id="b">B</CommandItem>
      </Command>,
    );
    const input = screen.getByRole("combobox");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", "a");
  });
  it("defaults standalone actions to button while honoring explicit submit", async () => {
    const submit = vi.fn((e: React.FormEvent) => e.preventDefault()),
      click = vi.fn(),
      select = vi.fn();
    render(
      <form onSubmit={submit}>
        <CommandItem onClick={click} onSelect={select}>
          Action
        </CommandItem>
        <CommandItem type="submit">Submit</CommandItem>
      </form>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Action" }));
    expect(click).toHaveBeenCalledOnce();
    expect(select).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(submit).toHaveBeenCalledOnce();
  });
  it("keeps standalone input native uncontrolled value/ref/callback", async () => {
    const ref = React.createRef<HTMLInputElement>(),
      change = vi.fn();
    render(
      <CommandInput
        ref={ref}
        aria-label="Standalone"
        defaultValue="a"
        onChange={change}
      />,
    );
    await userEvent.type(screen.getByRole("textbox"), "b");
    expect(ref.current).toHaveValue("ab");
    expect(change).toHaveBeenCalledOnce();
  });
  it("names the dialog and restores focus, isolation and scroll on dismiss", async () => {
    function Example() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Open</button>
          <Command open={open} onOpenChange={setOpen} aria-label="Actions">
            <CommandItem>A</CommandItem>
          </Command>
        </>
      );
    }
    const { unmount } = render(<Example />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("dialog", { name: "Actions" })).toHaveAttribute(
      "aria-modal",
      "true",
    );
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
    expect(document.body.style.overflow).not.toBe("hidden");
    unmount();
  });
  it("keeps controlled-open refusal and requests only one escape close", () => {
    const close = vi.fn();
    render(
      <Command open onOpenChange={close}>
        <CommandItem>A</CommandItem>
      </Command>,
    );
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    expect(close).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
  it("disables controlled-open palette and shortcut effects", () => {
    const close = vi.fn();
    render(
      <Command open disabled onOpenChange={close}>
        <CommandItem>A</CommandItem>
      </Command>,
    );
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(close).not.toHaveBeenCalled();
  });
});
