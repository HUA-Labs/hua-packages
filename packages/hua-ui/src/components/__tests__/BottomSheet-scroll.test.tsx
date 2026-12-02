import { StrictMode } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BottomSheet } from "../BottomSheet";
import { Modal } from "../Modal";

afterEach(() => {
  cleanup();
  document.body.style.overflow = "";
  document.body.style.paddingRight = "";
});

describe("BottomSheet scroll ownership", () => {
  it("closed mounts do not overwrite the host preimage", () => {
    document.body.style.overflow = "scroll";
    const view = render(<BottomSheet isOpen={false}>Closed</BottomSheet>);
    view.unmount();
    expect(document.body.style.overflow).toBe("scroll");
  });

  it("locks independently of Escape and restores on unmount in StrictMode", () => {
    document.body.style.overflow = "scroll";
    document.body.style.paddingRight = "7px";
    const close = vi.fn();
    const view = render(
      <StrictMode>
        <BottomSheet isOpen closeOnEscape={false} onClose={close}>
          Open
        </BottomSheet>
      </StrictMode>,
    );
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(close).not.toHaveBeenCalled();
    view.unmount();
    expect(document.body.style.overflow).toBe("scroll");
    expect(document.body.style.paddingRight).toBe("7px");
  });

  it("callback replacement and Escape policy changes do not release the lock", () => {
    document.body.style.overflow = "scroll";
    const first = vi.fn(),
      second = vi.fn();
    const view = render(
      <BottomSheet isOpen onClose={first}>
        Open
      </BottomSheet>,
    );
    view.rerender(
      <BottomSheet isOpen closeOnEscape={false} onClose={second}>
        Open
      </BottomSheet>,
    );
    expect(document.body.style.overflow).toBe("hidden");
    view.rerender(
      <BottomSheet isOpen onClose={second}>
        Open
      </BottomSheet>,
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(document.body.style.overflow).toBe("hidden");
    view.rerender(<BottomSheet isOpen={false}>Closed</BottomSheet>);
    expect(document.body.style.overflow).toBe("scroll");
  });

  it.each([true, false])(
    "shares the lock with Modal, sheet closes first=%s",
    (sheetFirst) => {
      document.body.style.overflow = "scroll";
      document.body.style.paddingRight = "7px";
      const tree = (sheet: boolean, modal: boolean) => (
        <>
          <BottomSheet isOpen={sheet}>Sheet</BottomSheet>
          <Modal isOpen={modal} onClose={() => {}}>
            Modal
          </Modal>
        </>
      );
      const view = render(tree(true, true));
      expect(document.body.style.overflow).toBe("hidden");
      view.rerender(tree(!sheetFirst, sheetFirst));
      expect(document.body.style.overflow).toBe("hidden");
      view.rerender(tree(false, false));
      expect(document.body.style.overflow).toBe("scroll");
      expect(document.body.style.paddingRight).toBe("7px");
    },
  );

  it("keeps a second independent sheet locked when the first closes", () => {
    document.body.style.overflow = "scroll";
    const tree = (first: boolean, second: boolean) => (
      <>
        <BottomSheet isOpen={first}>One</BottomSheet>
        <BottomSheet isOpen={second}>Two</BottomSheet>
      </>
    );
    const view = render(tree(true, true));
    view.rerender(tree(false, true));
    expect(document.body.style.overflow).toBe("hidden");
    view.unmount();
    expect(document.body.style.overflow).toBe("scroll");
  });
});
