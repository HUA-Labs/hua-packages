import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { explainSDUITree } from "../manifest";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import { SDUIRenderer } from "../SDUIRenderer";
import type { SDUINodeV1 } from "../types";

const icon: SDUINodeV1 = {
  id: "social2",
  type: "Icon",
  props: { name: "github", size: 20 },
  style: {
    source:
      "text-muted-foreground hover:text-foreground cursor-pointer md:p-4 md:opacity-50 group-hover:p-8",
  },
};

describe("registered footer Icon", () => {
  it("forwards resolved styles and an existing legacy wrapper class without forwarding arbitrary props", () => {
    const html = renderToStaticMarkup(
      <SDUIRenderer
        schema={{
          ...icon,
          props: {
            ...icon.props,
            className: "app-icon",
            style: { opacity: 0.75 },
            title: "ignored",
          },
        }}
      />,
    );
    expect(html).toContain('class="app-icon"');
    for (const css of [
      "width:20px",
      "height:20px",
      "cursor:pointer",
      "opacity:0.75",
    ])
      expect(html).toContain(css);
    expect(html).not.toContain("ignored");
    expect(() =>
      renderToStaticMarkup(
        <WebStylesProvider>
          <SDUIRenderer
            schema={{
              id: "legacy",
              type: "Icon",
              props: { dot: 42, className: true, style: "invalid" },
            }}
          />
        </WebStylesProvider>,
      ),
    ).not.toThrow();
  });
  it("distinguishes generated wrapper declarations from independent longhands", () => {
    const source =
      "outline-solid md:outline-4 md:duration-500 from-red-500 to-blue-500 md:bg-gradient-to-r md:bg-blue-500 md:border-t-red-500 md:opacity-50 md:animate-spin";
    const style = {
      outline: "2px solid red",
      transition: "opacity 100ms linear",
      backgroundImage: "none",
      borderBottomColor: "lime",
      animationDuration: "100ms",
    };
    const { result, unmount } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const issues = explainSDUITree(
      { ...icon, props: { ...icon.props, style }, style: { source } },
      { targets: ["web"], resolveWebStyleHost: result.current },
    ).root.issues;
    unmount();
    for (const token of [
      "md:outline-4",
      "md:duration-500",
      "md:bg-gradient-to-r",
      "md:animate-spin",
    ]) {
      expect(issues.find((i) => i.tokens?.includes(token))?.code, token).toBe(
        "dot-web-host-conditional",
      );
    }
    for (const token of [
      "md:bg-blue-500",
      "md:border-t-red-500",
      "md:opacity-50",
    ]) {
      expect(issues.find((i) => i.tokens?.includes(token))?.code, token).toBe(
        "dot-web-host-supported",
      );
    }
  });
  it.each([
    [undefined, undefined, true, true],
    ["horizontal-tb", "ltr", true, false],
    ["horizontal-tb", "rtl", true, false],
    ["vertical-rl", "ltr", false, true],
    ["vertical-lr", "rtl", false, true],
  ] as const)(
    "compares logical edges and gap aliases for %s / %s",
    (writingMode, direction, topBorder, topPadding) => {
      const style = {
        paddingInline: "3px",
        borderBlockStartColor: "lime",
        gridColumnGap: "7px",
        ...(writingMode && { writingMode }),
        ...(direction && { direction }),
      };
      const source =
        "md:p-4 md:pt-4 md:border-t-red-500 md:gap-x-8 md:gap-y-8 md:opacity-50";
      const { result, unmount } = renderHook(
        () => useSDUIWebStyleHost(defaultRegistry, true),
        { wrapper: WebStylesProvider },
      );
      const { issues } = explainSDUITree(
        { ...icon, props: { ...icon.props, style }, style: { source } },
        { targets: ["web"], resolveWebStyleHost: result.current },
      ).root;
      unmount();
      for (const [token, overlaps] of Object.entries({
        "md:p-4": true,
        "md:pt-4": topPadding,
        "md:border-t-red-500": topBorder,
        "md:gap-x-8": true,
        "md:gap-y-8": false,
        "md:opacity-50": false,
      }))
        expect(
          issues.find((issue) => issue.tokens?.includes(token))?.code,
          token,
        ).toBe(
          overlaps ? "dot-web-host-conditional" : "dot-web-host-supported",
        );
    },
  );
  it("classifies Dot against the selected Icon span and its actual CSS eligibility", () => {
    const expected = (
      props: Record<string, unknown>,
      provider = true,
      sheet = true,
      custom = false,
    ) => {
      const { result, unmount } = renderHook(
        () =>
          useSDUIWebStyleHost(
            custom ? { ...defaultRegistry, Icon: () => null } : defaultRegistry,
            sheet,
          ),
        { wrapper: provider ? WebStylesProvider : React.Fragment },
      );
      const issues = explainSDUITree(
        { ...icon, props: { ...icon.props, ...props } },
        { targets: ["web"], resolveWebStyleHost: result.current },
      ).root.issues;
      unmount();
      return Object.fromEntries(
        issues.flatMap((issue) =>
          (issue.tokens ?? []).map((token) => [token, issue.code]),
        ),
      );
    };
    const css = expected({ style: { opacity: 0.75 } });
    expect(css["md:p-4"]).toBe("dot-web-host-supported");
    expect(css["md:opacity-50"]).toBe("dot-web-host-conditional");
    for (const token of ["hover:text-foreground", "group-hover:p-8"])
      expect(css[token]).toBe("dot-web-host-unsupported");
    for (const props of [
      { className: "app-icon" },
      { size: "var(--size)" },
      { style: { color: "revert-layer" } },
    ])
      expect(expected(props)["md:p-4"]).toBe("dot-web-host-unsupported");
    expect(expected({}, false)["md:p-4"]).toBe("dot-web-host-unsupported");
    for (const codes of [
      expected({ size: "{{size}}" }),
      expected({}, true, false),
      expected({}, true, true, true),
    ])
      expect(codes["md:p-4"]).toBe("css-only-prefix-misuse");
  });
});
