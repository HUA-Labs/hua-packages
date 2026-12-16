import React from "react";

// One tab stop per chart. Only the plot maps pointer coordinates to columns.
export function useChartInspection(
  count: number,
  props: React.HTMLAttributes<HTMLDivElement>,
) {
  const [selected, set] = React.useState<number | null>(null);
  // Disabled inspection can lose focus without a blur handler. Discard the
  // selection when its column disappears so later data cannot revive it.
  const index = selected !== null && selected < count ? selected : null;
  if (selected !== index) set(null);
  const read = (event: React.PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (width)
      set(
        Math.max(
          0,
          Math.min(
            count - 1,
            Math.floor(((event.clientX - left) * count) / width),
          ),
        ),
      );
  };
  const root: React.HTMLAttributes<HTMLDivElement> = count
    ? {
        tabIndex: props.tabIndex ?? 0,
        onFocus: (e) => {
          props.onFocus?.(e);
          if (!e.defaultPrevented) set(index ?? 0);
        },
        onBlur: (e) => {
          props.onBlur?.(e);
          set(null);
        },
        onKeyDown: (e) => {
          props.onKeyDown?.(e);
          if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
          switch (e.key) {
            case "Home":
              set(0);
              break;
            case "End":
              set(count - 1);
              break;
            case "ArrowLeft":
              set(Math.max(0, (index ?? 0) - 1));
              break;
            case "ArrowRight":
              set(Math.min(count - 1, (index ?? -1) + 1));
              break;
            case "Escape":
              set(null);
              return;
            default:
              return;
          }
          e.preventDefault();
        },
      }
    : {};
  const plot: React.HTMLAttributes<HTMLDivElement> = count
    ? {
        onPointerDown: read,
        onPointerMove: (e) => {
          if (e.pointerType === "mouse") read(e);
        },
        onPointerLeave: (e) => {
          if (
            e.pointerType === "mouse" &&
            !e.currentTarget.parentElement?.matches(":focus-visible")
          )
            set(null);
        },
        onPointerCancel: () => set(null),
      }
    : {};
  return { index, root, plot };
}
