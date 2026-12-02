import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { Select } from "../Select";
import { Modal } from "../Modal";
import { Drawer } from "../Drawer";
import { GlowCard } from "../advanced/GlowCard";
import { TiltCard } from "../advanced/TiltCard";
import { SpotlightCard } from "../advanced/SpotlightCard";

const owners = [
  "Select",
  "Modal",
  "Drawer",
  "GlowCard",
  "TiltCard",
  "SpotlightCard",
] as const;
type Owner = (typeof owners)[number];
const close = () => {};
function owner(
  kind: Owner,
  ref: React.RefCallback<HTMLElement>,
  text = "first",
) {
  switch (kind) {
    case "Select":
      return (
        <Select ref={ref} id="ref-cleanup-target">
          <option>{text}</option>
        </Select>
      );
    case "Modal":
      return (
        <Modal
          ref={ref}
          id="ref-cleanup-target"
          isOpen
          onClose={close}
          title="Ref target"
        >
          <button>{text}</button>
        </Modal>
      );
    case "Drawer":
      return (
        <Drawer
          ref={ref}
          id="ref-cleanup-target"
          isOpen
          onClose={close}
          aria-label="Ref target"
        >
          <button>{text}</button>
        </Drawer>
      );
    case "GlowCard":
      return (
        <GlowCard ref={ref} id="ref-cleanup-target">
          {text}
        </GlowCard>
      );
    case "TiltCard":
      return (
        <TiltCard ref={ref} id="ref-cleanup-target">
          {text}
        </TiltCard>
      );
    case "SpotlightCard":
      return (
        <SpotlightCard ref={ref} id="ref-cleanup-target">
          {text}
        </SpotlightCard>
      );
  }
}

describe("composed public callback ref lifetime", () => {
  for (const kind of owners) {
    it(`${kind}: stable attachment, cleanup authority on ref replacement and unmount`, async () => {
      const cleanup = vi.fn();
      const nextCleanup = vi.fn();
      const ref = vi.fn((node: HTMLElement | null) =>
        node ? cleanup : undefined,
      );
      const nextRef = vi.fn((node: HTMLElement | null) =>
        node ? nextCleanup : undefined,
      );
      const view = render(owner(kind, ref));
      await waitFor(() =>
        expect(document.getElementById("ref-cleanup-target")).not.toBeNull(),
      );
      const node = document.getElementById("ref-cleanup-target");
      expect(ref).toHaveBeenCalledExactlyOnceWith(node);
      view.rerender(owner(kind, ref, "second"));
      expect(ref).toHaveBeenCalledTimes(1);
      expect(cleanup).not.toHaveBeenCalled();
      view.rerender(owner(kind, nextRef, "third"));
      expect(document.getElementById("ref-cleanup-target")).toBe(node);
      expect(cleanup).toHaveBeenCalledTimes(1);
      expect(ref).toHaveBeenCalledTimes(1);
      expect(nextRef).toHaveBeenCalledExactlyOnceWith(node);
      view.unmount();
      expect(nextCleanup).toHaveBeenCalledTimes(1);
      expect(nextRef).toHaveBeenCalledTimes(1);
    });

    it(`${kind}: legacy void callback still receives null`, async () => {
      const ref = vi.fn(() => undefined);
      const view = render(owner(kind, ref));
      await waitFor(() =>
        expect(document.getElementById("ref-cleanup-target")).not.toBeNull(),
      );
      view.unmount();
      expect(ref).toHaveBeenLastCalledWith(null);
    });
  }

  it("Select keeps object refs updated and clears them on unmount", () => {
    const ref = React.createRef<HTMLSelectElement>();
    const view = render(
      <Select ref={ref} id="object-target">
        <option>one</option>
      </Select>,
    );
    expect(ref.current).toBe(document.getElementById("object-target"));
    view.unmount();
    expect(ref.current).toBeNull();
  });
});
