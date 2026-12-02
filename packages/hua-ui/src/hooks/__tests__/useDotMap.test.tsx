import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useDotMap } from "../useDotMap";

vi.mock("../useDotEnv", () => ({ useDotEnv: () => ({}) }));
vi.mock("@hua-labs/dot", () => ({
  dot: () => ({}),
  dotMap: (input: string) => ({
    base: { backgroundColor: "white", opacity: 1 },
    hover: { opacity: 0.25 },
    focus: { backgroundColor: "rgb(17, 34, 51)" },
    "focus-visible": { opacity: 0.5 },
    ...(input === "with-disabled" ? { disabled: { opacity: 0.75 } } : {}),
  }),
}));

function Probe({ disabled = false, input = "focus" }) {
  const { style, handlers } = useDotMap(input, { disabled });
  return (
    <button style={style} {...handlers}>
      Probe
    </button>
  );
}

describe("useDotMap Web interaction selection", () => {
  it("layers focus and native focus-visible independently", () => {
    render(<Probe />);
    const button = screen.getByRole("button");
    let visible = false;
    vi.spyOn(button, "matches").mockImplementation((selector) =>
      selector === ":focus-visible" ? visible : selector === ":focus",
    );
    fireEvent.focus(button);
    expect(button.style.backgroundColor).toBe("rgb(17, 34, 51)");
    expect(button.style.opacity).toBe("1");
    visible = true;
    fireEvent.keyDown(button, { key: "ArrowDown" });
    expect(button.style.backgroundColor).toBe("rgb(17, 34, 51)");
    expect(button.style.opacity).toBe("0.5");
    visible = false;
    fireEvent.mouseDown(button);
    expect(button.style.opacity).toBe("1");
    fireEvent.blur(button);
    expect(button.style.backgroundColor).toBe("white");
  });

  it.each([false, true])(
    "suppresses interactions when disabled (rule=%s)",
    (rule) => {
      render(<Probe disabled input={rule ? "with-disabled" : "focus"} />);
      const button = screen.getByRole("button");
      fireEvent.mouseEnter(button);
      fireEvent.focus(button);
      expect(button.style.backgroundColor).toBe("white");
      expect(button.style.opacity).toBe(rule ? "0.75" : "1");
    },
  );

  it("reselects preserved live state after disabled is withdrawn", () => {
    const { rerender } = render(<Probe />);
    const button = screen.getByRole("button");
    vi.spyOn(button, "matches").mockReturnValue(false);
    fireEvent.mouseEnter(button);
    fireEvent.focus(button);
    rerender(<Probe disabled />);
    expect(button.style.backgroundColor).toBe("white");
    expect(button.style.opacity).toBe("1");
    rerender(<Probe />);
    expect(button.style.backgroundColor).toBe("rgb(17, 34, 51)");
    expect(button.style.opacity).toBe("0.25");
  });

  it("does not interpret bubbling descendant focus as own focus", () => {
    function Group() {
      const { style, handlers } = useDotMap("focus");
      return (
        <div data-testid="group" style={style} {...handlers}>
          <button>Nested</button>
        </div>
      );
    }
    render(<Group />);
    fireEvent.focus(screen.getByRole("button"));
    expect(screen.getByTestId("group").style.backgroundColor).toBe("white");
  });

  it("retains explicit no-argument focus/hover calls and blur reset", () => {
    const { result } = renderHook(() => useDotMap("focus"));
    act(() => {
      result.current.handlers.onFocus();
      result.current.handlers.onMouseEnter();
    });
    expect(result.current.style.backgroundColor).toBe("rgb(17, 34, 51)");
    expect(result.current.style.opacity).toBe(0.25);
    act(() => {
      result.current.handlers.onBlur();
      result.current.handlers.onMouseLeave();
    });
    expect(result.current.style.backgroundColor).toBe("white");
    expect(result.current.style.opacity).toBe(1);
  });

  it("keeps empty input empty through interactions", () => {
    const { result } = renderHook(() => useDotMap(""));
    act(() => result.current.handlers.onFocus());
    expect(result.current.style).toEqual({});
  });
});
