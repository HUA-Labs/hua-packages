import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Alert } from "../../components/Alert";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { resolveProps } from "../core";
import { explainSDUITree } from "../manifest";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import { SDUIRenderer } from "../SDUIRenderer";
import type { SDUINodeV1 } from "../types";

const source =
  "p-4 md:p-8 hover:opacity-50 border-blue-500 border-2 dark:border-t-red-500 md:border-t-4";
const conditionalTokens = [
  "md:p-8",
  "hover:opacity-50",
  "dark:border-t-red-500",
  "md:border-t-4",
];

function compare(
  props: NonNullable<SDUINodeV1["props"]> = {},
  options: {
    provider?: boolean;
    stylesheet?: boolean;
    custom?: boolean;
    source?: string;
    data?: Record<string, unknown>;
  } = {},
) {
  const node: SDUINodeV1 = {
    id: "synthetic-alert",
    type: "Alert",
    props: {
      variant: "warning",
      role: "status",
      "data-alert-root": "sample",
      title: "Synthetic notice",
      ...props,
    },
    style: { source: options.source ?? source },
    children: "Synthetic message",
  };
  const data = {
    alertStyle: { color: "revert-layer" },
    tone: "revert-layer",
    variant: "warning",
    shadow: "none",
    ...options.data,
  };
  const custom = function Alert({ children }: { children?: React.ReactNode }) {
    return <div data-custom="alert">{children}</div>;
  };
  const registry = options.custom
    ? { ...defaultRegistry, Alert: custom }
    : defaultRegistry;
  let explained = explainSDUITree(node, { targets: ["web"] });
  function Entry() {
    const resolveWebStyleHost = useSDUIWebStyleHost(
      registry,
      options.stylesheet,
    );
    explained = explainSDUITree(node, {
      targets: ["web"],
      resolveWebStyleHost,
    });
    return (
      <SDUIRenderer
        schema={{ schemaVersion: "1.0.0", id: "alert-page", data, root: node }}
        components={registry}
      />
    );
  }
  const wrap = (child: React.ReactNode) =>
    options.provider === false ? (
      child
    ) : (
      <WebStylesProvider>{child}</WebStylesProvider>
    );
  const v1 = renderToStaticMarkup(wrap(<Entry />));
  const direct = renderToStaticMarkup(
    wrap(
      <Alert {...resolveProps(node.props!, data)} dot={node.style?.source}>
        Synthetic message
      </Alert>,
    ),
  );
  const root = (html: string) =>
    html.match(/<div\b[^>]*data-alert-root="sample"[^>]*>/)?.[0] ?? "";
  const issue = (token: string) =>
    explained.root.issues.find((item) => item.tokens?.includes(token));
  return { direct, v1, root, issue };
}

describe("registered Alert Web host diagnostics", () => {
  it("also recognizes the catalog default without an explicit variant", () => {
    const result = compare({ variant: undefined }, { stylesheet: true });
    for (const html of [result.direct, result.v1])
      expect(result.root(html)).toContain("--color-foreground");
    for (const token of conditionalTokens)
      expect(result.issue(token)?.code).toBe("dot-web-host-supported");
  });

  it("matches the installed #3300 root through direct and V1 Alert", () => {
    const result = compare({}, { stylesheet: true });
    for (const html of [result.direct, result.v1]) {
      const root = result.root(html);
      expect(root).toContain('role="status"');
      expect(root).toContain("padding-left:var(");
      expect(root).toContain("border-top-color:var(");
      expect(root).toContain("border-top-width:var(");
      expect(root).not.toContain("opacity:");
      expect(html).toContain("32px");
      expect(html).toContain(":hover:not([data-dot-disabled])");
    }
    for (const token of conditionalTokens)
      expect(result.issue(token)).toMatchObject({
        code: "dot-web-host-supported",
        message: expect.stringContaining("Alert (css)"),
      });
  });

  it("explains Hue's current provider-free preview as static inline, not reactive Dot", () => {
    const result = compare({}, { provider: false, stylesheet: false });
    for (const html of [result.direct, result.v1]) {
      expect(result.root(html)).toContain("padding-left:16px");
      expect(html).not.toContain("--hua-inline-");
    }
    for (const token of conditionalTokens)
      expect(result.issue(token)).toMatchObject({
        code: "dot-web-host-unsupported",
        message: expect.stringContaining("Alert (inline)"),
      });
  });

  it.each([
    { name: "unconfirmed stylesheet", props: {}, options: {} },
    {
      name: "same-named custom",
      props: {},
      options: { custom: true, stylesheet: true },
    },
    {
      name: "whole style binding",
      props: { style: "{{ alertStyle }}" },
      options: { stylesheet: true },
    },
    {
      name: "nested style binding",
      props: { style: { color: "{{ tone }}" } },
      options: { stylesheet: true },
    },
    {
      name: "variant binding",
      props: { variant: "{{ variant }}" },
      options: { stylesheet: true },
    },
    {
      name: "shadow binding",
      props: { shadow: "{{ shadow }}" },
      options: { stylesheet: true },
    },
  ])("does not infer $name", ({ props, options }) => {
    const result = compare(props, options);
    expect(result.issue("md:p-8")?.code).toBe("css-only-prefix-misuse");
    expect(result.issue("dark:border-t-red-500")?.code).toBe(
      "dot-web-host-conditional",
    );
  });

  it("qualifies explicit padding, opacity and caller-owned border together", () => {
    const result = compare(
      {
        style: {
          paddingLeft: 11,
          opacity: 0.75,
          border: "3px dotted rgb(21, 42, 63)",
        },
      },
      { stylesheet: true },
    );
    for (const html of [result.direct, result.v1]) {
      expect(result.root(html)).toContain("padding-left:11px");
      expect(result.root(html)).toContain("opacity:0.75");
      expect(result.root(html)).toContain("border:3px dotted rgb(21, 42, 63)");
    }
    for (const token of conditionalTokens)
      expect(result.issue(token)?.code).toBe("dot-web-host-conditional");
  });

  it.each([
    {
      source: "opacity-80 hover:opacity-50",
      token: "hover:opacity-50",
      inline: "opacity:var(",
      code: "dot-web-host-supported",
    },
    {
      source: "p-[var(--pad)] md:p-8",
      token: "md:p-8",
      inline: "padding:var(",
      code: "dot-web-host-conditional",
    },
  ])(
    "uses the actual inline consumer for $source",
    ({ source, token, inline, code }) => {
      const result = compare({}, { stylesheet: true, source });
      for (const html of [result.direct, result.v1])
        expect(result.root(html)).toContain(inline);
      expect(result.issue(token)?.code).toBe(code);
    },
  );

  it.each(
    [
      { token: "md:gap-x-8", css: "column-gap", axes: ["columnGap"] },
      { token: "md:gap-y-8", css: "row-gap", axes: ["rowGap"] },
      { token: "md:gap-8", css: "gap", axes: ["rowGap", "columnGap"] },
    ].flatMap(({ token, css, axes }) =>
      [undefined, "gap", "rowGap", "columnGap"].map((owner) => ({
        token,
        css,
        owner,
        code:
          owner && (owner === "gap" || axes.includes(owner))
            ? "dot-web-host-conditional"
            : "dot-web-host-supported",
      })),
    ),
  )(
    "matches gap axis priority for $token with owner=$owner",
    ({ token, css, owner, code }) => {
      const style = owner ? { [owner]: "12px" } : undefined;
      const result = compare(
        { style },
        { stylesheet: true, source: `flex ${token}` },
      );
      for (const html of [result.direct, result.v1]) {
        const root = result.root(html);
        expect(root).toMatch(/display:var\(--hua-inline-[^;]+, flex\)/);
        if (owner) {
          const property = owner.replace(
            /[A-Z]/g,
            (letter) => `-${letter.toLowerCase()}`,
          );
          expect(root).toContain(`${property}:12px`);
        } else {
          expect(root).not.toMatch(/(?:gap|row-gap|column-gap):/);
        }
        expect(html).toContain("@media");
        expect(html).toMatch(new RegExp(`${css}:\\s*32px`));
      }
      expect(result.root(result.direct)).toBe(result.root(result.v1));
      expect(result.issue(token)?.code).toBe(code);
    },
  );

  it("does not infer missing inline-owner metadata from a declared Alert host", () => {
    const result = explainSDUITree(
      { id: "declared-alert", type: "Alert", style: { source } },
      {
        targets: ["web"],
        resolveWebStyleHost: () => ({ host: "Alert", mode: "css" }),
      },
    );
    for (const token of conditionalTokens)
      expect(
        result.root.issues.find((issue) => issue.tokens?.includes(token))?.code,
      ).toBe("dot-web-host-conditional");
  });

  it("retains known rollback", () => {
    const result = compare(
      { style: { color: "revert-layer" } },
      { stylesheet: true },
    );
    for (const html of [result.direct, result.v1]) {
      expect(result.root(html)).toContain("color:revert-layer");
      expect(html).not.toContain("--hua-inline-");
    }
    expect(result.issue("md:p-8")?.code).toBe("dot-web-host-unsupported");
  });

  it.each([
    { token: "disabled:hover:opacity-50", present: false, code: "supported" },
    { token: "disabled:hover:opacity-50", present: true, code: "unsupported" },
    { token: "hover:disabled:opacity-50", present: false, code: "unsupported" },
    { token: "hover:disabled:opacity-50", present: true, code: "supported" },
  ])(
    "uses the actual $token selector with presence=$present",
    ({ token, present, code }) => {
      const result = compare(present ? { "data-dot-disabled": "" } : {}, {
        stylesheet: true,
        source: token,
      });
      for (const html of [result.direct, result.v1]) {
        if (present)
          expect(result.root(html)).toContain('data-dot-disabled=""');
        else expect(result.root(html)).not.toContain("data-dot-disabled=");
      }
      expect(result.issue(token)?.code).toBe(`dot-web-host-${code}`);
    },
  );
});
