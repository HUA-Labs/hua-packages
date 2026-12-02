import React from "react";
import { cleanup, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import { explainSDUITree } from "../manifest";
import { SDUIRenderer } from "../SDUIRenderer";
import { resolveDot } from "../../hooks/useDotMap";
import type { SDUINodeV1 } from "../types";

const node: SDUINodeV1 = {
  id: "divider",
  type: "Divider",
  style: { source: "p-4 md:p-8 hover:opacity-50" },
};
afterEach(cleanup);
function explain(
  input = node,
  provider = true,
  sheet: boolean | undefined = true,
  custom = false,
) {
  const hook = renderHook(
    () =>
      useSDUIWebStyleHost(
        custom
          ? { ...defaultRegistry, Divider: () => <div /> }
          : defaultRegistry,
        sheet,
      ),
    { wrapper: provider ? WebStylesProvider : React.Fragment },
  );
  const result = explainSDUITree(input, {
    targets: ["web"],
    resolveWebStyleHost: hook.result.current,
  });
  hook.unmount();
  return result.root.issues;
}
function code(input = node, token = "md:p-8", provider = true) {
  return explain(input, provider).find((i) => i.tokens?.includes(token))?.code;
}
function view(input = node) {
  return (
    <SDUIRenderer
      schema={{ schemaVersion: "1.0.0", id: "page", root: input }}
    />
  );
}
describe("registered Divider hr styling and diagnostics", () => {
  it.each([true, false])(
    "retains hr, border fallback and provider=%s",
    (provider) => {
      render(
        provider ? <WebStylesProvider>{view()}</WebStylesProvider> : view(),
      );
      const hr = screen.getByRole("separator");
      expect(hr.tagName).toBe("HR");
      expect(hr.style.borderColor).toContain(
        String(resolveDot("border-border").borderColor),
      );
      expect(hr.style.paddingLeft).toContain("16px");
      expect(hr.style.paddingLeft.includes("--hua-inline-")).toBe(provider);
      for (const token of ["md:p-8", "hover:opacity-50"])
        expect(code(node, token, provider)).toBe(
          provider ? "dot-web-host-supported" : "dot-web-host-unsupported",
        );
      expect(explain(node, provider)[0].message).toContain("hr separator");
    },
  );
  it("restores mapped inline values after explicit style is removed", () => {
    const input = {
      ...node,
      props: { style: { paddingRight: 11, borderColor: "red" } },
    };
    const v = render(<WebStylesProvider>{view(input)}</WebStylesProvider>);
    const hr = screen.getByRole("separator");
    expect(hr.style.paddingRight).toBe("11px");
    expect(hr.style.borderColor).toBe("red");
    expect(code(input)).toBe("dot-web-host-conditional");
    v.rerender(<WebStylesProvider>{view()}</WebStylesProvider>);
    expect(screen.getByRole("separator")).toBe(hr);
    expect(hr.style.paddingRight).toContain("--hua-inline-");
  });
  it.each([{ color: "revert-layer" }, { all: "unset" }])(
    "keeps explicit fallback %j",
    (style) => {
      const input = { ...node, props: { style } };
      render(<WebStylesProvider>{view(input)}</WebStylesProvider>);
      expect(screen.getByRole("separator").style.paddingLeft).toBe("16px");
      expect(code(input)).toBe("dot-web-host-unsupported");
    },
  );
  it("keeps independent explicit axis separate", () => {
    expect(
      code(
        {
          ...node,
          style: { source: "px-4 md:py-8" },
          props: { style: { paddingLeft: 11 } },
        },
        "md:py-8",
      ),
    ).toBe("dot-web-host-supported");
  });
  it("does not confuse overflow shorthand and axis variables", () => {
    expect(
      code(
        { ...node, style: { source: "overflow-hidden md:overflow-y-scroll" } },
        "md:overflow-y-scroll",
      ),
    ).toBe("dot-web-host-conditional");
  });
  it.each(["{{ styles }}", { padding: "{{ padding }}" }])(
    "keeps unresolved style %j conditional",
    (style) => {
      expect(code({ ...node, props: { style } })).not.toBe(
        "dot-web-host-supported",
      );
    },
  );
  it("does not identify a same-name custom adapter", () =>
    expect(
      explain(node, true, true, true).some(
        (i) => i.code === "dot-web-host-supported",
      ),
    ).toBe(false));
  it("requires known stylesheet", () =>
    expect(
      explain(node, true, false).some(
        (i) => i.code === "dot-web-host-supported",
      ),
    ).toBe(false));
  it.each([
    [{}, "unsupported"],
    [{ tabIndex: 0 }, "supported"],
    [{ tabIndex: "{{ index }}" }, "conditional"],
  ])("observes hr self-focus eligibility %j", (props, result) => {
    expect(
      code(
        { ...node, props, style: { source: "opacity-80 focus:opacity-50" } },
        "focus:opacity-50",
      ),
    ).toBe(`dot-web-host-${result}`);
  });
  it("uses forwarded data-dot-disabled, not a native hr disabled prop", () => {
    const input = {
      ...node,
      style: { source: "opacity-80 disabled:opacity-50" },
    };
    expect(code(input, "disabled:opacity-50")).toBe("dot-web-host-unsupported");
    expect(
      code(
        { ...input, props: { "data-dot-disabled": "" } },
        "disabled:opacity-50",
      ),
    ).toBe("dot-web-host-supported");
  });
});

describe("Divider final style and DOM authority", () => {
  it.each(["rowGap", "columnGap"] as const)(
    "restores %s after explicit style withdrawal",
    (axis) => {
      const base = {
        ...node,
        style: { source: "grid gap-4 hover:opacity-50" },
      };
      const v = render(
        <WebStylesProvider>
          {view({ ...base, props: { style: { [axis]: 12 } } })}
        </WebStylesProvider>,
      );
      const hr = screen.getByRole("separator");
      expect(hr.style[axis]).toBe("12px");
      v.rerender(<WebStylesProvider>{view(base)}</WebStylesProvider>);
      expect(screen.getByRole("separator")).toBe(hr);
      expect(hr.style.gap).toBe("16px");
      for (const key of ["rowGap", "columnGap"] as const) {
        expect(hr.style[key]).toBe("");
      }
    },
  );
  it("retains base inline gap until the browser activates a condition", () => {
    const input = { ...node, style: { source: "grid gap-4 md:gap-8" } };
    render(<WebStylesProvider>{view(input)}</WebStylesProvider>);
    expect(screen.getByRole("separator").style.gap).toBe("16px");
    expect(code(input, "md:gap-8")).toBe("dot-web-host-supported");
  });
  it("uses the renderer's constraint style after authored style", () => {
    const input = {
      ...node,
      props: { style: { minHeight: 99 } },
      constraints: { minTapTarget: 44, truncate: 1 },
      style: { source: "md:min-h-16 md:overflow-y-scroll md:p-8" },
    };
    render(<WebStylesProvider>{view(input)}</WebStylesProvider>);
    const hr = screen.getByRole("separator");
    expect(hr.style.minHeight).toBe("44px");
    expect(hr.style.overflow).toBe("hidden");
    expect(code(input, "md:min-h-16")).toBe("dot-web-host-conditional");
    expect(code(input, "md:overflow-y-scroll")).toBe(
      "dot-web-host-conditional",
    );
    expect(code(input, "md:p-8")).toBe("dot-web-host-supported");
  });
  it.each([
    [true, "unsupported"],
    [false, "supported"],
    ["{{ blocked }}", "conditional"],
  ] as const)("matches inert %s focus eligibility", (inert, expected) => {
    const input = {
      ...node,
      props: { tabIndex: 0, inert },
      style: { source: "opacity-80 focus:opacity-50" },
    };
    expect(code(input, "focus:opacity-50")).toBe(`dot-web-host-${expected}`);
  });
  it("does not promise hover on an inert hr", () => {
    expect(code({ ...node, props: { inert: true } }, "hover:opacity-50")).toBe(
      "dot-web-host-unsupported",
    );
  });
});

it("does not treat absent normalized gap axes as inline owners", () => {
  expect(
    code({ ...node, style: { source: "grid md:gap-y-8" } }, "md:gap-y-8"),
  ).toBe("dot-web-host-supported");
});

it.each([
  "grid gap-4 sm:gap-y-6 md:gap-8",
  "grid gap-4 sm:gap-x-5 md:gap-8",
  "grid gap-4 md:gap-[var(--pair)]",
])("retains resolved inline gap for %s", (source) => {
  render(
    <WebStylesProvider>
      {view({ ...node, style: { source } })}
    </WebStylesProvider>,
  );
  const hr = screen.getByRole("separator");
  expect(hr.style.gap).toBe("16px");
  expect(hr.style.rowGap).toBe("");
  expect(hr.style.columnGap).toBe("");
  const css = document.head.textContent ?? "";
  expect(css).toContain(
    source.includes("--pair") ? "gap: var(--pair)" : "gap: 32px",
  );
});

it.each(["space-y-4", "space-x-4"])(
  "preserves resolved %s gap with an unrelated condition",
  (source) => {
    render(
      <WebStylesProvider>
        {view({ ...node, style: { source: `${source} hover:opacity-50` } })}
      </WebStylesProvider>,
    );
    const hr = screen.getByRole("separator");
    expect(hr.style[source === "space-y-4" ? "rowGap" : "columnGap"]).toBe(
      "16px",
    );
  },
);
