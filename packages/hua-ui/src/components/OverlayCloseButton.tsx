"use client";

import { createContext } from "react";
import { Icon } from "./Icon";
import { Pressable } from "./Pressable";

/** null suppresses the header control when the surface owns its placement. */
export const OverlayHeaderCloseContext = createContext<
  (() => void) | null | undefined
>(undefined);

export function OverlayCloseButton({
  label,
  onClose,
  floating = false,
}: {
  label: string;
  onClose: () => void;
  floating?: boolean;
}) {
  return (
    <Pressable
      type="button"
      aria-label={label}
      onClick={onClose}
      disableMinTouch
      dot={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-1 md:h-8 md:w-8 ${floating ? "absolute top-4 right-4 z-20" : ""}`}
    >
      <Icon name="close" size={16} aria-hidden />
    </Pressable>
  );
}
