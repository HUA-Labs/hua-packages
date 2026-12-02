import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AdvancedPageTransition } from "../AdvancedPageTransition";

it("omits covered transition defaults when the caller owns the shorthand", () => {
  const html = renderToStaticMarkup(
    <AdvancedPageTransition
      duration={600}
      style={{ transition: "opacity 111ms linear 25ms" }}
    >
      Page
    </AdvancedPageTransition>,
  );

  expect(html).toContain("transition:opacity 111ms linear 25ms");
  expect(html).not.toMatch(
    /transition-(?:property|duration|delay|timing-function):/,
  );
});

it("writes a later duration after the shorthand in the server-rendered style", () => {
  const html = renderToStaticMarkup(
    <AdvancedPageTransition
      style={{
        transition: "opacity 111ms linear 25ms",
        transitionDuration: "222ms",
      }}
    >
      Page
    </AdvancedPageTransition>,
  );

  expect(html).toContain(
    "transition:opacity 111ms linear 25ms;transition-duration:222ms",
  );
});

it("keeps the configured duration for an empty caller shorthand", () => {
  const html = renderToStaticMarkup(
    <AdvancedPageTransition duration={600} style={{ transition: "" }}>
      Page
    </AdvancedPageTransition>,
  );

  expect(html).toContain("transition-duration:600ms");
});

it("applies only the transition declarations after the caller's all reset", () => {
  const html = renderToStaticMarkup(
    <AdvancedPageTransition
      duration={600}
      style={{
        transition: "opacity 111ms linear 25ms",
        all: "unset",
        transitionDuration: "222ms",
      }}
    >
      Page
    </AdvancedPageTransition>,
  );

  expect(html).toContain("all:unset;transition-duration:222ms");
  expect(html).not.toContain("transition:opacity");
  expect(html).not.toContain("transition-timing-function:");
});
