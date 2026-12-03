import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal } from "../../components/Modal";
import { Drawer } from "../../components/Drawer";

describe.each([Modal, Drawer])(
  "shared overlay focus candidates: $displayName",
  (Overlay) => {
    it("skips hidden ancestors, negative tabindex and native disabled fields", async () => {
      render(
        <Overlay isOpen onClose={vi.fn()} closable={false} aria-label="Scope">
          <button hidden>Hidden</button>
          <div style={{ display: "none" }}>
            <button>Hidden parent</button>
          </div>
          <button style={{ visibility: "hidden" }}>Invisible</button>
          <fieldset disabled>
            <button>Disabled field</button>
          </fieldset>
          <details>
            <summary tabIndex={-1}>Summary</summary>
            <button>Closed content</button>
          </details>
          <button tabIndex={-2}>Programmatic</button>
          <button>First</button>
          <button>Last</button>
          <button hidden>Hidden last</button>
        </Overlay>,
      );
      const first = screen.getByRole("button", { name: "First" });
      const last = screen.getByRole("button", { name: "Last" });
      await waitFor(() => expect(first).toHaveFocus());
      const user = userEvent.setup();
      await user.tab({ shift: true });
      expect(last).toHaveFocus();
      await user.tab();
      expect(first).toHaveFocus();
    });

    it("uses positive tabindex order before ordinary controls", async () => {
      render(
        <Overlay isOpen onClose={vi.fn()} closable={false} aria-label="Scope">
          <button>Zero</button>
          <button tabIndex={2}>Second</button>
          <button tabIndex={1}>First</button>
        </Overlay>,
      );
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "First" })).toHaveFocus(),
      );
      const user = userEvent.setup();
      await user.tab({ shift: true });
      expect(screen.getByRole("button", { name: "Zero" })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    });

    it("falls back to its panel when there are no sequential candidates", async () => {
      render(
        <Overlay isOpen onClose={vi.fn()} closable={false} aria-label="Scope">
          <button hidden>Hidden</button>
          <button tabIndex={-1}>Programmatic</button>
        </Overlay>,
      );
      const panel = screen.getByRole("dialog", { name: "Scope" });
      await waitFor(() => expect(panel).toHaveFocus());
      await userEvent.setup().tab();
      expect(panel).toHaveFocus();
    });

    it("keeps a visible explicit negative-tabindex initial target", async () => {
      const target = createRef<HTMLButtonElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={target}
          aria-label="Scope"
        >
          <button ref={target} tabIndex={-1}>
            Programmatic
          </button>
          <button>First</button>
        </Overlay>,
      );
      await waitFor(() => expect(target.current).toHaveFocus());
    });

    it("uses the first available candidate when an explicit target is hidden", async () => {
      const target = createRef<HTMLButtonElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={target}
          aria-label="Scope"
        >
          <button ref={target} hidden>
            Hidden
          </button>
          <button>First</button>
        </Overlay>,
      );
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "First" })).toHaveFocus(),
      );
    });

    it("falls back when a visible requested target cannot receive focus", async () => {
      const target = createRef<HTMLHeadingElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={target}
          aria-label="Scope"
        >
          <h2 ref={target}>Heading</h2>
          <button>First</button>
        </Overlay>,
      );
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "First" })).toHaveFocus(),
      );
    });

    it("preserves focus forwarded by the requested target", async () => {
      const heading = createRef<HTMLHeadingElement>();
      const email = createRef<HTMLInputElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={heading}
          aria-label="Scope"
        >
          <button>Back</button>
          <h2
            ref={heading}
            tabIndex={-1}
            onFocus={() => email.current?.focus()}
          >
            Heading
          </h2>
          <input ref={email} aria-label="Email" />
        </Overlay>,
      );
      await waitFor(() => expect(email.current).toHaveFocus());
    });

    it("tries the next control when the first eligible candidate cannot take focus", async () => {
      render(
        <Overlay isOpen onClose={vi.fn()} closable={false} aria-label="Scope">
          <button
            ref={(element) => {
              if (element)
                vi.spyOn(element, "focus").mockImplementation(() => {});
            }}
          >
            Unavailable
          </button>
          <button>Available</button>
        </Overlay>,
      );
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Available" })).toHaveFocus(),
      );
    });

    it("wraps reverse Tab from an explicit negative initial target", async () => {
      const target = createRef<HTMLButtonElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={target}
          aria-label="Scope"
        >
          <button ref={target} tabIndex={-1}>
            Programmatic
          </button>
          <button>First</button>
          <button>Last</button>
        </Overlay>,
      );
      await waitFor(() => expect(target.current).toHaveFocus());
      const user = userEvent.setup();
      await user.tab({ shift: true });
      expect(screen.getByRole("button", { name: "Last" })).toHaveFocus();
      target.current!.focus();
      await user.tab();
      expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    });

    it("retains adjacent controls around an interior programmatic target", async () => {
      const target = createRef<HTMLButtonElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={target}
          aria-label="Scope"
        >
          <button>Before</button>
          <button ref={target} tabIndex={-1}>
            Programmatic
          </button>
          <button>After</button>
        </Overlay>,
      );
      await waitFor(() => expect(target.current).toHaveFocus());
      const user = userEvent.setup();
      await user.tab({ shift: true });
      expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();
      target.current!.focus();
      await user.tab();
      expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
      await user.tab({ shift: true });
      expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();
    });

    it("enters positive-tabindex order from a programmatic container", async () => {
      const target = createRef<HTMLDivElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={target}
          aria-label="Scope"
        >
          <div ref={target} tabIndex={-1}>
            <button>Zero</button>
            <button tabIndex={2}>Second</button>
            <button tabIndex={1}>First</button>
          </div>
        </Overlay>,
      );
      await waitFor(() => expect(target.current).toHaveFocus());
      const user = userEvent.setup();
      await user.tab({ shift: true });
      expect(screen.getByRole("button", { name: "Zero" })).toHaveFocus();
      target.current!.focus();
      await user.tab();
      expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    });

    it("preserves the visible closed details body as an explicit target", async () => {
      const target = createRef<HTMLDetailsElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={target}
          aria-label="Scope"
        >
          <details ref={target} tabIndex={0}>
            <summary tabIndex={0}>Summary</summary>
            <button>Closed child</button>
          </details>
          <button>First</button>
          <button>Last</button>
        </Overlay>,
      );
      await waitFor(() => expect(target.current).toHaveFocus());
      const user = userEvent.setup();
      await user.tab({ shift: true });
      expect(screen.getByRole("button", { name: "Last" })).toHaveFocus();
    });

    it("keeps an explicit first summary available inside closed details", async () => {
      const target = createRef<HTMLElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={target}
          aria-label="Scope"
        >
          <details>
            <summary ref={target} tabIndex={0}>
              Summary
            </summary>
            <button>Closed child</button>
          </details>
          <button>First</button>
        </Overlay>,
      );
      await waitFor(() => expect(target.current).toHaveFocus());
      await userEvent.setup().tab({ shift: true });
      expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    });

    it("still excludes an explicit target in the hidden closed-details body", async () => {
      const target = createRef<HTMLButtonElement>();
      render(
        <Overlay
          isOpen
          onClose={vi.fn()}
          closable={false}
          initialFocusRef={target}
          aria-label="Scope"
        >
          <details>
            <summary tabIndex={-1}>Summary</summary>
            <button ref={target}>Closed child</button>
          </details>
          <button>First</button>
        </Overlay>,
      );
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "First" })).toHaveFocus(),
      );
    });
  },
);
