// ========================================
// HUA Motion Core - Extended Interaction Hooks Tests
// ========================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createElement } from "react";
import { render, fireEvent, renderHook, act } from "@testing-library/react";
import { useKeyboardToggle } from "../../hooks/useKeyboardToggle";
import { useInteractive } from "../../hooks/useInteractive";
import { useMouse } from "../../hooks/useMouse";

// ========================================
// useKeyboardToggle Tests (~10)
// ========================================

describe("useKeyboardToggle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns correct initial state", () => {
    const { result } = renderHook(() => useKeyboardToggle());
    expect(result.current.isActive).toBe(false);
    expect(result.current.mounted).toBe(true);
    expect(result.current.ref).toBeDefined();
  });

  it("initialState=false, showOnMount=false keeps isActive false", () => {
    const { result } = renderHook(() =>
      useKeyboardToggle({ initialState: true, showOnMount: false }),
    );
    // showOnMount=false means initial state is false regardless of initialState
    expect(result.current.isActive).toBe(false);
  });

  it("toggle() flips isActive", () => {
    const { result } = renderHook(() => useKeyboardToggle());
    act(() => {
      result.current.toggle();
    });
    expect(result.current.isActive).toBe(true);
    act(() => {
      result.current.toggle();
    });
    expect(result.current.isActive).toBe(false);
  });

  it("activate() sets isActive to true", () => {
    const { result } = renderHook(() => useKeyboardToggle());
    expect(result.current.isActive).toBe(false);
    act(() => {
      result.current.activate();
    });
    expect(result.current.isActive).toBe(true);
  });

  it("deactivate() sets isActive to false", () => {
    const { result } = renderHook(() => useKeyboardToggle());
    act(() => {
      result.current.activate();
    });
    expect(result.current.isActive).toBe(true);
    act(() => {
      result.current.deactivate();
    });
    expect(result.current.isActive).toBe(false);
  });

  it("reset() resets to initialState=false", () => {
    const { result } = renderHook(() =>
      useKeyboardToggle({ initialState: false }),
    );
    act(() => {
      result.current.activate();
    });
    expect(result.current.isActive).toBe(true);
    act(() => {
      result.current.reset();
    });
    expect(result.current.isActive).toBe(false);
  });

  it("keyboardHandlers.onKeyDown is defined when toggleOnKeyDown=true (default)", () => {
    const { result } = renderHook(() => useKeyboardToggle());
    expect(result.current.keyboardHandlers.onKeyDown).toBeDefined();
  });

  it("keyboardHandlers.onKeyUp is defined when toggleOnKeyUp=true", () => {
    const { result } = renderHook(() =>
      useKeyboardToggle({ toggleOnKeyUp: true, toggleOnKeyDown: false }),
    );
    expect(result.current.keyboardHandlers.onKeyUp).toBeDefined();
  });

  it("keyboardHandlers.onKeyPress is defined when toggleOnKeyPress=true", () => {
    const { result } = renderHook(() =>
      useKeyboardToggle({ toggleOnKeyPress: true, toggleOnKeyDown: false }),
    );
    expect(result.current.keyboardHandlers.onKeyPress).toBeDefined();
  });

  it("autoReset: auto-deactivates after resetDelay", () => {
    const { result } = renderHook(() =>
      useKeyboardToggle({ autoReset: true, resetDelay: 1000 }),
    );
    act(() => {
      result.current.activate();
    });
    expect(result.current.isActive).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.isActive).toBe(false);
  });

  it("global keydown listener toggles isActive on matching key", () => {
    const { result } = renderHook(() => useKeyboardToggle({ keys: ["k"] }));
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "k", bubbles: true }),
      );
    });
    expect(result.current.isActive).toBe(true);
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "k", bubbles: true }),
      );
    });
    expect(result.current.isActive).toBe(false);
  });

  it.each([false, true])(
    "toggles a global key only on the selected phase (keyup=%s)",
    (up) => {
      const { result } = renderHook(() =>
        useKeyboardToggle({
          keys: ["k"],
          toggleOnKeyDown: !up,
          toggleOnKeyUp: up,
          preventDefault: true,
        }),
      );
      for (const type of ["keydown", "keyup"]) {
        const event = new KeyboardEvent(type, {
          key: "k",
          bubbles: true,
          cancelable: true,
        });
        act(() => {
          document.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(
          type === (up ? "keyup" : "keydown"),
        );
        expect(result.current.isActive).toBe(type === "keyup" || !up);
      }
    },
  );

  it("matches a release-only chord once before removing its released key", () => {
    const { result } = renderHook(() =>
      useKeyboardToggle({
        keyCombo: ["Control", "k"],
        toggleOnKeyDown: false,
        toggleOnKeyUp: true,
      }),
    );
    const key = (type: string, name: string) =>
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent(type, { key: name, bubbles: true }),
        );
      });
    key("keydown", "Control");
    key("keydown", "k");
    key("keydown", "x");
    key("keyup", "x");
    expect(result.current.isActive).toBe(false);
    key("keyup", "Control");
    expect(result.current.isActive).toBe(true);
    key("keyup", "k");
    expect(result.current.isActive).toBe(true);
  });

  it.each([false, true])(
    "handles a chord once with element handlers, requireFocus=%s",
    (requireFocus) => {
      function Host() {
        const h = useKeyboardToggle({
          keyCombo: ["Control", "k"],
          requireFocus,
        });
        return createElement(
          "section",
          {
            ref: h.ref,
            tabIndex: 0,
            onBlur: (e) => e.stopPropagation(),
            ...h.keyboardHandlers,
          },
          String(h.isActive),
        );
      }
      const view = render(createElement(Host));
      const host = view.container.firstElementChild as HTMLElement;
      host.focus();
      for (const expected of ["true", "false"]) {
        fireEvent.keyDown(host, { key: "Control" });
        fireEvent.keyDown(host, { key: "k" });
        fireEvent.keyUp(host, { key: "k" });
        fireEvent.keyUp(host, { key: "Control" });
        expect(host.textContent).toBe(expected);
      }
      if (requireFocus) {
        fireEvent.keyDown(host, { key: "Control" });
        host.blur();
        fireEvent.keyUp(document, { key: "Control" });
        host.focus();
        fireEvent.keyDown(host, { key: "k" });
        expect(host.textContent).toBe("false");
      }
    },
  );

  it("removes the original chord key when the released character changes", () => {
    const { result } = renderHook(() =>
      useKeyboardToggle({ keyCombo: ["Shift", "A"] }),
    );
    fireEvent.keyDown(document, { key: "Shift", code: "ShiftLeft" });
    fireEvent.keyDown(document, { key: "A", code: "KeyA" });
    expect(result.current.isActive).toBe(true);
    fireEvent.keyUp(document, { key: "Shift", code: "ShiftLeft" });
    fireEvent.keyUp(document, { key: "a", code: "KeyA" });
    fireEvent.keyDown(document, { key: "Shift", code: "ShiftLeft" });
    expect(result.current.isActive).toBe(true);
  });

  it("keeps right Control in a chord after left Control is released", () => {
    const { result } = renderHook(() =>
      useKeyboardToggle({ keyCombo: ["Control", "k"] }),
    );
    fireEvent.keyDown(document, { key: "Control", code: "ControlLeft" });
    fireEvent.keyDown(document, { key: "Control", code: "ControlRight" });
    fireEvent.keyUp(document, { key: "Control", code: "ControlLeft" });
    fireEvent.keyDown(document, { key: "k", code: "KeyK" });
    expect(result.current.isActive).toBe(true);
  });

  it.each([false, true])(
    "toggles only when the logical chord changes with two Controls (keyup=%s)",
    (up) => {
      const { result } = renderHook(() =>
        useKeyboardToggle({
          keys: [],
          keyCombo: ["Control", "k"],
          toggleOnKeyDown: !up,
          toggleOnKeyUp: up,
          preventDefault: true,
        }),
      );
      const left = { key: "Control", code: "ControlLeft" };
      const right = { key: "Control", code: "ControlRight" };
      const k = { key: "k", code: "KeyK" };
      fireEvent.keyDown(document, left);
      expect(fireEvent.keyDown(document, k)).toBe(up);
      expect(fireEvent.keyDown(document, right)).toBe(true);
      expect(fireEvent.keyUp(document, left)).toBe(true);
      expect(result.current.isActive).toBe(!up);
      expect(fireEvent.keyUp(document, k)).toBe(!up);
      expect(fireEvent.keyUp(document, right)).toBe(true);
      expect(result.current.isActive).toBe(true);
    },
  );

  it("handles global keypress only on the requested phase", () => {
    const { result } = renderHook(() =>
      useKeyboardToggle({
        keys: ["k"],
        toggleOnKeyDown: false,
        toggleOnKeyPress: true,
        preventDefault: true,
      }),
    );
    expect(fireEvent.keyDown(document, { key: "k" })).toBe(true);
    expect(result.current.isActive).toBe(false);
    expect(fireEvent.keyPress(document, { key: "k", charCode: 107 })).toBe(
      false,
    );
    expect(fireEvent.keyUp(document, { key: "k" })).toBe(true);
    expect(result.current.isActive).toBe(true);
  });

  it("global keydown listener does not toggle on non-matching key", () => {
    const { result } = renderHook(() => useKeyboardToggle({ keys: ["k"] }));
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "x", bubbles: true }),
      );
    });
    expect(result.current.isActive).toBe(false);
  });
});

// ========================================
// useInteractive Tests (~8)
// ========================================

describe("useInteractive", () => {
  it("returns correct initial state", () => {
    const { result } = renderHook(() => useInteractive());
    expect(result.current.scale).toBe(1);
    expect(result.current.isHovered).toBe(false);
    expect(result.current.isClicked).toBe(false);
    expect(result.current.ref).toBeDefined();
  });

  it("handleMouseEnter sets isHovered=true and scale to hoverScale", () => {
    const { result } = renderHook(() => useInteractive({ hoverScale: 1.05 }));
    act(() => {
      result.current.handleMouseEnter();
    });
    expect(result.current.isHovered).toBe(true);
    expect(result.current.scale).toBe(1.05);
  });

  it("handleMouseLeave resets isHovered=false and scale to 1", () => {
    const { result } = renderHook(() => useInteractive());
    act(() => {
      result.current.handleMouseEnter();
    });
    act(() => {
      result.current.handleMouseLeave();
    });
    expect(result.current.isHovered).toBe(false);
    expect(result.current.scale).toBe(1);
  });

  it("handleMouseDown sets isClicked=true and scale to clickScale", () => {
    const { result } = renderHook(() => useInteractive({ clickScale: 0.95 }));
    act(() => {
      result.current.handleMouseDown();
    });
    expect(result.current.isClicked).toBe(true);
    expect(result.current.scale).toBe(0.95);
  });

  it("handleMouseUp after click while not hovered resets scale to 1", () => {
    const { result } = renderHook(() => useInteractive());
    act(() => {
      result.current.handleMouseDown();
    });
    act(() => {
      result.current.handleMouseUp();
    });
    expect(result.current.isClicked).toBe(false);
    expect(result.current.scale).toBe(1);
  });

  it("handleMouseUp while hovered restores hoverScale", () => {
    const { result } = renderHook(() => useInteractive({ hoverScale: 1.1 }));
    act(() => {
      result.current.handleMouseEnter();
    });
    act(() => {
      result.current.handleMouseDown();
    });
    expect(result.current.scale).toBe(0.95);
    act(() => {
      result.current.handleMouseUp();
    });
    expect(result.current.isClicked).toBe(false);
    expect(result.current.scale).toBe(1.1);
  });

  it("custom hoverScale and clickScale are applied", () => {
    const { result } = renderHook(() =>
      useInteractive({ hoverScale: 1.2, clickScale: 0.8 }),
    );
    act(() => {
      result.current.handleMouseEnter();
    });
    expect(result.current.scale).toBe(1.2);
    act(() => {
      result.current.handleMouseDown();
    });
    expect(result.current.scale).toBe(0.8);
  });

  it("ref function sets internal ref without throwing", () => {
    const { result } = renderHook(() => useInteractive());
    const div = document.createElement("div");
    expect(() => result.current.ref(div)).not.toThrow();
    expect(() => result.current.ref(null)).not.toThrow();
  });
});

// ========================================
// useMouse Extended Tests (~7)
// ========================================

describe("useMouse (extended)", () => {
  beforeEach(() => {
    // Mock requestAnimationFrame to call synchronously
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 0;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("updates x/y on window mousemove when no targetRef", () => {
    const { result } = renderHook(() => useMouse());
    act(() => {
      window.dispatchEvent(
        new MouseEvent("mousemove", { clientX: 100, clientY: 200 }),
      );
    });
    expect(result.current.x).toBe(100);
    expect(result.current.y).toBe(200);
  });

  it("isOver stays true when no targetRef (window-level tracking)", () => {
    const { result } = renderHook(() => useMouse());
    act(() => {
      window.dispatchEvent(
        new MouseEvent("mousemove", { clientX: 50, clientY: 50 }),
      );
    });
    expect(result.current.isOver).toBe(true);
  });

  it("with targetRef: updates elementX/elementY normalized to 0-1", () => {
    const div = document.createElement("div");
    // Mock getBoundingClientRect
    div.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 200,
      height: 100,
      right: 200,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    document.body.appendChild(div);
    const targetRef = { current: div };

    const { result } = renderHook(() => useMouse({ targetRef }));
    act(() => {
      div.dispatchEvent(
        new MouseEvent("mousemove", {
          clientX: 100,
          clientY: 50,
          bubbles: true,
        }),
      );
    });
    expect(result.current.elementX).toBeCloseTo(0.5, 1);
    expect(result.current.elementY).toBeCloseTo(0.5, 1);
    document.body.removeChild(div);
  });

  it("with targetRef: elementX/elementY clamped to [0,1]", () => {
    const div = document.createElement("div");
    div.getBoundingClientRect = () => ({
      left: 100,
      top: 100,
      width: 200,
      height: 100,
      right: 300,
      bottom: 200,
      x: 100,
      y: 100,
      toJSON: () => {},
    });
    document.body.appendChild(div);
    const targetRef = { current: div };

    const { result } = renderHook(() => useMouse({ targetRef }));
    // clientX=0,clientY=0 → elementX=(0-100)/200 = -0.5 → clamped to 0
    act(() => {
      div.dispatchEvent(
        new MouseEvent("mousemove", { clientX: 0, clientY: 0, bubbles: true }),
      );
    });
    expect(result.current.elementX).toBe(0);
    expect(result.current.elementY).toBe(0);
    document.body.removeChild(div);
  });

  it("throttle prevents rapid updates within throttle window", () => {
    const { result } = renderHook(() => useMouse({ throttle: 500 }));
    act(() => {
      window.dispatchEvent(
        new MouseEvent("mousemove", { clientX: 10, clientY: 20 }),
      );
    });
    const firstX = result.current.x;
    act(() => {
      window.dispatchEvent(
        new MouseEvent("mousemove", { clientX: 99, clientY: 99 }),
      );
    });
    // Second move within throttle window should not update
    expect(result.current.x).toBe(firstX);
  });

  it("unmount does not throw", () => {
    const { unmount } = renderHook(() => useMouse());
    expect(() => unmount()).not.toThrow();
  });

  it("keeps the latest leave when a pending frame publishes the last inside position", () => {
    vi.mocked(window.requestAnimationFrame).mockImplementation(() => 7);
    const target = document.createElement("div");
    const targetRef = { current: target };
    const { result } = renderHook(() => useMouse({ targetRef, throttle: 16 }));
    act(() => {
      target.dispatchEvent(new MouseEvent("mouseenter"));
      target.dispatchEvent(new MouseEvent("mousemove", { clientX: 25, clientY: 40 }));
      target.dispatchEvent(new MouseEvent("mouseleave"));
    });
    expect(result.current.isOver).toBe(false);
    const [frame] = vi.mocked(window.requestAnimationFrame).mock.calls.at(-1)!;
    act(() => frame(16));
    expect(result.current).toMatchObject({ x: 25, y: 40, isOver: false });
    act(() => { target.dispatchEvent(new MouseEvent("mouseenter")); });
    expect(result.current.isOver).toBe(true);
  });

  it("with targetRef: mouseenter sets isOver=true", () => {
    const div = document.createElement("div");
    div.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 100,
      height: 100,
      right: 100,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    document.body.appendChild(div);
    const targetRef = { current: div };

    const { result } = renderHook(() => useMouse({ targetRef }));
    act(() => {
      div.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false }));
    });
    expect(result.current.isOver).toBe(true);
    document.body.removeChild(div);
  });
});
