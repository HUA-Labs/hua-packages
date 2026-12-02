import { forwardRef, useMemo } from "react";
import type { ButtonHTMLAttributes, CSSProperties, Ref } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Box } from "../../components/Box";
import { Text } from "../../components/Text";
import { Pressable } from "../../components/Pressable";
import { Slot, composeRefs, mergeProps } from "../../lib/Slot";
import { mergeStyles } from "../useDotMap";
import { useWebStyleRef } from "../useWebStyleRef";

function Bare({
  style,
  forwardedRef,
}: {
  style: CSSProperties;
  forwardedRef?: Ref<HTMLDivElement>;
}) {
  const styleRef = useWebStyleRef<HTMLDivElement>(style);
  const ref = useMemo(
    () => composeRefs(forwardedRef, styleRef),
    [forwardedRef, styleRef],
  );
  return <div data-testid="target" ref={ref} style={style} />;
}

describe("explicit Web spacing host attachment", () => {
  it("preserves an unbound custom child's internal final style", () => {
    const Custom = forwardRef<
      HTMLButtonElement,
      ButtonHTMLAttributes<HTMLButtonElement>
    >(({ style, ...props }, ref) => (
      <button {...props} ref={ref} style={{ ...style, padding: "40px" }} />
    ));
    const view = render(
      <>
        <Slot style={{ padding: "var(--parent)" }}>
          <Custom data-testid="custom-slot" />
        </Slot>
        <Pressable
          asChild
          style={{ padding: "var(--parent)" }}
          unstyled
          disableMinTouch
        >
          <Custom data-testid="custom-pressable" />
        </Pressable>
      </>,
    );
    expect(screen.getByTestId("custom-slot").style.padding).toBe("40px");
    expect(screen.getByTestId("custom-pressable").style.padding).toBe("40px");
    view.unmount();
  });

  it("lets a custom child explicitly bind its own final merged style", () => {
    const Custom = forwardRef<
      HTMLButtonElement,
      ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }
    >(({ active, style, ...props }, ref) => {
      const final = mergeStyles(
        style,
        { padding: "var(--child)" },
        active ? { paddingLeft: 7 } : undefined,
      );
      const styleRef = useWebStyleRef<HTMLButtonElement>(final);
      const hostRef = useMemo(
        () => composeRefs(ref, styleRef),
        [ref, styleRef],
      );
      return <button {...props} ref={hostRef} style={final} />;
    });
    const view = (active: boolean) => (
      <Slot style={{ padding: "var(--parent)" }}>
        <Custom data-testid="custom" active={active} />
      </Slot>
    );
    const { rerender } = render(view(false));
    const target = screen.getByTestId("custom");
    expect(target.style.padding).toBe("var(--child)");
    rerender(view(true));
    expect(target.style.paddingLeft).toBe("7px");
    rerender(view(false));
    expect(target.style.padding).toBe("var(--child)");
  });

  it.each(["padding", "margin"] as const)(
    "restores %s on each direct host and a bare attachment",
    (family) => {
      for (const owner of ["box", "text", "pressable", "slot", "bare"]) {
        const renderNode = (active: boolean, clear = false) => {
          const base = { [family]: "var(--edges)" };
          const later = clear
            ? { [family]: "" }
            : active
              ? { [family + "Left"]: 0 }
              : {};
          const props = { "data-testid": "target", style: later };
          if (owner === "box")
            return <Box {...props} style={mergeStyles(base, later)} />;
          if (owner === "text")
            return <Text {...props} style={mergeStyles(base, later)} />;
          if (owner === "pressable")
            return (
              <Pressable
                {...props}
                style={mergeStyles(base, later)}
                unstyled
                disableMinTouch
              />
            );
          if (owner === "slot")
            return (
              <Slot style={base}>
                <div {...props} />
              </Slot>
            );
          return <Bare style={mergeStyles(base, later)} />;
        };
        const view = render(renderNode(false));
        const target = screen.getByTestId("target");
        expect(target.style[family]).toBe("var(--edges)");
        view.rerender(renderNode(true));
        expect(target.style[`${family}Left`]).toBe("0px");
        view.rerender(renderNode(false));
        expect(screen.getByTestId("target")).toBe(target);
        expect(target.style[family]).toBe("var(--edges)");
        view.rerender(renderNode(false, true));
        expect(target.style[family]).toBe("");
        view.unmount();
      }
    },
  );

  it("keeps pure composition and frozen caller inputs unchanged", () => {
    const base = Object.freeze({ padding: "var(--edges)", color: "red" });
    const child = Object.freeze({ paddingLeft: 0, opacity: 0.5 });
    const expected = { ...base, ...child };
    expect(mergeStyles(base, child)).toEqual(expected);
    expect(mergeProps({ style: base }, { style: child }).style).toEqual(
      expected,
    );
    render(<Bare style={mergeStyles(base, child)} />);
    expect(base).toEqual({ padding: "var(--edges)", color: "red" });
    expect(child).toEqual({ paddingLeft: 0, opacity: 0.5 });
  });

  it("lets the final Box host win through nested Slots", () => {
    const view = (left: number) => (
      <Slot style={{ padding: "var(--outer)" }}>
        <Slot style={{ padding: "var(--middle)" }}>
          <Box
            data-testid="target"
            style={{ padding: "var(--child)", paddingLeft: left }}
          />
        </Slot>
      </Slot>
    );
    const { rerender } = render(view(7));
    const target = screen.getByTestId("target");
    expect(target.style.paddingLeft).toBe("7px");
    rerender(view(9));
    expect(target.style.paddingLeft).toBe("9px");
    expect(target.style.cssText).not.toContain("--outer");
    expect(target.style.cssText).not.toContain("--middle");
  });

  it("removing an outer attachment does not clear or replace the child winner", () => {
    function View({ outer }: { outer: boolean }) {
      const parent = useWebStyleRef({ padding: "var(--outer)" });
      return (
        <Box
          data-testid="target"
          ref={outer ? parent : undefined}
          style={{ padding: "var(--child)" }}
        />
      );
    }
    const { rerender } = render(<View outer />);
    const target = screen.getByTestId("target");
    expect(target.style.padding).toBe("var(--child)");
    rerender(<View outer={false} />);
    expect(screen.getByTestId("target")).toBe(target);
    expect(target.style.padding).toBe("var(--child)");
  });

  it("preserves stable caller and child returned cleanup through asChild updates", () => {
    const calls: string[] = [];
    const parent = (node: HTMLButtonElement | null) => {
      calls.push(node ? "parent attach" : "parent null");
      if (node)
        return () => {
          calls.push("parent cleanup");
        };
    };
    const child = (node: HTMLButtonElement | null) => {
      calls.push(node ? "child attach" : "child null");
      if (node)
        return () => {
          calls.push("child cleanup");
        };
    };
    const view = (active: boolean) => (
      <Pressable
        asChild
        ref={parent}
        style={{ padding: "var(--outer)" }}
        unstyled
        disableMinTouch
      >
        <button
          ref={child}
          style={
            active
              ? { padding: "var(--child)", paddingLeft: 3 }
              : { padding: "var(--child)" }
          }
        >
          Target
        </button>
      </Pressable>
    );
    const { rerender, unmount } = render(view(false));
    rerender(view(true));
    rerender(view(false));
    expect(calls).toEqual(["parent attach", "child attach"]);
    expect(screen.getByRole("button").style.padding).toBe("var(--child)");
    unmount();
    expect(calls).toEqual([
      "parent attach",
      "child attach",
      "parent cleanup",
      "child cleanup",
    ]);
  });

  it("keeps a bare composed ref attached across final-style updates", () => {
    let attaches = 0,
      cleanups = 0;
    const ref = (node: HTMLDivElement | null) => {
      if (!node) return;
      attaches++;
      return () => {
        cleanups++;
      };
    };
    const { rerender, unmount } = render(
      <Bare forwardedRef={ref} style={{ margin: "var(--edges)" }} />,
    );
    rerender(
      <Bare
        forwardedRef={ref}
        style={{ margin: "var(--edges)", marginLeft: 0 }}
      />,
    );
    rerender(<Bare forwardedRef={ref} style={{ margin: "var(--edges)" }} />);
    expect([attaches, cleanups]).toEqual([1, 0]);
    unmount();
    expect([attaches, cleanups]).toEqual([1, 1]);
  });
});
