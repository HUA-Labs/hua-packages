import React from "react";
import { compileDotWebStyles } from "@hua-labs/dot/class";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge } from "../../components/Badge";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { resolveProps } from "../core";
import { explainSDUITree } from "../manifest";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import { SDUIRenderer } from "../SDUIRenderer";
import type { SDUINodeV1 } from "../types";

const source = "p-4 md:p-8 border-white dark:border-[#121418]";
const targets = ["web"] as const;

const disabledHostCases = [
  { name: "absent", props: {}, attribute: undefined, code: "unsupported" },
  {
    name: "native disabled only",
    props: { disabled: true },
    attribute: undefined,
    code: "unsupported",
  },
  {
    name: "null",
    props: { "data-dot-disabled": null },
    attribute: undefined,
    code: "unsupported",
  },
  {
    name: "empty literal",
    props: { "data-dot-disabled": "" },
    attribute: "",
    code: "supported",
  },
  {
    name: "false literal (attribute presence, not truthiness)",
    props: { "data-dot-disabled": false },
    attribute: "false",
    code: "supported",
  },
  {
    name: "zero literal",
    props: { "data-dot-disabled": 0 },
    attribute: "0",
    code: "supported",
  },
  {
    name: "binding resolving to present",
    props: { "data-dot-disabled": "{{ disabled }}" },
    data: { disabled: true },
    attribute: "true",
    code: "conditional",
  },
  {
    name: "binding resolving to absent",
    props: { "data-dot-disabled": "{{ disabled }}" },
    data: { disabled: null },
    attribute: undefined,
    code: "conditional",
  },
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
    id: "synthetic-badge",
    type: "Badge",
    props,
    style: { source: options.source ?? source },
    children: "Synthetic badge",
  };
  const data = {
    badgeStyle: { color: "revert-layer" },
    tone: "revert-layer",
    ...options.data,
  };
  const custom = function Badge({ children }: { children?: React.ReactNode }) {
    return <div data-custom="badge">{children}</div>;
  };
  const registry = options.custom
    ? { ...defaultRegistry, Badge: custom }
    : defaultRegistry;
  let explained = explainSDUITree(node, { targets });
  function Entry() {
    const resolveWebStyleHost = useSDUIWebStyleHost(
      registry,
      options.stylesheet,
    );
    explained = explainSDUITree(node, { targets, resolveWebStyleHost });
    return (
      <SDUIRenderer
        schema={{ schemaVersion: "1.0.0", id: "badge-page", data, root: node }}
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
      <Badge {...resolveProps(props, data)} dot={node.style?.source}>
        Synthetic badge
      </Badge>,
    ),
  );
  const issue = (token: string) =>
    explained.root.issues.find((item) => item.tokens?.includes(token));
  return { direct, v1, issue };
}

describe("registered Badge Web host diagnostics", () => {
  it("matches the installed responsive/dark case through direct and V1 Badge", () => {
    const { direct, v1, issue } = compare({}, { stylesheet: true });
    for (const html of [direct, v1]) {
      expect(html).toContain("--hua-inline-");
      expect(html).toContain("padding-left:var(");
      expect(html).toContain("border-color:var(");
      expect(html).toContain("@media");
      expect(html).toContain("32px");
      expect(html).toContain("#121418");
    }
    for (const token of ["md:p-8", "dark:border-[#121418]"]) {
      expect(issue(token)).toMatchObject({
        code: "dot-web-host-supported",
        message: expect.stringContaining("Badge (css)"),
      });
    }
  });

  it("does not promise responsive/dark Dot in the provider-free inline path", () => {
    const { direct, v1, issue } = compare({}, { provider: false });
    for (const html of [direct, v1]) {
      expect(html).toContain("padding-left:16px");
      expect(html).not.toContain("--hua-inline-");
    }
    expect(issue("md:p-8")?.code).toBe("dot-web-host-unsupported");
    expect(issue("dark:border-[#121418]")?.code).toBe(
      "dot-web-host-unsupported",
    );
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
      props: { style: "{{ badgeStyle }}" },
      options: { stylesheet: true },
    },
    {
      name: "nested style binding",
      props: { style: { color: "{{ tone }}" } },
      options: { stylesheet: true },
    },
    {
      name: "unresolved variant",
      props: { variant: "{{ variant }}" },
      options: { stylesheet: true },
    },
  ])("keeps $name conditional", ({ props, options }) => {
    const { issue } = compare(props, options);
    expect(issue("md:p-8")?.code).toBe("css-only-prefix-misuse");
    expect(issue("dark:border-[#121418]")?.code).toBe(
      "dot-web-host-conditional",
    );
  });

  it("preserves explicit style priority and known rollback", () => {
    const explicit = compare(
      { style: { paddingLeft: 11 } },
      { stylesheet: true },
    );
    for (const html of [explicit.direct, explicit.v1])
      expect(html).toContain("padding-left:11px");
    expect(explicit.issue("md:p-8")).toMatchObject({
      code: "dot-web-host-conditional",
      message: expect.stringContaining("explicit style"),
    });
    const rollback = compare(
      { style: { color: "revert-layer" } },
      { stylesheet: true },
    );
    for (const html of [rollback.direct, rollback.v1]) {
      expect(html).toContain("color:revert-layer");
      expect(html).not.toContain("--hua-inline-");
    }
    expect(rollback.issue("md:p-8")?.code).toBe("dot-web-host-unsupported");
  });

  it.each([
    {
      source: "text-xs md:text-xl",
      token: "md:text-xl",
      code: "dot-web-host-conditional",
      inline: "font-size:12px",
    },
    {
      source: "text-[#ca2c22] dark:text-inherit",
      token: "dark:text-inherit",
      code: "dot-web-host-unsupported",
      inline: "color:var(",
    },
    {
      source: "text-[#ca2c22] dark:text-[var(--tone)]",
      token: "dark:text-[var(--tone)]",
      code: "dot-web-host-conditional",
      inline: "color:var(",
    },
    {
      source: "p-[var(--pad)] md:p-8",
      token: "md:p-8",
      code: "dot-web-host-conditional",
      inline: "padding:var(--pad)",
    },
  ])(
    "does not widen mapped support for $source",
    ({ source, token, code, inline }) => {
      const { direct, v1, issue } = compare({}, { stylesheet: true, source });
      for (const html of [direct, v1]) expect(html).toContain(inline);
      expect(issue(token)?.code).toBe(code);
    },
  );

  it("confirms numeric opacity and static color consumers, not unrelated explicit styles", () => {
    const { direct, v1, issue } = compare(
      { style: { borderWidth: 2 } },
      {
        stylesheet: true,
        source:
          "border-white dark:border-[#121418] opacity-80 hover:opacity-50",
      },
    );
    for (const html of [direct, v1]) expect(html).toContain("opacity:var(");
    for (const token of ["dark:border-[#121418]", "hover:opacity-50"]) {
      expect(issue(token)?.code).toBe("dot-web-host-supported");
    }
  });

  it.each(disabledHostCases)(
    "checks disabled selector against the $name V1 host",
    ({ props, data, attribute, code }) => {
      const { direct, v1, issue } = compare(props, {
        stylesheet: true,
        source: "opacity-80 disabled:opacity-50",
        data,
      });
      for (const html of [direct, v1]) {
        // Match the rendered host, not the attribute text in its emitted CSS.
        const host = html.match(/<div\b[^>]*>/)?.[0];
        expect(host).toBeDefined();
        expect(html).toMatch(/\[data-dot-disabled\][^{}]*\{[^}]*:\s*0\.5/);
        expect(host).toContain("opacity:var(");
        if (attribute === undefined)
          expect(host).not.toContain("data-dot-disabled=");
        else expect(host).toContain(`data-dot-disabled="${attribute}"`);
      }
      expect(issue("disabled:opacity-50")).toMatchObject({
        code: `dot-web-host-${code}`,
        ...(code !== "supported"
          ? { message: expect.stringContaining("data-dot-disabled") }
          : {}),
      });
    },
  );

  describe.each([
    {
      token: "disabled:hover:opacity-50",
      selector: ":where(:hover:not([data-dot-disabled]))",
      requiresAttribute: false,
    },
    {
      token: "hover:disabled:opacity-50",
      selector: ":where([data-dot-disabled])",
      requiresAttribute: true,
    },
  ])("composed $token", ({ token, selector, requiresAttribute }) => {
    it.each(disabledHostCases)(
      "matches the compiled selector and $name host",
      ({ props, data, attribute, code }) => {
        const source = `opacity-80 ${token}`;
        const compiled = compileDotWebStyles(source, {
          variantMode: "style-map-inline",
        });
        expect(compiled.css).toContain(selector);
        const { direct, v1, issue } = compare(props, {
          stylesheet: true,
          source,
          data,
        });
        for (const html of [direct, v1]) {
          const host = html.match(/<div\b[^>]*>/)?.[0];
          expect(host).toBeDefined();
          expect(html).toContain(selector);
          expect(host).toContain("opacity:var(");
          if (attribute === undefined)
            expect(host).not.toContain("data-dot-disabled=");
          else expect(host).toContain(`data-dot-disabled="${attribute}"`);
        }
        const expected =
          code === "conditional"
            ? code
            : (attribute !== undefined) === requiresAttribute
              ? "supported"
              : "unsupported";
        expect(issue(token)).toMatchObject({
          code: `dot-web-host-${expected}`,
          ...(expected !== "supported"
            ? { message: expect.stringContaining("data-dot-disabled") }
            : {}),
        });
      },
    );
  });

  it.each([
    {
      property: "borderLeftColor",
      value: "purple",
      css: "border-left-color:purple",
    },
    {
      property: "borderInlineStartColor",
      value: "purple",
      css: "border-inline-start-color:purple",
    },
    {
      property: "borderBlockEndColor",
      value: "purple",
      css: "border-block-end-color:purple",
    },
    {
      property: "borderInlineColor",
      value: "purple",
      css: "border-inline-color:purple",
    },
    {
      property: "borderInlineStart",
      value: "2px solid purple",
      css: "border-inline-start:2px solid purple",
    },
    {
      property: "borderBlock",
      value: "2px solid purple",
      css: "border-block:2px solid purple",
    },
    {
      property: "border",
      value: "2px solid purple",
      css: "border:2px solid purple",
    },
  ])(
    "qualifies explicit $property color priority",
    ({ property, value, css }) => {
      const { direct, v1, issue } = compare(
        { style: { [property]: value } },
        { stylesheet: true, source: "border-white dark:border-[#121418]" },
      );
      for (const html of [direct, v1]) {
        expect(html).toContain("border-color:var(");
        expect(html).toContain(css);
        expect(html.indexOf(css)).toBeGreaterThan(
          html.indexOf("border-color:var("),
        );
      }
      expect(issue("dark:border-[#121418]")).toMatchObject({
        code: "dot-web-host-conditional",
        message: expect.stringContaining("explicit style"),
      });
    },
  );

  it.each(["borderWidth", "borderInlineStartWidth"])(
    "does not hide mapped color support for explicit %s only",
    (property) => {
      const { direct, v1, issue } = compare(
        { style: { [property]: 2 } },
        { stylesheet: true, source: "border-white dark:border-[#121418]" },
      );
      for (const html of [direct, v1])
        expect(html).toContain("border-color:var(");
      expect(issue("dark:border-[#121418]")?.code).toBe(
        "dot-web-host-supported",
      );
    },
  );
});
