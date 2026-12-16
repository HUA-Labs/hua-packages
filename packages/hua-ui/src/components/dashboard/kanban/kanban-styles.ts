import { getDotConfigVersion } from "@hua-labs/dot";
import { resolveDot } from "../../../hooks/useDotMap";
import { webRecipeStyle } from "../../web-recipe-style";

const row = { display: "flex", alignItems: "center" };
const flexible = { flex: 1, minWidth: 0 };
const ellipsis = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
} as const;
const muted = "var(--color-muted-foreground, #9ca3af)";
// Icon inherits currentColor from its host.
const control = {
  color: muted,
  background: "none",
  border: "none",
  cursor: "pointer",
  transition: "background-color 150ms",
};
const text = {
  fontSize: "0.75rem",
  color: "var(--color-muted-foreground, #6b7280)",
};
const title = {
  fontSize: "0.875rem",
  color: "var(--color-card-foreground, #1f2937)",
};

function buildStyles() {
  const pill = resolveDot("px-1.5 py-0.5 rounded");
  return webRecipeStyle("kanban-parts", {}, [
    [
      " .kb-action",
      {
        ...control,
        ...resolveDot("p-1 rounded"),
        minWidth: "32px",
        minHeight: "32px",
      },
    ],
    [
      " .kb-remove",
      { position: "absolute", ...resolveDot("top-2 right-2"), opacity: 1 },
    ],
    [" .kb-danger:hover", { backgroundColor: "#fee2e2" }],
    [
      " .kb-delete-column",
      { transition: "background-color 150ms, color 150ms" },
    ],
    [" .kb-delete-column:hover", { color: "#ef4444" }],
    [
      " .kb-card-title",
      {
        ...title,
        fontWeight: 500,
        marginTop: 0,
        overflowWrap: "anywhere",
        ...resolveDot("mb-1"),
      },
    ],
    [" .kb-editable-card", { paddingRight: "32px", minHeight: "28px" }],
    [
      " .kb-description",
      {
        ...text,
        marginTop: 0,
        ...resolveDot("mb-2"),
        overflow: "hidden",
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
      },
    ],
    [
      " .kb-tags",
      { display: "flex", flexWrap: "wrap", ...resolveDot("gap-1 mb-2") },
    ],
    [
      " .kb-tag",
      {
        fontSize: "0.75rem",
        ...pill,
        backgroundColor: "var(--color-muted, #f3f4f6)",
        color: "var(--color-muted-foreground, #4b5563)",
      },
    ],
    [" .kb-more", { fontSize: "0.75rem", color: muted }],
    [
      " .kb-footer",
      { ...row, justifyContent: "space-between", ...resolveDot("mt-2") },
    ],
    [" .kb-owner", { ...row, ...resolveDot("gap-1") }],
    [" .kb-person", { ...row, ...resolveDot("gap-1.5") }],
    [" .kb-avatar", { ...resolveDot("w-5 h-5 rounded-full") }],
    [
      " .kb-placeholder",
      {
        backgroundColor: "var(--color-muted, #d1d5db)",
        ...row,
        justifyContent: "center",
      },
    ],
    [
      " .kb-initial",
      {
        fontSize: "0.625rem",
        fontWeight: 500,
        color: "var(--color-muted-foreground, #4b5563)",
      },
    ],
    [" .kb-name", text],
    [" .kb-meta", { ...row, ...resolveDot("gap-2") }],
    [
      " .kb-due",
      {
        fontSize: "0.75rem",
        ...row,
        ...resolveDot("gap-0.5"),
        color: "var(--color-muted-foreground,#475569)",
      },
    ],
    [" .kb-overdue", { color: "var(--color-destructive,#b91c1c)" }],
    [" .kb-priority", { fontSize: "0.625rem", ...pill }],
    [
      " .kb-expand",
      {
        ...control,
        ...row,
        flexDirection: "column",
        ...resolveDot("gap-3 rounded-lg p-2"),
        width: "100%",
        height: "100%",
        justifyContent: "center",
      },
    ],
    [
      " .kb-expand:hover",
      { backgroundColor: "var(--color-muted, rgba(229,231,235,0.5))" },
    ],
    [
      " .kb-vertical",
      {
        fontSize: "0.875rem",
        fontWeight: 600,
        color: "var(--color-foreground, #374151)",
        letterSpacing: "0.05em",
        writingMode: "vertical-rl",
        textOrientation: "mixed",
      },
    ],
    [
      " .kb-fold-count",
      {
        fontSize: "0.75rem",
        ...resolveDot("px-2 py-1 rounded-full"),
        fontWeight: 500,
      },
    ],
    [" .kb-column", { ...row, ...resolveDot("gap-2"), ...flexible }],
    [
      " .kb-grip",
      {
        flexShrink: 0,
        ...resolveDot("p-0.5 rounded"),
        marginLeft: "-0.25rem",
        cursor: "grab",
        color: muted,
        transition: "background-color 150ms",
      },
    ],
    [" .kb-grip:hover", { backgroundColor: "var(--color-muted, #e5e7eb)" }],
    [" .kb-color", { ...resolveDot("w-3 h-3 rounded-full"), flexShrink: 0 }],
    [
      " .kb-input",
      {
        ...flexible,
        ...resolveDot("px-2 py-1 rounded"),
        ...title,
        fontWeight: 600,
        backgroundColor: "transparent",
        border: "1px solid var(--color-primary, #6366f1)",
        outline: "none",
      },
    ],
    [
      " .kb-title",
      {
        ...flexible,
        ...title,
        fontWeight: 600,
        ...ellipsis,
        cursor: "default",
        transition: "color 150ms",
      },
    ],
    [" .kb-rename", { cursor: "pointer" }],
    [" .kb-rename:hover", { color: "var(--color-primary, #4f46e5)" }],
    [
      " .kb-title-button",
      {
        font: "inherit",
        color: "inherit",
        textAlign: "inherit",
        background: "none",
        border: 0,
        padding: 0,
        cursor: "pointer",
        width: "100%",
        ...ellipsis,
      },
    ],
    [
      " .kb-count",
      {
        fontSize: "0.75rem",
        ...resolveDot("px-2 py-0.5 rounded-full"),
        flexShrink: 0,
      },
    ],
    [" .kb-actions", { ...row, ...resolveDot("gap-1"), flexShrink: 0 }],
    [" .kb-collapse:hover", { backgroundColor: "var(--color-muted, #e5e7eb)" }],
  ]);
}

// Share one scoped React stylesheet per active Dot configuration across cards and headers.
let current:
  | { version: number; styles: ReturnType<typeof buildStyles> }
  | undefined;
export function kanbanStyles() {
  const version = getDotConfigVersion();
  if (current?.version !== version)
    current = { version, styles: buildStyles() };
  return current.styles;
}
