"use client";

import React, {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
} from "react";
import { highlight } from "sugar-high";
import { css, python, rust } from "sugar-high/presets";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { useWebStyleRef } from "../hooks/useWebStyleRef";
import { joinWebClassNames } from "../lib/web-classname";
import { hasLayerRollback, useWebDotStyles } from "./DotStyleContext";
import { Icon } from "./Icon";
import compactLayout from "./code-block-compact-layout.json";

function codeCallerClassName(value: unknown): string | undefined {
  if (
    value == null ||
    typeof value === "boolean" ||
    typeof value === "function" ||
    typeof value === "symbol"
  ) {
    return undefined;
  }
  return String(value);
}

function useCodeHostStyle(
  base: React.CSSProperties,
  dot: string | undefined,
  className: string | undefined,
  style: React.CSSProperties | undefined,
) {
  const web = useWebDotStyles(
    hasLayerRollback(style) ? undefined : dot,
    undefined,
    style,
    "style-map-inline",
  );
  const generated = web.hasDotRules ? web.className : undefined;
  const inline = mergeStyles(base, resolveDot(dot));
  if (generated) {
    for (const [property, value] of Object.entries(inline)) {
      if (typeof value !== "string" || property.startsWith("--")) continue;
      const name = property.replace(
        /[A-Z]/g,
        (letter) => `-${letter.toLowerCase()}`,
      );
      Object.assign(inline, {
        [property]: `var(--hua-inline-${generated}-${name}, ${value})`,
      });
    }
  }
  const computed = mergeStyles(inline, style);
  const ref = useWebStyleRef(generated ? computed : undefined);
  return {
    props: {
      ref,
      className: generated
        ? joinWebClassNames(generated, codeCallerClassName(className))
        : className,
      style: computed,
    },
    resources: generated && web.resources,
  };
}

const syntaxPresets = new Map([
  ["css", css],
  ["py", python],
  ["python", python],
  ["rs", rust],
  ["rust", rust],
]);

function highlightCode(code: string, language: string | undefined): string {
  try {
    return highlight(code, syntaxPresets.get(language?.toLowerCase() ?? ""));
  } catch {
    // Incomplete streamed syntax must remain safe, readable literal text.
    return code
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
}

interface WrapPreference {
  wrap: boolean;
  onWrapChange: (wrap: boolean) => void;
  wrapLabel?: string;
}

const WrapContext = React.createContext<WrapPreference | null>(null);

/** Share a controlled reading preference without storing it in the UI library. */
export function CodeBlockWrapProvider({
  children,
  ...value
}: React.PropsWithChildren<WrapPreference>) {
  return <WrapContext.Provider value={value}>{children}</WrapContext.Provider>;
}

function useScrollFade(wrap: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scroller = ref.current;
    if (!scroller || wrap) return;
    const update = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      const offset = Math.abs(scroller.scrollLeft);
      const rtl = getComputedStyle(scroller).direction === "rtl";
      const left = rtl ? max - offset : offset;
      const start = left > 0.5 ? "transparent, black 16px" : "black";
      const end =
        max - left > 0.5 ? "black calc(100% - 16px), transparent" : "black";
      scroller.style.maskImage =
        max > 0 ? `linear-gradient(to right, ${start}, ${end})` : "";
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(scroller);
    if (scroller.firstElementChild)
      observer?.observe(scroller.firstElementChild);
    return () => {
      observer?.disconnect();
      scroller.removeEventListener("scroll", update);
      scroller.style.maskImage = "";
    };
  }, [wrap]);
  return ref;
}

/**
 * CodeBlock 컴포넌트 Props
 */
export interface CodeBlockProps {
  /** 표시할 코드 */
  code: string;
  /** 프로그래밍 언어 (표시용) */
  language?: string;
  /** 파일명 (헤더에 표시) */
  filename?: string;
  /** 줄 번호 표시 여부 */
  showLineNumbers?: boolean;
  /** First line number when displaying a slice of a file. */
  startLine?: number;
  /** Width of the line number column, in digits, across slices of one file. */
  lineNumberColumns?: number;
  /** Hide the header when its title and actions are owned by the surrounding UI. */
  showHeader?: boolean;
  /** Header decoration only. Defaults to mac for default and plain for compact.
   * Ignored when showHeader is false. */
  headerVariant?: "mac" | "plain";
  /** Wrap long source lines while preserving whitespace and source numbering. */
  wrap?: boolean;
  /** Offer a header toggle. Omit wrap for local state or control it with onWrapChange. */
  showWrapToggle?: boolean;
  onWrapChange?: (wrap: boolean) => void;
  /** Accessible name and tooltip for the line wrap toggle. */
  wrapLabel?: string;
  /** 복사 버튼 표시 여부 */
  showCopyButton?: boolean;
  /** 복사 성공 시 콜백 */
  onCopy?: () => void;
  /** 복사 성공 메시지 */
  copySuccessMessage?: string;
  /** 복사 버튼의 접근성 이름/툴팁 (기본: Copy code) */
  copyLabel?: string;
  /** Accessible name of the focusable code region, overriding filename and language. */
  regionLabel?: string;
  /** 기존 프레젠테이션 또는 앱 semantic 토큰을 따르는 간결한 프레젠테이션 */
  variant?: "default" | "compact";
  /** CSS classes on the outer code block container */
  className?: string;
  /** dot 유틸리티 스타일 */
  dot?: string;
  /** 추가 인라인 스타일 */
  style?: React.CSSProperties;
  /** 최대 높이 (스크롤) */
  maxHeight?: string | number;
  /** 테마 (기본: dark) */
  theme?: "dark" | "light";
}

/**
 * CodeBlock 컴포넌트
 *
 * 코드를 표시하고 복사 기능을 제공하는 컴포넌트입니다.
 * Sugar-high를 사용한 신택스 하이라이팅을 지원합니다.
 *
 * @remarks
 * 신택스 하이라이팅을 위해 CSS 파일을 import하세요:
 * ```tsx
 * import '@hua-labs/ui/styles/codeblock.css';
 * ```
 *
 * @example
 * ```tsx
 * // 기본 사용
 * <CodeBlock code="console.log('Hello')" language="javascript" />
 *
 * // 파일명 표시
 * <CodeBlock
 *   code={configCode}
 *   language="typescript"
 *   filename="hua.config.ts"
 * />
 *
 * // Toast와 함께 사용
 * const { addToast } = useToast()
 * <CodeBlock
 *   code={code}
 *   onCopy={() => addToast({ type: 'success', message: 'Copied!' })}
 * />
 * ```
 */
export function CodeBlock({
  code,
  language,
  filename,
  showLineNumbers = false,
  startLine = 1,
  lineNumberColumns,
  showHeader = true,
  wrap: controlledWrap,
  showWrapToggle,
  onWrapChange,
  wrapLabel,
  showCopyButton = true,
  onCopy,
  copySuccessMessage,
  copyLabel = "Copy code",
  regionLabel,
  variant = "default",
  headerVariant = variant === "compact" ? "plain" : "mac",
  className,
  dot: dotProp,
  style,
  maxHeight,
  theme = "dark",
}: CodeBlockProps) {
  const preference = React.useContext(WrapContext);
  const [localWrap, setLocalWrap] = useState(false);
  const shared =
    controlledWrap === undefined && !onWrapChange ? preference : null;
  const wrap = controlledWrap ?? shared?.wrap ?? localWrap;
  const toggleLabel = wrapLabel ?? shared?.wrapLabel ?? "Wrap lines";
  const canToggle =
    (showWrapToggle ?? Boolean(shared || onWrapChange)) &&
    (controlledWrap === undefined || Boolean(onWrapChange));
  const scrollRef = useScrollFade(wrap);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const copied = copiedCode === code;
  const copyVersion = useRef(0);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const version = copyVersion.current;
    setCopiedCode(null);
    return () => {
      copyVersion.current = version + 1;
      if (resetTimer.current !== null) {
        clearTimeout(resetTimer.current);
        resetTimer.current = null;
      }
    };
  }, [code]);

  const handleCopy = useCallback(async () => {
    const version = copyVersion.current;
    try {
      await navigator.clipboard.writeText(code);
      // Feedback belongs to the displayed code, not an older in-flight write.
      if (version === copyVersion.current) {
        setCopiedCode(code);
        if (resetTimer.current !== null) clearTimeout(resetTimer.current);
        resetTimer.current = setTimeout(() => {
          setCopiedCode(null);
          resetTimer.current = null;
        }, 2000);
      }
      onCopy?.();
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  }, [code, onCopy]);

  // HTML token boundaries can turn CR and LF into two rendered newlines. Only
  // normalize the display; clipboard writes always retain the original bytes.
  const displayedCode = useMemo(() => code.replace(/\r\n/g, "\n"), [code]);
  const lines = useMemo(() => displayedCode.split("\n"), [displayedCode]);

  // 신택스 하이라이팅
  const highlightedLines = useMemo(() => {
    return showLineNumbers
      ? lines.map((line) => highlightCode(line, language) || "&nbsp;")
      : [];
  }, [language, lines, showLineNumbers]);

  const highlightedCode = useMemo(
    () => (showLineNumbers ? "" : highlightCode(displayedCode, language)),
    [displayedCode, language, showLineNumbers],
  );

  const isDark = theme === "dark";
  const isCompact = variant === "compact";
  const numberWidth = `${Math.max(
    lineNumberColumns ?? 0,
    String(startLine + lines.length - 1).length,
  )}ch`;

  const outerStyle: React.CSSProperties = isCompact
    ? {
        color: "var(--color-foreground)",
        border: "none",
        ...resolveDot("overflow-hidden relative flex flex-col min-w-0 w-full"),
        ...resolveDot(compactLayout.roles.surface),
      }
    : isDark
      ? {
          backgroundColor: "#0d1117",
          border: "1px solid #30363d",
          borderRadius: "0.5rem",
          overflow: "hidden",
          position: "relative",
        }
      : {
          backgroundColor:
            "color-mix(in srgb, var(--color-muted) 50%, transparent)",
          border: "1px solid var(--color-border)",
          borderRadius: "0.5rem",
          overflow: "hidden",
          position: "relative",
        };

  const headerStyle: React.CSSProperties = isCompact
    ? {
        ...resolveDot("flex items-center justify-between min-h-12"),
        ...resolveDot(compactLayout.roles.header),
        boxSizing: "border-box",
      }
    : isDark
      ? {
          backgroundColor: "#161b22",
          borderBottom: "1px solid #30363d",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0.625rem 1rem",
        }
      : {
          backgroundColor:
            "color-mix(in srgb, var(--color-muted) 30%, transparent)",
          borderBottom: "1px solid var(--color-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0.625rem 1rem",
        };

  // Keep React on a single shorthand when toggling the wrapped padding override.
  const body = resolveDot(compactLayout.roles.codeBody);
  const preStyle: React.CSSProperties = isCompact
    ? {
        ...resolveDot("m-0 min-w-full"),
        padding: `${body.paddingTop} ${body.paddingRight} ${body.paddingBottom} ${body.paddingLeft}`,
        boxSizing: "border-box",
        fontSize: "inherit",
        lineHeight: "inherit",
        color: "var(--color-foreground)",
        whiteSpace: "pre",
        width: "max-content",
      }
    : isDark
      ? {
          padding: "1rem",
          fontSize: "0.875rem",
          lineHeight: "1.75",
          width: "max-content",
          minWidth: "100%",
          boxSizing: "border-box",
          margin: 0,
          whiteSpace: "pre",
          color: "#c9d1d9",
        }
      : {
          padding: "1rem",
          fontSize: "0.875rem",
          lineHeight: "1.75",
          width: "max-content",
          minWidth: "100%",
          boxSizing: "border-box",
          margin: 0,
          whiteSpace: "pre",
          color: "var(--color-foreground)",
        };

  const filenameLabelStyle: React.CSSProperties = isCompact
    ? {
        ...resolveDot(compactLayout.roles.label),
        ...resolveDot("font-medium"),
        color: "var(--color-foreground)",
        overflowWrap: "anywhere",
      }
    : isDark
      ? { fontSize: "0.875rem", fontWeight: 500, color: "#c9d1d9" }
      : {
          fontSize: "0.875rem",
          fontWeight: 500,
          color: "var(--color-foreground)",
        };

  const languageLabelStyle: React.CSSProperties = isCompact
    ? {
        ...resolveDot(compactLayout.roles.label),
        overflowWrap: "anywhere",
      }
    : isDark
      ? {
          fontSize: "0.75rem",
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          color: "#8b949e",
        }
      : {
          fontSize: "0.75rem",
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          color: "var(--color-muted-foreground)",
        };

  const lineNumberStyle: React.CSSProperties = wrap
    ? {
        userSelect: "none",
        flex: `0 0 ${numberWidth}`,
        textAlign: "right",
        marginInlineEnd: "var(--hua-code-gutter-gap, 4px)",
        fontSize: "var(--hua-code-line-number-size, inherit)",
        color: "var(--sh-sign, var(--color-muted-foreground))",
      }
    : isCompact
      ? {
          userSelect: "none",
          ...resolveDot("w-6 mr-2"),
          textAlign: "right",
          flexShrink: 0,
          color: "var(--color-muted-foreground)",
        }
      : isDark
        ? {
            userSelect: "none",
            ...resolveDot("w-8 mr-4"),
            textAlign: "right",
            flexShrink: 0,
            color: "#484f58",
          }
        : {
            userSelect: "none",
            ...resolveDot("w-8 mr-4"),
            textAlign: "right",
            flexShrink: 0,
            color: "var(--color-muted-foreground)",
          };

  const host = useCodeHostStyle(outerStyle, dotProp, className, style);

  return (
    <div
      data-hua-code-theme={theme}
      data-hua-code-variant={variant}
      {...host.props}
    >
      {host.resources}
      {showHeader && (
        <div data-hua-code-header="" style={headerStyle}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              ...resolveDot(isCompact ? "gap-2" : "gap-3"),
              minWidth: 0,
              overflowWrap: "anywhere",
              flex: 1,
            }}
          >
            {/* Traffic lights (macOS 스타일) */}
            {headerVariant === "mac" && (
              <div
                aria-hidden="true"
                style={{
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  ...resolveDot("gap-1.5"),
                }}
              >
                <span
                  style={{
                    width: "0.75rem",
                    height: "0.75rem",
                    borderRadius: "9999px",
                    backgroundColor: "#ff5f56",
                    display: "block",
                  }}
                />
                <span
                  style={{
                    width: "0.75rem",
                    height: "0.75rem",
                    borderRadius: "9999px",
                    backgroundColor: "#ffbd2e",
                    display: "block",
                  }}
                />
                <span
                  style={{
                    width: "0.75rem",
                    height: "0.75rem",
                    borderRadius: "9999px",
                    backgroundColor: "#27c93f",
                    display: "block",
                  }}
                />
              </div>
            )}
            {headerVariant === "plain" && !filename && !language && (
              <span style={languageLabelStyle}>Code</span>
            )}
            {filename && <span style={filenameLabelStyle}>{filename}</span>}
            {language && !filename && (
              <span style={languageLabelStyle}>{language}</span>
            )}
            {language && filename && (
              <span
                style={{
                  ...(isCompact
                    ? languageLabelStyle
                    : {
                        fontSize: "0.75rem",
                        color: isDark
                          ? "#8b949e"
                          : "var(--color-muted-foreground)",
                      }),
                  // Reserve a readable language label beside long filenames.
                  flexShrink: 0,
                  maxWidth: "40%",
                }}
              >
                {language}
              </span>
            )}
          </div>
          {(canToggle || showCopyButton) && (
            <div
              style={{ display: "flex", flexShrink: 0, alignItems: "center" }}
            >
              {canToggle && (
                <button
                  type="button"
                  title={toggleLabel}
                  aria-label={toggleLabel}
                  aria-pressed={wrap}
                  onClick={() => {
                    if (shared) shared.onWrapChange(!wrap);
                    else {
                      if (controlledWrap === undefined) setLocalWrap(!wrap);
                      onWrapChange?.(!wrap);
                    }
                  }}
                  style={{
                    ...resolveDot(compactLayout.roles.copyAction),
                    display: "inline-grid",
                    placeItems: "center",
                    border: 0,
                    cursor: "pointer",
                    color:
                      isDark && !isCompact
                        ? wrap
                          ? "#c9d1d9"
                          : "#8b949e"
                        : wrap
                          ? "var(--color-foreground)"
                          : "var(--color-muted-foreground)",
                    background: wrap
                      ? "color-mix(in srgb, currentColor 12%, transparent)"
                      : "transparent",
                  }}
                >
                  <svg
                    aria-hidden="true"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 5h18M3 11h14a3.5 3.5 0 0 1 0 7h-5m3-3-3 3 3 3M3 18h4" />
                  </svg>
                </button>
              )}
              {showCopyButton && (
                <CopyButton
                  copied={copied}
                  onClick={handleCopy}
                  theme={theme}
                  copySuccessMessage={copySuccessMessage}
                  copyLabel={copyLabel}
                  compact={isCompact}
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* 코드 영역 */}
      <div
        ref={scrollRef}
        data-hua-code-scroll=""
        role={isCompact || canToggle ? "region" : undefined}
        tabIndex={isCompact || canToggle ? 0 : undefined}
        aria-label={
          isCompact || canToggle
            ? regionLabel ||
              filename ||
              (language ? `${language} code` : "Code")
            : undefined
        }
        style={{
          overflow: "auto",
          maxHeight: maxHeight,
          ...(isCompact ? resolveDot("min-w-0") : undefined),
        }}
      >
        <pre
          style={
            wrap
              ? {
                  ...preStyle,
                  boxSizing: "border-box",
                  width: "100%",
                  minWidth: 0,
                  margin: 0,
                  padding: `var(--hua-code-padding, ${preStyle.padding})`,
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                  fontFamily:
                    "var(--hua-code-font-family, ui-monospace, monospace)",
                }
              : preStyle
          }
        >
          {showLineNumbers ? (
            <code
              style={{
                display: "block",
                whiteSpace: wrap ? "pre-wrap" : "pre",
                fontFamily: wrap ? "inherit" : "monospace",
              }}
            >
              {lines.map((_line, i) => (
                <div
                  key={i}
                  data-hua-code-line={startLine + i}
                  style={{ display: "flex" }}
                >
                  <span
                    style={{
                      ...lineNumberStyle,
                      minWidth: numberWidth,
                    }}
                    aria-hidden={isCompact || undefined}
                  >
                    {startLine + i}
                  </span>
                  <span
                    style={wrap ? { flex: 1, minWidth: 0 } : undefined}
                    dangerouslySetInnerHTML={{ __html: highlightedLines[i] }}
                  />
                </div>
              ))}
            </code>
          ) : (
            <code
              style={{
                fontFamily: wrap ? "inherit" : "monospace",
                whiteSpace: wrap ? "pre-wrap" : "pre",
              }}
              dangerouslySetInnerHTML={{ __html: highlightedCode }}
            />
          )}
        </pre>
      </div>
    </div>
  );
}

/**
 * 복사 버튼 컴포넌트 (아이콘만)
 */
function CopyButton({
  copied,
  onClick,
  theme = "dark",
  copySuccessMessage,
  copyLabel,
  compact,
}: {
  copied: boolean;
  onClick: () => void;
  theme?: "dark" | "light";
  copySuccessMessage?: string;
  copyLabel: string;
  compact: boolean;
}) {
  const isDark = theme === "dark";

  const baseStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    ...resolveDot(
      compact ? compactLayout.roles.copyAction : "w-8 h-8 rounded-md",
    ),
    flexShrink: 0,
    transition: "all 200ms",
    border: "none",
    cursor: "pointer",
  };

  const colorStyle: React.CSSProperties = compact
    ? {
        backgroundColor: "transparent",
        color: copied
          ? "var(--color-success)"
          : "var(--color-muted-foreground)",
      }
    : copied
      ? isDark
        ? { backgroundColor: "rgba(34,197,94,0.2)", color: "#86efac" }
        : { backgroundColor: "#dcfce7", color: "#15803d" }
      : isDark
        ? { backgroundColor: "transparent", color: "#8b949e" }
        : {
            backgroundColor: "transparent",
            color: "var(--color-muted-foreground)",
          };

  return (
    <button
      type="button"
      onClick={onClick}
      style={mergeStyles(baseStyle, colorStyle)}
      aria-label={copied ? (copySuccessMessage ?? "Copied") : copyLabel}
      title={copied ? (copySuccessMessage ?? "Copied!") : copyLabel}
    >
      {compact ? (
        <Icon
          name={copied ? "check" : "copy"}
          provider="phosphor"
          size={16}
          aria-hidden
        />
      ) : copied ? (
        <CheckIcon style={{ width: "1rem", height: "1rem" }} />
      ) : (
        <CopyIcon style={{ width: "1rem", height: "1rem" }} />
      )}
    </button>
  );
}

/**
 * 복사 아이콘
 */
function CopyIcon({ style }: { style?: React.CSSProperties }) {
  return (
    <svg
      style={style}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      strokeWidth={2}
    >
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

/**
 * 체크 아이콘
 */
function CheckIcon({ style }: { style?: React.CSSProperties }) {
  return (
    <svg
      style={style}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      strokeWidth={2}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

/**
 * 인라인 코드 컴포넌트
 *
 * 텍스트 내 인라인 코드 표시용
 *
 * @example
 * ```tsx
 * <p>Use the <InlineCode>npm install</InlineCode> command.</p>
 * ```
 */
export function InlineCode({
  children,
  className,
  dot: dotProp,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  dot?: string;
  style?: React.CSSProperties;
}) {
  const host = useCodeHostStyle(
    {
      ...resolveDot("py-0.5 px-1.5 rounded-md"),
      backgroundColor: "var(--color-muted)",
      fontSize: "0.875rem",
      fontFamily: "monospace",
      color: "var(--color-foreground)",
    },
    dotProp,
    className,
    style,
  );
  return (
    <>
      {host.resources}
      <code {...host.props}>{children}</code>
    </>
  );
}
