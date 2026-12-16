"use client";
import { webRecipeStyle } from "../../web-recipe-style";
import { getDotConfigVersion } from "@hua-labs/dot";

import React, { useMemo, useEffect } from "react";
import { useSortable } from "@dnd-kit/sortable";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { mergeStyles, resolveDot } from "../../../hooks/useDotMap";
import { useKanban } from "./KanbanContext";
import { KanbanColumnHeader } from "./KanbanColumnHeader";
import { KanbanCard } from "./KanbanCard";
import { KanbanAddCard } from "./KanbanAddCard";
import type { KanbanColumnProps } from "./types";

// Keyframes ID for animation
const KEYFRAMES_ID = "kanban-column-keyframes";

/**
 * Hook to inject keyframes once
 */
function useColumnKeyframes() {
  useEffect(() => {
    if (document.getElementById(KEYFRAMES_ID)) return;

    const style = document.createElement("style");
    style.id = KEYFRAMES_ID;
    style.textContent = `
      @keyframes kanban-column-enter {
        from {
          opacity: 0;
          transform: translateY(12px) scale(0.98);
        }
        to {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
    `;
    document.head.appendChild(style);
  }, []);
}

/**
 * Variant base styles: semantic tokens with no-theme light fallbacks
 */
const columnVariantStyles: Record<string, React.CSSProperties> = {
  default: { backgroundColor: "var(--color-muted, rgba(243,244,246,0.5))" },
  gradient: {
    background:
      "linear-gradient(to bottom, var(--color-muted, #f3f4f6), var(--color-card, #ffffff))",
  },
  outline: {
    backgroundColor: "transparent",
    border: "2px solid var(--color-border, #e5e7eb)",
  },
  elevated: {
    backgroundColor: "var(--color-muted, #f3f4f6)",
    boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)",
  },
};

/**
 * KanbanColumn 컴포넌트
 *
 * @dnd-kit의 useSortable을 사용하여 컬럼 재정렬을 지원합니다.
 * 카드는 SortableContext로 감싸서 세로 정렬을 지원합니다.
 */

export const KanbanColumn = React.forwardRef<HTMLDivElement, KanbanColumnProps>(
  ({ column, cards, index, style, dot: dotProp, className, ...props }, ref) => {
    // Inject keyframes
    useColumnKeyframes();

    const {
      updateColumn,
      deleteColumn,
      variant,
      allowColumnDrag,
      allowAddCard,
      readOnly,
    } = useKanban();

    // Sortable setup for column
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({
      id: column.id,
      disabled: !allowColumnDrag || readOnly,
    });

    // Sortable styles with entrance animation
    const dotStyle = dotProp ? resolveDot(dotProp) : undefined;
    const sortableStyle: React.CSSProperties = mergeStyles(
      {
        transform: CSS.Transform.toString(transform),
        opacity: isDragging ? 0.4 : 1,
        transition,
        animation: isDragging
          ? "none"
          : "kanban-column-enter 0.25s ease-out both",
        animationDelay: isDragging ? "0ms" : `${index * 50}ms`,
      },
      style,
      dotStyle,
    );

    // WIP limit check
    const isAtLimit =
      column.limit !== undefined && cards.length >= column.limit;

    // Card IDs for SortableContext
    const cardIds = useMemo(() => cards.map((c) => c.id), [cards]);

    // Column header actions
    const handleTitleChange = (title: string) => {
      updateColumn(column.id, { title });
    };

    const handleDelete = () => {
      deleteColumn(column.id);
    };

    const handleToggleCollapse = () => {
      updateColumn(column.id, { collapsed: !column.collapsed });
    };

    const version = getDotConfigVersion();
    const sheet = React.useMemo(
      () =>
        webRecipeStyle(
          "kanban-column",
          {
            display: "flex",
            flexDirection: "column",
            ...resolveDot("rounded-xl"),
            ...(columnVariantStyles[variant] ?? columnVariantStyles.elevated),
          },
          [
            [
              ".kb-collapsed",
              { width: "4rem", minWidth: "4rem", maxWidth: "4rem" },
            ],
            [".kb-open", { flexShrink: 0 }],
            [" .kb-lane-pad", resolveDot("px-2 pb-2")],
            [
              " .kb-list",
              {
                flex: 1,
                overflowY: "auto",
                overflowX: "hidden",
                minHeight: "100px",
              },
            ],
            [
              " .kb-empty",
              {
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "5rem",
                fontSize: "0.875rem",
                color: "var(--color-muted-foreground, #9ca3af)",
              },
            ],
            [
              " .kb-limit",
              { fontSize: "0.75rem", textAlign: "center", color: "#d97706" },
            ],
          ],
        ),
      // resolveDot reads mutable configuration outside React.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [version, variant],
    );

    return (
      <div
        ref={setNodeRef}
        role="group"
        aria-label={`${column.title} 컬럼`}
        className={[
          sheet.id,
          column.collapsed ? "kb-collapsed" : "kb-open",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        style={sortableStyle}
        {...props}
      >
        {sheet.resource}
        {/* Column Header */}
        <KanbanColumnHeader
          column={column}
          cardCount={cards.length}
          onTitleChange={!readOnly ? handleTitleChange : undefined}
          onDelete={!readOnly ? handleDelete : undefined}
          onToggleCollapse={handleToggleCollapse}
          dragHandleProps={{
            ...attributes,
            ...listeners,
            style: {
              cursor: allowColumnDrag ? "grab" : "default",
            },
          }}
        />

        {/* Cards Container */}
        {!column.collapsed && (
          <div
            className="kb-lane-pad kb-list"
            role="list"
            aria-label={`${column.title} 카드 목록`}
          >
            <SortableContext
              items={cardIds}
              strategy={verticalListSortingStrategy}
            >
              {cards.map((card, cardIndex) => (
                <KanbanCard key={card.id} card={card} index={cardIndex} />
              ))}
            </SortableContext>

            {/* Empty state */}
            {cards.length === 0 && (
              <div className="kb-empty">카드를 드래그하세요</div>
            )}
          </div>
        )}

        {/* Add Card Button */}
        {!column.collapsed && allowAddCard && !readOnly && !isAtLimit && (
          <div className="kb-lane-pad">
            <KanbanAddCard columnId={column.id} />
          </div>
        )}

        {/* WIP Limit Warning */}
        {!column.collapsed && isAtLimit && (
          <div className="kb-lane-pad kb-limit">
            WIP 제한 도달 ({column.limit}개)
          </div>
        )}
      </div>
    );
  },
);

KanbanColumn.displayName = "KanbanColumn";
