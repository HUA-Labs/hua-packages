import { describe, expect, it } from "vitest";
import { parseMarkdown } from "./markdown";

describe("default untrusted Markdown contract", () => {
  it("keeps documented formatting and isolates code from later Markdown parsing", () => {
    const html = parseMarkdown(
      '# Title\n\n**bold** *em* ~~del~~\n\n- first\n- second\n\n> quote\n\n---\n\n`<b>[literal](javascript:alert)</b>`\n\n```html\n<p onclick="x">**literal**</p>\n```\n\nline one\nline two',
    );
    for (const tag of [
      "h1",
      "strong",
      "em",
      "del",
      "ul",
      "li",
      "blockquote",
      "hr",
      "pre",
      "code",
      "br",
    ])
      expect(html).toContain("<" + tag);
    expect(html).toContain('class="text-3xl font-bold mt-6 mb-4"');
    expect(html).toContain("&lt;b&gt;[literal](javascript:alert)&lt;/b&gt;");
    expect(html).toContain(
      "&lt;p onclick=&quot;x&quot;&gt;**literal**&lt;/p&gt;",
    );
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("<p onclick=");
  });

  it("escapes raw HTML and leaves unsupported embedded/ordered syntax inert", () => {
    const html = parseMarkdown(
      '<p onclick="window.probe=1">probe</p>\n<svg onload="x"></svg>\n<iframe src="https://example.test"></iframe>\n\n![alt](https://example.test/a.png)\n\n1. literal\n\n| a | b |\n|---|---|',
    );
    for (const tag of [
      "<svg",
      "<iframe",
      "<img",
      "<ol",
      "<table",
      "<p onclick",
    ])
      expect(html).not.toContain(tag);
    expect(html).toContain("&lt;p onclick=");
    expect(html).toContain("1. literal");
  });

  it("allows normalized supported destinations with compiler attribute encoding", () => {
    for (const destination of [
      "https://example.test/a?x=1&y=2",
      "http://example.test/",
      "mailto:a@example.test",
      "/docs",
      "../docs",
      "docs/a",
      "#section",
      "/a%20b",
      "/100%25",
      "/file%20",
      "https://example.test/search?q=hello%20",
      "%20file",
    ]) {
      const html = parseMarkdown(`[label](${destination})`);
      expect(html, destination).toContain("<a ");
      expect(html).toContain('target="_blank" rel="noopener noreferrer"');
    }
    const quoted = parseMarkdown('[label](<https://example.test/?q="quoted">)');
    expect(quoted).toContain("<a ");
    expect(quoted).not.toContain('href="https://example.test/?q="');
    expect(quoted).not.toContain(" onclick=");
  });

  it("rejects unsupported, control and disguised network/scheme forms", () => {
    for (const destination of [
      "JaVaScRiPt:alert",
      "data:image/png;base64,AAAA",
      "file:///a",
      "vbscript:alert",
      "ftp://example.test",
      "//example.test",
      "%20//hua.invalid",
      "%20javascript%3Aalert",
      "/%2fexample.test",
      "%2f%2fexample.test",
      "%252f%252fexample.test",
      "https%3a%2f%2fexample.test",
      "javascript%3Aalert",
      "java&#x73;cript&colon;alert",
      "jav&#x09;ascript:alert",
      "java%09script:alert",
      "/a%00b",
      "/a%0ab",
      "/a%7fb",
      "/a%250ab",
      "%5c%5cexample.test",
      "/%5cexample.test",
      "java\u0000script:alert",
    ]) {
      const html = parseMarkdown(`[label](${destination})`);
      expect(html, destination).not.toContain("<a ");
      expect(html, destination).toContain("label");
    }
  });
});
