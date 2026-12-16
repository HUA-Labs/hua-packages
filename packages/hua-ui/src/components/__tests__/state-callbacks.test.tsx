import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Badge } from "../Badge";
import { Toggle } from "../Toggle";
import { FeatureCard } from "../FeatureCard";

describe("public visual-state callbacks", () => {
  for (const kind of ["Badge", "Toggle"] as const) {
    it(`${kind} composes callbacks once with internal hover/focus state`, () => {
      const handlers = {
        onMouseEnter: vi.fn(),
        onMouseLeave: vi.fn(),
        onFocus: vi.fn(),
        onBlur: vi.fn(),
      };
      render(
        kind === "Badge" ? (
          <Badge variant="outline" data-testid="target" {...handlers}>
            Active
          </Badge>
        ) : (
          <Toggle data-testid="target" pressed label="Active" {...handlers} />
        ),
      );
      const target = screen.getByTestId("target");
      const initialBackground = target.style.backgroundColor;
      fireEvent.mouseEnter(target);
      if (kind === "Badge") {
        expect(target.style.opacity).toBe("");
        expect(target.style.backgroundColor).toContain(
          "--badge-outline-hover-bg",
        );
      } else {
        expect(target.style.opacity).toBe("0.8");
      }
      fireEvent.mouseLeave(target);
      expect(target.style.backgroundColor).toBe(initialBackground);
      expect(target.style.opacity).toBe("");
      fireEvent.focus(target);
      expect(target.style.boxShadow).not.toBe("");
      fireEvent.blur(target);
      expect(target.style.boxShadow).toBe("");
      for (const handler of Object.values(handlers))
        expect(handler).toHaveBeenCalledTimes(1);
    });
    it(`${kind} keeps explicit style after dot and visual state`, () => {
      render(
        kind === "Badge" ? (
          <Badge
            data-testid="target"
            dot="opacity-50"
            style={{ opacity: 0.4, boxShadow: "none" }}
          >
            Active
          </Badge>
        ) : (
          <Toggle
            data-testid="target"
            pressed
            label="Active"
            dot="opacity-50"
            style={{ opacity: 0.4, boxShadow: "none" }}
          />
        ),
      );
      const target = screen.getByTestId("target");
      fireEvent.mouseEnter(target);
      fireEvent.focus(target);
      expect(target.style.opacity).toBe("0.4");
      expect(target.style.boxShadow).toBe("none");
    });
  }
  it("FeatureCard composes hover callbacks without changing the override order", () => {
    const enter = vi.fn(),
      leave = vi.fn();
    const { rerender } = render(
      <FeatureCard
        data-testid="target"
        animated={false}
        title="Feature"
        description="Content"
        onMouseEnter={enter}
        onMouseLeave={leave}
      />,
    );
    const target = screen.getByTestId("target");
    fireEvent.mouseEnter(target);
    expect(target.style.transform).toBe("scale(1.05)");
    fireEvent.mouseLeave(target);
    expect(target.style.transform).toBe("");
    expect(enter).toHaveBeenCalledTimes(1);
    expect(leave).toHaveBeenCalledTimes(1);
    rerender(
      <FeatureCard
        data-testid="target"
        animated={false}
        title="Feature"
        description="Content"
        dot="opacity-50"
        style={{ transform: "scale(1)", opacity: 0.4 }}
      />,
    );
    fireEvent.mouseEnter(target);
    expect(target.style.transform).toBe("scale(1)");
    expect(target.style.opacity).toBe("0.4");
  });
});
