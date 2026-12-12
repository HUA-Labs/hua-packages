import { useEffect, useRef, useState, type FocusEvent } from "react";

// A click on an already focused control need not fire another focus event.
// Chromium can even keep :focus-visible until focus moves to another node.
// Observe only the current control, without changing focus or cancelling input.
export function useControlFocus() {
  const [mode, setMode] = useState<"pointer" | "keyboard" | null>(null);
  const detach = useRef<() => void>(undefined);
  useEffect(() => () => detach.current?.(), []);

  function enter(event: FocusEvent<HTMLElement>) {
    const node = event.currentTarget;
    if (node !== event.target) return;
    detach.current?.();
    const pointer = () => setMode("pointer");
    const keyboard = () => setMode("keyboard");
    node.addEventListener("pointerdown", pointer, true);
    node.addEventListener("keydown", keyboard, true);
    detach.current = () => {
      node.removeEventListener("pointerdown", pointer, true);
      node.removeEventListener("keydown", keyboard, true);
    };
    setMode(
      node.matches(":focus") && !node.matches(":focus-visible")
        ? "pointer"
        : "keyboard",
    );
  }

  function leave() {
    detach.current?.();
    detach.current = undefined;
    setMode(null);
  }

  return {
    visible: mode === "keyboard",
    pointer: mode === "pointer",
    enter,
    leave,
  };
}
