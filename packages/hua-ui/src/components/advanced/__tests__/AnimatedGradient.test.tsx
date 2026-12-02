import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AnimatedGradient } from "../AnimatedGradient";

describe("AnimatedGradient caller styles", () => {
  it("preserves an opaque caller border shorthand in markup over Dot borders", () => {
    const html = renderToStaticMarkup(
      <AnimatedGradient
        type="conic"
        animate={false}
        blur={false}
        dot="border-4 border-solid"
        style={{ border: "var(--gradient-caller-border)" }}
      />,
    );
    expect(html).toContain("border:var(--gradient-caller-border)");
  });
});
