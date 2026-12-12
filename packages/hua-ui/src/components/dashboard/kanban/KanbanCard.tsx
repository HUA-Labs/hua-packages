"use client";

import { useControlFocus } from "../../useControlFocus";
import { cardColors } from "../card-colors";
import React, { useCallback, useState, useEffect, useMemo } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { mergeStyles, resolveDot } from "../../../hooks/useDotMap";
import { composeRefs } from "../../../lib/Slot";
import { Icon } from "../../Icon";
import { useKanban } from "./KanbanContext";
import type { KanbanCardProps, KanbanPriority } from "./types";

// Keyframes ID for animation
const KEYFRAMES_ID = "kanban-card-keyframes";

function isNestedControl(event: React.SyntheticEvent<HTMLDivElement>): boolean {
  return (
    event.target instanceof Element &&
    event.target !== event.currentTarget &&
    Boolean(
      event.target.closest(
        "button, input, textarea, select, a[href], [contenteditable='true']",
      ),
    )
  );
}

function mergeAriaTokens(
  ...values: Array<string | undefined>
): string | undefined {
  const tokens = values.flatMap(
    (value) => value?.split(/\s+/u).filter(Boolean) ?? [],
  );
  const unique = [...new Set(tokens)];
  return unique.length > 0 ? unique.join(" ") : undefined;
}

/**
 * Hook to inject keyframes once
 */
function useCardKeyframes() {
  useEffect(() => {
    if (document.getElementById(KEYFRAMES_ID)) return;

    const style = document.createElement("style");
    style.id = KEYFRAMES_ID;
    style.textContent = `
      @keyframes kanban-card-enter {
        from {
          opacity: 0;
          transform: translateY(8px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      @keyframes kanban-card-exit {
        from {
          opacity: 1;
          transform: translateX(0) scale(1);
        }
        to {
          opacity: 0;
          transform: translateX(20px) scale(0.95);
        }
      }
    `;
    document.head.appendChild(style);
  }, []);
}

/**
 * Priority 라벨 매핑
 */
const priorityLabels: Record<KanbanPriority, string> = {
  low: "낮음",
  medium: "중간",
  high: "높음",
  urgent: "긴급",
};

/**
 * Priority badge inline styles
 */
const priorityBadgeStyles: Record<KanbanPriority, React.CSSProperties> = {
  urgent: {
    backgroundColor: cardColors("red").badgeBg,
    color: cardColors("red").badgeText,
  },
  high: {
    backgroundColor: cardColors("orange").badgeBg,
    color: cardColors("orange").badgeText,
  },
  medium: {
    backgroundColor: cardColors("indigo").badgeBg,
    color: cardColors("indigo").badgeText,
  },
  low: {
    backgroundColor: "var(--color-muted, #f3f4f6)",
    color: "var(--color-foreground, #374151)",
  },
};

/**
 * Variant base card styles: CSS tokens follow the nearest theme without JS detection
 */
const cardVariantStyles: Record<string, React.CSSProperties> = {
  default: { backgroundColor: "var(--color-card, #ffffff)" },
  gradient: {
    background:
      "linear-gradient(135deg, var(--color-card, #ffffff), var(--color-muted, #f9fafb))",
  },
  outline: {
    backgroundColor: "transparent",
    border: "1px solid var(--color-border, #e5e7eb)",
  },
  elevated: {
    backgroundColor: "var(--color-card, #ffffff)",
    boxShadow: "0 1px 2px 0 rgba(0,0,0,0.05)",
  },
};

/**
 * KanbanCard 컴포넌트
 *
 * @dnd-kit의 useSortable을 사용하여 드래그앤드롭을 지원합니다.
 * 우선순위 표시, 담당자, 마감일 등을 지원합니다.
 */
export const KanbanCard = React.forwardRef<HTMLDivElement, KanbanCardProps>(
  (
    {
      card,
      index,
      isDragging: isDraggingProp = false,
      isOver = false,
      dot,
      style,
      onClick: consumerOnClick,
      onKeyDown: consumerOnKeyDown,
      onMouseDown: consumerOnMouseDown,
      onPointerDown: consumerOnPointerDown,
      onTouchStart: consumerOnTouchStart,
      "aria-describedby": consumerAriaDescribedBy,
      ...props
    },
    ref,
  ) => {
    // Inject keyframes
    useCardKeyframes();
    const focus = useControlFocus();

    const { deleteCard, variant, allowCardDrag, readOnly, onCardClick } =
      useKanban();

    // Sortable setup
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({
      id: card.id,
      disabled: !allowCardDrag || readOnly,
      data: {
        type: "card",
        card,
        columnId: card.columnId,
      },
    });
    const composedRef = useMemo(
      () => composeRefs<HTMLDivElement>(setNodeRef, ref),
      [ref, setNodeRef],
    );
    const sortableListeners = listeners as
      | {
          onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
          onMouseDown?: React.MouseEventHandler<HTMLDivElement>;
          onPointerDown?: React.PointerEventHandler<HTMLDivElement>;
          onTouchStart?: React.TouchEventHandler<HTMLDivElement>;
        }
      | undefined;
    const sortableAriaDescribedBy = attributes["aria-describedby"];
    const ariaDescribedBy = mergeAriaTokens(
      sortableAriaDescribedBy,
      consumerAriaDescribedBy,
    );

    // Sortable styles
    const sortableStyle: React.CSSProperties = {
      transform: CSS.Transform.toString(transform),
      transition,
    };

    const handleClick = useCallback(() => {
      if (!isDragging && !isDraggingProp) {
        onCardClick?.(card);
      }
    }, [card, isDragging, isDraggingProp, onCardClick]);

    const handleRootClick = useCallback(
      (event: React.MouseEvent<HTMLDivElement>) => {
        if (isDragging || isDraggingProp) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        consumerOnClick?.(event);
        if (!event.defaultPrevented) handleClick();
      },
      [consumerOnClick, handleClick, isDragging, isDraggingProp],
    );

    const handleRootKeyDown = useCallback(
      (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.target !== event.currentTarget) {
          consumerOnKeyDown?.(event);
          return;
        }
        sortableListeners?.onKeyDown?.(event);
        const dndOwnedEvent = event.defaultPrevented;
        consumerOnKeyDown?.(event);
        if (dndOwnedEvent) return;
        if (
          !event.defaultPrevented &&
          (!allowCardDrag || readOnly) &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault();
          handleClick();
        }
      },
      [
        allowCardDrag,
        consumerOnKeyDown,
        handleClick,
        readOnly,
        sortableListeners,
      ],
    );

    const handleRootMouseDown = useCallback(
      (event: React.MouseEvent<HTMLDivElement>) => {
        if (!isNestedControl(event)) sortableListeners?.onMouseDown?.(event);
        consumerOnMouseDown?.(event);
      },
      [consumerOnMouseDown, sortableListeners],
    );

    const handleRootPointerDown = useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        if (!isNestedControl(event)) sortableListeners?.onPointerDown?.(event);
        consumerOnPointerDown?.(event);
      },
      [consumerOnPointerDown, sortableListeners],
    );

    const handleRootTouchStart = useCallback(
      (event: React.TouchEvent<HTMLDivElement>) => {
        if (!isNestedControl(event)) sortableListeners?.onTouchStart?.(event);
        consumerOnTouchStart?.(event);
      },
      [consumerOnTouchStart, sortableListeners],
    );

    // Delete animation state
    const [isDeleting, setIsDeleting] = useState(false);
    const deleteTimer = React.useRef<ReturnType<typeof setTimeout> | null>(
      null,
    );
    const deleteOwner = React.useRef({ deleteCard, readOnly, id: card.id });
    deleteOwner.current = { deleteCard, readOnly, id: card.id };
    useEffect(
      () => () => {
        if (deleteTimer.current !== null) clearTimeout(deleteTimer.current);
      },
      [],
    );

    const handleDelete = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        if (deleteTimer.current !== null || readOnly) return;
        setIsDeleting(true);

        // Wait for animation then delete
        const selectedId = card.id;
        deleteTimer.current = setTimeout(() => {
          deleteTimer.current = null;
          setIsDeleting(false);
          const owner = deleteOwner.current;
          if (!owner.readOnly && owner.id === selectedId)
            owner.deleteCard(selectedId);
        }, 200);
      },
      [card.id, readOnly],
    );

    // Format due date
    const formatDueDate = (date: Date | string | undefined): string | null => {
      if (!date) return null;
      const d = typeof date === "string" ? new Date(date) : date;
      const now = new Date();
      const diff = d.getTime() - now.getTime();
      const days = Math.ceil(diff / (1000 * 60 * 60 * 24));

      if (days < 0) return `${Math.abs(days)}일 지남`;
      if (days === 0) return "오늘";
      if (days === 1) return "내일";
      return `${days}일 남음`;
    };

    const dueText = formatDueDate(card.dueDate);
    const isOverdue = card.dueDate && new Date(card.dueDate) < new Date();

    // Base card style
    const variantStyle =
      cardVariantStyles[variant] ?? cardVariantStyles.elevated;

    // Card animation styles
    const animationStyle: React.CSSProperties = {
      animation: isDeleting
        ? "kanban-card-exit 0.2s ease-out forwards"
        : "kanban-card-enter 0.2s ease-out both",
      animationDelay: isDeleting ? "0ms" : `${Math.min(index * 30, 150)}ms`,
    };

    const cardStyle: React.CSSProperties = mergeStyles(
      {
        position: "relative",
        overflowWrap: "anywhere",
        ...resolveDot("rounded-lg p-3 mb-2"),
        cursor: allowCardDrag ? "grab" : "default",
        transition: "all 200ms",
        outline: isOver ? "1px solid var(--color-primary, #6366f1)" : focus.pointer ? "none" : undefined,
      },
      variantStyle,
      isDragging
        ? {
            opacity: 0.5,
            transform: "scale(0.95)",
            boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)",
            zIndex: 50,
          }
        : undefined,
      isDeleting ? { pointerEvents: "none" } : undefined,
      sortableStyle,
      animationStyle,
      resolveDot(dot),
      style,
    );

    return (
      <div
        {...attributes}
        ref={composedRef}
        data-card-id={card.id}
        role="listitem"
        aria-label={card.title}
        aria-describedby={ariaDescribedBy}
        tabIndex={0}
        style={cardStyle}
        {...props}
        onFocus={(event) => {
          focus.enter(event);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          if (event.target === event.currentTarget) focus.leave();
          props.onBlur?.(event);
        }}
        onClick={handleRootClick}
        onKeyDown={handleRootKeyDown}
        onMouseDown={handleRootMouseDown}
        onPointerDown={handleRootPointerDown}
        onTouchStart={handleRootTouchStart}
      >
        {/* Delete button (shown on hover) */}
        {!readOnly && (
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleDelete}
            onFocus={(e) => {
              e.currentTarget.style.opacity = "1";
            }}
            onBlur={(e) => {
              e.currentTarget.style.opacity = e.currentTarget.matches(":hover")
                ? "1"
                : "0";
            }}
            style={{
              position: "absolute",
              ...resolveDot("top-2 right-2 p-1 rounded"),
              opacity: 0,
              border: "none",
              background: "none",
              cursor: "pointer",
              transition: "opacity 150ms, background-color 150ms",
            }}
            aria-label="카드 삭제"
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.opacity = "1";
              (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                "#fee2e2";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.opacity =
                e.currentTarget.matches(":focus") ? "1" : "0";
              (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                "transparent";
            }}
          >
            <Icon
              name="close"
              size={12}
              style={{ color: "var(--color-muted-foreground, #9ca3af)" }}
            />
          </button>
        )}

        {/* Title */}
        <h4
          style={{
            fontSize: "0.875rem",
            fontWeight: 500,
            color: "var(--color-card-foreground, #1f2937)",
            marginTop: 0,
            overflowWrap: "anywhere",
            ...resolveDot("pr-6 mb-1"),
          }}
        >
          {card.title}
        </h4>

        {/* Description */}
        {card.description && (
          <p
            style={
              {
                fontSize: "0.75rem",
                color: "var(--color-muted-foreground, #6b7280)",
                marginTop: 0,
                ...resolveDot("mb-2"),
                overflow: "hidden",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
              } as React.CSSProperties
            }
          >
            {card.description}
          </p>
        )}

        {/* Tags */}
        {card.tags && card.tags.length > 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              ...resolveDot("gap-1 mb-2"),
            }}
          >
            {card.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                style={{
                  fontSize: "0.75rem",
                  ...resolveDot("px-1.5 py-0.5 rounded"),
                  backgroundColor: "var(--color-muted, #f3f4f6)",
                  color: "var(--color-muted-foreground, #4b5563)",
                }}
              >
                {tag}
              </span>
            ))}
            {card.tags.length > 3 && (
              <span
                style={{
                  fontSize: "0.75rem",
                  color: "var(--color-muted-foreground, #9ca3af)",
                }}
              >
                +{card.tags.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Footer: Assignee, Due date, Priority */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            ...resolveDot("mt-2"),
          }}
        >
          {/* Assignee */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              ...resolveDot("gap-1"),
            }}
          >
            {card.assignee && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  ...resolveDot("gap-1.5"),
                }}
              >
                {card.assignee.avatar ? (
                  <img
                    src={card.assignee.avatar}
                    alt={card.assignee.name}
                    style={{ ...resolveDot("w-5 h-5 rounded-full") }}
                  />
                ) : (
                  <div
                    style={{
                      ...resolveDot("w-5 h-5 rounded-full"),
                      backgroundColor: "var(--color-muted, #d1d5db)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.625rem",
                        fontWeight: 500,
                        color: "var(--color-muted-foreground, #4b5563)",
                      }}
                    >
                      {card.assignee.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                <span
                  style={{
                    fontSize: "0.75rem",
                    color: "var(--color-muted-foreground, #6b7280)",
                  }}
                >
                  {card.assignee.name}
                </span>
              </div>
            )}
          </div>

          {/* Due date & Priority */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              ...resolveDot("gap-2"),
            }}
          >
            {dueText && (
              <span
                style={{
                  fontSize: "0.75rem",
                  display: "flex",
                  alignItems: "center",
                  ...resolveDot("gap-0.5"),
                  color: isOverdue
                    ? "var(--color-destructive,#b91c1c)"
                    : "var(--color-muted-foreground,#475569)",
                }}
              >
                <Icon name="clock" size={12} />
                {dueText}
              </span>
            )}
            {card.priority && (
              <span
                style={{
                  fontSize: "0.625rem",
                  ...resolveDot("px-1.5 py-0.5 rounded"),
                  ...priorityBadgeStyles[card.priority],
                }}
              >
                {priorityLabels[card.priority]}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  },
);

KanbanCard.displayName = "KanbanCard";
