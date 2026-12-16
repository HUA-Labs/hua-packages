import { PassThrough } from "node:stream";
import { Suspense } from "react";
import { renderToPipeableStream, renderToString } from "react-dom/server.node";
import { render } from "@testing-library/react";
import { createDotConfig } from "@hua-labs/dot";
import { dotFlush, dotReset } from "@hua-labs/dot/class";
import { afterEach, describe, expect, it } from "vitest";
import { Input } from "../Input";
import { Box } from "../Box";
import { WebStylesProvider } from "../WebStylesProvider";

afterEach(() => dotReset());

describe("Box web styles", () => {
  it("keeps hoisted Dot and input rules between reset and utilities", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Box dot="p-4 md:p-8">
          <Input />
        </Box>
      </WebStylesProvider>,
    );
    const rules = Array.from(html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g))
      .map((match) => match[1])
      .filter((css) => css.includes("@layer hua-ui."));
    expect(rules.join("")).toContain("@layer hua-ui.dot {");
    expect(rules.join("")).toContain("@layer hua-ui.dot-defaults {");
    for (const css of rules) {
      expect(css).toMatch(
        /^@layer theme, base, components, utilities;\s*@layer components \{/,
      );
    }
  });

  it("emits one rule bundle per input and request without using the global buffer", () => {
    const tree = (
      <WebStylesProvider>
        {Array.from({ length: 100 }, (_, index) => (
          <Box
            key={index}
            dot="grid gap-4 mb-8"
            classDot="grid-cols-2 md:grid-cols-4"
          />
        ))}
      </WebStylesProvider>
    );
    for (const html of [renderToString(tree), renderToString(tree)]) {
      expect(html.match(/<div/g)).toHaveLength(100);
      expect(html.match(/grid-template-columns: repeat\(2/g)).toHaveLength(1);
      expect(html.match(/gap: 16px/g)).toHaveLength(1);
      expect(html).not.toContain('style="display:grid');
    }
    expect(dotFlush()).toBe("");
  });

  it("preserves legacy output without the provider or when explicit style clears a utility", () => {
    const legacy = renderToString(<Box dot="p-4" />);
    expect(legacy).toContain('style="padding-top:16px;');
    const clears = renderToString(
      <WebStylesProvider>
        <Box dot="p-4" style={{ padding: undefined }} />
      </WebStylesProvider>,
    );
    expect(clears).not.toContain("padding");
    const explicit = renderToString(
      <WebStylesProvider>
        <Box dot="p-4" style={{ padding: 7 }} />
      </WebStylesProvider>,
    );
    expect(explicit).toContain('style="padding-top:7px;');
  });

  it("recompiles existing Box inputs when app tokens are configured after import", () => {
    const tree = (label: string) => (
      <WebStylesProvider>
        <Box
          data-testid="box"
          dot="block print:hidden rounded-lg"
          classDot="tablet:p-8"
        >
          {label}
        </Box>
      </WebStylesProvider>
    );
    const view = render(tree("before"));
    const host = view.getByTestId("box");
    const before = host.className;
    try {
      createDotConfig({
        theme: { borderRadius: { lg: "var(--radius-lg)" } },
        breakpoints: ["tablet"],
        breakpointWidths: { tablet: "840px" },
      });
      view.rerender(tree("after"));
      expect(view.getByTestId("box")).toBe(host);
      expect(host.className).not.toBe(before);
      const html = renderToString(tree("server"));
      expect(html).toContain("border-radius: var(--radius-lg)");
      expect(html).toContain("@media (min-width: 840px)");
      expect(html).not.toContain("display: none");
    } finally {
      createDotConfig();
    }
  });

  it("deduplicates a repeated stylesheet across suspense stream chunks", async () => {
    let ready = false;
    let release: () => void = () => undefined;
    const suspended = new Promise<void>((resolve) => {
      release = () => {
        ready = true;
        resolve();
      };
    });
    function Deferred() {
      if (!ready) throw suspended;
      return (
        <>
          <Box dot="p-4">deferred</Box>
          <Box dot="m-8">new style</Box>
        </>
      );
    }
    let shell = "";
    const stream = await new Promise<string>((resolve, reject) => {
      const output = new PassThrough();
      let html = "";
      output.on("data", (chunk: Buffer) => {
        html += chunk.toString();
        if (!ready) shell = html;
      });
      output.on("end", () => resolve(html));
      output.on("error", reject);
      const { pipe } = renderToPipeableStream(
        <html>
          <head />
          <body>
            <WebStylesProvider>
              <Box dot="p-4">visible</Box>
              <Suspense fallback={<span>loading item</span>}>
                <Deferred />
              </Suspense>
            </WebStylesProvider>
          </body>
        </html>,
        {
          onShellReady() {
            pipe(output);
            setTimeout(release, 20);
          },
          onError: reject,
        },
      );
    });
    expect(shell).toContain("padding: 16px");
    expect(shell).toContain("loading item");
    expect(stream.match(/padding: 16px/g)).toHaveLength(1);
    expect(stream.match(/margin: 32px/g)).toHaveLength(1);
    expect(stream).toContain("deferred");
    expect(dotFlush()).toBe("");
  });

  it("retains the host while switching between CSS and legacy style clears", () => {
    const view = render(
      <WebStylesProvider>
        <Box data-testid="box" dot="p-4" tabIndex={0} />
      </WebStylesProvider>,
    );
    const host = view.getByTestId("box");
    host.focus();
    view.rerender(
      <WebStylesProvider>
        <Box
          data-testid="box"
          dot="p-4"
          style={{ padding: undefined }}
          tabIndex={0}
        />
      </WebStylesProvider>,
    );
    expect(view.getByTestId("box")).toBe(host);
    expect(document.activeElement).toBe(host);
  });

  it("isolates internal composition variables across the dot and classDot layers", () => {
    const html = renderToString(
      <WebStylesProvider>
        <Box dot="block" classDot="focus-visible:ring-2" />
      </WebStylesProvider>,
    );
    expect(html).toContain("--dot-c-dot-ring: initial");
    expect(html).toContain("--dot-c-dot-compat-ring-width: 2px");
    expect(html).not.toContain("--dot-c-ring-width");
  });
});
