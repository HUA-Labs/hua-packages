import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Modal } from "../../components/Modal";
import { Drawer } from "../../components/Drawer";

describe.each([Modal, Drawer])(
  "native sequential stops: $displayName",
  (Overlay) => {
    it.each(["terminal", "interior", "contiguous"])(
      "keeps the actual radio position for %s programmatic focus",
      async (layout) => {
        const requested = createRef<HTMLInputElement>();
        render(
          <Overlay
            isOpen
            onClose={vi.fn()}
            closable={false}
            initialFocusRef={requested}
            aria-label="Scope"
          >
            {layout !== "terminal" && <button>First</button>}
            <input type="radio" name="group" aria-label="One" />
            {layout !== "contiguous" && <button>Middle</button>}
            <input ref={requested} type="radio" name="group" aria-label="Two" />
            {layout !== "terminal" && <button>Last</button>}
          </Overlay>,
        );
        await waitFor(() => expect(requested.current).toHaveFocus());
        fireEvent.keyDown(requested.current!, { key: "Tab" });
        expect(
          layout === "terminal"
            ? screen.getByRole("radio", { name: "One" })
            : screen.getByRole("button", { name: "Last" }),
        ).toHaveFocus();
        requested.current!.focus();
        fireEvent.keyDown(requested.current!, { key: "Tab", shiftKey: true });
        expect(
          screen.getByRole("button", {
            name: layout === "contiguous" ? "First" : "Middle",
          }),
        ).toHaveFocus();
        expect(screen.getByRole("radio", { name: "One" })).not.toBeChecked();
        expect(screen.getByRole("radio", { name: "Two" })).not.toBeChecked();
      },
    );
    it("uses the checked member for initial focus and both group boundaries", async () => {
      render(
        <Overlay isOpen onClose={vi.fn()} closable={false} aria-label="Scope">
          <input type="radio" name="group" aria-label="Unchecked" />
          <input
            type="radio"
            name="group"
            aria-label="Checked"
            defaultChecked
          />
          <button>Last</button>
        </Overlay>,
      );
      const checked = screen.getByRole("radio", { name: "Checked" });
      const last = screen.getByRole("button", { name: "Last" });
      await waitFor(() => expect(checked).toHaveFocus());
      fireEvent.keyDown(checked, { key: "Tab", shiftKey: true });
      expect(last).toHaveFocus();
      fireEvent.keyDown(last, { key: "Tab" });
      expect(checked).toHaveFocus();
    });
    it("recomputes the checked member after native selection changes", async () => {
      render(
        <Overlay isOpen onClose={vi.fn()} closable={false} aria-label="Scope">
          <button>First</button>
          <input type="radio" name="group" aria-label="One" defaultChecked />
          <input type="radio" name="group" aria-label="Two" />
        </Overlay>,
      );
      const first = screen.getByRole("button", { name: "First" });
      const one = screen.getByRole("radio", {
        name: "One",
      }) as HTMLInputElement;
      const two = screen.getByRole("radio", {
        name: "Two",
      }) as HTMLInputElement;
      await waitFor(() => expect(first).toHaveFocus());
      one.focus();
      fireEvent.keyDown(one, { key: "Tab" });
      expect(first).toHaveFocus();
      two.checked = true;
      two.focus();
      fireEvent.keyDown(two, { key: "Tab" });
      expect(first).toHaveFocus();
      fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
      expect(two).toHaveFocus();
    });
    it("keeps an unselected group as one boundary without changing checked state", async () => {
      render(
        <Overlay isOpen onClose={vi.fn()} closable={false} aria-label="Scope">
          <button>First</button>
          <input type="radio" name="group" aria-label="One" />
          <input type="radio" name="group" aria-label="Two" />
        </Overlay>,
      );
      const first = screen.getByRole("button", { name: "First" });
      const one = screen.getByRole("radio", { name: "One" });
      const two = screen.getByRole("radio", { name: "Two" });
      await waitFor(() => expect(first).toHaveFocus());
      two.focus();
      fireEvent.keyDown(two, { key: "Tab" });
      expect(first).toHaveFocus();
      fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
      expect(one).toHaveFocus();
      expect(one).not.toBeChecked();
      expect(two).not.toBeChecked();
    });
    it.each(["disabled", "hidden", "negative"])(
      "does not let an unavailable %s checked radio remove the enabled stop",
      async (mode) => {
        render(
          <Overlay isOpen onClose={vi.fn()} closable={false} aria-label="Scope">
            <input
              type="radio"
              name="group"
              aria-label="Unavailable"
              defaultChecked
              disabled={mode === "disabled"}
              hidden={mode === "hidden"}
              tabIndex={mode === "negative" ? -1 : undefined}
            />
            <input type="radio" name="group" aria-label="Available" />
            <button>Last</button>
          </Overlay>,
        );
        await waitFor(() =>
          expect(
            screen.getByRole("radio", { name: "Available" }),
          ).toHaveFocus(),
        );
      },
    );
    it("keeps separate form owners and unnamed radios as separate stops", async () => {
      render(
        <Overlay isOpen onClose={vi.fn()} closable={false} aria-label="Scope">
          <form>
            <input
              type="radio"
              name="same"
              aria-label="Form one"
              defaultChecked
            />
          </form>
          <form>
            <input
              type="radio"
              name="same"
              aria-label="Form two"
              defaultChecked
            />
          </form>
          <input type="radio" aria-label="Unnamed one" />
          <input type="radio" aria-label="Unnamed two" />
        </Overlay>,
      );
      const first = screen.getByRole("radio", { name: "Form one" });
      const last = screen.getByRole("radio", { name: "Unnamed two" });
      await waitFor(() => expect(first).toHaveFocus());
      fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
      expect(last).toHaveFocus();
      fireEvent.keyDown(last, { key: "Tab" });
      expect(first).toHaveFocus();
    });
    it("retains an explicit unchecked target and its adjacent checked stop", async () => {
      const target = createRef<HTMLInputElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={target}
          aria-label="Scope"
        >
          <button>First</button>
          <input ref={target} type="radio" name="group" aria-label="Explicit" />
          <input
            type="radio"
            name="group"
            aria-label="Checked"
            defaultChecked
          />
          <button>Last</button>
        </Overlay>,
      );
      await waitFor(() => expect(target.current).toHaveFocus());
      fireEvent.keyDown(target.current!, { key: "Tab" });
      expect(screen.getByRole("radio", { name: "Checked" })).toHaveFocus();
      target.current!.focus();
      fireEvent.keyDown(target.current!, { key: "Tab", shiftKey: true });
      expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    });
    it("uses the first implicit summary while excluding a second summary and closed body", async () => {
      render(
        <Overlay isOpen onClose={vi.fn()} closable={false} aria-label="Scope">
          <details>
            <summary>Native summary</summary>
            <summary>Second summary</summary>
            <button>Hidden body</button>
          </details>
          <button>Last</button>
        </Overlay>,
      );
      const summary = screen.getByText("Native summary");
      const last = screen.getByRole("button", { name: "Last" });
      await waitFor(() => expect(summary).toHaveFocus());
      fireEvent.keyDown(summary, { key: "Tab", shiftKey: true });
      expect(last).toHaveFocus();
      fireEvent.keyDown(last, { key: "Tab" });
      expect(summary).toHaveFocus();
    });
  },
);
