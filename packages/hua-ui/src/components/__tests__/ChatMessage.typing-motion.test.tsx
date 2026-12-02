import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ChatMessage } from "../ChatMessage";

describe("ChatMessage typing motion", () => {
  it("includes its motion CSS and reduced preference in the server-rendered indicator", () => {
    const markup = renderToStaticMarkup(
      <ChatMessage
        message={{
          id: "typing",
          content: "Pending answer",
          role: "assistant",
          timestamp: new Date("2026-01-15T10:30:00Z"),
          isTyping: true,
        }}
        variant="bubble"
        showAvatar={false}
        showTimestamp={false}
      />,
    );

    expect(markup).toContain("@keyframes hua-ui-loading-bounce");
    expect(markup).toContain("prefers-reduced-motion: reduce");
    expect(markup.match(/data-hua-loading-motion=""/g)).toHaveLength(3);
    expect(markup).toContain("hua-ui-loading-bounce 1s infinite");
    expect(markup).not.toContain("Pending answer");
  });
});
