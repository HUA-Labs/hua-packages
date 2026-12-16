"use client";
import { webRecipeStyle } from "./web-recipe-style";

import React from "react";
import { createPortal } from "react-dom";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { Icon } from "./Icon";
import type { IconName } from "../lib/icons";
import { Tooltip } from "./Tooltip";
import { useAccessibleOverlay } from "../lib/accessible-overlay";

export interface SidebarNavItem {
  id: string;
  label: string;
  href?: string;
  icon?: IconName | React.ReactNode;
  badge?: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
}

export interface SidebarSection {
  id: string;
  label?: string;
  items: SidebarNavItem[];
  /** Default collapsed state for this section */
  defaultCollapsed?: boolean;
}

export interface SidebarProps extends React.HTMLAttributes<HTMLElement> {
  logo?: React.ReactNode;
  productSwitcher?: React.ReactNode;
  sections: SidebarSection[];
  footerActions?: React.ReactNode;
  isCollapsed?: boolean;
  defaultCollapsed?: boolean;
  onToggleCollapsed?: (collapsed: boolean) => void;
  collapsedWidth?: number;
  expandedWidth?: number;
  mobileBreakpoint?: number;
  overlayBackground?: string;
  variant?: "default" | "transparent";
  /** @deprecated Edge handle replaces toggle button */
  hideToggle?: boolean;
  itemDot?: string;
  activeDot?: string;
  /** @deprecated Use itemDot instead */
  itemClassName?: string;
  /** @deprecated Use activeDot instead */
  activeClassName?: string;
  isMobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
  hideMobileToggle?: boolean;
  /** Accessible labels for the mobile icon-only controls. */
  mobileOpenLabel?: string;
  mobileCloseLabel?: string;
  /** Pinned item IDs — shown when sidebar is collapsed */
  pinnedItems?: string[];
  /** Default pinned items (used when pinnedItems is not controlled) */
  defaultPinnedItems?: string[];
  /** Called when pinned items change */
  onPinnedChange?: (pinnedIds: string[]) => void;
  dot?: string;
}

const surface = "var(--color-background, #fff)";
const muted = "var(--color-muted-foreground, #64748b)";
const accent = "var(--color-accent-foreground, #4338ca)";
const edge = "1px solid var(--color-border, #e2e8f0)";
const center = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
} as const;
const button = {
  border: "none",
  background: "transparent",
  cursor: "pointer",
  padding: 0,
} as const;
const mobileButton = {
  ...center,
  ...button,
  width: "2.5rem",
  height: "2.5rem",
  borderRadius: "0.75rem",
  color: muted,
} as const;
const trigger = webRecipeStyle("sidebar-trigger", {
  ...mobileButton,
  position: "fixed",
  top: "0.75rem",
  left: "0.75rem",
  zIndex: 30,
  border: edge,
  background: surface,
  boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
});
const overlay = webRecipeStyle(
  "sidebar-overlay",
  { position: "fixed", inset: 0, zIndex: 40, display: "flex" },
  [
    [
      " > .hua-side-backdrop",
      {
        position: "absolute",
        inset: 0,
        backgroundColor: "rgba(15,23,42,0.45)",
      },
    ],
    [
      " > .hua-side-panel",
      {
        position: "relative",
        zIndex: 50,
        height: "100%",
        maxWidth: "100%",
        backgroundColor: surface,
      },
    ],
    [
      " .hua-side-close",
      { ...mobileButton, position: "absolute", top: "0.5rem", right: "0.5rem" },
    ],
    [" .hua-side-panel > aside", { paddingTop: "3.5rem", maxWidth: "100%" }],
  ],
);
const recipe = webRecipeStyle(
  "sidebar",
  {
    position: "relative",
    display: "flex",
    height: "100%",
    flexDirection: "column",
    overflow: "hidden",
    boxSizing: "border-box",
    padding: "1rem 0.75rem",
    transition: "width 200ms",
    width: "264px",
    flexShrink: 0,
    borderRight: edge,
    backgroundColor: surface,
    boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
    overflowWrap: "anywhere",
  },
  [
    [
      "[data-transparent]",
      { backgroundColor: "transparent", boxShadow: "none" },
    ],
    ["[data-collapsed]", { width: "72px" }],
    [
      " .hua-side-brand",
      {
        marginBottom: "1.5rem",
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
        paddingInline: "0.25rem",
        overflow: "hidden",
        whiteSpace: "nowrap",
      },
    ],
    ["[data-collapsed] .hua-side-brand", { justifyContent: "center" }],
    [" .hua-side-scroll", { flex: 1, minHeight: 0, overflowY: "auto" }],
    [
      " .hua-side-list",
      { display: "flex", flexDirection: "column", gap: "0.25rem" },
    ],
    [" .hua-side-section", { marginBottom: "1.5rem" }],
    [
      " .hua-side-toggle",
      {
        ...button,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
        padding: "0.25rem 0.75rem",
        fontSize: "0.75rem",
        fontWeight: 500,
        textTransform: "uppercase",
        letterSpacing: "0.05em",
        color: muted,
        textAlign: "left",
        borderRadius: "0.25rem",
      },
    ],
    [" .hua-side-toggle[aria-expanded=true]", { marginBottom: "0.5rem" }],
    [" .hua-side-chevron", { opacity: 0.5 }],
    [" .hua-side-row", { position: "relative" }],
    [
      " .hua-side-item",
      {
        ...button,
        display: "flex",
        width: "100%",
        boxSizing: "border-box",
        alignItems: "center",
        borderRadius: "0.5rem",
        padding: "0.5rem 2rem 0.5rem 0.75rem",
        fontSize: "0.875rem",
        fontWeight: 500,
        transition: "background-color 150ms",
        textAlign: "left",
        textDecoration: "none",
        color: muted,
      },
    ],
    [
      " .hua-side-item[data-active]",
      { backgroundColor: "var(--color-accent, #eef2ff)", color: accent },
    ],
    [
      "[data-collapsed] .hua-side-item",
      { justifyContent: "center", padding: "0.5rem" },
    ],
    [" .hua-side-icon", { flexShrink: 0, marginRight: "0.75rem" }],
    ["[data-collapsed] .hua-side-icon", { marginRight: 0 }],
    [
      " .hua-side-label",
      {
        flex: 1,
        textAlign: "left",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      },
    ],
    [" .hua-side-badge", { fontSize: "0.75rem", color: muted, flexShrink: 0 }],
    [
      " .hua-side-pin",
      {
        ...center,
        ...button,
        position: "absolute",
        right: "0.5rem",
        top: "50%",
        transform: "translateY(-50%)",
        width: "1.25rem",
        height: "1.25rem",
        borderRadius: "0.25rem",
        color: muted,
      },
    ],
    [
      " .hua-side-pin[aria-pressed=true]",
      { color: accent, backgroundColor: "var(--color-accent, #eef2ff)" },
    ],
    [
      " .hua-side-footer",
      {
        marginTop: "1rem",
        borderTop: edge,
        paddingTop: "1rem",
        overflow: "auto",
      },
    ],
    [
      " .hua-side-handle",
      {
        ...center,
        ...button,
        position: "absolute",
        right: 0,
        top: "50%",
        transform: "translateY(-50%)",
        width: "1.25rem",
        height: "2.5rem",
        borderRadius: "0.5rem",
        border: edge,
        background: surface,
        color: muted,
        zIndex: 10,
      },
    ],
    [
      " .hua-side-handle:hover",
      { backgroundColor: "var(--color-accent, #f1f5f9)" },
    ],
  ],
);

export const Sidebar = React.forwardRef<HTMLElement, SidebarProps>(
  (
    {
      logo,
      productSwitcher,
      sections,
      footerActions,
      isCollapsed,
      defaultCollapsed = false,
      onToggleCollapsed,
      collapsedWidth,
      expandedWidth,
      mobileBreakpoint = 1024,
      overlayBackground,
      variant = "default",
      hideToggle = false,
      itemDot: itemDotProp,
      activeDot: activeDotProp,
      itemClassName,
      activeClassName,
      isMobileOpen: externalMobileOpen,
      onMobileOpenChange,
      hideMobileToggle = false,
      mobileOpenLabel = "Open sidebar",
      mobileCloseLabel = "Close sidebar",
      pinnedItems: externalPinned,
      defaultPinnedItems,
      onPinnedChange,
      dot,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    const [internalCollapsed, setInternalCollapsed] =
      React.useState(defaultCollapsed);
    const [internalMobileOpen, setInternalMobileOpen] = React.useState(false);
    const [isMobile, setIsMobile] = React.useState(false);
    const [hoveredItemId, setHoveredItemId] = React.useState<string | null>(
      null,
    );
    const [focusedItemId, setFocusedItemId] = React.useState<string | null>(
      null,
    );
    const mobileRootRef = React.useRef<HTMLDivElement>(null);
    const mobilePanelRef = React.useRef<HTMLDivElement>(null);
    const mobileTriggerRef = React.useRef<HTMLButtonElement>(null);
    const mobileCloseRef = React.useRef<HTMLButtonElement>(null);
    const mobilePanelId = `sidebar-mobile-${React.useId()}`;
    const [collapsedSections, setCollapsedSections] = React.useState<
      Set<string>
    >(() => {
      const initial = new Set<string>();
      for (const s of sections) {
        if (s.defaultCollapsed) initial.add(s.id);
      }
      return initial;
    });
    const [internalPinned, setInternalPinned] = React.useState<Set<string>>(
      () => {
        if (defaultPinnedItems) return new Set(defaultPinnedItems);
        // Smart default: pin first section's items
        const first = sections[0];
        return first ? new Set(first.items.map((i) => i.id)) : new Set();
      },
    );
    const collapsed = !isMobile && (isCollapsed ?? internalCollapsed);
    const pinnedSet = externalPinned ? new Set(externalPinned) : internalPinned;

    const togglePin = (itemId: string) => {
      const next = new Set(pinnedSet);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      if (!externalPinned) setInternalPinned(next);
      onPinnedChange?.(Array.from(next));
    };

    const isItemPinned = (itemId: string) => pinnedSet.has(itemId);

    const toggleSection = (sectionId: string) => {
      setCollapsedSections((prev) => {
        const next = new Set(prev);
        if (next.has(sectionId)) next.delete(sectionId);
        else next.add(sectionId);
        return next;
      });
    };

    const isMobileOpen =
      typeof externalMobileOpen === "boolean"
        ? externalMobileOpen
        : internalMobileOpen;
    const setIsMobileOpen = (open: boolean) => {
      onMobileOpenChange?.(open);
      if (typeof externalMobileOpen !== "boolean") setInternalMobileOpen(open);
    };

    useAccessibleOverlay({
      active: isMobile && isMobileOpen,
      modal: true,
      closeOnEscape: true,
      onClose: () => setIsMobileOpen(false),
      panelId: mobilePanelId,
      rootRef: mobileRootRef,
      panelRef: mobilePanelRef,
      initialFocusRef: mobileCloseRef,
      triggerRef: mobileTriggerRef,
    });

    React.useEffect(() => {
      const checkMobile = () =>
        setIsMobile(window.innerWidth <= mobileBreakpoint);
      checkMobile();
      window.addEventListener("resize", checkMobile);
      return () => window.removeEventListener("resize", checkMobile);
    }, [mobileBreakpoint]);

    const toggleCollapsed = () => {
      const next = !collapsed;
      setInternalCollapsed(next);
      onToggleCollapsed?.(next);
    };

    const widthStyle = collapsed ? collapsedWidth : expandedWidth;

    // ── Shared item renderer ──
    const renderItem = (item: SidebarNavItem) => {
      const pinned = isItemPinned(item.id);
      const isHovered = hoveredItemId === item.id || focusedItemId === item.id;
      const customDot = item.active
        ? (activeDotProp ?? activeClassName)
        : (itemDotProp ?? itemClassName);
      const itemProps = {
        className: [
          "hua-side-item",
          itemClassName,
          item.active && activeClassName,
        ]
          .filter(Boolean)
          .join(" "),
        style: customDot ? resolveDot(customDot) : undefined,
        "data-active": item.active || undefined,
      };
      const content = (
        <>
          {item.icon && (
            <span className="hua-side-icon">
              {typeof item.icon === "string" ? (
                <Icon
                  name={item.icon as IconName}
                  dot="h-5 w-5"
                  variant="inherit"
                />
              ) : (
                item.icon
              )}
            </span>
          )}
          {!collapsed && (
            <>
              <span className="hua-side-label">{item.label}</span>
              {item.badge && !isHovered && (
                <span className="hua-side-badge">{item.badge}</span>
              )}
            </>
          )}
        </>
      );

      const handleItemClick = () => {
        if (isMobile) setIsMobileOpen(false);
      };

      const wrapWithHover = (node: React.ReactElement) => (
        <div
          key={item.id}
          className="hua-side-row"
          onMouseEnter={() => setHoveredItemId(item.id)}
          onMouseLeave={() => setHoveredItemId(null)}
          onFocusCapture={() => setFocusedItemId(item.id)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setFocusedItemId(null);
          }}
        >
          {node}
          {/* Pin button — always visible when pinned, on hover when not */}
          {!collapsed && (pinned || isHovered) && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                togglePin(item.id);
              }}
              aria-label={`${pinned ? "Unpin" : "Pin"} ${item.label}`}
              className="hua-side-pin"
              aria-pressed={pinned}
            >
              <Icon name="bookmark" dot="h-3 w-3" />
            </button>
          )}
        </div>
      );

      const itemNode = item.href ? (
        <a
          href={item.href}
          {...itemProps}
          aria-current={item.active ? "page" : undefined}
          aria-label={collapsed ? item.label : undefined}
          onClick={handleItemClick}
        >
          {content}
        </a>
      ) : (
        <button
          type="button"
          onClick={() => {
            item.onClick?.();
            handleItemClick();
          }}
          {...itemProps}
          aria-pressed={item.active}
          aria-label={collapsed ? item.label : undefined}
        >
          {content}
        </button>
      );

      if (collapsed) {
        return (
          <Tooltip key={item.id} content={item.label}>
            {itemNode}
          </Tooltip>
        );
      }

      return wrapWithHover(itemNode);
    };

    // ── Sidebar content ──
    const sidebarContent = (
      <aside
        ref={ref}
        role="navigation"
        aria-label="Navigation"
        className={[recipe.id, className].filter(Boolean).join(" ")}
        data-collapsed={collapsed || undefined}
        data-transparent={variant === "transparent" || undefined}
        style={mergeStyles(
          widthStyle == null ? {} : { width: widthStyle },
          resolveDot(dot),
          style,
        )}
        {...props}
      >
        {(logo || (!collapsed && productSwitcher)) && (
          <div className="hua-side-brand">
            {logo}
            {!collapsed && productSwitcher}
          </div>
        )}

        {/* Sections */}
        <div className="hua-side-scroll">
          {collapsed ? (
            /* Collapsed: show only pinned + active items, no sections */
            <nav className="hua-side-list">
              {sections
                .flatMap((s) => s.items)
                .filter((item) => isItemPinned(item.id) || item.active)
                .map(renderItem)}
            </nav>
          ) : (
            /* Expanded: full section view with collapsible groups */
            sections.map((section) => {
              const isSectionCollapsed = collapsedSections.has(section.id);

              return (
                <div key={section.id} className="hua-side-section">
                  {section.label && (
                    <button
                      type="button"
                      onClick={() => toggleSection(section.id)}
                      className="hua-side-toggle"
                      aria-expanded={!isSectionCollapsed}
                    >
                      <span>{section.label}</span>
                      <Icon
                        name={
                          isSectionCollapsed ? "chevronRight" : "chevronDown"
                        }
                        dot="h-3 w-3"
                        className="hua-side-chevron"
                      />
                    </button>
                  )}

                  {!isSectionCollapsed && (
                    <nav
                      className="hua-side-list"
                      aria-label={section.label || "Navigation"}
                    >
                      {section.items.map(renderItem)}
                    </nav>
                  )}
                </div>
              );
            })
          )}
        </div>

        {footerActions && (
          <div className="hua-side-footer">{footerActions}</div>
        )}
        {/* Edge handle — right side, vertically centered */}
        {!hideToggle && !isMobile && (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className="hua-side-handle"
          >
            <Icon
              name={collapsed ? "chevronRight" : "chevronLeft"}
              dot="h-3 w-3"
            />
          </button>
        )}
      </aside>
    );

    // ── Mobile / Desktop render ──
    return (
      <>
        {recipe.resource}
        {trigger.resource}
        {overlay.resource}
        {isMobile ? (
          <>
            {!hideMobileToggle && (
              <button
                ref={mobileTriggerRef}
                type="button"
                aria-label={mobileOpenLabel}
                aria-controls={mobilePanelId}
                aria-expanded={isMobileOpen}
                aria-haspopup="dialog"
                className={trigger.id}
                onClick={() => setIsMobileOpen(true)}
              >
                <Icon name="menu" dot="h-5 w-5" />
              </button>
            )}
            {isMobileOpen &&
              typeof document !== "undefined" &&
              createPortal(
                <div ref={mobileRootRef} className={overlay.id}>
                  <div
                    className="hua-side-backdrop"
                    style={
                      overlayBackground
                        ? { backgroundColor: overlayBackground }
                        : undefined
                    }
                    onClick={() => setIsMobileOpen(false)}
                  />
                  <div
                    ref={mobilePanelRef}
                    id={mobilePanelId}
                    role="dialog"
                    aria-modal="true"
                    aria-label={props["aria-label"] ?? "Navigation"}
                    aria-labelledby={props["aria-labelledby"]}
                    tabIndex={-1}
                    className="hua-side-panel"
                  >
                    {sidebarContent}
                    <button
                      ref={mobileCloseRef}
                      type="button"
                      aria-label={mobileCloseLabel}
                      className="hua-side-close"
                      onClick={() => setIsMobileOpen(false)}
                    >
                      <Icon name="close" dot="h-5 w-5" />
                    </button>
                  </div>
                </div>,
                document.body,
              )}
          </>
        ) : (
          sidebarContent
        )}
      </>
    );
  },
);

Sidebar.displayName = "Sidebar";
