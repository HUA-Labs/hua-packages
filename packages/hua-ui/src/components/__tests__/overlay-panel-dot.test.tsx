import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BottomSheet } from "../BottomSheet";
import { Drawer } from "../Drawer";
import { WebStylesProvider } from "../WebStylesProvider";

describe("Drawer and BottomSheet panel Dot", () => {
  it.each([
    ["Drawer", Drawer],
    ["BottomSheet", BottomSheet],
  ] as const)(
    "resolves responsive caller padding on the %s panel",
    (name, Panel) => {
      vi.stubGlobal("innerWidth", 390);

      try {
        const ref = createRef<HTMLDivElement>();
        render(
          <WebStylesProvider>
            <Panel
              ref={ref}
              isOpen
              aria-label={name}
              className="mt-6 p-2"
              dot="p-4 md:p-8"
              style={{ paddingLeft: 11 }}
            >
              Notification details
            </Panel>
          </WebStylesProvider>,
        );

        const panel = screen.getByRole("dialog", { name });
        expect(ref.current).toBe(panel);
        expect(panel).toHaveClass("mt-6", "p-2");
        expect(panel).toHaveStyle({
          paddingRight: "16px",
          paddingLeft: "11px",
        });

        vi.stubGlobal("innerWidth", 900);
        fireEvent(window, new Event("resize"));

        expect(screen.getByRole("dialog", { name })).toBe(panel);
        expect(panel).toHaveStyle({
          paddingRight: "32px",
          paddingLeft: "11px",
        });
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});
