import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import { explainSDUITree } from "../manifest";
import { SDUIRenderer } from "../SDUIRenderer";
import type { SDUINodeV1 } from "../types";

const source = "p-4 md:p-8";
afterEach(cleanup);

describe.each(["Drawer", "BottomSheet"])(
  "registered V1 %s panel diagnostics",
  (host) => {
    const node: SDUINodeV1 = {
      id: "drawer",
      type: host,
      props: {
        triggerLabel: "Open synthetic panel",
        "data-testid": "wrapper",
        style: { paddingLeft: 11 },
      },
      style: { source },
      children: "Synthetic panel body",
    };

    function explain(
      input = node,
      provider = true,
      custom = false,
      stylesheet?: boolean,
    ) {
      const registry = custom
        ? { ...defaultRegistry, [host]: () => <div /> }
        : defaultRegistry;
      const wrapper = provider ? WebStylesProvider : React.Fragment;
      const hook = renderHook(() => useSDUIWebStyleHost(registry, stylesheet), {
        wrapper,
      });
      const result = explainSDUITree(input, {
        targets: ["web"],
        resolveWebStyleHost: hook.result.current,
      });
      hook.unmount();
      return result.root.issues;
    }

    it.each([true, false])(
      "opens the actual panel with provider=%s and keeps wrapper style separate",
      async (provider) => {
        Object.defineProperty(window, "innerWidth", {
          configurable: true,
          value: 900,
        });
        const view = (
          <SDUIRenderer
            schema={{ schemaVersion: "1.0.0", id: "page", root: node }}
          />
        );
        render(provider ? <WebStylesProvider>{view}</WebStylesProvider> : view);
        expect(screen.queryByRole("dialog")).toBeNull();
        fireEvent.click(
          screen.getByRole("button", { name: "Open synthetic panel" }),
        );
        const panel = await screen.findByRole("dialog");
        const wrapper = screen.getByTestId("wrapper");
        expect(wrapper.style.display).toBe("contents");
        expect(wrapper.style.paddingLeft).toBe("11px");
        expect(wrapper.contains(panel)).toBe(host === "BottomSheet"); // Default sheet is non-modal/nested; Drawer is portaled.
        for (const [width, padding] of [
          [900, "32px"],
          [390, "16px"],
          [900, "32px"],
        ] as const) {
          act(() => {
            Object.defineProperty(window, "innerWidth", {
              configurable: true,
              value: width,
            });
            window.dispatchEvent(new Event("resize"));
          });
          await waitFor(() => expect(panel.style.paddingLeft).toBe(padding));
          expect(panel.style.paddingRight).toBe(padding);
          expect(screen.getByRole("dialog")).toBe(panel);
        }
        const issue = explain(node, provider).find((i) =>
          i.tokens?.includes("md:p-8"),
        );
        expect(issue).toMatchObject({
          code: "dot-web-host-supported",
          message: expect.stringContaining(`${host} panel`),
        });
        expect(issue?.message).toContain("wrapper");
      },
    );

    it.each([
      undefined,
      { paddingLeft: 11 },
      { color: "revert-layer" },
      "{{ wrapperStyle }}",
      { padding: "{{ padding }}" },
    ])("does not apply wrapper style %j to panel capability", (style) => {
      const issues = explain({ ...node, props: { ...node.props, style } });
      expect(issues.find((i) => i.tokens?.includes("md:p-8"))?.code).toBe(
        "dot-web-host-supported",
      );
    });

    it.each([true, false])(
      "does not invent hover or dark observation with provider=%s",
      (provider) => {
        const issues = explain(
          { ...node, style: { source: "p-4 hover:p-8 dark:p-8 md:hover:p-8" } },
          provider,
          false,
          true,
        );
        for (const token of ["hover:p-8", "dark:p-8", "md:hover:p-8"])
          expect(issues.find((i) => i.tokens?.includes(token))?.code).toBe(
            "dot-web-host-unsupported",
          );
      },
    );

    it("evaluates gradient direction in the opened panel's full source", async () => {
      const input = {
        ...node,
        style: {
          source: "p-4 md:p-8 from-red-500 to-blue-500 md:bg-gradient-to-r",
        },
      };
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value: 390,
      });
      render(
        <WebStylesProvider>
          <SDUIRenderer
            schema={{
              schemaVersion: "1.0.0",
              id: "gradient-page",
              root: input,
            }}
          />
        </WebStylesProvider>,
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Open synthetic panel" }),
      );
      const panel = await screen.findByRole("dialog");
      for (const [width, direction] of [
        [390, "to bottom"],
        [900, "to right"],
        [390, "to bottom"],
      ] as const) {
        act(() => {
          Object.defineProperty(window, "innerWidth", {
            configurable: true,
            value: width,
          });
          window.dispatchEvent(new Event("resize"));
        });
        await waitFor(() => {
          // CSSOM may omit the default "to bottom" direction when serializing.
          if (direction === "to bottom")
            expect(panel.style.backgroundImage).toMatch(
              /^linear-gradient\((?:to bottom,|rgb\()/,
            );
          else
            expect(panel.style.backgroundImage).toContain(
              "linear-gradient(to right,",
            );
        });
        expect(screen.getByRole("dialog")).toBe(panel);
      }
      expect(
        explain(input).find((i) => i.tokens?.includes("md:bg-gradient-to-r"))
          ?.code,
      ).toBe("dot-web-host-supported");
    });

    it.each([
      {
        source: "md:bg-gradient-to-r",
        token: "md:bg-gradient-to-r",
        code: "unsupported",
      },
      {
        source: "p-4 md:p-8 md:bg-gradient-to-r",
        token: "md:bg-gradient-to-r",
        code: "unsupported",
      },
      {
        source: "from-red-500 to-blue-500 md:bg-gradient-to-invalid",
        token: "md:bg-gradient-to-invalid",
        code: "unsupported",
      },
      {
        source: "from-red-500 to-blue-500 hover:bg-gradient-to-r",
        token: "hover:bg-gradient-to-r",
        code: "unsupported",
      },
      {
        source: "from-red-500 to-blue-500 dark:bg-gradient-to-r",
        token: "dark:bg-gradient-to-r",
        code: "unsupported",
      },
      {
        source:
          "from-red-500 to-blue-500 md:bg-gradient-to-r md:bg-gradient-to-l",
        token: "md:bg-gradient-to-r",
        code: "unsupported",
      },
      {
        source:
          "from-red-500 to-blue-500 md:bg-gradient-to-r md:bg-gradient-to-r",
        token: "md:bg-gradient-to-r",
        code: "supported",
      },
    ])(
      "requires the actual contribution of $token in $source",
      ({ source, token, code }) => {
        const issues = explain({ ...node, style: { source } });
        expect(issues.find((i) => i.tokens?.includes(token))?.code).toBe(
          `dot-web-host-${code}`,
        );
      },
    );

    it.each([false, true])(
      "counts a gradient stop only when it contributes panel CSS (from=%s)",
      async (withFrom) => {
        const input = {
          ...node,
          style: {
            source: `p-4 md:p-8 ${withFrom ? "from-red-500 " : ""}md:to-blue-500`,
          },
        };
        Object.defineProperty(window, "innerWidth", {
          configurable: true,
          value: 900,
        });
        render(
          <WebStylesProvider>
            <SDUIRenderer
              schema={{ schemaVersion: "1.0.0", id: "stop-page", root: input }}
            />
          </WebStylesProvider>,
        );
        fireEvent.click(
          screen.getByRole("button", { name: "Open synthetic panel" }),
        );
        const panel = await screen.findByRole("dialog");
        await waitFor(() => expect(panel.style.paddingRight).toBe("32px"));
        if (withFrom) {
          expect(panel.style.backgroundImage).toContain("linear-gradient(");
          expect(panel.style.backgroundImage).toContain("rgb(202, 44, 34)");
          expect(panel.style.backgroundImage).toContain("rgb(0, 121, 177)");
        } else {
          expect(panel.style.backgroundImage).toBe("");
          expect(panel.style.getPropertyValue("background-image")).toBe("");
        }
        expect(
          explain(input).find((i) => i.tokens?.includes("md:to-blue-500"))
            ?.code,
        ).toBe(
          withFrom ? "dot-web-host-supported" : "dot-web-host-unsupported",
        );
      },
    );

    it("does not mistake another internal gradient part for emitted CSS", () => {
      const issues = explain({
        ...node,
        style: { source: "p-4 md:p-8 md:via-green-500" },
      });
      expect(
        issues.find((i) => i.tokens?.includes("md:via-green-500"))?.code,
      ).toBe("dot-web-host-unsupported");
    });

    it("leaves reduced-motion duration priority conditional", () => {
      const issues = explain({ ...node, style: { source: "md:duration-500" } });
      expect(
        issues.find((i) => i.tokens?.includes("md:duration-500")),
      ).toMatchObject({
        code: "dot-web-host-conditional",
        message: expect.stringContaining("reduced-motion"),
      });
    });

    it("does not attribute the default panel to a same-named custom adapter", () => {
      expect(
        explain(node, true, true).find((i) => i.tokens?.includes("md:p-8"))
          ?.code,
      ).toBe("css-only-prefix-misuse");
    });

    it("does not resolve a bound Dot source without render data", () => {
      const issues = explain({
        ...node,
        style: { source: "md:p-{{ amount }}" },
      });
      expect(issues.some((i) => i.code === "dot-web-host-supported")).toBe(
        false,
      );
    });
  },
);
