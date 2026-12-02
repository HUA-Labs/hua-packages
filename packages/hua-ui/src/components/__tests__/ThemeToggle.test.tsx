import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeToggle } from "../ThemeToggle";
import { ThemeProvider } from "../ThemeProvider";

function renderWithTheme(
  ui: React.ReactElement,
  defaultTheme: "light" | "dark" = "light",
) {
  return render(
    <ThemeProvider defaultTheme={defaultTheme}>{ui}</ThemeProvider>,
  );
}

describe("ThemeToggle", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("light", "dark");
  });

  it("should render toggle button", () => {
    renderWithTheme(<ThemeToggle />);
    expect(screen.getByRole("button")).toBeInTheDocument();
  });

  it("should toggle from light to dark on click", () => {
    renderWithTheme(<ThemeToggle />);
    fireEvent.click(screen.getByRole("button"));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("should show label when showLabel is true", () => {
    renderWithTheme(<ThemeToggle showLabel />);
    expect(screen.getByText("라이트")).toBeInTheDocument();
  });

  it("should show custom label", () => {
    renderWithTheme(
      <ThemeToggle showLabel label={{ light: "Light", dark: "Dark" }} />,
    );
    expect(screen.getByText("Light")).toBeInTheDocument();
  });

  it("should render icon variant with two animated icon layers", () => {
    const { container } = renderWithTheme(<ThemeToggle variant="icon" />);
    // Icon variant uses inline style with position:absolute for the two icon layers
    const absoluteDivs = Array.from(container.querySelectorAll("div")).filter(
      (el) => (el as HTMLElement).style.position === "absolute",
    );
    expect(absoluteDivs.length).toBeGreaterThanOrEqual(2);
  });

  it("should render switch variant as a named checked-state button", () => {
    renderWithTheme(<ThemeToggle variant="switch" />);
    const btn = screen.getByRole("switch", { name: "Dark theme" });
    expect(btn.tagName).toBe("BUTTON");
    expect(btn).toHaveAttribute("aria-checked", "false");
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-checked", "true");
  });

  it.each(["button", "icon", "switch"] as const)(
    "composes %s callbacks and defaults to non-submit",
    (variant) => {
      const click = vi.fn();
      const focus = vi.fn();
      const blur = vi.fn();
      const enter = vi.fn();
      const leave = vi.fn();
      const { container } = renderWithTheme(
        <ThemeToggle
          variant={variant}
          onClick={click}
          onFocus={focus}
          onBlur={blur}
          onMouseEnter={enter}
          onMouseLeave={leave}
        />,
      );
      const button = container.querySelector("button")!;
      expect(button).toHaveAttribute("type", "button");
      fireEvent.focus(button);
      expect(button.style.boxShadow).toContain("var(--color-ring)");
      expect(focus).toHaveBeenCalledTimes(1);
      fireEvent.mouseEnter(button);
      expect(enter).toHaveBeenCalledTimes(1);
      fireEvent.mouseLeave(button);
      expect(leave).toHaveBeenCalledTimes(1);
      fireEvent.click(button);
      expect(click).toHaveBeenCalledTimes(1);
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      fireEvent.blur(button);
      expect(blur).toHaveBeenCalledTimes(1);
      expect(button.style.boxShadow).toBe("");
    },
  );

  it("honors click cancellation and native disabled behavior", () => {
    const cancel = vi.fn((event: React.MouseEvent<HTMLButtonElement>) =>
      event.preventDefault(),
    );
    const { rerender } = renderWithTheme(<ThemeToggle onClick={cancel} />);
    fireEvent.click(screen.getByRole("button"));
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(document.documentElement.classList.contains("light")).toBe(true);
    rerender(
      <ThemeProvider>
        <ThemeToggle disabled onClick={cancel} />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("preserves explicit submit, external naming and final style overrides", () => {
    const { container } = renderWithTheme(
      <>
        <span id="theme-name">Appearance</span>
        <ThemeToggle
          type="submit"
          variant="icon"
          aria-labelledby="theme-name"
          dot="opacity-50"
          style={{ opacity: 0.8, boxShadow: "none" }}
        />
      </>,
    );
    const button = screen.getByRole("button", { name: "Appearance" });
    expect(button).toHaveAttribute("type", "submit");
    expect(button).not.toHaveAttribute("aria-label");
    fireEvent.focus(button);
    expect(button.style.opacity).toBe("0.8");
    expect(button.style.boxShadow).toBe("none");
    expect(container.querySelectorAll("button")).toHaveLength(1);
  });

  it("should accept dot prop without error", () => {
    const { container } = renderWithTheme(<ThemeToggle dot="p-2" />);
    expect(container.querySelector("button")).toBeInTheDocument();
  });

  it("should pass through arbitrary button props", () => {
    renderWithTheme(<ThemeToggle aria-label="toggle theme" />);
    expect(
      screen.getByRole("button", { name: "toggle theme" }),
    ).toBeInTheDocument();
  });
});
