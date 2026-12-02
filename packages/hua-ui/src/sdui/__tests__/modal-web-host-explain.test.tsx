import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import { explainSDUITree } from "../manifest";
import { SDUIRenderer } from "../SDUIRenderer";
import type { SDUINodeV1 } from "../types";

const node: SDUINodeV1 = {
  id: "modal",
  type: "Modal",
  props: {
    triggerLabel: "Open synthetic modal",
    title: "Synthetic title",
    "data-testid": "wrapper",
    style: { paddingLeft: 11 },
  },
  style: { source: "p-4 md:p-8 hover:opacity-80" },
  children: "Synthetic body",
};
afterEach(cleanup);
function explain(
  input = node,
  provider = true,
  stylesheet: boolean | undefined = true,
  custom = false,
) {
  const registry = custom
    ? { ...defaultRegistry, Modal: () => <div /> }
    : defaultRegistry;
  const hook = renderHook(() => useSDUIWebStyleHost(registry, stylesheet), {
    wrapper: provider ? WebStylesProvider : React.Fragment,
  });
  const result = explainSDUITree(input, {
    targets: ["web"],
    resolveWebStyleHost: hook.result.current,
  });
  hook.unmount();
  return result.root.issues;
}
function tokenCode(input = node, token = "md:p-8", provider = true) {
  return explain(input, provider).find((i) => i.tokens?.includes(token))?.code;
}

describe("registered V1 Modal root diagnostics", () => {
  it.each([true, false])(
    "opens the portaled root separately from wrapper and dialog (provider=%s)",
    async (provider) => {
      const view = (
        <SDUIRenderer
          schema={{ schemaVersion: "1.0.0", id: "page", root: node }}
        />
      );
      render(provider ? <WebStylesProvider>{view}</WebStylesProvider> : view);
      expect(screen.queryByRole("dialog")).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Open synthetic modal" }),
      );
      const panel = await screen.findByRole("dialog");
      const overlay = panel.parentElement!.parentElement!;
      const wrapper = screen.getByTestId("wrapper");
      expect(wrapper.style.display).toBe("contents");
      expect(wrapper.style.paddingLeft).toBe("11px");
      expect(wrapper.contains(panel)).toBe(false);
      expect(overlay.style.paddingLeft).toContain("16px");
      expect(panel.style.paddingLeft).toBe("");
      expect(overlay.style.paddingLeft.includes("var(--hua-inline-")).toBe(
        provider,
      );
      const issue = explain(node, provider).find((i) =>
        i.tokens?.includes("md:p-8"),
      );
      expect(issue?.code).toBe(
        provider ? "dot-web-host-supported" : "dot-web-host-unsupported",
      );
      expect(issue?.message).toContain("overlay");
      expect(issue?.message).toContain("wrapper");
      expect(issue?.message).toContain("dialog");
    },
  );
  it.each([
    undefined,
    { paddingLeft: 11 },
    { color: "revert-layer" },
    "{{ wrapperStyle }}",
    { padding: "{{ padding }}" },
  ])("wrapper style %j cannot opt the overlay out of CSS", (style) => {
    expect(tokenCode({ ...node, props: { ...node.props, style } })).toBe(
      "dot-web-host-supported",
    );
  });
  it("does not forward wrapper state attributes to the overlay selector", () => {
    const input = {
      ...node,
      props: { ...node.props, "data-dot-disabled": "" },
      style: { source: "opacity-80 disabled:opacity-50" },
    };
    expect(tokenCode(input, "disabled:opacity-50")).toBe(
      "dot-web-host-unsupported",
    );
    expect(tokenCode(node, "hover:opacity-80")).toBe("dot-web-host-supported");
  });
  it("maps the actual string opacity fallback, not an assumed numeric value", () => {
    expect(
      tokenCode(
        { ...node, style: { source: "opacity-80 hover:opacity-50" } },
        "hover:opacity-50",
      ),
    ).toBe("dot-web-host-supported");
  });
  it("does not claim responsive observation for the no-provider root", () => {
    expect(tokenCode(node, "md:p-8", false)).toBe("dot-web-host-unsupported");
    expect(tokenCode(node, "hover:opacity-80", false)).toBe(
      "dot-web-host-unsupported",
    );
  });
  it("keeps important source on the actual inline path", () => {
    expect(tokenCode({ ...node, style: { source: "!p-4 md:p-8" } })).toBe(
      "dot-web-host-unsupported",
    );
  });
  it.each([false, undefined])(
    "does not infer stylesheet availability %s",
    (stylesheet) => {
      // Pass undefined explicitly without the helper's default.
      const hook = renderHook(
        () => useSDUIWebStyleHost(defaultRegistry, stylesheet),
        { wrapper: WebStylesProvider },
      );
      expect(hook.result.current(node, node.style!.source!)).toBeUndefined();
      hook.unmount();
    },
  );
  it("does not claim a custom same-name adapter", () => {
    expect(
      explain(node, true, true, true).some(
        (i) => i.code === "dot-web-host-supported",
      ),
    ).toBe(false);
  });
  it("leaves bound source conditional until render data is available", () => {
    expect(
      explain({ ...node, style: { source: "p-4 md:p-{{ amount }}" } }).some(
        (i) => i.code === "dot-web-host-supported",
      ),
    ).toBe(false);
  });
});

describe("Modal overlay CSS ownership and focus selector", () => {
  it.each([
    ["overflow-hidden md:overflow-y-scroll", "conditional"],
    ["overflow-hidden md:overflow-x-scroll", "conditional"],
    ["overflow-x-hidden md:overflow-y-scroll", "supported"],
    ["overflow-y-hidden md:overflow-x-scroll", "supported"],
    ["overflow-hidden md:overflow-scroll", "supported"],
    ["px-4 md:py-8", "supported"],
    ["py-4 md:px-8", "supported"],
    ["p-4 md:py-8", "supported"],
    ["p-4 md:px-8", "supported"],
    ["mx-4 md:my-8", "supported"],
    ["my-4 md:mx-8", "supported"],
    ["m-4 md:my-8", "supported"],
    ["m-4 md:mx-8", "supported"],
  ])("uses actual shorthand/axis owners: %s", (source, result) => {
    expect(
      tokenCode({ ...node, style: { source } }, source.split(" ")[1]),
    ).toBe(`dot-web-host-${result}`);
  });

  it.each([
    ["focus:opacity-50", "unsupported"],
    ["focus-visible:opacity-25", "unsupported"],
    ["hover:opacity-50", "supported"],
    ["focus:hover:opacity-50", "supported"],
    ["hover:focus:opacity-50", "unsupported"],
  ])(
    "uses the projected selector, not the raw variant list: %s",
    (token, result) => {
      expect(
        tokenCode(
          {
            ...node,
            props: { ...node.props, tabIndex: 0 },
            style: { source: `opacity-80 ${token}` },
          },
          token,
        ),
      ).toBe(`dot-web-host-${result}`);
    },
  );

  it("keeps wrapper tabindex and focused dialog distinct from the nonfocusable overlay", async () => {
    const input = {
      ...node,
      props: { ...node.props, tabIndex: 0 },
      style: { source: "opacity-80 focus:opacity-50 focus-visible:opacity-25" },
    };
    render(
      <WebStylesProvider>
        <SDUIRenderer
          schema={{ schemaVersion: "1.0.0", id: "focus-page", root: input }}
        />
      </WebStylesProvider>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Open synthetic modal" }),
    );
    const dialog = await screen.findByRole("dialog");
    const overlay = dialog.parentElement!.parentElement!;
    expect(screen.getByTestId("wrapper").tabIndex).toBe(0);
    expect(overlay.hasAttribute("tabindex")).toBe(false);
    dialog.focus();
    overlay.focus();
    expect(document.activeElement).toBe(dialog);
    expect(overlay.matches(":focus")).toBe(false);
    expect(overlay.matches(":focus-visible")).toBe(false);
    for (const token of ["focus:opacity-50", "focus-visible:opacity-25"])
      expect(tokenCode(input, token)).toBe("dot-web-host-unsupported");
  });
});
