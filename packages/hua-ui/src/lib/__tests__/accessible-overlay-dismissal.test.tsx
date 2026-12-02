import React from "react";
import { flushSync } from "react-dom";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal } from "../../components/Modal";
import { Drawer } from "../../components/Drawer";
import { Popover } from "../../components/Popover";

for (const Parent of [Modal, Drawer]) {
  describe(`${Parent.displayName} child dismissal ownership`, () => {
    it("lets a child cancel Escape before shared dismissal", async () => {
      const close = vi.fn(),
        child = vi.fn(),
        caller = vi.fn();
      render(
        <Parent isOpen onClose={close} aria-label="Parent">
          <Popover trigger={<button>Open</button>} onOpenChange={child}>
            <input
              aria-label="Input"
              onKeyDown={(e) => {
                caller();
                e.preventDefault();
              }}
            />
          </Popover>
        </Parent>,
      );
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "Open" }));
      child.mockClear();
      await user.keyboard("{Escape}");
      expect(caller).toHaveBeenCalledOnce();
      expect(child).not.toHaveBeenCalled();
      expect(close).not.toHaveBeenCalled();
      expect(screen.getByRole("textbox")).toHaveFocus();
    });
    it("backdrop dismisses only the top popover", async () => {
      const close = vi.fn(),
        child = vi.fn();
      render(
        <Parent isOpen onClose={close} aria-label="Parent">
          <Popover trigger={<button>Open</button>} onOpenChange={child}>
            <input aria-label="Input" />
          </Popover>
        </Parent>,
      );
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "Open" }));
      child.mockClear();
      const panel = screen.getByRole("dialog", { name: "Parent" });
      const backdrop =
        Parent === Modal ? panel.parentElement! : panel.previousElementSibling!;
      await user.click(backdrop);
      expect(close).not.toHaveBeenCalled();
      expect(child).toHaveBeenCalledExactlyOnceWith(false);
    });
  });
}
it("does not retarget Escape after caller removes the top layer", async () => {
  const close = vi.fn(),
    child = vi.fn();
  function Fixture() {
    const [open, setOpen] = React.useState(false);
    return (
      <Modal isOpen onClose={close} aria-label="Parent">
        <Popover
          open={open}
          onOpenChange={(v) => {
            child(v);
            setOpen(v);
          }}
          trigger={<button>Open</button>}
        >
          <input
            aria-label="Input"
            onKeyDown={(e) => {
              if (e.key === "Escape") flushSync(() => setOpen(false));
            }}
          />
        </Popover>
      </Modal>
    );
  }
  render(<Fixture />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Open" }));
  child.mockClear();
  await user.keyboard("{Escape}");
  expect(close).not.toHaveBeenCalled();
  expect(child).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
});
it("honors outside click cancellation without closing the non-modal child", async () => {
  render(
    <Popover trigger={<button>Open</button>}>
      <input aria-label="Input" />
    </Popover>,
  );
  const button = document.createElement("button");
  button.textContent = "Outside";
  button.addEventListener("click", (e) => e.preventDefault());
  document.body.append(button);
  try {
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(button);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(button).toHaveFocus();
  } finally {
    button.remove();
  }
});
