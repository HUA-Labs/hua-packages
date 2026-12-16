"use client";

import React from "react";
import { Drawer, DrawerHeader, DrawerContent, DrawerFooter } from "../Drawer";
import { webRecipeStyle } from "../web-recipe-style";

export interface DetailDrawerProps extends Pick<
  React.AriaAttributes,
  "aria-label" | "aria-labelledby" | "aria-describedby"
> {
  open: boolean;
  onClose: () => void;
  title: string;
  titleAccessory?: React.ReactNode;
  headerContent?: React.ReactNode;
  children: React.ReactNode;
  actions?: React.ReactNode;
  closeButtonLabel?: string;
  dot?: string;
  className?: string;
  style?: React.CSSProperties;
}

const column = { display: "flex", flexDirection: "column" } as const;
const detail = webRecipeStyle("detail-drawer", { overflowWrap: "anywhere" }, [
  [" .hua-detail-header", { flexShrink: 0 }],
  [" .hua-detail-header > :first-child", { minWidth: 0 }],
  [
    " .hua-detail-header .hua-detail-stack",
    { maxHeight: "30vh", overflowY: "auto" },
  ],
  [" .hua-detail-header .hua-detail-stack > *", { flexShrink: 0 }],
  [
    " .hua-detail-header .hua-detail-stack:focus-visible",
    { outline: "2px solid currentColor", outlineOffset: "-2px" },
  ],
  [" .hua-detail-stack", { ...column, gap: "0.25rem" }],
  [
    " .hua-detail-heading",
    { display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" },
  ],
  [" .hua-detail-body", { ...column, minHeight: 0, gap: "1.5rem" }],
  [" .hua-detail-footer", { flexShrink: 0, flexWrap: "wrap" }],
]);

/** A named drawer with a bounded header and an independently scrolling body. */
export function DetailDrawer({
  open,
  onClose,
  title,
  titleAccessory,
  headerContent,
  children,
  actions,
  closeButtonLabel,
  dot: dotProp,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: DetailDrawerProps) {
  const titleId = `detail-title-${React.useId()}`;
  // The Drawer portal mounts after this preset. Measure the actual scroll
  // element and its children, including changes while its height is capped.
  const [header, setHeader] = React.useState<HTMLDivElement | null>(null);
  const [scrollable, setScrollable] = React.useState(false);
  React.useEffect(() => {
    if (!header) return;
    const measure = () =>
      setScrollable(header.scrollHeight > header.clientHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    for (const child of header.children) observer.observe(child);
    return () => observer.disconnect();
  }, [header, title, titleAccessory, headerContent]);

  return (
    <>
      {detail.resource}
      <Drawer
        isOpen={open}
        style={style}
        onClose={onClose}
        className={[detail.id, className].filter(Boolean).join(" ")}
        dot={`flex flex-col max-w-full ${dotProp ?? ""}`}
        aria-label={ariaLabel}
        aria-labelledby={
          ariaLabelledBy ?? (ariaLabel !== undefined ? undefined : titleId)
        }
        aria-describedby={ariaDescribedBy}
      >
        <DrawerHeader
          closeButtonLabel={closeButtonLabel}
          onClose={onClose}
          className="hua-detail-header"
        >
          <div
            className="hua-detail-stack"
            ref={setHeader}
            tabIndex={scrollable ? 0 : undefined}
            role={scrollable ? "region" : undefined}
            aria-labelledby={scrollable ? titleId : undefined}
          >
            <div className="hua-detail-heading">
              <span id={titleId}>{title}</span>
              {titleAccessory}
            </div>
            {headerContent}
          </div>
        </DrawerHeader>

        <DrawerContent className="hua-detail-body">{children}</DrawerContent>

        {actions && (
          <DrawerFooter className="hua-detail-footer">{actions}</DrawerFooter>
        )}
      </Drawer>
    </>
  );
}
