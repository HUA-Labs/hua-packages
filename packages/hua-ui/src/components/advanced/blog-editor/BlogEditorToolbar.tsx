"use client";

import React, { useCallback } from "react";
import { resolveDot } from "../../../hooks/useDotMap";
import { Icon } from "../../Icon";
import { useBlogEditor } from "./BlogEditorContext";
import { useBlogEditorHostStyle } from "./useBlogEditorHostStyle";
import { insertMarkdown } from "./utils/markdown";
import type { ToolbarItem } from "./types";

/**
 * BlogEditorToolbar Props
 */
export interface BlogEditorToolbarProps {
  /** CSS classes on the outer div */
  className?: string;
  /** textarea ref / textarea reference */
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  /** dot 유틸리티 스타일 */
  dot?: string;
  /** 인라인 스타일 */
  style?: React.CSSProperties;
}

/**
 * 툴바 아이템 정의 / Toolbar item definitions
 */
const TOOLBAR_ITEMS: ToolbarItem[] = [
  {
    icon: "bold",
    label: "bold",
    markdown: { before: "**", after: "**" },
  },
  {
    icon: "italic",
    label: "italic",
    markdown: { before: "*", after: "*" },
  },
  {
    icon: "strikethrough",
    label: "strikethrough",
    markdown: { before: "~~", after: "~~" },
  },
  {
    icon: "heading",
    label: "heading",
    markdown: { before: "## ", after: "" },
  },
  {
    icon: "link",
    label: "link",
    markdown: { before: "[", after: "](url)" },
  },
  {
    icon: "image",
    label: "image",
    markdown: { before: "![alt](", after: ")" },
  },
  {
    icon: "code",
    label: "code",
    markdown: { before: "`", after: "`" },
  },
  {
    icon: "fileCode",
    label: "codeBlock",
    markdown: { before: "```\n", after: "\n```" },
  },
  {
    icon: "quote",
    label: "quote",
    markdown: { before: "> ", after: "" },
  },
  {
    icon: "list",
    label: "list",
    markdown: { before: "- ", after: "" },
  },
  {
    icon: "listOrdered",
    label: "orderedList",
    markdown: { before: "1. ", after: "" },
  },
  {
    icon: "minus",
    label: "horizontalRule",
    markdown: { before: "\n---\n", after: "" },
  },
];

/**
 * BlogEditorToolbar 컴포넌트
 * 마크다운 포맷팅 툴바
 */
const BlogEditorToolbar = React.forwardRef<
  HTMLDivElement,
  BlogEditorToolbarProps
>(({ textareaRef, className, dot, style }, ref) => {
  const {
    labels,
    activeLanguage,
    updateMultilingualField,
    formData,
    features,
  } = useBlogEditor();

  const handleInsert = useCallback(
    (item: ToolbarItem) => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const { selectionStart, selectionEnd } = textarea;
      const currentContent = formData.content[activeLanguage] || "";

      const { text: newText, cursorPosition } = insertMarkdown(
        currentContent,
        selectionStart,
        selectionEnd,
        item.markdown.before,
        item.markdown.after,
      );

      updateMultilingualField("content", activeLanguage, newText);

      // 커서 위치 복원
      requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(cursorPosition, cursorPosition);
      });
    },
    [textareaRef, formData, activeLanguage, updateMultilingualField],
  );

  const { resources, ...host } = useBlogEditorHostStyle(
    resolveDot("flex flex-wrap gap-1 px-4 py-2 border-b border-border bg-muted"),
    features.enableMarkdownToolbar ? dot : undefined,
    className,
    style,
  );

  if (!features.enableMarkdownToolbar) {
    return null;
  }

  return (
    <div ref={ref} {...host} role="group" aria-label="마크다운 서식">
      {resources}
      {TOOLBAR_ITEMS.map((item) => (
        <button
          key={item.icon}
          type="button"
          onClick={() => handleInsert(item)}
          style={resolveDot(
            "p-2 text-muted-foreground transition-colors rounded",
          )}
          title={labels[item.label as keyof typeof labels] || item.label}
          aria-label={labels[item.label as keyof typeof labels] || item.label}
        >
          <Icon
            name={item.icon as Parameters<typeof Icon>[0]["name"]}
            size={16}
          />
        </button>
      ))}
    </div>
  );
});

BlogEditorToolbar.displayName = "BlogEditorToolbar";

export { BlogEditorToolbar };
