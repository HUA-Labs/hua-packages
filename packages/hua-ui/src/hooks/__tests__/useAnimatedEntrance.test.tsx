import React from "react";
import { renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MotionConfigProvider } from "../../context/MotionConfigContext";
import { useAnimatedEntrance } from "../useAnimatedEntrance";

const state = vi.hoisted(() => ({ inView: false, reduced: false }));
vi.mock("../useInView", () => ({
  useInView: () => ({ ref: { current: null }, inView: state.inView }),
}));
vi.mock("../useReducedMotion", () => ({
  useReducedMotion: () => state.reduced,
}));
const config = {
  enableAnimations: true,
  components: {
    card: {
      entrance: "slideUp",
      duration: 120,
      delay: 30,
      hover: false,
      click: false,
    },
  },
};
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <MotionConfigProvider value={config}>{children}</MotionConfigProvider>
);
beforeEach(() => {
  state.inView = false;
  state.reduced = false;
});

describe("entrance media ownership", () => {
  it("emits SSR media CSS once while preserving the normal entrance fallback", () => {
    function Probe() {
      const entrance = useAnimatedEntrance({ role: "card", enabled: true });
      return <div style={entrance.style}>Readable content</div>;
    }
    const html = renderToString(
      <MotionConfigProvider value={config}>
        <Probe />
        <MotionConfigProvider value={config}>
          <Probe />
        </MotionConfigProvider>
      </MotionConfigProvider>,
    );
    expect(html.match(/data-href="hua-ui-entrance-motion"/g)).toHaveLength(1);
    expect(html).toContain("@media (prefers-reduced-motion: reduce)");
    expect(html).toContain("--hua-ui-entrance-opacity: 1");
    expect(html).toContain("opacity:var(--hua-ui-entrance-opacity, 0)");
    expect(html).toContain("translateY(24px)");
  });

  it("keeps revealed content visible with the configured transition", () => {
    state.inView = true;
    const { result } = renderHook(
      () => useAnimatedEntrance({ role: "card", enabled: true }),
      { wrapper },
    );
    expect(result.current.style.opacity).toBe(
      "var(--hua-ui-entrance-opacity, 1)",
    );
    expect(result.current.style.transition).toContain("120ms ease-out 30ms");
    expect(result.current.className).toBe("");
  });

  it("retains empty styles for client media reduction and explicit disabled policy", () => {
    state.reduced = true;
    const { result, rerender } = renderHook(
      ({ enabled }) => useAnimatedEntrance({ role: "card", enabled }),
      { wrapper, initialProps: { enabled: true } },
    );
    expect(result.current.style).toEqual({});
    state.reduced = false;
    rerender({ enabled: false });
    expect(result.current.style).toEqual({});
    expect(result.current.className).toBe("");
  });

  it("does not invent motion for a missing role configuration", () => {
    const { result } = renderHook(
      () => useAnimatedEntrance({ role: "missing", enabled: true }),
      { wrapper },
    );
    expect(result.current.style).toEqual({});
  });
});
