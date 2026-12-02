import MarkdownIt from "markdown-it";

/**
 * Untrusted Markdown -> generated HTML, synchronously on Node and in browsers.
 * Raw HTML is literal text. This is not a general-purpose HTML sanitizer.
 * Custom BlogEditor renderers retain their own raw-input/output responsibility.
 *
 * Supported: headings, emphasis/strong/del, -/* lists, inline/fenced code,
 * blockquotes, rules, line breaks and validated links. No images/embeds/plugins.
 */
const markdown = new MarkdownIt("zero", {
  html: false,
  breaks: true,
  linkify: false,
  typographer: false,
  highlight: null,
});

// Capture the maintained list rule through its public ruler API before enabling
// other paragraph terminators. Narrow its marker gate, not its parsing logic:
// the old documented list syntax is '-' or '*', not ordered lists or '+'.
markdown.enable("list");
const listRules = markdown.block.ruler.getRules("paragraph");
if (listRules.length !== 1)
  throw new Error("Markdown list configuration drift");
const parseList = listRules[0];
markdown.block.ruler.at(
  "list",
  (state, start, end, silent) => {
    const marker = state.src[state.bMarks[start] + state.tShift[start]];
    return (
      (marker === "-" || marker === "*") && parseList(state, start, end, silent)
    );
  },
  { alt: ["paragraph", "reference", "blockquote"] },
);
markdown.enable([
  "heading",
  "hr",
  "blockquote",
  "fence",
  "newline",
  "escape",
  "entity",
  "backticks",
  "emphasis",
  "strikethrough",
  "link",
]);

const URL_BASE = "https://hua.invalid/";
// The compiler replaces source NUL with U+FFFD before link validation.
// eslint-disable-next-line no-control-regex -- Intentionally reject URL C0/C1 control characters.
const CONTROL_OR_BACKSLASH = /[\u0000-\u001f\u007f-\u009f\\\ufffd]/u;
const ENCODED_BYTES = /(?:%[\da-f]{2})+/gi;
const HAS_ENCODED_BYTE = /%[\da-f]{2}/i;

type LinkKind = "relative" | "http" | "mailto";
function linkKind(value: string, decoded = false): LinkKind | null {
  if (!value || CONTROL_OR_BACKSLASH.test(value)) return null;
  // A decoded comparison may contain a legitimate encoded space at a path/query
  // edge. Classify its trimmed routing meaning, but emit only the original URL.
  const routing = value.trim();
  if (!routing || (!decoded && routing !== value) || routing.startsWith("//"))
    return null;
  try {
    const parsed = new URL(routing, URL_BASE);
    if (/^https?:\/\//i.test(routing))
      return parsed.protocol === "http:" || parsed.protocol === "https:"
        ? "http"
        : null;
    if (/^mailto:/i.test(routing))
      return parsed.protocol === "mailto:" ? "mailto" : null;
    return parsed.origin === new URL(URL_BASE).origin &&
      !/^[a-z][a-z\d+.-]*:/i.test(routing)
      ? "relative"
      : null;
  } catch {
    return null;
  }
}

const compilerValidateLink = markdown.validateLink.bind(markdown);
markdown.validateLink = (normalized) => {
  if (!compilerValidateLink(normalized)) return false;
  const kind = linkKind(normalized);
  if (!kind) return false;
  // Compare encoded routing/control forms too, but NEVER emit a decoded URL.
  // Decode only well-formed byte runs so an encoded literal '%' stays literal.
  let comparison = normalized;
  for (let depth = 0; depth < 8; depth++) {
    if (!HAS_ENCODED_BYTE.test(comparison)) return true;
    try {
      comparison = comparison.replace(ENCODED_BYTES, (run) =>
        decodeURIComponent(run),
      );
    } catch {
      return false;
    }
    if (
      !compilerValidateLink(comparison) ||
      linkKind(comparison, true) !== kind
    )
      return false;
  }
  // Deeply nested/ambiguous encodings are readable text, not active links.
  return !HAS_ENCODED_BYTE.test(comparison);
};

const headingClasses: Record<string, string> = {
  h1: "text-3xl font-bold mt-6 mb-4",
  h2: "text-2xl font-bold mt-6 mb-3",
  h3: "text-2xl font-semibold mt-5 mb-3",
  h4: "text-xl font-semibold mt-5 mb-2",
  h5: "text-lg font-semibold mt-4 mb-2",
  h6: "text-base font-semibold mt-4 mb-2",
};
const fixedClasses: Record<string, string> = {
  bullet_list_open: "list-disc list-inside my-4 space-y-1",
  list_item_open: "ml-4",
  blockquote_open:
    "border-l-4 border-gray-300 dark:border-gray-600 pl-4 my-4 italic text-gray-600 dark:text-gray-400",
  hr: "my-6 border-gray-300 dark:border-gray-600",
  s_open: "text-gray-500",
  link_open:
    "text-cyan-600 hover:text-cyan-700 dark:text-cyan-400 dark:hover:text-cyan-300 underline",
};
for (const name of ["heading_open", ...Object.keys(fixedClasses)]) {
  markdown.renderer.rules[name] = (tokens, index, options, _env, renderer) => {
    const token = tokens[index];
    token.attrJoin(
      "class",
      name === "heading_open" ? headingClasses[token.tag] : fixedClasses[name],
    );
    if (name === "s_open") token.tag = "del";
    if (name === "link_open") {
      token.attrSet("target", "_blank");
      token.attrSet("rel", "noopener noreferrer");
    }
    return renderer.renderToken(tokens, index, options);
  };
}
markdown.renderer.rules.s_close = (tokens, index, options, _env, renderer) => {
  tokens[index].tag = "del";
  return renderer.renderToken(tokens, index, options);
};
markdown.renderer.rules.code_inline = (tokens, index) =>
  `<code class="bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded text-sm">${markdown.utils.escapeHtml(tokens[index].content)}</code>`;
markdown.renderer.rules.fence = (tokens, index) =>
  `<pre class="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 overflow-x-auto my-4"><code class="text-sm">${markdown.utils.escapeHtml(tokens[index].content)}</code></pre>\n`;

/**
 * Convert untrusted Markdown to generated HTML. Raw tags are displayed literally;
 * HTTP(S), mailto, relative paths and fragments are allowed by a fixed URL policy.
 * Protocol-relative, unsupported, control/backslash or ambiguous encoded URLs
 * remain readable without an active link. Errors propagate; no raw-HTML fallback.
 */
export function parseMarkdown(text: string): string {
  if (!text) return "";
  return markdown.render(text);
}

/**
 * 마크다운에서 순수 텍스트만 추출 (미리보기용)
 * Extract plain text from markdown (for preview)
 */
export function stripMarkdown(text: string): string {
  if (!text) return "";

  return (
    text
      // 코드블록 제거
      .replace(/```[\s\S]*?```/g, "")
      // 인라인 코드 제거
      .replace(/`[^`]+`/g, "")
      // 헤딩 마크 제거
      .replace(/^#{1,6}\s+/gm, "")
      // 볼드/이탤릭 마크 제거
      .replace(/\*\*(.+?)\*\*/g, "$1")
      .replace(/\*(.+?)\*/g, "$1")
      .replace(/~~(.+?)~~/g, "$1")
      // 링크에서 텍스트만 추출
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      // 리스트 마크 제거
      .replace(/^[-*]\s+/gm, "")
      // 인용문 마크 제거
      .replace(/^>\s+/gm, "")
      // 수평선 제거
      .replace(/^---+$/gm, "")
      // 연속 공백/줄바꿈 정리
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

/**
 * 마크다운 텍스트 미리보기 (글자수 제한)
 * Markdown text preview (with character limit)
 */
export function getMarkdownPreview(
  text: string,
  maxLength: number = 150,
): string {
  const stripped = stripMarkdown(text);
  if (stripped.length <= maxLength) return stripped;
  return stripped.slice(0, maxLength).trim() + "...";
}

/**
 * 마크다운 삽입 헬퍼
 * Markdown insertion helper
 */
export function insertMarkdown(
  text: string,
  selectionStart: number,
  selectionEnd: number,
  before: string,
  after: string,
): { text: string; cursorPosition: number } {
  const selectedText = text.slice(selectionStart, selectionEnd);
  const beforeText = text.slice(0, selectionStart);
  const afterText = text.slice(selectionEnd);

  const newText = beforeText + before + selectedText + after + afterText;
  const cursorPosition =
    selectionStart + before.length + selectedText.length + after.length;

  return { text: newText, cursorPosition };
}
