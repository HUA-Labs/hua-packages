import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Timeline } from "../Timeline";

describe("Timeline active motion", () => {
  it.each(["vertical", "horizontal"] as const)(
    "includes the active indicator's CSS in %s server markup",
    (orientation) => {
      const markup = renderToStaticMarkup(
        <Timeline
          orientation={orientation}
          items={[
            { id: "done", title: "Done", status: "completed" },
            { id: "active", title: "Working", status: "active" },
          ]}
        />,
      );

      expect(markup).toContain("@keyframes hua-ui-loading-pulse");
      expect(markup).toContain("prefers-reduced-motion: reduce");
      expect(markup.match(/data-hua-loading-motion=""/g)).toHaveLength(1);
      expect(markup).toContain("hua-ui-loading-pulse 2s");
      expect(markup.match(/role="listitem"/g)).toHaveLength(2);
    },
  );
});
