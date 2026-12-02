import React from "react";
import { act } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useWindowSize } from "../useWindowSize";
import { useBreakpoint } from "../useBreakpoint";
import { useDotEnv } from "../useDotEnv";

function serverRender(element: React.ReactElement) {
  vi.stubGlobal("window", undefined);
  vi.stubGlobal("document", undefined);
  try {
    return renderToString(element);
  } finally {
    vi.unstubAllGlobals();
  }
}

afterEach(() => {
  document.documentElement.classList.remove("dark");
  vi.restoreAllMocks();
});

describe("environment hook hydration", () => {
  it.each([
    [
      "window size",
      () => JSON.stringify(useWindowSize({ throttle: 0 })),
      /"width":375/,
    ],
    ["breakpoint", () => String(useBreakpoint()), /^undefined$/],
    ["dot environment", () => JSON.stringify(useDotEnv()), /"dark":true/],
  ] as const)(
    "hydrates %s without replacing server content",
    async (_name, useValue, expected) => {
      function Probe() {
        return <output>{useValue()}</output>;
      }
      const element = <Probe />;
      const html = serverRender(element);
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        writable: true,
        value: 375,
      });
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        writable: true,
        value: 812,
      });
      document.documentElement.classList.add("dark");
      const container = document.createElement("div");
      container.innerHTML = html;
      document.body.append(container);
      const original = container.firstChild;
      const errors: unknown[] = [];
      const warnings = vi.spyOn(console, "error").mockImplementation(() => {});
      let root: Root | undefined;
      try {
        await act(async () => {
          root = hydrateRoot(container, element, {
            onRecoverableError: (error) => errors.push(error),
          });
        });
        expect(errors).toEqual([]);
        expect(warnings).not.toHaveBeenCalled();
        expect(container.firstChild).toBe(original);
        expect(container.textContent).toMatch(expected);
        await act(async () => {
          window.innerWidth = 1440;
          window.dispatchEvent(new Event("resize"));
          document.documentElement.classList.remove("dark");
          await new Promise((resolve) => setTimeout(resolve, 10));
        });
        expect(container.textContent).toMatch(
          _name === "window size"
            ? /"width":1440/
            : _name === "breakpoint"
              ? /^xl$/
              : /"dark":false/,
        );
      } finally {
        await act(async () => root?.unmount());
        container.remove();
      }
    },
  );
});
