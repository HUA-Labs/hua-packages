"use client";

import React from "react";
import { resolveDot } from "../../../hooks/useDotMap";
import { useBlogEditor } from "./BlogEditorContext";
import { useBlogEditorHostStyle } from "./useBlogEditorHostStyle";
import { parseMarkdown } from "./utils/markdown";
import { Prose } from "../../Prose";

/**
 * BlogEditorPreview Props
 */
export interface BlogEditorPreviewProps {
  /** CSS classes on the outer div */
  className?: string;
  /**
   * Receives the original Markdown; the application owns its returned React tree.
   * Strings are React text, not HTML. Any custom innerHTML/URL policy is caller-owned.
   * Without this callback, parseMarkdown escapes raw HTML and validates link URLs.
   */
  renderMarkdown?: (content: string) => React.ReactNode;
  /** dot 유틸리티 스타일 */
  dot?: string;
  /** 인라인 스타일 */
  style?: React.CSSProperties;
}

/**
 * BlogEditorPreview 컴포넌트
 * 마크다운 미리보기
 */
const BlogEditorPreview = React.forwardRef<
  HTMLDivElement,
  BlogEditorPreviewProps
>(({ renderMarkdown, className, dot, style }, ref) => {
  const { formData, activeLanguage, languages, labels } = useBlogEditor();

  const primaryLanguage =
    languages.find((l) => l.isPrimary)?.key || languages[0]?.key;

  // 현재 언어의 콘텐츠, 없으면 기본 언어 콘텐츠
  const title =
    formData.title[activeLanguage] ||
    formData.title[primaryLanguage] ||
    labels.noTitle;
  const content =
    formData.content[activeLanguage] || formData.content[primaryLanguage] || "";

  // 마크다운 렌더링
  const renderedContent = React.useMemo(() => {
    if (renderMarkdown) {
      return renderMarkdown(content);
    }
    // 기본 마크다운 파서 사용
    return <div dangerouslySetInnerHTML={{ __html: parseMarkdown(content) }} />;
  }, [content, renderMarkdown]);

  const { resources, ...host } = useBlogEditorHostStyle(
    resolveDot("p-6"),
    dot,
    className,
    style,
  );

  return (
    <div ref={ref} {...host}>
      {resources}
      <h3 style={resolveDot("text-xl font-bold text-foreground mb-4")}>
        {title}
      </h3>
      <Prose style={{ maxWidth: "none" }}>{renderedContent}</Prose>
    </div>
  );
});

BlogEditorPreview.displayName = "BlogEditorPreview";

export { BlogEditorPreview };
