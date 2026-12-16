"use client";

import React, { useState, useEffect, useRef } from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { Icon } from "./Icon";

/**
 * Bookmark 컴포넌트의 props / Bookmark component props
 * @typedef {Object} BookmarkProps
 * @property {string} id - 북마크 고유 ID / Bookmark unique ID
 * @property {string} [storageKey='bookmarks'] - localStorage 키 / localStorage key
 * @property {boolean} [defaultBookmarked=false] - 기본 북마크 상태 / Default bookmarked state
 * @property {(bookmarked: boolean) => void} [onBookmarkChange] - 북마크 상태 변경 콜백 / Bookmark state change callback
 * @property {'sm' | 'md' | 'lg'} [size='md'] - Bookmark 크기 / Bookmark size
 * @property {'default' | 'filled' | 'outline'} [variant='default'] - Bookmark 스타일 변형 / Bookmark style variant
 * @extends {React.HTMLAttributes<HTMLButtonElement>}
 */
export interface BookmarkProps extends React.HTMLAttributes<HTMLButtonElement> {
  id: string;
  storageKey?: string;
  defaultBookmarked?: boolean;
  /** Reports the failed step without exposing stored values. Retry by pressing again. */
  onStorageError?: (reason: "read" | "invalid" | "write") => void;
  onBookmarkChange?: (bookmarked: boolean) => void;
  size?: "sm" | "md" | "lg";
  variant?: "default" | "filled" | "outline";
  dot?: string;
  style?: React.CSSProperties;
}

function readBookmarks(key: string) {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return "read" as const;
  }
  if (raw === null) return null;
  try {
    const ids: unknown = JSON.parse(raw);
    if (Array.isArray(ids) && ids.every((id) => typeof id === "string")) {
      return ids as string[];
    }
  } catch {
    // Malformed lists must never be treated as empty on the next write.
  }
  return "invalid" as const;
}

/**
 * Bookmark 컴포넌트 / Bookmark component
 *
 * 북마크 기능을 제공하는 버튼 컴포넌트입니다.
 * localStorage에 북마크 상태를 저장하며, 여러 항목의 북마크를 관리할 수 있습니다.
 *
 * Button component that provides bookmark functionality.
 * Saves bookmark state to localStorage and can manage bookmarks for multiple items.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <Bookmark id="article-1" />
 *
 * @example
 * // 상태 변경 감지 / State change detection
 * <Bookmark
 *   id="article-1"
 *   onBookmarkChange={(bookmarked) => console.log(bookmarked)}
 *   variant="filled"
 * />
 *
 * @param {BookmarkProps} props - Bookmark 컴포넌트의 props / Bookmark component props
 * @param {React.Ref<HTMLButtonElement>} ref - button 요소 ref / button element ref
 * @returns {JSX.Element} Bookmark 컴포넌트 / Bookmark component
 */
const Bookmark = React.forwardRef<HTMLButtonElement, BookmarkProps>(
  (
    {
      id,
      storageKey = "bookmarks",
      defaultBookmarked = false,
      onBookmarkChange,
      onStorageError,
      size = "md",
      variant = "default",
      dot: dotProp,
      style,
      ...props
    },
    ref,
  ) => {
    const [isBookmarked, setIsBookmarked] = useState(defaultBookmarked);
    const selection = useRef<{
      id: string;
      storageKey: string;
      seed: boolean;
      loaded: boolean;
    } | null>(null);

    useEffect(() => {
      if (
        selection.current?.id === id &&
        selection.current.storageKey === storageKey
      )
        return;
      const ids = readBookmarks(storageKey);
      const loaded = typeof ids !== "string";
      selection.current = { id, storageKey, seed: defaultBookmarked, loaded };
      // Never carry another list's selection through a failed initial read.
      setIsBookmarked(
        Array.isArray(ids) ? ids.includes(id) : defaultBookmarked,
      );
      if (typeof ids === "string") onStorageError?.(ids);
    }, [id, storageKey, defaultBookmarked, onStorageError]);

    const toggleBookmark = () => {
      const ids = readBookmarks(storageKey);
      if (typeof ids === "string") {
        onStorageError?.(ids);
        return;
      }

      // A retry after a failed load must account for an existing saved value.
      const current = selection.current;
      const previous =
        current?.loaded === false
          ? (ids?.includes(id) ?? current.seed)
          : isBookmarked;
      const next = !previous;
      const remaining = (ids ?? []).filter((item) => item !== id);
      if (next) remaining.push(id);

      try {
        window.localStorage.setItem(storageKey, JSON.stringify(remaining));
      } catch {
        onStorageError?.("write");
        return;
      }
      if (current) current.loaded = true;
      setIsBookmarked(next);
      onBookmarkChange?.(next);
    };

    const sizeClasses = {
      sm: "w-6 h-6",
      md: "w-8 h-8",
      lg: "w-10 h-10",
    };

    const variantClasses = {
      default: "text-muted-foreground hover:text-yellow-500 transition-colors",
      filled: "text-yellow-500 hover:text-yellow-600 transition-colors",
      outline:
        "border border-border text-muted-foreground hover:text-yellow-500 hover:border-yellow-500 transition-colors rounded",
    };

    return (
      <button
        type="button"
        ref={ref}
        aria-pressed={isBookmarked}
        onClick={toggleBookmark}
        style={mergeStyles(
          resolveDot(
            "flex items-center justify-center transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-yellow-500 focus-visible:ring-offset-2",
          ),
          resolveDot(sizeClasses[size]),
          resolveDot(variantClasses[variant]),
          resolveDot(dotProp),
          style,
        )}
        {...props}
      >
        <Icon
          name="star"
          weight={isBookmarked ? "fill" : "regular"}
          dot={
            isBookmarked
              ? "transition-all duration-200 fill-current"
              : "transition-all duration-200"
          }
        />
      </button>
    );
  },
);

Bookmark.displayName = "Bookmark";

export { Bookmark };
