import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mergeStyles } from "../../hooks/useDotMap";
import { Slot } from "../Slot";

describe("Web physical spacing composition", () => {
  it("restores a base side after a later whole-padding layer is removed", () => {
    const node = (active: boolean) => (
      <div
        data-testid="target"
        style={mergeStyles(
          { paddingLeft: 0 },
          active ? { padding: 32 } : undefined,
        )}
      />
    );
    const { rerender } = render(node(false));
    const target = screen.getByTestId("target");
    rerender(node(true));
    expect(target.style.paddingLeft).toBe("32px");
    rerender(node(false));
    expect(target.style.paddingLeft).toBe("0px");
  });

  it("restores a base shorthand after a later side layer is removed", () => {
    const node = (active: boolean) => (
      <div
        data-testid="target"
        style={mergeStyles(
          { padding: 32 },
          active ? { paddingLeft: 0 } : undefined,
        )}
      />
    );
    const { rerender } = render(node(false));
    const target = screen.getByTestId("target");
    rerender(node(true));
    expect(target.style.paddingLeft).toBe("0px");
    rerender(node(false));
    expect(target.style.paddingLeft).toBe("32px");
  });

  it("lets a later whole layer replace earlier sides regardless of old key order", () => {
    const result = mergeStyles({ padding: 8, paddingLeft: 0 }, { padding: 32 });
    render(<div data-testid="target" style={result} />);
    expect(screen.getByTestId("target").style.paddingLeft).toBe("32px");
  });

  it.each([
    ["1px 2rem", ["1px", "2rem", "1px", "2rem"]],
    ["1px 2rem 3em", ["1px", "2rem", "3em", "2rem"]],
    ["1px 2rem 3em 4%", ["1px", "2rem", "3em", "4%"]],
  ] as const)(
    "preserves spacing units and CSS edge order for %s",
    (padding, expected) => {
      render(<div data-testid="target" style={mergeStyles({ padding })} />);
      const style = screen.getByTestId("target").style;
      expect([
        style.paddingTop,
        style.paddingRight,
        style.paddingBottom,
        style.paddingLeft,
      ]).toEqual(expected);
    },
  );

  it("supports negative/auto margin without converting units", () => {
    render(
      <div
        data-testid="target"
        style={mergeStyles({ margin: "-2px auto 3em" })}
      />,
    );
    const style = screen.getByTestId("target").style;
    expect([
      style.marginTop,
      style.marginRight,
      style.marginBottom,
      style.marginLeft,
    ]).toEqual(["-2px", "auto", "3em", "auto"]);
  });

  it.each([undefined, ""])(
    "treats an explicit shorthand clear as clearing all physical sides (%s)",
    (padding) => {
      const result = mergeStyles({ paddingLeft: 0 }, { padding });
      render(<div data-testid="target" style={result} />);
      expect(screen.getByTestId("target").style.paddingLeft).toBe("");
    },
  );

  it.each([
    "var(--edges)",
    "calc(1rem + 2px)",
    "10vw",
    "2px -1px",
    "2px invalid",
    "2px !important",
  ])("keeps opaque/unsupported padding unchanged (%s)", (padding) => {
    const result = mergeStyles({ paddingLeft: 2 }, { padding });
    expect(result.padding).toBe(padding);
    expect(result).not.toHaveProperty("paddingTop");
  });

  it("restores numeric base sides after an opaque whole override is removed", () => {
    const node = (active: boolean) => (
      <div
        data-testid="target"
        style={mergeStyles(
          { padding: 32 },
          active ? { padding: "var(--edges)" } : undefined,
        )}
      />
    );
    const { rerender } = render(node(false));
    const target = screen.getByTestId("target");
    rerender(node(true));
    rerender(node(false));
    expect(target.style.paddingLeft).toBe("32px");
  });

  it("does not mutate borrowed/frozen sources", () => {
    const base = Object.freeze({ paddingLeft: 0, color: "red" });
    const later = Object.freeze({ padding: "1rem", opacity: 0.5 });
    mergeStyles(base, later);
    expect(base).toEqual({ paddingLeft: 0, color: "red" });
    expect(later).toEqual({ padding: "1rem", opacity: 0.5 });
  });

  it("preserves same-source declaration order and unrelated properties", () => {
    const style = mergeStyles(
      { paddingLeft: 0, padding: 32, color: "red" },
      { opacity: 0.5 },
    );
    render(<div data-testid="target" style={style} />);
    expect(screen.getByTestId("target").style.paddingLeft).toBe("32px");
    expect(style.color).toBe("red");
    expect(style.opacity).toBe(0.5);
  });

  it("uses the same composition boundary for Slot parent/child styles", () => {
    const node = (active: boolean) => (
      <Slot style={{ padding: 32 }}>
        <div
          data-testid="target"
          style={active ? { paddingLeft: 0 } : undefined}
        />
      </Slot>
    );
    const { rerender } = render(node(false));
    const target = screen.getByTestId("target");
    rerender(node(true));
    expect(target.style.paddingLeft).toBe("0px");
    rerender(node(false));
    expect(target.style.paddingLeft).toBe("32px");
  });
});

describe("Web gap composition", () => {
  it("restores the underlying column while retaining an independent row override", () => {
    const node = (active: boolean) => (
      <div
        data-testid="gap"
        style={mergeStyles(
          { gap: "1rem 2rem" },
          { rowGap: "3rem" },
          active ? { columnGap: 5 } : undefined,
        )}
      />
    );
    const { rerender } = render(node(true));
    const target = screen.getByTestId("gap");
    expect(target.style.columnGap).toBe("5px");
    rerender(node(false));
    expect(target.style.rowGap).toBe("3rem");
    expect(target.style.columnGap).toBe("2rem");
  });

  it("lets a later whole gap replace earlier axes without mutating sources", () => {
    const base = Object.freeze({ rowGap: 3, columnGap: 5 });
    const later = Object.freeze({ gap: "normal 2%", color: "red" });
    expect(mergeStyles(base, later)).toEqual({
      rowGap: "normal",
      columnGap: "2%",
      color: "red",
    });
    expect(base).toEqual({ rowGap: 3, columnGap: 5 });
    expect(later).toEqual({ gap: "normal 2%", color: "red" });
  });

  it("preserves standalone gap's public shorthand shape", () => {
    expect(mergeStyles({ gap: "1rem 2rem" }, { opacity: 0.5 })).toEqual({
      gap: "1rem 2rem",
      opacity: 0.5,
    });
  });

  it.each([undefined, ""])(
    "preserves explicit whole-gap clears (%s)",
    (gap) => {
      expect(mergeStyles({ rowGap: 3, columnGap: 5 }, { gap })).toEqual({
        rowGap: gap,
        columnGap: gap,
      });
    },
  );

  it("leaves an opaque later whole gap to CSS", () => {
    expect(mergeStyles({ rowGap: 3 }, { gap: "var(--gap)" })).toEqual({
      gap: "var(--gap)",
    });
  });
});
