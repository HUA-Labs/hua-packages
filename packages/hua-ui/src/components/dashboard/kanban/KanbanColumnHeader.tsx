"use client";

import React, { useState, useRef, useEffect } from "react";
import { mergeStyles, resolveDot } from "../../../hooks/useDotMap";
import { kanbanStyles } from "./kanban-styles";
import { cardColors } from "../card-colors";
import { Icon } from "../../Icon";
import type { Color } from "../../../lib/types/common";
import type { KanbanColumnHeaderProps } from "./types";

/**
 * Color dot indicator styles (inline, no Tailwind)
 */
const colorDotStyleMap: Record<Color, React.CSSProperties> = {
  blue: { backgroundColor: "#6366f1" },
  purple: { backgroundColor: "#a855f7" },
  green: { backgroundColor: "#22c55e" },
  orange: { backgroundColor: "#f97316" },
  red: { backgroundColor: "#ef4444" },
  indigo: { backgroundColor: "#6366f1" },
  pink: { backgroundColor: "#ec4899" },
  gray: { backgroundColor: "#6b7280" },
  cyan: { backgroundColor: "#06b6d4" },
  primary: { backgroundColor: "var(--color-primary, #06b6d4)" },
};

/**
 * KanbanColumnHeader 컴포넌트
 *
 * 칸반 컬럼의 헤더를 렌더링합니다.
 * 제목 편집, 삭제, 접기/펼치기 기능을 제공합니다.
 */
export const KanbanColumnHeader = React.forwardRef<
  HTMLDivElement,
  KanbanColumnHeaderProps
>(
  (
    {
      column,
      cardCount,
      onTitleChange,
      onDelete,
      onToggleCollapse,
      dragHandleProps,
      dot,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    const parts = kanbanStyles();
    const [isEditing, setIsEditing] = useState(false);
    const [editTitle, setEditTitle] = useState(column.title);
    const inputRef = useRef<HTMLInputElement>(null);
    const titleButtonRef = useRef<HTMLButtonElement>(null);
    const editingRef = useRef(false);
    const returnTitleFocus = useRef(false);

    const color: Color = column.color || "gray";
    const dotStyle = colorDotStyleMap[color];
    const palette = cardColors(color);
    const badgeStyle = {
      backgroundColor: palette.badgeBg,
      color: palette.badgeText,
    };
    const wipBadgeStyle: React.CSSProperties = {
      backgroundColor: "#fef3c7",
      color: "#b45309",
    };

    // Focus input when editing starts
    useEffect(() => {
      if (isEditing && inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select();
      } else if (!isEditing && returnTitleFocus.current) {
        returnTitleFocus.current = false;
        titleButtonRef.current?.focus();
      }
    }, [isEditing]);

    const handleTitleClick = () => {
      if (onTitleChange) {
        editingRef.current = true;
        setIsEditing(true);
        setEditTitle(column.title);
      }
    };

    const handleTitleSubmit = () => {
      if (!editingRef.current) return;
      editingRef.current = false;
      if (editTitle.trim() && editTitle !== column.title) {
        onTitleChange?.(editTitle.trim());
      } else {
        setEditTitle(column.title);
      }
      setIsEditing(false);
    };

    const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.nativeEvent.isComposing || e.keyCode === 229 || e.repeat) return;
      if (e.key === "Enter") {
        returnTitleFocus.current = true;
        e.preventDefault();
        e.stopPropagation();
        handleTitleSubmit();
      } else if (e.key === "Escape") {
        returnTitleFocus.current = true;
        e.preventDefault();
        e.stopPropagation();
        editingRef.current = false;
        setEditTitle(column.title);
        setIsEditing(false);
      }
    };

    // Collapsed state - only show title vertically centered
    if (column.collapsed) {
      return (
        <div
          ref={ref}
          style={mergeStyles(
            {
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
              minHeight: "300px",
              ...resolveDot("py-4 px-2 rounded-xl"),
            },
            resolveDot(dot),
            style,
          )}
          {...props}
          className={[parts.id, className].filter(Boolean).join(" ")}
        >
          {parts.resource}
          {/* Expand button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse?.();
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="kb-expand"
          >
            <Icon name="chevronRight" size={16} />
            <span className="kb-vertical">{column.title}</span>
            <span className="kb-fold-count" style={badgeStyle}>
              {cardCount}
            </span>
          </button>
        </div>
      );
    }

    return (
      <div
        ref={ref}
        style={mergeStyles(
          {
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            ...resolveDot("gap-2 p-3"),
            borderBottom: "1px solid var(--color-border, #e5e7eb)",
          },
          resolveDot(dot),
          style,
        )}
        {...props}
        className={[parts.id, className].filter(Boolean).join(" ")}
      >
        {parts.resource}
        {/* Left: Drag handle + Color indicator + Title */}
        <div className="kb-column">
          {/* Drag handle */}
          {dragHandleProps && (
            <div
              {...dragHandleProps}
              className="kb-grip"
              title="드래그하여 컬럼 이동"
            >
              <Icon name="moreVertical" size={16} />
            </div>
          )}

          {/* Color dot */}
          <div className="kb-color" style={dotStyle} />

          {/* Title */}
          {isEditing ? (
            <input
              ref={inputRef}
              type="text"
              aria-label="컬럼 제목"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={handleTitleSubmit}
              onKeyDown={handleTitleKeyDown}
              className="kb-input"
            />
          ) : (
            <h3 className={onTitleChange ? "kb-title kb-rename" : "kb-title"}>
              {onTitleChange ? (
                <button
                  ref={titleButtonRef}
                  type="button"
                  onClick={handleTitleClick}
                  className="kb-title-button"
                >
                  {column.title}
                </button>
              ) : (
                column.title
              )}
            </h3>
          )}

          {/* Card count badge */}
          <span
            className="kb-count"
            style={
              column.limit && cardCount >= column.limit
                ? wipBadgeStyle
                : badgeStyle
            }
          >
            {cardCount}
            {column.limit && `/${column.limit}`}
          </span>
        </div>

        {/* Right: Actions */}
        <div className="kb-actions">
          {/* Collapse button */}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onToggleCollapse();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="kb-action kb-collapse"
              aria-label="컬럼 접기"
            >
              <Icon name="chevronLeft" size={14} />
            </button>
          )}

          {/* Delete button */}
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onDelete();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="kb-action kb-danger kb-delete-column"
              aria-label="컬럼 삭제"
            >
              <Icon name="delete" size={14} />
            </button>
          )}
        </div>
      </div>
    );
  },
);

KanbanColumnHeader.displayName = "KanbanColumnHeader";
