import { useRef, useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Autocomplete } from "../Autocomplete";
import { Modal } from "../Modal";

function Form({ cancel = false, empty = false, stop = false }) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} onClick={() => setOpen(true)}>
        Open
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Assignment"
        triggerRef={trigger}
        initialFocusRef={input}
      >
        <Autocomplete
          inputRef={input}
          options={empty ? [] : [{ value: "docs", label: "Documentation" }]}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            if (cancel) event.preventDefault();
            if (stop) event.stopPropagation();
          }}
        />
        <button>Next field</button>
      </Modal>
    </>
  );
}

describe("Autocomplete dismissal ownership", () => {
  it("closes its open list before the Modal and leaves the next Escape to the parent", async () => {
    render(<Form />);
    const user = userEvent.setup();
    const opener = screen.getByRole("button", { name: "Open" });
    await user.click(opener);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it.each(["preventDefault", "stopPropagation"])(
    "honors caller %s before closing or blurring",
    async (mode) => {
      render(
        <Form
          cancel={mode === "preventDefault"}
          stop={mode === "stopPropagation"}
        />,
      );
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "Open" }));
      const input = screen.getByRole("combobox");
      await user.keyboard("{Escape}");
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.getByRole("listbox")).toBeInTheDocument();
      expect(input).toHaveFocus();
      expect(input).toHaveAttribute("aria-expanded", "true");
    },
  );

  it("dismisses an empty result list without closing its parent", async () => {
    render(<Form empty />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("listbox")).toHaveTextContent("결과가 없습니다");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
