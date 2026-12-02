import React, { createRef } from "react";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ConfirmModal } from "../ConfirmModal";
import { WebStylesProvider } from "../WebStylesProvider";

describe("ConfirmModal existing Modal boundary", () => {
  it("links visible title/message/warning and forwards the actual dialog ref", () => {
    const ref = createRef<HTMLDivElement>();
    const { rerender } = render(
      <ConfirmModal
        ref={ref}
        isOpen
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        title="Delete item"
        message="Only this item."
        warning="Cannot undo."
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "Delete item" });
    expect(dialog).toHaveAccessibleDescription("Only this item. Cannot undo.");
    expect(ref.current).toBe(dialog);
    rerender(
      <ConfirmModal
        ref={ref}
        isOpen
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        title="New selection"
        message="New item."
        loading
      />,
    );
    expect(screen.getByRole("dialog", { name: "New selection" })).toBe(dialog);
    expect(dialog).toHaveAccessibleDescription("New item.");
    expect(dialog.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(
      document.getElementById(dialog.getAttribute("aria-labelledby")!),
    ).toHaveTextContent("New selection");
  });
  it("resolves responsive caller Dot inline with the provider", () => {
    vi.stubGlobal("innerWidth", 390);
    try {
      render(
        <WebStylesProvider>
          <ConfirmModal
            isOpen
            onClose={vi.fn()}
            onConfirm={vi.fn()}
            title="Check record"
            message="Only this item."
            className="mt-6 p-2"
            dot="p-4 md:p-8"
            style={{ paddingLeft: 11 }}
          />
        </WebStylesProvider>,
      );

      const dialog = screen.getByRole("dialog", { name: "Check record" });
      const content = dialog.querySelector<HTMLElement>(".mt-6");
      expect(content).toBeInTheDocument();
      expect(dialog).not.toHaveClass("mt-6");
      expect(content).toHaveClass("p-2");
      expect(content).toHaveStyle({ paddingLeft: "11px", paddingRight: "16px" });

      vi.stubGlobal("innerWidth", 900);
      fireEvent(window, new Event("resize"));
      expect(content).toHaveStyle({ paddingLeft: "11px", paddingRight: "32px" });
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("keeps independent input IDs and labels with multiple instances", () => {
    render(
      <>
        <ConfirmModal
          isOpen
          onClose={vi.fn()}
          onConfirm={vi.fn()}
          title="First"
          message="First input."
          showInput
          inputLabel="First label"
        />
        <ConfirmModal
          isOpen
          onClose={vi.fn()}
          onConfirm={vi.fn()}
          title="Second"
          message="Second input."
          showInput
          inputLabel="Second label"
        />
      </>,
    );
    const fields = Array.from(
      document.querySelectorAll<HTMLInputElement>("input"),
    );
    expect(fields).toHaveLength(2);
    expect(new Set(fields.map((n) => n.id)).size).toBe(2);
    expect(
      fields.map((n) => Array.from(n.labels ?? []).map((l) => l.textContent)),
    ).toEqual([["First label"], ["Second label"]]);
  });
  it("provides defined fallback names without inventing title or confirmation state", () => {
    render(
      <ConfirmModal
        isOpen
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        title=""
        message="Check input."
        confirmText="Continue"
        showInput
      />,
    );
    expect(
      screen.getByRole("dialog", { name: "Continue" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "확인 입력" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
  });
});
